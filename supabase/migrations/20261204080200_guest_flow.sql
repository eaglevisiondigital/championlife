-- Website intake attaches to the same tenant CRM person used throughout Global Propel.
-- Guest-specific data remains behind the Guest Team Access tag.
create table private.guest_flow_people (
  organization_id uuid not null,
  person_id uuid not null,
  email text not null,
  phone text not null,
  communications_consent boolean not null default false,
  gift_received boolean not null default false,
  primary key (organization_id, person_id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

create table private.guest_flow_visits (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  person_id uuid not null,
  service_date date not null,
  source text not null check (source in ('website', 'connect_table', 'service_gift')),
  recorded_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id, person_id, service_date),
  foreign key (organization_id, person_id) references private.guest_flow_people(organization_id, person_id)
);

create table private.guest_flow_decisions (
  organization_id uuid not null,
  id uuid not null,
  person_id uuid not null,
  name text not null,
  email text,
  phone text,
  communications_consent boolean not null default false,
  decision text not null,
  water_baptism_interest text,
  message text,
  task_id uuid not null unique references public.followup_tasks(id),
  created_at timestamptz not null default now(),
  primary key (organization_id, id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

create table private.guest_flow_prayers (
  organization_id uuid not null references public.organizations(id),
  id uuid not null,
  name text not null,
  email text,
  phone text,
  message text not null,
  created_at timestamptz not null default now(),
  primary key (organization_id, id)
);

-- A receipt is an atomic record of intake provenance and makes transport retries safe.
create table private.guest_flow_submissions (
  organization_id uuid not null references public.organizations(id),
  id uuid not null,
  kind text not null check (kind in ('visit', 'decision', 'prayer')),
  payload_hash bytea not null,
  person_id uuid,
  created_at timestamptz not null default now(),
  primary key (organization_id, id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

create table private.guest_flow_staff_actions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  person_id uuid not null,
  actor_user_id uuid not null references auth.users(id),
  kind text not null check (kind in ('gift', 'followup')),
  gift_received boolean,
  created_at timestamptz not null default now(),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

create table private.guest_flow_rate (
  organization_id uuid not null references public.organizations(id),
  network_hash text not null,
  bucket timestamptz not null,
  attempts integer not null,
  primary key (organization_id, network_hash, bucket)
);

-- Only the checked intake transaction can reserve a specific person insertion
-- or the first-visit tag assignment. Ordinary People and tag guards stay in place.
create table private.guest_flow_write_context (
  backend_id integer not null,
  transaction_id bigint not null,
  organization_id uuid not null,
  person_id uuid not null,
  tag_id uuid,
  primary key (backend_id, transaction_id)
);

alter table private.guest_flow_people enable row level security;
alter table private.guest_flow_visits enable row level security;
alter table private.guest_flow_decisions enable row level security;
alter table private.guest_flow_prayers enable row level security;
alter table private.guest_flow_submissions enable row level security;
alter table private.guest_flow_staff_actions enable row level security;
alter table private.guest_flow_rate enable row level security;
alter table private.guest_flow_write_context enable row level security;
revoke all on private.guest_flow_people, private.guest_flow_visits, private.guest_flow_decisions,
  private.guest_flow_prayers, private.guest_flow_submissions, private.guest_flow_staff_actions,
  private.guest_flow_rate, private.guest_flow_write_context from public, anon, authenticated, service_role;

create function private.guest_flow_write_reserved(p_org uuid, p_person uuid, p_tag uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is null and exists (
    select 1 from private.guest_flow_write_context
    where backend_id = pg_backend_pid() and transaction_id = txid_current_if_assigned()
      and organization_id = p_org and person_id = p_person and tag_id is not distinct from p_tag
  )
$$;
revoke all on function private.guest_flow_write_reserved(uuid, uuid, uuid) from public, anon;
grant execute on function private.guest_flow_write_reserved(uuid, uuid, uuid) to authenticated, service_role;

-- Scope automation exceptions to INSERT. Preserve the existing triggers for all
-- ordinary writes and all updates, including identity and portal-rule checks.
drop trigger guard_person_write on public.organization_people;
create trigger guard_person_write before update on public.organization_people
  for each row execute function private.guard_person_write();
create trigger guard_person_insert before insert on public.organization_people
  for each row when (new.user_id is not null or not private.guest_flow_write_reserved(new.organization_id, new.id, null))
  execute function private.guard_person_write();
drop trigger audit_person_write on public.organization_people;
create trigger audit_person_write after update on public.organization_people
  for each row execute function private.audit_person_write();
create trigger audit_person_insert after insert on public.organization_people
  for each row when (not private.guest_flow_write_reserved(new.organization_id, new.id, null))
  execute function private.audit_person_write();

drop trigger guard_organization_person_tags on public.organization_person_tags;
create trigger guard_organization_person_tags before update on public.organization_person_tags
  for each row execute function private.guard_tag_write();
create trigger guard_organization_person_tag_insert before insert on public.organization_person_tags
  for each row when (not private.guest_flow_write_reserved(new.organization_id, new.person_id, new.tag_id))
  execute function private.guard_tag_write();
drop trigger audit_organization_person_tags on public.organization_person_tags;
create trigger audit_organization_person_tags after update on public.organization_person_tags
  for each row execute function private.audit_tag_write();
create trigger audit_organization_person_tag_insert after insert on public.organization_person_tags
  for each row when (not private.guest_flow_write_reserved(new.organization_id, new.person_id, new.tag_id))
  execute function private.audit_tag_write();

create function private.guest_flow_contact(p_org uuid, p_contact jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  person uuid;
  matches integer;
  contact_email text := p_contact->>'email';
  contact_phone text := p_contact->>'phone';
begin
  perform pg_advisory_xact_lock(hashtextextended(
    'guest-flow-contact:' || p_org::text || ':' || coalesce(contact_email, private.member_intake_phone(contact_phone)), 0));
  select count(*), min(id::text)::uuid into matches, person
  from public.organization_people
  where organization_id = p_org and (
    (contact_email is not null and lower(btrim(email)) = contact_email)
    or (contact_email is null and email is null
      and private.member_intake_phone(phone) = private.member_intake_phone(contact_phone))
  );
  if matches > 1 then raise exception 'Contact requires staff reconciliation' using errcode = '23505'; end if;
  if person is null then
    person := gen_random_uuid();
    insert into private.guest_flow_write_context values (pg_backend_pid(), txid_current(), p_org, person, null);
    insert into public.organization_people(id, organization_id, first_name, last_name, email, phone)
    values (person, p_org, p_contact->>'first_name', p_contact->>'last_name', contact_email, contact_phone);
    delete from private.guest_flow_write_context where backend_id = pg_backend_pid() and transaction_id = txid_current();
  end if;
  return person;
end
$$;

create function private.guest_flow_first_tag(p_org uuid, p_person uuid)
returns void language plpgsql set search_path = '' as $$
declare tag uuid;
begin
  select t.id into strict tag
  from public.organization_tags t
  join public.organization_departments d on d.organization_id = t.organization_id and d.id = t.department_id
  where t.organization_id = p_org and lower(t.name) = 'first-time guest' and t.active and d.active
  for share of t, d;
  insert into private.guest_flow_write_context values (pg_backend_pid(), txid_current(), p_org, p_person, tag);
  insert into public.organization_person_tags(organization_id, person_id, tag_id)
  values (p_org, p_person, tag) on conflict (person_id, tag_id) do nothing;
  delete from private.guest_flow_write_context where backend_id = pg_backend_pid() and transaction_id = txid_current();
end
$$;

create function private.guest_flow_visit_classification(p_count bigint)
returns text language sql immutable strict set search_path = '' as $$
  select case p_count when 1 then 'first' when 2 then 'second' else 'third' end
$$;

create function private.guest_flow_delivery_contact(p_guest private.guest_flow_people)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('person_id', person.id, 'name', concat_ws(' ', person.first_name, person.last_name),
    'email', p_guest.email, 'phone', p_guest.phone, 'communications_consent', p_guest.communications_consent,
    'gift_received', p_guest.gift_received)
  from public.organization_people person
  where person.organization_id = p_guest.organization_id and person.id = p_guest.person_id
$$;

-- A person is locked before a visit or gift is recorded. A Connect Table visit
-- and a gift handed out at the same service share one visit and one automation.
create function private.guest_flow_record_visit(p_guest private.guest_flow_people, p_date date, p_source text)
returns text language plpgsql set search_path = '' as $$
declare
  event_id uuid;
  visits bigint;
  classification text;
begin
  insert into private.guest_flow_visits(organization_id, person_id, service_date, source, recorded_by)
  values (p_guest.organization_id, p_guest.person_id, p_date, p_source, auth.uid())
  on conflict (organization_id, person_id, service_date) do nothing returning id into event_id;
  select count(*) into visits from private.guest_flow_visits
  where organization_id = p_guest.organization_id and person_id = p_guest.person_id;
  classification := private.guest_flow_visit_classification(visits);
  if event_id is not null and visits <= 3 then
    if visits = 1 then perform private.guest_flow_first_tag(p_guest.organization_id, p_guest.person_id); end if;
    perform private.enqueue_guest_flow_event(p_guest.organization_id, event_id, classification || '-visit',
      private.guest_flow_delivery_contact(p_guest));
  end if;
  return classification;
end
$$;

create function private.guest_flow_submit(p_kind text, p_request_id uuid, p_payload jsonb, p_network text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  org uuid;
  attempts integer;
  signature bytea;
  previous private.guest_flow_submissions;
  contact jsonb;
  person uuid;
  guest private.guest_flow_people;
  contact_name text := nullif(btrim(p_payload->>'name'), '');
  contact_email text := nullif(lower(btrim(p_payload->>'email')), '');
  contact_phone text := nullif(btrim(p_payload->>'phone'), '');
  consent boolean;
  submission_message text := nullif(btrim(p_payload->>'message'), '');
  decision text := nullif(btrim(p_payload->>'decision'), '');
  baptism text := nullif(lower(btrim(p_payload->>'water_baptism_interest')), '');
  task uuid;
begin
  if (p_kind in ('visit', 'decision', 'prayer')) is distinct from true or p_request_id is null
    or jsonb_typeof(p_payload) is distinct from 'object'
    or (p_network ~ '^[a-f0-9]{64}$') is distinct from true
  then raise exception 'Verified intake required' using errcode = '22023'; end if;
  select id into strict org from public.organizations where slug = 'champion-life';
  signature := sha256(convert_to(p_payload::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('guest-flow-submit:' || p_request_id::text, 0));
  select * into previous from private.guest_flow_submissions where organization_id = org and id = p_request_id;
  if found then
    if previous.kind = p_kind and previous.payload_hash = signature then
      return jsonb_build_object('accepted', true);
    end if;
    return jsonb_build_object('accepted', false, 'reason', 'conflict');
  end if;

  insert into private.guest_flow_rate(organization_id, network_hash, bucket, attempts)
  values (org, p_network, date_trunc('hour', now()), 1)
  on conflict (organization_id, network_hash, bucket) do update
    set attempts = least(121, guest_flow_rate.attempts + 1) returning guest_flow_rate.attempts into attempts;
  if attempts > 120 then return jsonb_build_object('accepted', false, 'reason', 'rate'); end if;

  if exists (select 1 from jsonb_each(p_payload) field where
    (case p_kind
      when 'visit' then field.key not in ('first_name', 'last_name', 'email', 'phone', 'communications_consent')
      when 'decision' then field.key not in ('first_name', 'last_name', 'email', 'phone', 'communications_consent',
        'decision', 'water_baptism_interest', 'message')
      else field.key not in ('name', 'email', 'phone', 'message')
    end)
    or (field.key = 'communications_consent' and jsonb_typeof(field.value) <> 'boolean')
    or (field.key <> 'communications_consent' and jsonb_typeof(field.value) not in ('string', 'null'))
  ) then return jsonb_build_object('accepted', false); end if;

  begin
    if p_kind = 'prayer' then
      if length(contact_name) > 200 or submission_message is null or length(submission_message) > 4000
        or length(contact_email) > 320 or contact_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
        or (contact_phone is not null and (length(contact_phone) > 40
          or private.member_intake_phone(contact_phone) !~ '^([+])?[0-9]{7,15}$'
          or private.member_intake_phone(contact_phone) is null))
      then raise exception 'Enter a valid prayer request' using errcode = '22023'; end if;
      contact_name := coalesce(contact_name, 'Anonymous');
      insert into private.guest_flow_prayers(organization_id, id, name, email, phone, message)
      values (org, p_request_id, contact_name, contact_email, contact_phone, submission_message);
      perform private.enqueue_guest_flow_event(org, p_request_id, 'prayer-request', jsonb_build_object(
        'name', contact_name, 'email', contact_email, 'phone', contact_phone, 'message', submission_message));
    else
      contact := private.member_intake_contact(p_payload, p_kind = 'visit');
      if contact_email is null and contact_phone is null
        or (p_kind = 'visit' and (contact_phone is null or not (p_payload ? 'communications_consent')))
      then raise exception 'Contact details required' using errcode = '22023'; end if;
      consent := coalesce((p_payload->>'communications_consent')::boolean, false);
      if length(contact_email) > 254 or (consent and private.guest_flow_sms_number(contact_phone) is null) then
        raise exception 'Enter valid follow-up contact information' using errcode = '22023';
      end if;
      person := private.guest_flow_contact(org, contact);
      if p_kind = 'visit' then
        insert into private.guest_flow_people(organization_id, person_id, email, phone, communications_consent)
        values (org, person, contact_email, contact_phone, consent)
        on conflict (organization_id, person_id) do update
          set communications_consent = excluded.communications_consent
          where guest_flow_people.email = excluded.email
            and private.member_intake_phone(guest_flow_people.phone) = private.member_intake_phone(excluded.phone)
        returning * into guest;
        if not found then raise exception 'Contact requires staff reconciliation' using errcode = '23505'; end if;
        perform private.guest_flow_record_visit(guest, (now() at time zone 'America/Chicago')::date, 'website');
      else
        if decision is null or length(decision) > 200 or length(submission_message) > 4000
          or not (string_to_array(decision, ', ') <@ array['Salvation', 'Rededication', 'Holy Spirit'])
          or baptism not in ('yes', 'no', 'not sure')
        then raise exception 'Enter a valid decision card' using errcode = '22023'; end if;
        contact_name := concat_ws(' ', contact->>'first_name', contact->>'last_name');
        task := private.guest_flow_decision_task(org, person, p_request_id);
        insert into private.guest_flow_decisions(organization_id, id, person_id, name, email, phone, communications_consent,
          decision, water_baptism_interest, message, task_id)
        values (org, p_request_id, person, contact_name, contact_email, contact_phone, consent, decision,
          baptism, submission_message, task);
        perform private.enqueue_guest_flow_event(org, p_request_id, 'decision-card', jsonb_build_object(
          'person_id', person, 'name', contact_name, 'email', contact_email, 'phone', contact_phone,
          'decision', decision, 'water_baptism_interest', baptism, 'message', submission_message,
          'communications_consent', consent, 'task_id', task));
      end if;
    end if;
    insert into private.guest_flow_submissions(organization_id, id, kind, payload_hash, person_id)
    values (org, p_request_id, p_kind, signature, person);
  exception when invalid_parameter_value or unique_violation then
    return jsonb_build_object('accepted', false);
  end;
  return jsonb_build_object('accepted', true);
end
$$;

create function private.guest_flow_dashboard(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.guest_team_has_access(p_org), false) then
    raise exception 'Guest team access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'guests', coalesce((select jsonb_agg(to_jsonb(g) order by g.last_visit_on desc, g.last_name, g.person_id) from (
      select person.id as person_id, person.first_name, person.last_name, guest.email, guest.phone,
        private.guest_flow_visit_classification(count(*)) as visit_classification,
        guest.gift_received, max(visit.service_date) as last_visit_on
      from private.guest_flow_people guest
      join public.organization_people person on person.organization_id = guest.organization_id and person.id = guest.person_id
      join private.guest_flow_visits visit on visit.organization_id = guest.organization_id and visit.person_id = guest.person_id
      where guest.organization_id = p_org
      group by person.id, guest.organization_id, guest.person_id
    ) g), '[]'::jsonb),
    'decisions', coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at desc, d.id) from (
      select card.id, card.person_id, card.name, card.email, card.phone, card.decision,
        card.water_baptism_interest, card.message, card.created_at,
        task.id as task_id, task.status as task_status, directory.display_name as assigned_to
      from private.guest_flow_decisions card
      join public.followup_tasks task on task.organization_id = card.organization_id and task.id = card.task_id
      left join public.organization_staff_directory directory
        on directory.organization_id = task.organization_id and directory.user_id = task.assigned_user_id
      where card.organization_id = p_org
    ) d), '[]'::jsonb),
    'prayers', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc, r.id) from (
      select id, name, email, phone, message, created_at from private.guest_flow_prayers where organization_id = p_org
    ) r), '[]'::jsonb),
    'notifications', private.guest_flow_notifications(p_org, auth.uid())
  );
