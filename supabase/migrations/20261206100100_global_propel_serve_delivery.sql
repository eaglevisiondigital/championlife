-- Assignment notices and their email intents commit with the scheduling change.
create table private.serve_notices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  person_id uuid not null,
  assignment_id uuid,
  kind text not null check (kind in ('request','confirmed','declined','week_reminder','day_reminder')),
  event_key text not null,
  title text not null,
  message text not null,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  foreign key (organization_id, assignment_id) references private.serve_assignments(organization_id, id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id),
  unique (organization_id, person_id, kind, event_key)
);
create index serve_notices_person_idx on private.serve_notices (organization_id, person_id, created_at desc);

create table private.serve_delivery_outbox (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  person_id uuid not null,
  kind text not null check (kind in ('request','confirmed','week_reminder','day_reminder')),
  channel text not null default 'email' check (channel = 'email'),
  event_key text not null,
  assignment_ids uuid[] not null check (cardinality(assignment_ids) > 0),
  due_at timestamptz not null default clock_timestamp(),
  state text not null default 'pending' check (state in ('pending','sending','accepted','failed','held','cancelled')),
  attempt_count integer not null default 0,
  lease_id uuid,
  lease_until timestamptz,
  started_lease_id uuid,
  first_attempt_at timestamptz,
  frozen_body text,
  frozen_assignments uuid[],
  frozen_destination text,
  provider_id uuid,
  last_outcome text,
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id),
  unique (organization_id, person_id, kind, event_key, channel)
);
create index serve_delivery_due_idx on private.serve_delivery_outbox (due_at, id)
  where state in ('pending','sending');

create table private.serve_reminder_items (
  organization_id uuid not null,
  assignment_id uuid not null,
  kind text not null check (kind in ('week_reminder','day_reminder')),
  primary key (organization_id, assignment_id, kind),
  foreign key (organization_id, assignment_id) references private.serve_assignments(organization_id, id)
);
alter table private.serve_notices enable row level security;
alter table private.serve_delivery_outbox enable row level security;
alter table private.serve_reminder_items enable row level security;
revoke all on private.serve_notices, private.serve_delivery_outbox, private.serve_reminder_items
  from public, anon, authenticated, service_role;

-- Caller RPCs must resolve the person through their own authorized account.
create function private.serve_person_notices(p_org uuid, p_person uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at desc, n.id), '[]'::jsonb)
  from (
    select id, assignment_id, kind, title, message, created_at, read_at
    from private.serve_notices
    where organization_id = p_org and person_id = p_person
    order by created_at desc, id
    limit 100
  ) n
$$;

create function private.serve_read_notice(p_org uuid, p_person uuid, p_notice uuid) returns void
language sql set search_path = '' as $$
  update private.serve_notices set read_at = coalesce(read_at, clock_timestamp())
  where organization_id = p_org and person_id = p_person and id = p_notice
$$;

create function private.serve_assignment_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  assignment_label text;
  member_label text;
  mail_kind text;
begin
  if tg_op = 'INSERT' and new.state in ('pending','confirmed') then
    mail_kind := case new.state when 'pending' then 'request' else 'confirmed' end;
  elsif tg_op = 'UPDATE' and new.state = 'declined' and old.state <> 'declined' then
    mail_kind := 'declined';
  else
    return new;
  end if;
  select concat_ws(' · ', t.name, pos.name, to_char(p.plan_date, 'FMMonth FMDD, YYYY'),
      to_char(p.plan_date + p.service_time, 'FMHH12:MI AM'))
    into assignment_label
  from private.serve_teams t
  join private.serve_positions pos on (pos.organization_id, pos.team_id) = (t.organization_id, t.id)
  join private.serve_plans p on p.organization_id = t.organization_id
  where (t.organization_id, t.id, pos.id, p.id) = (new.organization_id, new.team_id, new.position_id, new.plan_id);

  if mail_kind = 'declined' then
    select concat_ws(' ', first_name, last_name) into member_label
    from public.organization_people where (organization_id, id) = (new.organization_id, new.person_id);
    insert into private.serve_notices(organization_id, person_id, assignment_id, kind, event_key, title, message)
      select new.organization_id, l.person_id, new.id, mail_kind, new.id::text, 'Serving request declined',
        member_label || ' declined ' || assignment_label || '. The slot is open.'
      from private.serve_team_leaders l
      where (l.organization_id, l.team_id) = (new.organization_id, new.team_id)
      on conflict do nothing;
  else
    insert into private.serve_notices(organization_id, person_id, assignment_id, kind, event_key, title, message)
      values (new.organization_id, new.person_id, new.id, mail_kind, new.id::text,
        case mail_kind when 'request' then 'New serving request' else 'Serving assignment confirmed' end,
        assignment_label)
      on conflict do nothing;
    insert into private.serve_delivery_outbox(organization_id, person_id, kind, event_key, assignment_ids)
      values(new.organization_id, new.person_id, mail_kind, new.id::text, array[new.id])
      on conflict do nothing;
  end if;
  return new;
end
$$;

