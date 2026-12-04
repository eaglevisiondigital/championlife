-- CRM guest events create the in-platform notice and external delivery intents in
-- the intake transaction. Provider calls run independently of that transaction.
create table private.guest_delivery_events (
  id uuid primary key,
  organization_id uuid not null references public.organizations(id),
  kind text not null check (kind in ('first-visit', 'second-visit', 'third-visit', 'manual-follow-up', 'decision-card', 'prayer-request')),
  title text not null,
  href text not null,
  guest_person_id uuid,
  gift_reminder boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (organization_id, guest_person_id) references public.organization_people(organization_id, id)
);
create table private.guest_delivery_targets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references private.guest_delivery_events(id),
  recipient_key text not null,
  assigned_user_id uuid references auth.users(id),
  channel text not null check (channel in ('email', 'sms')),
  destination text,
  state text not null default 'pending' check (state in ('pending', 'sending', 'accepted', 'failed', 'held')),
  due_at timestamptz not null default now(),
  first_attempt_at timestamptz,
  lease_id uuid,
  attempts integer not null default 0,
  provider_id text,
  outcome text,
  unique (event_id, recipient_key, channel)
);
create index guest_delivery_targets_due_idx on private.guest_delivery_targets (due_at, id)
  where state in ('pending', 'sending');
create index guest_delivery_events_org_idx on private.guest_delivery_events (organization_id, created_at desc);

-- The existing CRM tasks remain the source of truth for Decision Card follow-up.
-- An intake-created task records the source event instead of a human creator.
alter table public.followup_tasks alter column created_by drop not null;
alter table public.followup_tasks add column guest_decision_event_id uuid unique;
alter table public.followup_tasks add constraint followup_task_creator_source check (
  (created_by is not null and guest_decision_event_id is null) or
  (created_by is null and guest_decision_event_id is not null and workflow_run_id is null)
);
alter table public.followup_task_events alter column actor_user_id drop not null;
alter table public.followup_task_events add column guest_decision_event_id uuid;
alter table public.followup_task_events add constraint followup_task_event_actor_source check (
  actor_user_id is not null or
  (actor_user_id is null and guest_decision_event_id is not null and action = 'created')
);
create policy followup_tasks_guest_access on public.followup_tasks as restrictive for all to authenticated
  using (guest_decision_event_id is null or private.guest_team_has_access(organization_id))
  with check (guest_decision_event_id is null or private.guest_team_has_access(organization_id));
create policy followup_task_events_guest_access on public.followup_task_events as restrictive for select to authenticated
  using (guest_decision_event_id is null or private.guest_team_has_access(organization_id));
create table private.guest_decision_task_writes (
  task_id uuid primary key,
  transaction_id bigint not null,
  organization_id uuid not null,
  person_id uuid not null,
  event_id uuid not null,
  assigned_user_id uuid
);
alter table private.guest_delivery_events enable row level security;
alter table private.guest_delivery_targets enable row level security;
alter table private.guest_decision_task_writes enable row level security;
revoke all on private.guest_delivery_events, private.guest_delivery_targets, private.guest_decision_task_writes
  from public, anon, authenticated, service_role;

create function private.guest_decision_task_write(p_task public.followup_tasks) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from private.guest_decision_task_writes as reservation
    where reservation.task_id = p_task.id
      and reservation.transaction_id = txid_current()
      and reservation.organization_id = p_task.organization_id
      and reservation.person_id = p_task.person_id
      and reservation.event_id = p_task.guest_decision_event_id
      and reservation.assigned_user_id is not distinct from p_task.assigned_user_id
      and p_task.title = 'Follow up on a Decision Card'
      and p_task.due_on is null and p_task.created_by is null and p_task.workflow_run_id is null
  );
$$;

