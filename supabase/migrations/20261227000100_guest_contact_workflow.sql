-- Attach older Connection Cards to the dashboard without replaying any deliveries.
insert into private.guest_flow_people (organization_id,person_id,email,phone,visit_number)
select p.organization_id,p.id,coalesce(lower(btrim(p.email)),''),coalesce(p.phone,''),i.visit_number
from private.guest_intake_profiles i
join public.organization_people p on (p.organization_id,p.id)=(i.organization_id,i.person_id)
join public.organizations org on org.id=p.organization_id and org.slug='champion-life'
on conflict (organization_id,person_id) do nothing;

insert into private.guest_flow_visits (id,organization_id,person_id,service_date,source,created_at)
select r.id,r.organization_id,r.person_id,(r.submitted_at at time zone 'America/Chicago')::date,'website',r.submitted_at
from private.guest_registrations r
join private.guest_flow_people g using (organization_id,person_id)
where not exists (select 1 from private.guest_flow_visits v
  where (v.organization_id,v.person_id)=(r.organization_id,r.person_id))
order by r.submitted_at,r.id on conflict do nothing;

-- The original first-visit event carried only the staff notice. The visit ledger
-- (or a same-day card registration) provides the missing tenant-scoped person.
create function private.guest_visit_person(p_org uuid,p_event uuid) returns uuid
language sql stable set search_path='' as $$
  select person_id from private.guest_flow_visits where organization_id=p_org and id=p_event
  union
  select person_id from private.guest_registrations where organization_id=p_org and id=p_event
$$;
update private.guest_delivery_events set guest_person_id=private.guest_visit_person(organization_id,id)
where kind='first-visit' and guest_person_id is null;
create index guest_delivery_person_idx on private.guest_delivery_events (organization_id,guest_person_id,created_at desc);

-- Only the trusted worker's accepted result sets this timestamp. Historical
-- attempts have no exact acceptance time. Do not convert those into send times.
alter table private.guest_delivery_targets add column accepted_at timestamptz;
create function private.guest_delivery_accepted() returns trigger
language plpgsql set search_path='' as $$
begin
  new.accepted_at := clock_timestamp();
  return new;
end $$;
create trigger guest_delivery_accepted before update of state on private.guest_delivery_targets
  for each row when (new.state='accepted' and old.state<>'accepted')
  execute function private.guest_delivery_accepted();

-- Use the same CRM tasks and audit trail as the staff workspace. Keep visit
-- provenance distinct from Decision Cards, and protect both task and history.
alter table public.followup_tasks
  add column guest_visit_event_id uuid unique references private.guest_delivery_events(id),
  drop constraint followup_task_creator_source,
  add constraint followup_task_creator_source check (
    num_nonnulls(created_by,guest_decision_event_id,guest_visit_event_id)=1
    and (created_by is not null or workflow_run_id is null)
  );
alter table public.followup_task_events
  add column guest_visit_event_id uuid references private.guest_delivery_events(id),
  drop constraint followup_task_event_actor_source,
  add constraint followup_task_event_actor_source check (
    actor_user_id is not null or
    (action='created' and num_nonnulls(guest_decision_event_id,guest_visit_event_id)=1)
  );
create policy followup_tasks_visit_access on public.followup_tasks as restrictive for all to authenticated
  using (guest_visit_event_id is null or private.guest_team_has_access(organization_id))
  with check (guest_visit_event_id is null or private.guest_team_has_access(organization_id));
create policy followup_task_events_visit_access on public.followup_task_events as restrictive for select to authenticated
  using (guest_visit_event_id is null or private.guest_team_has_access(organization_id));

