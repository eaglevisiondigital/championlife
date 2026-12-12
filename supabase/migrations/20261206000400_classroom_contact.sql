-- A contact request creates an inbox item and an email intent together. The email
-- worker only sees the currently verified address and a generic message.
create table private.classroom_household_contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  attendance_id uuid not null,
  household_id uuid not null,
  recipient_person_id uuid not null,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  requested_by uuid not null references auth.users(id),
  request_key uuid not null,
  created_at timestamptz not null default statement_timestamp(),
  unique (organization_id, requested_by, request_key),
  foreign key (organization_id, attendance_id) references private.classroom_attendance (organization_id, id),
  foreign key (organization_id, household_id) references public.households (organization_id, id),
  foreign key (organization_id, recipient_person_id) references public.organization_people (organization_id, id)
);

create table private.classroom_contact_delivery (
  contact_id uuid not null references private.classroom_household_contacts(id) on delete cascade,
  channel text not null check (channel = 'email'),
  status text not null default 'queued' check (status in ('queued', 'accepted', 'failed', 'unavailable')),
  ready_at timestamptz not null default statement_timestamp(),
  lease_id uuid,
  address text,
  provider_id uuid,
  primary key (contact_id, channel)
);

create index classroom_contact_inbox_idx
  on private.classroom_household_contacts (organization_id, recipient_user_id, created_at desc);
create index classroom_contact_recent_idx
  on private.classroom_household_contacts (organization_id, attendance_id, created_at desc);
create index classroom_contact_outbox_idx
  on private.classroom_contact_delivery (ready_at, contact_id) where status = 'queued';

alter table private.classroom_household_contacts enable row level security;
alter table private.classroom_contact_delivery enable row level security;
revoke all on private.classroom_household_contacts, private.classroom_contact_delivery from public, anon, authenticated, service_role;

create function private.classroom_contact_adult(p_org uuid, p_household uuid, p_participant uuid, p_person uuid, p_user uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.household_members participant
    join public.households home
      on (home.organization_id, home.id) = (participant.organization_id, participant.household_id)
    where (participant.organization_id, participant.household_id, participant.person_id) = (p_org, p_household, p_participant)
      and participant.active and home.status = 'active'
      and private.verified_member_person(p_org, p_user) = p_person
      and case when participant.relationship = 'adult' then p_person = p_participant
               else private.classroom_pickup_status(p_org, p_household, p_participant, p_person) = 'household_adult' end
  );
$$;

