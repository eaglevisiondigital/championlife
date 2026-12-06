-- Queue owner-approved emails inside the intake transactions. The existing
-- guest delivery worker still leases, sends and records every queued message.
alter table private.guest_delivery_events
  drop constraint guest_delivery_events_kind_check,
  add column email_source_id uuid,
  add column email_first_name text,
  add constraint guest_delivery_events_kind_check check (
    kind in ('first-visit', 'second-visit', 'third-visit', 'manual-follow-up', 'decision-card', 'prayer-request')
    or kind in ('first-visit-email', 'second-visit-email', 'partner-welcome')
  ),
  add constraint guest_delivery_email_source_check check (
    (kind in ('first-visit-email', 'second-visit-email', 'partner-welcome')) = (email_source_id is not null)
  );

create unique index guest_delivery_email_source_idx
  on private.guest_delivery_events (organization_id, kind, email_source_id)
  where email_source_id is not null;

create function private.enqueue_guest_partner_email(
  p_org uuid, p_kind text, p_source_id uuid, p_destination text, p_first_name text
) returns void language plpgsql set search_path = '' as $$
declare
  event_id uuid;
  destination text := lower(btrim(p_destination));
begin
  if destination is null or length(destination) > 254
    or destination !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    return;
  end if;

  insert into private.guest_delivery_events
    (id, organization_id, kind, title, href, email_source_id, email_first_name)
  values (gen_random_uuid(), p_org, p_kind, p_kind, '', p_source_id, nullif(btrim(p_first_name), ''))
  on conflict (organization_id, kind, email_source_id) where email_source_id is not null do nothing
  returning id into event_id;
  if found then
    insert into private.guest_delivery_targets (event_id, recipient_key, channel, destination)
      values (event_id, 'guest', 'email', destination);
  end if;
end;
$$;

create function private.enqueue_connection_card_email() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  destination text;
  first_name text;
begin
  -- A second submission for an already-recorded stage is not a new visit.
  -- This also covers stages recorded before the email feature was added.
  if exists (
    select 1 from private.guest_registrations registration
    where registration.organization_id = new.organization_id
      and registration.person_id = new.person_id
      and registration.visit_number = new.visit_number
      and registration.id <> new.id
  ) then
    return new;
  end if;

  select person.email, person.first_name into destination, first_name
  from public.organization_people person
  where person.organization_id = new.organization_id and person.id = new.person_id;

  perform private.enqueue_guest_partner_email(new.organization_id,
    case new.visit_number when 1 then 'first-visit-email' else 'second-visit-email' end,
    new.person_id, destination, first_name);
  return new;
end;
$$;

revoke all on function private.enqueue_guest_partner_email(uuid, text, uuid, text, text),
  private.enqueue_connection_card_email() from public, anon, authenticated, service_role;

create trigger enqueue_connection_card_email
  after insert on private.guest_registrations
  for each row when (
    new.visit_number in (1, 2) and new.requested_visit = new.visit_number and new.identity_resolution <> 'review'
  )
  execute function private.enqueue_connection_card_email();

-- The gateway saves one intake per request key. An identical replay never
-- inserts again, so the delivery intent is committed with the original signup.
create function private.enqueue_sowgo_partner_welcome() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.enqueue_guest_partner_email(
    new.organization_id, 'partner-welcome', new.id,
    new.email_normalized, new.raw_submission->>'first-name'
  );
  return new;
end;
$$;

revoke all on function private.enqueue_sowgo_partner_welcome()
  from public, anon, authenticated, service_role;

create trigger enqueue_sowgo_partner_welcome
  after insert on public.outreach_partner_intakes
  for each row
  when (new.source_site = 'sowgo' and new.commitment_frequency = 'Monthly')
  execute function private.enqueue_sowgo_partner_welcome();

-- Supply the frozen merge field for these three emails only.
create or replace function public.guest_flow_delivery(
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
      -- Older workers cannot render the new messages during a rolling deployment.
      and (source.email_source_id is null or p_data->'pastor_emails' = 'true'::jsonb)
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
      'signup_path', signup_path) ||
      case when event.email_source_id is not null
        then jsonb_build_object('first_name', event.email_first_name)
        else '{}'::jsonb end;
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
