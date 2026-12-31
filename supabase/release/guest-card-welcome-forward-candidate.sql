begin;
set local lock_timeout = '2s';
-- The unique guest event ID already carries the task access policy,
-- immutable source check, transaction reservation and audit attribution.
-- Use the intake registration UUID, never the browser's request ID.
create or replace function private.guest_decision_task_write(p_task public.followup_tasks) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from private.guest_decision_task_writes as reservation
    where reservation.task_id = p_task.id
      and reservation.transaction_id = txid_current()
      and reservation.organization_id = p_task.organization_id
      and reservation.person_id = p_task.person_id
      and reservation.event_id = p_task.guest_decision_event_id
      and reservation.assigned_user_id is not distinct from p_task.assigned_user_id
      and (p_task.title = 'Follow up on a Decision Card' or (
        p_task.title = 'Follow up on a Connection Card' and exists (
          select 1 from private.guest_registrations r
          where (r.organization_id, r.person_id, r.id) =
            (reservation.organization_id, reservation.person_id, reservation.event_id)
        )
      ))
      and p_task.due_on is null and p_task.created_by is null and p_task.workflow_run_id is null
  );
$$;

create or replace function private.guest_card_visit() returns trigger
language plpgsql set search_path = '' as $$
declare
  guest private.guest_flow_people;
  task uuid := gen_random_uuid();
  assignee uuid;
begin
  insert into private.guest_flow_people as g (organization_id, person_id, email, phone)
  select p.organization_id, p.id, coalesce(lower(btrim(p.email)), ''), coalesce(p.phone, '')
  from public.organization_people p join public.organizations o on o.id = p.organization_id
  where p.id = new.person_id and p.organization_id = new.organization_id and o.slug = 'champion-life'
  on conflict (organization_id, person_id) do update set
    email = excluded.email, phone = excluded.phone,
    communications_consent = g.communications_consent and g.phone = excluded.phone
  returning * into strict guest;

  -- This row is created once per request, before the prayer row. Keep the
  -- registration as the source so that private text never enters the task log.
  assignee := private.guest_followup_assignee(new.organization_id);
  insert into private.guest_decision_task_writes
    (task_id, transaction_id, organization_id, person_id, event_id, assigned_user_id)
    values (task, txid_current(), new.organization_id, new.person_id, new.id, assignee);
  insert into public.followup_tasks
    (id, organization_id, person_id, title, assigned_user_id, created_by, guest_decision_event_id)
    values (task, new.organization_id, new.person_id, 'Follow up on a Connection Card', assignee, null, new.id);
  delete from private.guest_decision_task_writes where task_id = task;

  if new.visit_number <= guest.visit_number then return new; end if;
  update private.guest_flow_people set visit_number = new.visit_number
  where organization_id = new.organization_id and person_id = new.person_id;
  insert into private.guest_flow_visits(id, organization_id, person_id, service_date, source, created_at)
  values (new.id, new.organization_id, new.person_id,
    (new.submitted_at at time zone 'America/Chicago')::date, 'website', new.submitted_at)
  on conflict (organization_id, person_id, service_date) do nothing;

  perform private.enqueue_guest_flow_event(new.organization_id, new.id,
    private.guest_flow_visit_classification(new.visit_number) || '-visit',
    private.guest_flow_delivery_contact(guest) - 'communications_consent');
  -- Only welcome the address supplied on this first card. Never infer a
  -- destination from a matched profile or issue a second-visit invitation.
  if new.visit_number = 1 and guest.email = lower(btrim(new.email))
      and length(guest.email) <= 254 and guest.email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    insert into private.guest_delivery_targets(event_id, recipient_key, channel, destination)
      values (new.id, 'guest', 'email', guest.email);
  end if;
  return new;
end
$$;