create function private.classroom_contact_household(
  p_organization uuid, p_station uuid, p_session uuid, p_attendance uuid, p_request uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  station private.classroom_stations%rowtype;
  entry private.classroom_attendance%rowtype;
  receipt private.classroom_receipts%rowtype;
  recipient record;
  existing_contact private.classroom_household_contacts%rowtype;
  request_contact_id uuid;
  participant_relationship text;
  delivery_state text;
begin
  if private.classroom_staff_role(p_organization, actor) is null then
    raise exception 'Check-In station access required' using errcode = '42501';
  end if;
  if p_request is null then
    raise exception 'A contact request ID is required' using errcode = '22023';
  end if;

  station := private.classroom_station_session(p_organization, p_station, p_session);
  select a.* into entry from private.classroom_attendance a
  where (a.organization_id, a.id, a.session_id) = (p_organization, p_attendance, p_session)
    and a.room_id = station.room_id for update;
  if not found or station.mode is distinct from 'classroom' then
    raise exception 'Contact is available from the participant’s room station' using errcode = '42501';
  end if;
  select n.* into existing_contact
  from private.classroom_household_contacts n
  where (n.organization_id, n.requested_by, n.request_key) = (p_organization, actor, p_request);
  if found then
    if existing_contact.attendance_id <> entry.id then
      raise exception 'Contact request ID belongs to a different check-in' using errcode = '22023';
    end if;
    if not private.classroom_contact_adult(p_organization, entry.household_id, entry.participant_id,
      existing_contact.recipient_person_id, existing_contact.recipient_user_id) then
      return jsonb_build_object('notice_created', false, 'email_status', 'unavailable');
    end if;
    request_contact_id := existing_contact.id;
  end if;
  if request_contact_id is null then
    if entry.status is distinct from 'checked_in' then
      raise exception 'Contact is available while the participant is checked in' using errcode = '22023';
    end if;
    select n.id into request_contact_id from private.classroom_household_contacts n
    where (n.organization_id, n.attendance_id) = (p_organization, entry.id)
      and n.created_at > statement_timestamp() - interval '30 seconds'
      and private.classroom_contact_adult(p_organization, entry.household_id, entry.participant_id, n.recipient_person_id, n.recipient_user_id)
    order by n.created_at desc limit 1;
  end if;
  if request_contact_id is null then
    select r.* into strict receipt from private.classroom_receipts r
    where (r.organization_id, r.id) = (p_organization, entry.receipt_id);
    select person.id, person.user_id into recipient
    from public.household_members member
    join public.organization_people person
      on (person.organization_id, person.id) = (member.organization_id, member.person_id)
    where (member.organization_id, member.household_id) = (p_organization, entry.household_id)
      and (person.id = entry.participant_id or member.is_family_manager or person.id = receipt.checkin_contact_id)
      and private.classroom_contact_adult(p_organization, entry.household_id, entry.participant_id, person.id, person.user_id)
    order by person.id is distinct from receipt.checkin_contact_id, person.id limit 1;
    if not found then
      select member.relationship into participant_relationship from public.household_members member
      where (member.organization_id, member.household_id, member.person_id)
        = (p_organization, entry.household_id, entry.participant_id) and member.active;
      if participant_relationship is null or participant_relationship = 'adult' then
        return jsonb_build_object('notice_created', false, 'email_status', 'unavailable');
      end if;
      raise exception 'This household has no verified parent account to contact' using errcode = '22023';
    end if;
    insert into private.classroom_household_contacts as n
      (organization_id, attendance_id, household_id, recipient_person_id, recipient_user_id, requested_by, request_key)
    values (p_organization, entry.id, entry.household_id, recipient.id, recipient.user_id, actor, p_request)
    returning n.id into request_contact_id;
    insert into private.classroom_contact_delivery (contact_id, channel) values (request_contact_id, 'email');
  end if;
  select d.status into strict delivery_state from private.classroom_contact_delivery d
  where d.contact_id = request_contact_id and d.channel = 'email';
  return jsonb_build_object('notice_created', true, 'email_status', delivery_state);
end;
$$;

create function private.classroom_account_notices(p_organization uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(notice) order by notice.created_at desc, notice.id), '[]'::jsonb)
  from (
    select n.id, n.created_at, 'The check-in room is requesting you' as title,
           'Please speak with the check-in team.' as message
    from private.classroom_household_contacts n
    join private.classroom_attendance a on (a.organization_id, a.id) = (n.organization_id, n.attendance_id)
    where n.organization_id = p_organization and n.recipient_user_id = auth.uid()
      and private.classroom_contact_adult(n.organization_id, n.household_id, a.participant_id, n.recipient_person_id, n.recipient_user_id)
    order by n.created_at desc, n.id limit 100
  ) notice;
$$;

create function private.classroom_claim_contact_email()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  delivery private.classroom_contact_delivery%rowtype;
  contact private.classroom_household_contacts%rowtype;
  verified_email text;