-- No client has INSERT or UPDATE privileges on the source column. Validate the
-- server-created event, assignee and title before allowing automated creation.
create or replace function private.guard_followup_task() returns trigger
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' and new.guest_visit_event_id is not null then
    if new.title <> 'Follow up with a first-time guest' or new.due_on is not null
      or new.assigned_user_id is distinct from private.guest_followup_assignee(new.organization_id)
      or not exists (
        select 1 from private.guest_delivery_events e where e.id=new.guest_visit_event_id
          and e.organization_id=new.organization_id and e.guest_person_id=new.person_id and e.kind='first-visit'
      ) then
      raise exception 'Guest visit task source unavailable' using errcode = '42501';
    end if;
  elsif tg_op = 'INSERT' and new.guest_decision_event_id is not null then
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
    or new.guest_visit_event_id is distinct from old.guest_visit_event_id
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
    if new.guest_decision_event_id is null and new.guest_visit_event_id is null then new.created_by := actor; end if;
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
  if tg_op = 'INSERT' and (new.guest_visit_event_id is not null or
    (new.guest_decision_event_id is not null and private.guest_decision_task_write(new))) then
    actor := null;
  elsif actor is null then
    raise exception 'Staff identity required' using errcode = '42501';
  end if;
  insert into public.followup_task_events(organization_id, task_id, actor_user_id, guest_decision_event_id, guest_visit_event_id, action, before_state, after_state)
  values(new.organization_id, new.id, actor, new.guest_decision_event_id, new.guest_visit_event_id, case when tg_op = 'INSERT' then 'created' else 'updated' end,
    case when tg_op = 'UPDATE' then jsonb_build_object('title', old.title, 'status', old.status, 'due_on', old.due_on,
      'assigned_user_id', old.assigned_user_id, 'revision', old.revision) else null end,
    jsonb_build_object('title', new.title, 'status', new.status, 'due_on', new.due_on,
      'assigned_user_id', new.assigned_user_id, 'revision', new.revision));
  return new;
end;
$$;

-- Welcome emails invite guests through the existing verified Dream Track flow.
create or replace function private.guest_flow_signup_path(
  p_org uuid, p_event_id uuid, p_email text, p_person uuid
) returns text language plpgsql security definer set search_path = '' as $$
declare
  address text := lower(btrim(p_email));
begin
  if not exists (
    select 1
    from private.guest_delivery_events event
    join public.organizations org on org.id = event.organization_id
    where event.id = p_event_id and org.id = p_org and org.slug = 'champion-life'
      and event.guest_person_id = p_person
      and event.kind in ('first-visit', 'second-visit', 'third-visit', 'manual-follow-up')
  ) then
    raise exception 'Invalid guest invitation' using errcode = '22023';
  end if;

  if address is not null and address <> '' then
    insert into private.guest_dream_track_invites (event_id, organization_id, person_id, recipient_email)
    select p_event_id, p_org, p_person, address
    from public.organization_people
    where organization_id = p_org and id = p_person and lower(btrim(email)) = address
    on conflict (event_id) do nothing;
  end if;

  return '/guest-dream-track.html';
end;
$$;
revoke all on function private.guest_flow_signup_path(uuid, uuid, text, uuid)
  from public, anon, authenticated, service_role;

alter table private.guest_flow_staff_actions
  drop constraint guest_flow_staff_actions_kind_check,
  add constraint guest_flow_staff_actions_kind_check check (kind in ('gift','followup','resend','text','restart'));

