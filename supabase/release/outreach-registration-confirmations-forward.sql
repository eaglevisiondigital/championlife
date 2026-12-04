-- Additive Minden household receipts. Applying this file queues only future submissions.
-- The registration transaction writes the receipt, and the mail worker claims it separately.
begin;

create table private.outreach_registration_confirmations (
  registration_id uuid primary key references public.outreach_event_registrations(id),
  payload jsonb not null,
  state text not null default 'pending' check (state in ('pending', 'sending', 'accepted', 'failed', 'held')),
  attempts integer not null default 0 check (attempts between 0 and 5),
  first_attempt_at timestamptz,
  available_at timestamptz not null default now(),
  lease uuid,
  provider_id uuid unique,
  updated_at timestamptz not null default now(),
  check ((state = 'sending') = (lease is not null)),
  check ((state = 'accepted') = (provider_id is not null))
);

create index outreach_registration_confirmations_available_idx
  on private.outreach_registration_confirmations (available_at, registration_id)
  where state in ('pending', 'sending');

alter table private.outreach_registration_confirmations enable row level security;
revoke all on private.outreach_registration_confirmations from public, anon, authenticated, service_role;

create function private.outreach_enqueue_registration_confirmation()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into private.outreach_registration_confirmations (registration_id, payload)
  select r.id, jsonb_build_object(
    'version', 1,
    'email', r.email,
    'phone', r.phone,
    'primary_name', btrim(r.first_name) || ' ' || btrim(r.last_name),
    'event_name', coalesce(nullif(btrim(s.event_profile->>'public_name'), ''), c.name),
    'city', concat_ws(', ', c.city, nullif(btrim(c.state_province), '')),
    'event_date', to_char(coalesce((c.event_start at time zone c.timezone)::date, v.event_date), 'YYYY-MM-DD'),
    'host_church', coalesce(h.name, nullif(btrim(c.venue->>'host'), '')),
    'host_pastor', nullif(btrim(c.settings #>> '{registration_receipt,host_pastor}'), ''),
    'host_pastor_email', nullif(btrim(c.settings #>> '{registration_receipt,host_pastor_email}'), ''),
    'local_coordinator', nullif(btrim(c.settings #>> '{registration_receipt,local_coordinator}'), ''),
    'local_coordinator_email', nullif(btrim(c.settings #>> '{registration_receipt,local_coordinator_email}'), ''),
    'reference', r.reference,
    'attendees', (
      select jsonb_agg(btrim(a.first_name) || ' ' || btrim(a.last_name) order by submitted.position)
      from jsonb_array_elements(r.request_snapshot->'attendees') with ordinality as submitted(member, position)
      join public.outreach_event_attendees a
        on a.registration_id = r.id
        and a.campaign_id = r.campaign_id
        and a.client_key = (submitted.member->>'client_key')::uuid
    )
  )
  from public.outreach_event_registrations r
  join public.outreach_campaigns c on c.id = r.campaign_id
  join public.organizations o on o.id = c.organization_id
  join public.outreach_registration_settings s on s.campaign_id = c.id
  left join public.organizations h on h.id = c.host_organization_id
  left join public.outreach_volunteer_settings v on v.campaign_id = c.id
  where r.id = new.subject_id
    and r.campaign_id = new.campaign_id
    and c.code = 'minden_la_2026'
    and o.slug = 'sowgo'
  on conflict (registration_id) do nothing;
  return new;
end;
$$;

revoke all on function private.outreach_enqueue_registration_confirmation()
  from public, anon, authenticated, service_role;

create trigger outreach_registration_confirmation_enqueue
  after insert on public.outreach_campaign_events
  for each row when (new.kind = 'outreach.registration.submitted')
  execute function private.outreach_enqueue_registration_confirmation();

create function private.outreach_registration_confirmation_claim(p_slug text, p_reference text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  current_time_at timestamptz := statement_timestamp();
  delivery private.outreach_registration_confirmations;
begin
  if (p_slug is null) <> (p_reference is null)
    or p_slug !~ '^[a-z0-9][a-z0-9-]{2,79}$'
    or p_reference !~ '^R-[A-F0-9]{16}$' then
    raise exception 'Invalid registration confirmation lookup' using errcode = '22023';
  end if;

  -- Expired leases may have reached the provider. Stop before its idempotency window ends.
  with exhausted as (
    select d.registration_id
    from private.outreach_registration_confirmations d
    join public.outreach_event_registrations r on r.id = d.registration_id
    join public.outreach_registration_settings s on s.campaign_id = r.campaign_id
    where d.state in ('pending', 'sending') and d.available_at <= current_time_at
      and (p_slug is null or (s.public_slug = p_slug and r.reference = p_reference))
      and (d.attempts >= 5 or d.first_attempt_at <= current_time_at - interval '22 hours')
    order by d.available_at, d.registration_id
    limit 20
    for update of d skip locked
  )
  update private.outreach_registration_confirmations d
  set state = 'held', lease = null, updated_at = current_time_at
  from exhausted
  where d.registration_id = exhausted.registration_id;

  with eligible as (
    select d.registration_id
    from private.outreach_registration_confirmations d
    join public.outreach_event_registrations r on r.id = d.registration_id
    join public.outreach_campaigns c on c.id = r.campaign_id
    join public.outreach_registration_settings s on s.campaign_id = r.campaign_id
    where d.state in ('pending', 'sending') and d.available_at <= current_time_at
      and (p_slug is null or (s.public_slug = p_slug and r.reference = p_reference))
      and d.attempts < 5
      and (d.first_attempt_at is null or d.first_attempt_at > current_time_at - interval '22 hours')
      and r.status in ('submitted', 'confirmed', 'checked_in')
      and c.status not in ('draft', 'cancelled')
      and lower(btrim(r.email)) = d.payload->>'email'
      and d.payload->>'event_date' is not null
    order by d.available_at, d.registration_id
    limit 1
    for update of d skip locked
  )
  update private.outreach_registration_confirmations d
  set state = 'sending',
      lease = gen_random_uuid(),
      attempts = d.attempts + 1,
      first_attempt_at = coalesce(d.first_attempt_at, current_time_at),
      available_at = current_time_at + interval '2 minutes',
      updated_at = current_time_at
  from eligible
  where d.registration_id = eligible.registration_id
  returning d.* into delivery;

  if not found then
    return jsonb_build_object('state', 'empty');
  end if;
  return jsonb_build_object(
    'state', 'claimed',
    'registration_id', delivery.registration_id,
    'lease', delivery.lease,
    'key', 'outreach-registration-v1/' || delivery.registration_id,
    'payload', delivery.payload
  );
end;
$$;

create function private.outreach_registration_confirmation_result(
  p_registration_id uuid, p_lease uuid, p_state text, p_provider_id uuid
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  current_time_at timestamptz := statement_timestamp();
  next_state text;
begin
  if p_registration_id is null or p_lease is null or p_state is null
    or p_state not in ('accepted', 'pending', 'failed')
    or (p_state = 'accepted') <> (p_provider_id is not null) then
    raise exception 'Invalid registration confirmation result' using errcode = '22023';
  end if;

  update private.outreach_registration_confirmations d
  set state = case
        when p_state = 'pending'
          and (d.attempts >= 5 or d.first_attempt_at <= current_time_at - interval '22 hours')
        then 'held'
        else p_state
      end,
      available_at = current_time_at + case d.attempts
        when 1 then interval '1 minute'
        when 2 then interval '4 minutes'
        when 3 then interval '16 minutes'
        else interval '1 hour'
      end,
      lease = null,
      provider_id = p_provider_id,
      updated_at = current_time_at
  where d.registration_id = p_registration_id and d.lease = p_lease and d.state = 'sending'
  returning d.state into next_state;

  if not found then
    raise exception 'Stale registration confirmation lease' using errcode = '22023';
  end if;
  return jsonb_build_object('state', next_state);
end;
$$;

create function public.outreach_registration_confirmation_claim(
  p_slug text default null, p_reference text default null
)
returns jsonb language sql security invoker set search_path = ''
as $$
  select private.outreach_registration_confirmation_claim(p_slug, p_reference)
$$;

create function public.outreach_registration_confirmation_result(
  p_registration_id uuid, p_lease uuid, p_state text, p_provider_id uuid default null
)
returns jsonb language sql security invoker set search_path = ''
as $$
  select private.outreach_registration_confirmation_result(p_registration_id, p_lease, p_state, p_provider_id)
$$;

revoke all on function private.outreach_registration_confirmation_claim(text, text),
  public.outreach_registration_confirmation_claim(text, text),
  private.outreach_registration_confirmation_result(uuid, uuid, text, uuid),
  public.outreach_registration_confirmation_result(uuid, uuid, text, uuid)
  from public, anon, authenticated;

grant execute on function private.outreach_registration_confirmation_claim(text, text),
  public.outreach_registration_confirmation_claim(text, text),
  private.outreach_registration_confirmation_result(uuid, uuid, text, uuid),
  public.outreach_registration_confirmation_result(uuid, uuid, text, uuid)
  to service_role;

commit;