create or replace function private.guard_followup_task() returns trigger
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' and new.guest_decision_event_id is not null then
    if not private.guest_decision_task_write(new) then
      raise exception 'Decision Card task source unavailable' using errcode = '42501';
    end if;
  else
    if actor is null or not exists (
      select 1 from auth.users where id = actor and email_confirmed_at is not null and not coalesce(is_anonymous, false)
    ) then
      raise exception 'Verified staff identity required' using errcode = '42501';
    end if;

    -- Only a matching, server-created in-transaction run authorizes the existing automated insertion.
    if not (tg_op = 'INSERT' and new.workflow_run_id is not null and exists (
      select 1 from public.tag_workflow_runs r where r.id = new.workflow_run_id and r.organization_id = new.organization_id
        and r.status = 'building' and r.execution_actor_user_id = actor and r.reserved_task_id = new.id
        and r.person_id = new.person_id and r.task_title = new.title and r.leader_user_id = new.assigned_user_id
        and r.due_on is not distinct from new.due_on
    )) and (select count(*) from public.organization_staff_permissions where organization_id = new.organization_id
      and user_id = actor and revoked_at is null and permission in ('people.read', 'followup.read', 'followup.manage')) <> 3 then
      raise exception 'Follow-up management permission required' using errcode = '42501';
    end if;
  end if;

  if tg_op = 'UPDATE' and (new.organization_id <> old.organization_id or new.person_id <> old.person_id
    or new.created_by is distinct from old.created_by or new.id <> old.id
    or new.workflow_run_id is distinct from old.workflow_run_id
    or new.guest_decision_event_id is distinct from old.guest_decision_event_id) then
    raise exception 'Task identity cannot be changed' using errcode = '42501';
  end if;
  if new.assigned_user_id is not null and (tg_op = 'INSERT' or new.assigned_user_id is distinct from old.assigned_user_id) then
    if (select count(*) from public.organization_staff_permissions where organization_id = new.organization_id
      and user_id = new.assigned_user_id and revoked_at is null and permission in ('people.read', 'followup.read')) <> 2 then
      raise exception 'Assignee lacks access to this organization' using errcode = '42501';
    end if;
  end if;
  new.title := btrim(new.title);
  new.updated_at := clock_timestamp();
  if tg_op = 'INSERT' then
    if new.guest_decision_event_id is null then new.created_by := actor; end if;
    new.created_at := new.updated_at;
    new.revision := 1;
    new.status := 'open';
  else
    new.revision := old.revision + 1;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

create or replace function private.audit_followup_task() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' and new.guest_decision_event_id is not null and private.guest_decision_task_write(new) then
    actor := null;
  elsif actor is null then
    raise exception 'Staff identity required' using errcode = '42501';
  end if;
  insert into public.followup_task_events(organization_id, task_id, actor_user_id, guest_decision_event_id, action, before_state, after_state)
  values(new.organization_id, new.id, actor, new.guest_decision_event_id, case when tg_op = 'INSERT' then 'created' else 'updated' end,
    case when tg_op = 'UPDATE' then jsonb_build_object('title', old.title, 'status', old.status, 'due_on', old.due_on,
      'assigned_user_id', old.assigned_user_id, 'revision', old.revision) else null end,
    jsonb_build_object('title', new.title, 'status', new.status, 'due_on', new.due_on,
      'assigned_user_id', new.assigned_user_id, 'revision', new.revision));
  return new;
end;
$$;