create trigger serve_assignment_notice
after insert or update of state on private.serve_assignments
for each row execute function private.serve_assignment_notice();

create function private.serve_queue_reminders(p_now timestamptz) returns integer
language sql set search_path = '' as $$
  with upcoming as (
    select a.organization_id, a.person_id, a.id, p.starts_at,
      p.plan_date - (p_now at time zone p.time_zone)::date as days_ahead,
      case when c.organization_id is null then 7 else c.week_reminder_days end as week_days,
      case when c.organization_id is null then 1 else c.day_reminder_days end as day_days,
      (p_now at time zone p.time_zone)::date as local_day
    from private.serve_assignments a
    join private.serve_plans p on (p.organization_id, p.id) = (a.organization_id, a.plan_id)
    left join private.serve_config c on c.organization_id = a.organization_id
    where a.state = 'confirmed' and p.starts_at > p_now
  ), due as (
    select organization_id, person_id, id, starts_at, kind, local_day
    from upcoming
    cross join lateral (values ('week_reminder', week_days), ('day_reminder', day_days)) as r(kind, days)
    where days_ahead = r.days
  ), new_items as (
    insert into private.serve_reminder_items(organization_id, assignment_id, kind)
    select organization_id, id, kind from due order by organization_id, id, kind
    on conflict do nothing
    returning organization_id, assignment_id, kind
  ), batches as (
    select due.organization_id, due.person_id, due.kind, min(due.id::text) as event_key,
      array_agg(due.id order by due.starts_at, due.id) as assignments
    from due join new_items i on (i.organization_id, i.assignment_id, i.kind) = (due.organization_id, due.id, due.kind)
    group by due.organization_id, due.person_id, due.kind,
      case due.kind when 'day_reminder' then due.id::text else due.local_day::text end
  ), queued as (
    insert into private.serve_delivery_outbox(organization_id, person_id, kind, event_key, assignment_ids)
    select organization_id, person_id, kind, event_key, assignments from batches
    on conflict do nothing
    returning organization_id, person_id, kind, event_key, assignment_ids
  ), notices as (
    insert into private.serve_notices(organization_id, person_id, assignment_id, kind, event_key, title, message)
    select organization_id, person_id, case when cardinality(assignment_ids) = 1 then assignment_ids[1] end,
      kind, event_key,
      case kind when 'week_reminder' then 'Serving schedule ahead' else 'Upcoming serving reminder' end,
      case kind when 'week_reminder' then 'Your confirmed serving schedule is ready in My Serving.'
        else 'Check the time and position of your upcoming assignment in My Serving.' end
    from queued
    on conflict do nothing
    returning 1
  )
  select count(*)::integer from notices
$$;

-- Re-evaluate the assignment state and the authoritative contact on every claim.
create function private.serve_delivery_context(p_intent private.serve_delivery_outbox) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'destination', lower(btrim(case when p.user_id is null then p.email else u.email end)),
    'first_name', p.first_name,
    'tenant_name', org.name,
    'tenant_slug', org.slug,
    'label', coalesce(c.label, 'Serve Teams'),
    'assignments', coalesce(items.entries, '[]'::jsonb),
    'reminder_days', case p_intent.kind
      when 'week_reminder' then case when c.organization_id is null then 7 else c.week_reminder_days end
      when 'day_reminder' then case when c.organization_id is null then 1 else c.day_reminder_days end end
  )
  from public.organization_people p
  join public.organizations org on org.id = p.organization_id
  left join private.serve_config c on c.organization_id = p.organization_id
  left join auth.users u on u.id = p.user_id and private.verified_member_person(p.organization_id, u.id) = p.id
  cross join lateral (
    select jsonb_agg(jsonb_build_object('id', a.id, 'team', t.name, 'position', pos.name,
      'service', st.name, 'starts_at', sp.starts_at, 'time_zone', sp.time_zone)
      order by sp.starts_at, a.id) as entries
    from private.serve_assignments a
    join private.serve_teams t on (t.organization_id,t.id) = (a.organization_id,a.team_id)
    join private.serve_positions pos on (pos.organization_id,pos.id) = (a.organization_id,a.position_id)
    join private.serve_plans sp on (sp.organization_id,sp.id) = (a.organization_id,a.plan_id)
    join private.serve_service_types st on (st.organization_id,st.id) = (sp.organization_id,sp.service_type_id)
    where (a.organization_id, a.person_id) = (p.organization_id, p.id)
      and a.id = any(p_intent.assignment_ids) and sp.starts_at > statement_timestamp()
      and a.state = case p_intent.kind when 'request' then 'pending' else 'confirmed' end
  ) items
  where (p.organization_id, p.id) = (p_intent.organization_id, p_intent.person_id)
$$;