end
$$;

create function private.guest_flow_action(p_org uuid, p_person uuid, p_action text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  guest private.guest_flow_people;
  service_date date;
  received boolean;
  action_id uuid;
  prior private.guest_flow_staff_actions;
  destination jsonb;
  classification text;
  payload_date text := p_payload->>'service_date';
begin
  if not coalesce(private.guest_team_has_access(p_org), false) then
    raise exception 'Guest team access required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_payload) is distinct from 'object'
    or (p_action in ('gift', 'visit', 'followup')) is distinct from true
    or exists (select 1 from jsonb_object_keys(p_payload) field where
      case p_action when 'gift' then field not in ('received', 'service_date')
                    when 'visit' then field <> 'service_date' else field <> 'request_id' end)
  then raise exception 'Invalid guest action' using errcode = '22023'; end if;
  select * into guest from private.guest_flow_people where organization_id = p_org and person_id = p_person for update;
  if not found and p_action <> 'followup' then raise exception 'Guest unavailable' using errcode = '42501'; end if;

  if payload_date is not null then
    if payload_date !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Enter a valid service date' using errcode = '22023';
    end if;
    service_date := payload_date::date;
    if service_date > (now() at time zone 'America/Chicago')::date then
      raise exception 'Enter a date on or before today' using errcode = '22023';
    end if;
  end if;

  if p_action = 'visit' then
    if service_date is null then raise exception 'Service date required' using errcode = '22023'; end if;
    classification := private.guest_flow_record_visit(guest, service_date, 'connect_table');
  elsif p_action = 'gift' then
    if jsonb_typeof(p_payload->'received') is distinct from 'boolean' then
      raise exception 'Gift status required' using errcode = '22023';
    end if;
    received := (p_payload->>'received')::boolean;
    if service_date is not null and (not received or extract(isodow from service_date) not in (3, 7)) then
      raise exception 'A service gift requires a Sunday or Wednesday date' using errcode = '22023';
    end if;
    if received is distinct from guest.gift_received then
      update private.guest_flow_people set gift_received = received
        where organization_id = p_org and person_id = p_person returning * into guest;
      insert into private.guest_flow_staff_actions(organization_id, person_id, actor_user_id, kind, gift_received)
      values (p_org, p_person, auth.uid(), 'gift', received);
    end if;
    if service_date is not null then
      classification := private.guest_flow_record_visit(guest, service_date, 'service_gift');
    end if;
  else
    action_id := (p_payload->>'request_id')::uuid;
    if action_id is null then raise exception 'Request ID required' using errcode = '22023'; end if;
    if guest.person_id is not null then
      destination := private.guest_flow_delivery_contact(guest);
    else
      -- A Decision Card can create a CRM guest contact before they check in.
      -- Preserve the card's consent and bind the invite to the current CRM email.
      select jsonb_build_object('person_id', person.id, 'name', card.name,
        'email', card.email, 'phone', card.phone, 'communications_consent', card.communications_consent)
      into destination
      from private.guest_flow_decisions card
      join public.organization_people person on person.organization_id = card.organization_id and person.id = card.person_id
      where card.organization_id = p_org and card.person_id = p_person and card.email = lower(btrim(person.email))
      order by card.created_at desc, card.id limit 1;
      if destination is null then raise exception 'Guest contact email unavailable' using errcode = '22023'; end if;
    end if;
    insert into private.guest_flow_staff_actions(id, organization_id, person_id, actor_user_id, kind)
    values (action_id, p_org, p_person, auth.uid(), 'followup') on conflict (id) do nothing;
    if found then
      perform private.enqueue_guest_flow_event(p_org, action_id, 'manual-follow-up', destination);
    else
      select * into prior from private.guest_flow_staff_actions where id = action_id;
      if prior.organization_id <> p_org or prior.person_id <> p_person
        or prior.actor_user_id <> auth.uid() or prior.kind <> 'followup' then
        raise exception 'Request ID unavailable' using errcode = '22023';
      end if;
    end if;
  end if;
  return jsonb_build_object('saved', true, 'gift_received', guest.gift_received, 'visit_classification', classification);
end
$$;

create function public.guest_flow_submit(p_kind text, p_request_id uuid, p_payload jsonb, p_network text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.guest_flow_submit(p_kind, p_request_id, p_payload, p_network)
$$;

create function public.guest_flow_dashboard(p_org uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.guest_flow_dashboard(p_org)
$$;

create function public.guest_flow_action(p_org uuid, p_person uuid, p_action text, p_payload jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.guest_flow_action(p_org, p_person, p_action, p_payload)
$$;

revoke all on function private.guest_flow_contact(uuid, jsonb), private.guest_flow_first_tag(uuid, uuid),
  private.guest_flow_visit_classification(bigint), private.guest_flow_delivery_contact(private.guest_flow_people),
  private.guest_flow_record_visit(private.guest_flow_people, date, text),
  private.guest_flow_submit(text, uuid, jsonb, text), public.guest_flow_submit(text, uuid, jsonb, text),
  private.guest_flow_dashboard(uuid), public.guest_flow_dashboard(uuid),
  private.guest_flow_action(uuid, uuid, text, jsonb), public.guest_flow_action(uuid, uuid, text, jsonb)
  from public, anon, authenticated, service_role;

grant execute on function private.guest_flow_submit(text, uuid, jsonb, text),
  public.guest_flow_submit(text, uuid, jsonb, text) to service_role;
grant execute on function private.guest_flow_dashboard(uuid), public.guest_flow_dashboard(uuid),
  private.guest_flow_action(uuid, uuid, text, jsonb), public.guest_flow_action(uuid, uuid, text, jsonb) to authenticated;