create function private.guest_flow_decision_task(p_org uuid, p_person uuid, p_event_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  task uuid;
  assignee uuid;
begin
  -- A duplicate event cannot create a second task, including concurrent replays.
  perform pg_advisory_xact_lock(hashtextextended(p_event_id::text, 0));
  select id into task from public.followup_tasks
    where organization_id = p_org and person_id = p_person and guest_decision_event_id = p_event_id;
  if task is not null then return task; end if;
  if not exists (select 1 from public.organization_people where id = p_person and organization_id = p_org) then
    raise exception 'Decision Card person unavailable' using errcode = '42501';
  end if;
  task := gen_random_uuid();
  assignee := private.guest_followup_assignee(p_org);
  insert into private.guest_decision_task_writes values(task, txid_current(), p_org, p_person, p_event_id, assignee);
  insert into public.followup_tasks(id, organization_id, person_id, title, assigned_user_id, created_by, guest_decision_event_id)
    values(task, p_org, p_person, 'Follow up on a Decision Card', assignee, null, p_event_id);
  delete from private.guest_decision_task_writes where task_id = task;
  return task;
end;
$$;

create function private.guest_flow_sms_number(p_value text) returns text
language sql immutable set search_path = '' as $$
  select case
    when btrim(p_value) ~ '^\+[- .()0-9]+$' and digits ~ '^[1-9][0-9]{7,14}$' then '+' || digits
    when btrim(p_value) ~ '^[- .()0-9]+$' and digits ~ '^[2-9][0-9]{9}$' then '+1' || digits
    when btrim(p_value) ~ '^[- .()0-9]+$' and digits ~ '^1[2-9][0-9]{9}$' then '+' || digits
  end from (select regexp_replace(p_value, '[^0-9]', '', 'g') as digits) as normalized;
$$;

create function private.enqueue_guest_flow_event(p_org uuid, p_event_id uuid, p_kind text, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  notice_title text;
  notice_href text;
  audience text;
  assignee uuid;
  guest_email text;
  guest_phone text;
begin
  case p_kind
    when 'first-visit' then
      notice_title := 'A first-time guest registered'; notice_href := '#first-time'; audience := 'guest_team';
    when 'second-visit' then
      notice_title := 'A second-time guest checked in'; notice_href := '#second-time'; audience := 'guest_team';
    when 'third-visit' then
      notice_title := 'A third-time guest checked in'; notice_href := '#second-time'; audience := 'guest_team';
    when 'manual-follow-up' then
      notice_title := 'A guest follow-up was requested'; notice_href := '#second-time';
    when 'decision-card' then
      notice_title := 'A Decision Card needs follow-up'; notice_href := '#decision-cards';
    when 'prayer-request' then
      notice_title := 'A prayer request was submitted'; notice_href := '#prayer-requests'; audience := 'prayer';
    else raise exception 'Invalid guest workflow event' using errcode = '22023';
  end case;
  insert into private.guest_delivery_events(id, organization_id, kind, title, href, guest_person_id, gift_reminder)
    values(p_event_id, p_org, p_kind, notice_title, '/staff-guests.html' || notice_href,
      case when p_kind in ('second-visit', 'third-visit', 'manual-follow-up') then (p_payload->>'person_id')::uuid end,
      p_kind = 'second-visit' and coalesce(p_payload->'gift_received', 'false'::jsonb) <> 'true'::jsonb)
    on conflict(id) do nothing;
  if not found then return; end if;

  if audience is not null then
    insert into private.guest_delivery_targets(event_id, recipient_key, channel)
      select p_event_id, recipient_key, 'email' from private.guest_notice_recipients(p_org, audience);
  elsif p_kind = 'decision-card' then
    select assigned_user_id into assignee from public.followup_tasks
      where organization_id = p_org and guest_decision_event_id = p_event_id;
    if assignee is not null then
      insert into private.guest_delivery_targets(event_id, recipient_key, assigned_user_id, channel)
        values (p_event_id, 'assigned-staff', assignee, 'email');
    else
      -- Keep an unassigned card in the guest queue, and let the team know it is there.
      insert into private.guest_delivery_targets(event_id, recipient_key, channel)
        select p_event_id, recipient_key, 'email' from private.guest_notice_recipients(p_org, 'guest_team');
    end if;
  end if;

  if p_kind in ('second-visit', 'third-visit', 'manual-follow-up') then
    guest_email := lower(btrim(p_payload->>'email'));
    guest_phone := private.guest_flow_sms_number(p_payload->>'phone');
    if length(guest_email) <= 254 and guest_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
      insert into private.guest_delivery_targets(event_id, recipient_key, channel, destination)
        values(p_event_id, 'guest', 'email', guest_email);
    end if;
    if p_payload->'communications_consent' = 'true'::jsonb and guest_phone is not null then
      insert into private.guest_delivery_targets(event_id, recipient_key, channel, destination)
        values(p_event_id, 'guest', 'sms', guest_phone);
    end if;
  end if;
end;
$$;

create function private.guest_delivery_staff_identity(p_org uuid, p_kind text, p_recipient text, p_assignee uuid)
returns table (user_id uuid, email text)
language sql stable set search_path = '' as $$
  select roster.user_id, roster.email
  from private.guest_notice_recipients(p_org, case when p_kind = 'prayer-request' then 'prayer' else 'guest_team' end) as roster
  where roster.recipient_key = p_recipient and roster.user_id is not null
  union all
  select actor.id, lower(btrim(actor.email)) from auth.users as actor
    where p_recipient = 'assigned-staff' and actor.id = p_assignee and actor.email_confirmed_at is not null
      and not coalesce(actor.is_anonymous, false)
      and private.guest_tagged_staff(p_org, actor.id)
      and (select count(*) from private.effective_staff_permissions as permission
        where permission.organization_id = p_org and permission.user_id = actor.id
          and permission.permission in ('people.read', 'followup.read')) = 2;
$$;

create function private.guest_flow_notifications(p_org uuid, p_actor uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(notice) order by notice.created_at desc, notice.id), '[]'::jsonb)
  from (
    select distinct event.id, event.kind, event.title, event.href, event.created_at
    from private.guest_delivery_events as event
    join private.guest_delivery_targets as target on target.event_id = event.id and target.recipient_key <> 'guest'
    join lateral private.guest_delivery_staff_identity(event.organization_id, event.kind, target.recipient_key, target.assigned_user_id)
      as staff on staff.user_id = p_actor
    where event.organization_id = p_org and p_actor = (select auth.uid())
    order by event.created_at desc, event.id limit 100
  ) as notice;
$$;

-- The trusted worker receives only one scoped intent per claim. Recipient addresses
-- are neither returned by the dashboard nor accepted from the worker's caller.
create function public.guest_flow_delivery(
  p_action text, p_id uuid default null, p_lease uuid default null, p_data jsonb default '{}'::jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  target private.guest_delivery_targets;
  event private.guest_delivery_events;
  destination_value text;
  outcome_value text;
  result_state text;
  email_ready boolean;
  sms_ready boolean;
  signup_path text;
  guest_email text;
begin
  if p_action = 'claim' then
    email_ready := p_data->'email' = 'true'::jsonb;
    sms_ready := p_data->'sms' = 'true'::jsonb;
    update private.guest_delivery_targets
      set state = 'held', outcome = 'provider_response_unconfirmed', lease_id = null
      where state = 'sending' and due_at <= now()
        and (channel = 'sms' or first_attempt_at <= now() - interval '23 hours' or attempts >= 5);
    update private.guest_delivery_targets set state = 'held', outcome = 'retry_expired'
      where state = 'pending' and first_attempt_at is not null
        and (first_attempt_at <= now() - interval '23 hours' or attempts >= 5);

    select candidate.* into target from private.guest_delivery_targets as candidate
    join private.guest_delivery_events as source on source.id = candidate.event_id
    left join lateral private.guest_delivery_staff_identity(source.organization_id, source.kind,
      candidate.recipient_key, candidate.assigned_user_id) as staff on candidate.recipient_key <> 'guest'
    where candidate.due_at <= now() and candidate.state in ('pending', 'sending')
      and ((candidate.channel = 'email' and email_ready) or (candidate.channel = 'sms' and sms_ready))
      and (candidate.recipient_key = 'guest' or (
        staff.email is not null and (candidate.destination is null or candidate.destination = staff.email)
      ))
    order by candidate.due_at, candidate.id for update of candidate skip locked limit 1;
    if not found then return jsonb_build_object('state', 'empty'); end if;
    select * into event from private.guest_delivery_events where id = target.event_id;
    destination_value := target.destination;
    if destination_value is null then
      select email into destination_value from private.guest_delivery_staff_identity(event.organization_id, event.kind,
        target.recipient_key, target.assigned_user_id);
      if destination_value is null then return jsonb_build_object('state', 'empty'); end if;
    end if;
    if target.recipient_key = 'guest' then
      select destination into guest_email from private.guest_delivery_targets
        where event_id = event.id and recipient_key = 'guest' and channel = 'email';
      if guest_email is not null and event.guest_person_id is not null then
        signup_path := private.guest_flow_signup_path(event.organization_id, event.id, guest_email, event.guest_person_id);
      else
        signup_path := '/guest-dream-track.html';
      end if;
    end if;
    update private.guest_delivery_targets set state = 'sending', destination = destination_value,
      first_attempt_at = coalesce(first_attempt_at, now()), lease_id = gen_random_uuid(),
      due_at = now() + interval '2 minutes', attempts = attempts + 1 where id = target.id returning * into target;
    return jsonb_build_object('state', target.state, 'id', target.id, 'lease', target.lease_id,
      'channel', target.channel, 'destination', target.destination, 'recipient', case when target.recipient_key = 'guest' then 'guest' else 'staff' end,
      'kind', event.kind, 'title', event.title, 'href', event.href, 'gift_reminder', event.gift_reminder,
      'signup_path', signup_path);
  end if;
  if p_action = 'result' then
    select * into target from private.guest_delivery_targets where id = p_id for update;
    if not found or target.state <> 'sending' or p_lease is distinct from target.lease_id then
      return jsonb_build_object('state', 'stale');
    end if;
    result_state := p_data->>'state';
    outcome_value := p_data->>'code';
    if result_state is null or result_state not in ('accepted', 'failed', 'retry', 'held')
      or (result_state = 'accepted' and coalesce(p_data->>'provider_id', '') !~ '^[0-9a-zA-Z-]{1,100}$')
      or (outcome_value is not null and outcome_value !~ '^[a-z0-9_]{1,60}$') then
      raise exception 'Invalid guest delivery result' using errcode = '22023';
    end if;
    if result_state = 'retry' then
      result_state := case when target.attempts < 5 and target.first_attempt_at > now() - interval '23 hours'
        then 'pending' else 'held' end;
    end if;
    update private.guest_delivery_targets set state = result_state, lease_id = null,
      due_at = now() + make_interval(mins => (2 ^ least(attempts, 5))::integer),
      provider_id = case when result_state = 'accepted' then p_data->>'provider_id' end,
      outcome = outcome_value where id = target.id;
    return jsonb_build_object('state', result_state);
  end if;
  raise exception 'Unknown guest delivery action' using errcode = '22023';
end;
$$;

revoke all on function private.guest_decision_task_write(public.followup_tasks),
  private.guest_flow_decision_task(uuid, uuid, uuid), private.guest_flow_sms_number(text),
  private.enqueue_guest_flow_event(uuid, uuid, text, jsonb), private.guest_delivery_staff_identity(uuid, text, text, uuid),
  private.guest_flow_notifications(uuid, uuid), public.guest_flow_delivery(text, uuid, uuid, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.guest_flow_delivery(text, uuid, uuid, jsonb) to service_role;