create function private.guest_contact_email_ok(p_address text) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(length(p_address)<=254 and p_address ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$',false);
$$;

-- Serialize automated checks and staff actions on the guest. Never reuse an
-- attempted provider key with another destination or message. Explicit resend
-- is the only action that may repeat an accepted welcome email.
create function private.guest_contact_check(p_org uuid,p_person uuid,p_mode text,p_event uuid)
returns void language plpgsql set search_path='' as $$
declare
  guest private.guest_flow_people;
  address text;
  number text;
  welcome boolean;
  new_task boolean;
  staff_notice boolean;
begin
  select * into guest from private.guest_flow_people
    where organization_id=p_org and person_id=p_person and visit_number>0 for update;
  if not found then raise exception 'Guest unavailable' using errcode='42501'; end if;
  select lower(btrim(email)),private.guest_flow_sms_number(phone) into strict address,number
    from public.organization_people where organization_id=p_org and id=p_person;
  if p_mode='text' then
    if number is null or not guest.communications_consent or
       private.guest_flow_sms_number(guest.phone) is distinct from number then
      raise exception 'A valid phone number and text permission are required.' using errcode='22023';
    end if;
    if exists (select 1 from private.guest_delivery_events e join private.guest_delivery_targets t on t.event_id=e.id
      where e.organization_id=p_org and e.guest_person_id=p_person and t.recipient_key='guest'
        and t.channel='sms' and t.destination=number and t.state in ('pending','sending')) then return; end if;
    insert into private.guest_delivery_events(id,organization_id,guest_person_id,kind,title,href)
      values(p_event,p_org,p_person,'manual-follow-up','A guest follow-up was requested','/staff-guests.html#first-time');
    insert into private.guest_delivery_targets(event_id,recipient_key,channel,destination)
      values(p_event,'guest','sms',number);
    return;
  end if;

  welcome := private.guest_contact_email_ok(address);
  if p_mode='resend' and not welcome then
    raise exception 'Add a valid email address first.' using errcode='22023';
  end if;
  if welcome then
    welcome := not exists (
      select 1 from private.guest_delivery_events e join private.guest_delivery_targets t on t.event_id=e.id
      where e.organization_id=p_org and e.guest_person_id=p_person and e.kind='first-visit'
        and t.recipient_key='guest' and t.channel='email'
        and (t.state in ('pending','sending') or (p_mode<>'resend' and
          (t.state='accepted' or (t.state='held' and t.outcome is distinct from 'contact_changed'))))
    );
  end if;
  new_task := not exists (
    select 1 from public.followup_tasks t where t.organization_id=p_org and t.person_id=p_person
      and t.guest_visit_event_id is not null and (p_mode<>'restart' or t.status='open')
  );
  staff_notice := p_mode='restart' or (p_mode='edit' and (new_task or welcome));
  if not welcome and not new_task and not staff_notice then return; end if;

  -- Intake has already inserted the visit event and will route its normal
  -- registration notice. Subsequent contact actions have independent receipts.
  if p_mode<>'visit' then
    insert into private.guest_delivery_events(id,organization_id,guest_person_id,kind,title,href)
      values(p_event,p_org,p_person,'first-visit','A guest needs follow-up',
        case when guest.visit_number=1 then '/staff-guests.html#first-time' else '/staff-guests.html#second-time' end);
  end if;
  if new_task then
    insert into public.followup_tasks(organization_id,person_id,title,assigned_user_id,created_by,guest_visit_event_id)
      values(p_org,p_person,'Follow up with a first-time guest',private.guest_followup_assignee(p_org),null,p_event);
  end if;
  if welcome then
    insert into private.guest_delivery_targets(event_id,recipient_key,channel,destination)
      values(p_event,'guest','email',address);
  end if;
  if staff_notice then
    -- A registration notice still in the queue already covers this contact.
    -- Notify recipients who received the earlier notice once the guest is reachable.
    insert into private.guest_delivery_targets(event_id,recipient_key,channel)
      select p_event,r.recipient_key,'email' from private.guest_notice_recipients(p_org,'guest_team') r
      where not exists (
        select 1 from private.guest_delivery_events e join private.guest_delivery_targets t on t.event_id=e.id
        where e.organization_id=p_org and e.guest_person_id=p_person and e.kind='first-visit'
          and t.recipient_key=r.recipient_key and t.channel='email'
          and (t.state in ('pending','sending') or
            (p_mode<>'restart' and t.state='accepted' and private.guest_visit_person(p_org,e.id) is null))
      );
  end if;
end $$;

-- Both Connection Card and the visit recorder persist the visit before
-- enqueueing its staff-only first-visit event. Add the guest in that transaction.
create function private.guest_visit_welcome() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  person uuid := private.guest_visit_person(new.organization_id,new.id);
begin
  if person is null then raise exception 'Missing first visit'; end if;
  update private.guest_delivery_events set guest_person_id=person where id=new.id;
  perform private.guest_contact_check(new.organization_id,person,'visit',new.id);
  return new;
end $$;
create trigger guest_visit_welcome after insert on private.guest_delivery_events
  for each row when (new.kind='first-visit' and new.guest_person_id is null)
  execute function private.guest_visit_welcome();

-- Withdraw old pending destinations, including queued retries. A provider call
-- already in flight must finish before its address can change. A retry after
-- an ambiguous response needs staff review, not an automatic second send.
create function private.guest_contact_destinations() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  target private.guest_delivery_targets;
begin
  for target in
    select t.* from private.guest_delivery_events e join private.guest_delivery_targets t on t.event_id=e.id
    where e.organization_id=new.organization_id and e.guest_person_id=new.person_id
      and t.recipient_key='guest' and t.state in ('pending','sending')
      and ((t.channel='email' and t.destination is distinct from lower(btrim(new.email)))
        or (t.channel='sms' and (not new.communications_consent or
          t.destination is distinct from private.guest_flow_sms_number(new.phone))))
    order by t.id for update of t
  loop
    if target.state='sending' then
      raise exception 'A message is being sent. Try saving again shortly.' using errcode='55P03';
    end if;
    update private.guest_delivery_targets set state='held',
      outcome=case when target.first_attempt_at is null then 'contact_changed' else 'provider_response_unconfirmed' end
      where id=target.id;
  end loop;
  return new;
end $$;
create trigger guest_contact_destinations after update of email,phone,communications_consent on private.guest_flow_people
  for each row when ((old.email,old.phone,old.communications_consent)
    is distinct from (new.email,new.phone,new.communications_consent))
  execute function private.guest_contact_destinations();

create function private.guest_contact_edited() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update private.guest_flow_people set email=coalesce(lower(btrim(new.email)),''),phone=coalesce(new.phone,''),
    communications_consent=communications_consent and
      coalesce(private.guest_flow_sms_number(phone)=private.guest_flow_sms_number(new.phone),false)
    where organization_id=new.organization_id and person_id=new.id and visit_number>0;
  -- A public intake match is not a signed-in contact edit. Its registration
  -- event still runs through the existing intake and visit checks.
  if found and auth.uid() is not null and not private.guest_intake_writing(new.organization_id,new.id,true) then
    perform private.guest_contact_check(new.organization_id,new.id,'edit',gen_random_uuid());
  end if;
  return new;
end $$;
create trigger guest_contact_edited after update of email,phone on public.organization_people
  for each row when ((old.email,old.phone) is distinct from (new.email,new.phone))
  execute function private.guest_contact_edited();

create function private.guest_contact_action(p_org uuid,p_person uuid,p_action text,p_request uuid default gen_random_uuid())
returns void language plpgsql set search_path='' as $$
begin
  if auth.uid() is null or not coalesce(private.guest_team_has_access(p_org),false) then
    raise exception 'Guest team access required' using errcode='42501';
  end if;
  if p_request is null or (p_action in ('resend','text','restart')) is distinct from true then
    raise exception 'Invalid guest action' using errcode='22023';
  end if;
  -- Lock the canonical contact before its guest row, as the edit trigger does.
  perform 1 from public.organization_people where organization_id=p_org and id=p_person for update;
  if not found then raise exception 'Guest unavailable' using errcode='42501'; end if;
  insert into private.guest_flow_staff_actions(id,organization_id,person_id,actor_user_id,kind)
    values(p_request,p_org,p_person,auth.uid(),p_action) on conflict(id) do nothing;
  if not found then
    if not exists (select 1 from private.guest_flow_staff_actions where id=p_request and organization_id=p_org
      and person_id=p_person and actor_user_id=auth.uid() and kind=p_action) then
      raise exception 'Request ID unavailable' using errcode='22023';
    end if;
    return;
  end if;
  perform private.guest_contact_check(p_org,p_person,p_action,p_request);
end $$;

-- Show team delivery outcomes, never staff addresses or provider credentials.
-- Unassigned roster placeholders are not pending deliveries to real accounts.
create function private.guest_contact_workflow(p_org uuid,p_person uuid)
returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object(
    'can_email',private.guest_contact_email_ok(lower(btrim(p.email))),
    'can_text',g.communications_consent and
      coalesce(private.guest_flow_sms_number(p.phone)=private.guest_flow_sms_number(g.phone),false),
    'task',(select jsonb_build_object('id',t.id,'title',t.title,'status',t.status,
        'assigned_user_id',t.assigned_user_id,'created_at',t.created_at)
      from public.followup_tasks t where t.organization_id=p_org and t.person_id=p_person
        and t.guest_visit_event_id is not null order by t.created_at desc,t.id limit 1),
    'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.created_at desc) from (
      select e.kind,e.title,case when t.recipient_key='guest' then 'guest' else 'staff' end as recipient,
        t.channel,case when t.recipient_key='guest' then t.destination end as destination,
        t.state,e.created_at,t.accepted_at
      from private.guest_delivery_events e join private.guest_delivery_targets t on t.event_id=e.id
      where e.organization_id=p_org and e.guest_person_id=p_person
        and (t.recipient_key='guest' or t.destination is not null or exists (
          select 1 from private.guest_delivery_staff_identity(p_org,e.kind,t.recipient_key,t.assigned_user_id)
        ))
      order by e.created_at desc,t.id limit 100
    ) h),'[]'::jsonb)
  ) from private.guest_flow_people g
  join public.organization_people p on (p.organization_id,p.id)=(g.organization_id,g.person_id)
  where g.organization_id=p_org and g.person_id=p_person
    and g.visit_number>0 and private.guest_team_has_access(p_org)
$$;

revoke all on function private.guest_visit_person(uuid,uuid),private.guest_delivery_accepted(),
  private.guest_contact_email_ok(text),private.guest_contact_check(uuid,uuid,text,uuid),private.guest_visit_welcome(),private.guest_contact_destinations(),
  private.guest_contact_edited(),private.guest_contact_action(uuid,uuid,text,uuid),private.guest_contact_workflow(uuid,uuid)
  from public,anon,authenticated,service_role;