begin
  select d.* into delivery from private.classroom_contact_delivery d
  where d.channel = 'email' and d.status = 'queued' and d.ready_at <= statement_timestamp()
  order by d.ready_at, d.contact_id limit 1 for update skip locked;
  if not found then return jsonb_build_object('state', 'empty'); end if;
  select n.* into strict contact from private.classroom_household_contacts n where n.id = delivery.contact_id;
  select nullif(lower(btrim(u.email)), '') into verified_email from auth.users u
  join private.classroom_attendance a on (a.organization_id, a.id) = (contact.organization_id, contact.attendance_id)
  where u.id = contact.recipient_user_id and u.email_confirmed_at is not null
    and a.status = 'checked_in'
    and private.classroom_contact_adult(contact.organization_id, contact.household_id, a.participant_id, contact.recipient_person_id, u.id);
  if verified_email is null or (delivery.address is not null and delivery.address <> verified_email)
     or contact.created_at + interval '15 minutes' <= statement_timestamp() then
    update private.classroom_contact_delivery set status = 'unavailable', lease_id = null, address = null
    where contact_id = delivery.contact_id and channel = 'email';
    return jsonb_build_object('state', 'unavailable');
  end if;
  update private.classroom_contact_delivery set lease_id = gen_random_uuid(), address = verified_email,
    ready_at = statement_timestamp() + interval '60 seconds'
  where contact_id = delivery.contact_id and channel = 'email' returning * into delivery;
  return jsonb_build_object('state', 'leased', 'id', delivery.contact_id, 'lease', delivery.lease_id,
    'organization_id', contact.organization_id, 'email', verified_email);
end;
$$;

create function private.classroom_record_contact_email(p_id uuid, p_lease uuid, p_status text, p_provider_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_status is null or p_status not in ('accepted', 'failed', 'retry')
     or (p_status = 'accepted') is distinct from (p_provider_id is not null) then
    raise exception 'Invalid contact delivery result' using errcode = '22023';
  end if;
  update private.classroom_contact_delivery
  set status = case when p_status = 'retry' then 'queued' else p_status end,
      address = case when p_status = 'retry' then address end,
      lease_id = null, provider_id = p_provider_id
  where contact_id = p_id and channel = 'email' and lease_id = p_lease and status = 'queued';
  return found;
end;
$$;

create function public.classroom_contact_household(
  p_organization uuid, p_station uuid, p_session uuid, p_attendance uuid, p_request uuid
) returns jsonb language sql security invoker set search_path = '' as $$
  select private.classroom_contact_household(p_organization, p_station, p_session, p_attendance, p_request)
$$;

create function public.classroom_account_notices(p_organization uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.classroom_account_notices(p_organization)
$$;

create function public.classroom_claim_contact_email()
returns jsonb language sql security invoker set search_path = '' as $$
  select private.classroom_claim_contact_email()
$$;

create function public.classroom_record_contact_email(p_id uuid, p_lease uuid, p_status text, p_provider_id uuid)
returns boolean language sql security invoker set search_path = '' as $$
  select private.classroom_record_contact_email(p_id, p_lease, p_status, p_provider_id)
$$;

revoke all on function private.classroom_contact_adult(uuid, uuid, uuid, uuid, uuid),
  private.classroom_contact_household(uuid, uuid, uuid, uuid, uuid), public.classroom_contact_household(uuid, uuid, uuid, uuid, uuid),
  private.classroom_account_notices(uuid), public.classroom_account_notices(uuid),
  private.classroom_claim_contact_email(), public.classroom_claim_contact_email(),
  private.classroom_record_contact_email(uuid, uuid, text, uuid), public.classroom_record_contact_email(uuid, uuid, text, uuid)
  from public, anon, authenticated, service_role;

grant execute on function private.classroom_contact_household(uuid, uuid, uuid, uuid, uuid),
  public.classroom_contact_household(uuid, uuid, uuid, uuid, uuid), private.classroom_account_notices(uuid), public.classroom_account_notices(uuid)
  to authenticated;
grant execute on function private.classroom_claim_contact_email(), public.classroom_claim_contact_email(),
  private.classroom_record_contact_email(uuid, uuid, text, uuid), public.classroom_record_contact_email(uuid, uuid, text, uuid)
  to service_role;

notify pgrst, 'reload schema';