create or replace function private.guest_flow_action(p_org uuid, p_person uuid, p_action text, p_payload jsonb)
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
  if auth.uid() is null or not coalesce(private.guest_team_has_access(p_org), false) then
    raise exception 'Guest team access required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_payload) is distinct from 'object'
    or (p_action in ('gift', 'visit', 'followup', 'email', 'resend')) is distinct from true
    or exists (select 1 from jsonb_object_keys(p_payload) field where
      case p_action when 'gift' then field not in ('received', 'service_date')
                    when 'email' then field not in ('previous', 'email')
                    when 'resend' then field not in ('request_id', 'email')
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

  if p_action in ('email', 'resend') then
    if not exists (select 1 from private.guest_registrations where organization_id=p_org and person_id=p_person)
      or not coalesce(private.person_permission(p_org,p_person,'people.read'),false) then
      raise exception 'Guest contact unavailable' using errcode='42501';
    end if;
    if coalesce(length(p_payload->>'email'),0) not between 3 and 254
      or p_payload->>'email' !~ '^[^[:space:]@<>,;]+@[^[:space:]@<>,;]+\.[^[:space:]@<>,;]+$' then
      raise exception 'Invalid email' using errcode='22023';
    end if;
    if p_action = 'email' then
      if not coalesce(private.person_permission(p_org,p_person,'people.update'),false) then
        raise exception 'Contact edit unavailable' using errcode='42501';
      end if;
      update public.organization_people set email=lower(p_payload->>'email')
        where organization_id=p_org and id=p_person and user_id is null
          and coalesce(lower(btrim(email)),'')=guest.email and guest.email=p_payload->>'previous';
      if not found then raise exception 'Contact changed or linked' using errcode='22023'; end if;
      update private.guest_flow_people set email=lower(p_payload->>'email')
        where organization_id=p_org and person_id=p_person;
      -- Do not redirect a previously queued email to a new address.
      update private.guest_delivery_targets t set state='held', outcome='contact_changed'
        from private.guest_delivery_events e where e.id=t.event_id and e.organization_id=p_org
          and t.recipient_key='guest' and t.channel='email' and t.state='pending'
          and t.destination<>lower(p_payload->>'email')
          and (e.guest_person_id=p_person or exists (
            select 1 from private.guest_registrations r where r.id=e.id and r.person_id=p_person
              and r.organization_id=p_org) or exists (
            select 1 from private.guest_flow_staff_actions a where a.id=e.id and a.person_id=p_person
              and a.organization_id=p_org));
    else
      action_id := (p_payload->>'request_id')::uuid;
      if action_id is null or guest.email is distinct from p_payload->>'email'
        or not exists (select 1 from public.organization_people where id=p_person and organization_id=p_org
          and lower(btrim(email))=guest.email) then
        raise exception 'Refresh guest before sending' using errcode='22023';
      end if;
      insert into private.guest_flow_staff_actions(id, organization_id, person_id, actor_user_id, kind)
        values (action_id,p_org,p_person,auth.uid(),'followup') on conflict (id) do nothing;
      if found then
        insert into private.guest_delivery_events(id,organization_id,kind,title,href)
          values (action_id,p_org,'first-visit','Welcome email requested','/staff-guests.html#first-time');
        insert into private.guest_delivery_targets(event_id,recipient_key,channel,destination)
          values (action_id,'guest','email',guest.email);
      elsif not exists (select 1 from private.guest_flow_staff_actions a
        join private.guest_delivery_events e on e.id=a.id
        where a.id=action_id and a.actor_user_id=auth.uid() and a.organization_id=p_org
          and a.person_id=p_person and e.kind='first-visit') then
        raise exception 'Request ID unavailable' using errcode='22023';
      end if;
    end if;
  elsif p_action = 'visit' then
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
        or prior.actor_user_id <> auth.uid() or prior.kind <> 'followup' or not exists (select 1 from private.guest_delivery_events where id=action_id and kind='manual-follow-up') then
        raise exception 'Request ID unavailable' using errcode = '22023';
      end if;
    end if;
  end if;
  return jsonb_build_object('saved', true, 'gift_received', guest.gift_received, 'visit_classification', classification);
end
$$;

create or replace function private.guest_flow_dashboard(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.guest_team_has_access(p_org), false) then
    raise exception 'Guest team access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'guests', coalesce((select jsonb_agg(to_jsonb(g) order by g.last_visit_on desc, g.last_name, g.person_id) from (
      select person.id as person_id, person.first_name, person.last_name, guest.email, guest.phone,
        exists (select 1 from private.guest_registrations r where r.organization_id=guest.organization_id
          and r.person_id=guest.person_id) as has_card,
        private.person_permission(p_org,person.id,'people.read') as can_resend,
        person.user_id is null and private.person_permission(p_org,person.id,'people.read')
          and private.person_permission(p_org,person.id,'people.update') as can_edit_email,
        private.guest_flow_visit_classification(guest.visit_number) as visit_classification,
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

commit;