create function public.serve_delivery(
  p_action text, p_id uuid default null, p_lease uuid default null, p_data jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  intent private.serve_delivery_outbox;
  context jsonb;
  assignments uuid[];
  destination text;
  outcome text;
  provider uuid;
  payload text;
  at_time timestamptz := clock_timestamp();
begin
  if p_action = 'queue' then
    return jsonb_build_object('state', 'queued', 'count', private.serve_queue_reminders(at_time));
  end if;

  if p_action = 'claim' then
    with exhausted as (
      select id from private.serve_delivery_outbox
      where state in ('pending','sending') and first_attempt_at is not null
        and (state = 'pending' or lease_until <= at_time)
        and (first_attempt_at <= at_time - interval '23 hours' or attempt_count >= 3)
      for update skip locked
    )
    update private.serve_delivery_outbox o set state = 'held', last_outcome = 'retry_limit',
      lease_id = null, lease_until = null
    from exhausted where o.id = exhausted.id;
    select * into intent
      from private.serve_delivery_outbox
      where due_at <= at_time and (state = 'pending' or state = 'sending' and lease_until <= at_time)
      order by due_at, id limit 1 for update skip locked;
    if not found then return jsonb_build_object('state', 'empty'); end if;
  elsif p_action in ('start','result') then
    select * into intent from private.serve_delivery_outbox where id = p_id and state = 'sending'
      and lease_id = p_lease and lease_until > at_time for update;
    if not found then return jsonb_build_object('state', 'stale'); end if;
  else
    raise exception 'Invalid serving delivery action' using errcode = '22023';
  end if;

  if p_action in ('claim','start') then
    if p_action = 'start' then
      -- Serialize start against response/removal until the frozen send is recorded.
      perform 1 from private.serve_assignments
      where organization_id = intent.organization_id and id = any(intent.assignment_ids)
      order by id for share;
    end if;
    context := private.serve_delivery_context(intent);
    destination := context->>'destination';
    select array_agg((item->>'id')::uuid order by ordinal) into assignments
    from jsonb_array_elements(context->'assignments') with ordinality as entries(item, ordinal);
    if assignments is null or destination is null or length(destination) > 254
      or destination !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
      or (intent.kind in ('week_reminder','day_reminder') and context->>'reminder_days' is null)
      or (intent.frozen_body is not null and
          (assignments is distinct from intent.frozen_assignments or destination is distinct from intent.frozen_destination)) then
      outcome := case when intent.first_attempt_at is null then 'cancelled' else 'held' end;
      update private.serve_delivery_outbox set state = outcome, last_outcome = 'intent_unavailable',
        lease_id = null, lease_until = null where id = intent.id;
      return jsonb_build_object('state', outcome);
    end if;
    if p_action = 'claim' then
      update private.serve_delivery_outbox set state = 'sending',
        lease_id = gen_random_uuid(), lease_until = at_time + interval '2 minutes'
      where id = intent.id returning * into intent;
      return context || jsonb_build_object('state', 'sending', 'kind', intent.kind,
        'id', intent.id, 'lease', intent.lease_id);
    end if;

    if intent.started_lease_id = p_lease then
      return jsonb_build_object('state', 'started', 'body', intent.frozen_body);
    end if;
    payload := coalesce(intent.frozen_body, p_data->>'body');
    if payload is null or length(payload) > 262144 or payload::jsonb->'to' is distinct from jsonb_build_array(destination) then
      outcome := 'held';
      update private.serve_delivery_outbox set state = outcome, last_outcome = 'invalid_message',
        lease_id = null, lease_until = null where id = intent.id;
      return jsonb_build_object('state', outcome);
    end if;
    update private.serve_delivery_outbox set frozen_body = payload, started_lease_id = p_lease,
      frozen_assignments = assignments, frozen_destination = destination,
      first_attempt_at = coalesce(first_attempt_at, at_time), attempt_count = attempt_count + 1
    where id = intent.id;
    return jsonb_build_object('state', 'started', 'body', payload);
  end if;

  outcome := p_data->>'state';
  if outcome is null or outcome not in ('accepted','failed','retry','held') then
    raise exception 'Invalid serving delivery result' using errcode = '22023';
  end if;
  if outcome = 'accepted' then
    provider := (p_data->>'provider_id')::uuid;
    if provider is null or intent.started_lease_id is distinct from p_lease then
      raise exception 'Serving delivery acceptance requires a provider response' using errcode = '22023';
    end if;
  end if;
  if outcome = 'retry' then
    outcome := case when intent.attempt_count >= 3 or intent.first_attempt_at <= at_time - interval '23 hours'
      then 'held' else 'pending' end;
  end if;
  update private.serve_delivery_outbox set state = outcome, provider_id = provider,
    last_outcome = left(p_data->>'code', 60), lease_id = null, lease_until = null,
    due_at = case when outcome = 'pending' then at_time + make_interval(mins => greatest(1, attempt_count)) else due_at end
  where id = intent.id;
  return jsonb_build_object('state', outcome);
end
$$;

revoke all on function private.serve_person_notices(uuid, uuid), private.serve_read_notice(uuid, uuid, uuid),
  private.serve_assignment_notice(), private.serve_queue_reminders(timestamptz),
  private.serve_delivery_context(private.serve_delivery_outbox),
  public.serve_delivery(text, uuid, uuid, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.serve_delivery(text, uuid, uuid, jsonb) to service_role;
notify pgrst, 'reload schema';
