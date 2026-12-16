-- Shared event and enrollment records use tenant People and Households. Existing
-- Outreach registration records remain in their source, with a read-only classroom projection.
create table private.platform_events (
  organization_id uuid not null references public.organizations(id),
  id uuid not null default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 150),
  starts_at timestamptz not null check (isfinite(starts_at)),
  ends_at timestamptz not null check (isfinite(ends_at)),
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (organization_id,id),
  check (ends_at > starts_at)
);
create index platform_events_schedule on private.platform_events (organization_id,starts_at,id);

create table private.platform_event_registrations (
  organization_id uuid not null,
  event_id uuid not null,
  household_id uuid not null,
  person_id uuid not null,
  status text not null check (status in ('registered','cancelled')),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (organization_id,event_id,household_id,person_id),
  foreign key (organization_id,event_id) references private.platform_events(organization_id,id),
  foreign key (organization_id,household_id) references public.households(organization_id,id),
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id),
  foreign key (household_id,person_id) references public.household_members(household_id,person_id) on delete cascade
);

alter table private.platform_events enable row level security;
alter table private.platform_event_registrations enable row level security;
revoke all on private.platform_events,private.platform_event_registrations from public,anon,authenticated,service_role;

create function private.platform_events_request(p_organization uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  can_manage_events boolean := private.has_staff_permission(p_organization,'events.manage');
  can_manage_registrations boolean := private.has_staff_permission(p_organization,'registrations.manage');
  can_view_registrations boolean := can_manage_registrations or private.has_staff_permission(p_organization,'registrations.view');
  event_record private.platform_events;
  chosen_event uuid;
  chosen_household uuid;
  chosen_person uuid;
  requested_status text;
  search_text text;
begin
  if jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'Enter a platform event request' using errcode='22023'; end if;
  case p_action
  when 'context' then
    return jsonb_build_object('can_manage_events',can_manage_events,'can_view_registrations',can_view_registrations,
      'can_manage_registrations',can_manage_registrations);
  when 'list' then
    if not (can_manage_events or can_view_registrations or private.has_staff_permission(p_organization,'events.view')) then
      raise exception 'Platform event access is required' using errcode='42501'; end if;
    return (select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'starts_at',e.starts_at,
      'ends_at',e.ends_at,'status',e.status) order by e.starts_at desc,e.id),'[]')
      from private.platform_events e where e.organization_id=p_organization);
  when 'save_event' then
    if not can_manage_events then raise exception 'Platform event management is required' using errcode='42501'; end if;
    chosen_event := nullif(p_payload->>'id','')::uuid;
    requested_status := nullif(p_payload->>'status','');
    if chosen_event is null then
      insert into private.platform_events (organization_id,name,starts_at,ends_at,status,created_by,updated_by)
      values(p_organization,btrim(p_payload->>'name'),(p_payload->>'starts_at')::timestamptz,
        (p_payload->>'ends_at')::timestamptz,coalesce(requested_status,'scheduled'),actor,actor)
      returning * into event_record;
    else
      update private.platform_events e set name=btrim(p_payload->>'name'),starts_at=(p_payload->>'starts_at')::timestamptz,
        ends_at=(p_payload->>'ends_at')::timestamptz,status=coalesce(requested_status,e.status),updated_by=actor,
        updated_at=clock_timestamp() where (e.organization_id,e.id)=(p_organization,chosen_event) returning * into event_record;
      if not found then raise exception 'Platform event is unavailable' using errcode='42501'; end if;
    end if;
    return jsonb_build_object('id',event_record.id,'name',event_record.name,'starts_at',event_record.starts_at,
      'ends_at',event_record.ends_at,'status',event_record.status);
  when 'find_people' then
    if not can_manage_registrations then raise exception 'Platform registration management is required' using errcode='42501'; end if;
    search_text := left(btrim(coalesce(p_payload->>'query','')),100);
    if length(search_text)<2 then return '[]'; end if;
    return (select coalesce(jsonb_agg(to_jsonb(candidate) order by candidate.household_name,candidate.person_name,candidate.person_id),'[]') from (
      select p.id as person_id,concat_ws(' ',p.first_name,p.last_name) as person_name,
        h.id as household_id,h.name as household_name,m.relationship
      from public.household_members m
      join public.households h on (h.organization_id,h.id)=(m.organization_id,m.household_id)
      join public.organization_people p on (p.organization_id,p.id)=(m.organization_id,m.person_id)
      where m.organization_id=p_organization and m.active and h.status='active'
        and (position(lower(search_text) in lower(concat_ws(' ',p.first_name,p.last_name)))>0
          or position(lower(search_text) in lower(h.name))>0)
      order by h.name,p.last_name,p.first_name,p.id limit 30
    ) candidate);
  when 'list_registrations' then
    if not can_view_registrations then raise exception 'Platform registration access is required' using errcode='42501'; end if;
    chosen_event := (p_payload->>'event_id')::uuid;
    return (select coalesce(jsonb_agg(jsonb_build_object('event_id',r.event_id,'person_id',p.id,
      'person_name',concat_ws(' ',p.first_name,p.last_name),'household_id',h.id,'household_name',h.name,
      'relationship',m.relationship,'status',r.status) order by h.name,p.last_name,p.first_name,p.id),'[]')
      from private.platform_event_registrations r
      join public.households h on (h.organization_id,h.id)=(r.organization_id,r.household_id)
      join public.organization_people p on (p.organization_id,p.id)=(r.organization_id,r.person_id)
      join public.household_members m on (m.organization_id,m.household_id,m.person_id)=(r.organization_id,r.household_id,r.person_id)
      where (r.organization_id,r.event_id)=(p_organization,chosen_event));
  when 'register_person','cancel_registration' then
    if not can_manage_registrations then raise exception 'Platform registration management is required' using errcode='42501'; end if;
    chosen_event := (p_payload->>'event_id')::uuid;
    chosen_household := (p_payload->>'household_id')::uuid;
    chosen_person := (p_payload->>'person_id')::uuid;
    select * into event_record from private.platform_events e
      where (e.organization_id,e.id)=(p_organization,chosen_event) for share;
    if not found then raise exception 'Platform event is unavailable' using errcode='42501'; end if;
    if p_action='register_person' then
      if event_record.status<>'scheduled' then
        raise exception 'Only scheduled events accept new registrations' using errcode='23514'; end if;
      perform 1 from public.households h join public.household_members m
        on (m.organization_id,m.household_id)=(h.organization_id,h.id)
      where (m.organization_id,m.household_id,m.person_id)=(p_organization,chosen_household,chosen_person)
        and h.status='active' and m.active for share of h,m;
      if not found then raise exception 'Choose an active person from this household' using errcode='42501'; end if;
      insert into private.platform_event_registrations as r (organization_id,event_id,household_id,person_id,status,updated_by)
      values(p_organization,chosen_event,chosen_household,chosen_person,'registered',actor)
      on conflict on constraint platform_event_registrations_pkey do update
      set status=excluded.status,updated_by=excluded.updated_by,updated_at=clock_timestamp()
      where r.status<>'registered';
      requested_status := 'registered';
    else
      update private.platform_event_registrations r set status='cancelled',updated_by=actor,updated_at=clock_timestamp()
      where (r.organization_id,r.event_id,r.household_id,r.person_id)=(p_organization,chosen_event,chosen_household,chosen_person)
        and r.status<>'cancelled';
      if not found and not exists(select 1 from private.platform_event_registrations r
        where (r.organization_id,r.event_id,r.household_id,r.person_id)=(p_organization,chosen_event,chosen_household,chosen_person))
      then raise exception 'Platform registration is unavailable' using errcode='42501'; end if;
      requested_status := 'cancelled';
    end if;
    return jsonb_build_object('event_id',chosen_event,'household_id',chosen_household,'person_id',chosen_person,'status',requested_status);
  else raise exception 'Unknown platform event action' using errcode='22023';
  end case;
end
$$;

create view private.classroom_event_sources with (security_invoker=true) as
  select e.organization_id,e.id,'platform:'||e.id::text as key,e.name,e.starts_at,e.ends_at,'platform'::text as source
  from private.platform_events e where e.status in ('scheduled','completed')
  union all
  select c.organization_id,c.id,'outreach:'||c.id::text,c.name,c.event_start,c.event_end,'outreach'::text
  from public.outreach_campaigns c where c.status in ('approved','preparing','registration_open','ready','completed');

create view private.classroom_session_registered_participants with (security_invoker=true) as
  select m.organization_id,m.session_id,m.household_id,m.participant_id
  from private.classroom_event_registrations m
  join private.classroom_sessions s on (s.organization_id,s.id)=(m.organization_id,m.session_id)
  join public.households h on (h.organization_id,h.id)=(m.organization_id,m.household_id)
  join public.household_members member on (member.organization_id,member.household_id,member.person_id)=
    (m.organization_id,m.household_id,m.participant_id)
  where s.event_key is not null and s.event_key !~ '^(platform|outreach):'
    and h.status='active' and member.active
  union all
  select s.organization_id,s.id,r.household_id,r.person_id
  from private.classroom_sessions s
  join private.platform_events e on e.organization_id=s.organization_id and s.event_key='platform:'||e.id::text
    and e.status in ('scheduled','completed')
  join private.platform_event_registrations r on (r.organization_id,r.event_id)=(e.organization_id,e.id)
  join public.households h on (h.organization_id,h.id)=(r.organization_id,r.household_id)
  join public.household_members member on (member.organization_id,member.household_id,member.person_id)=
    (r.organization_id,r.household_id,r.person_id)
  where r.status='registered' and h.status='active' and member.active
  union all
  select s.organization_id,s.id,r.household_id,registrant.person_id
  from private.classroom_sessions s
  join public.outreach_campaigns c on c.organization_id=s.organization_id and s.event_key='outreach:'||c.id::text
    and c.status in ('approved','preparing','registration_open','ready','completed')
  join public.outreach_event_registrations r on (r.organization_id,r.campaign_id)=(c.organization_id,c.id)
  join public.outreach_event_attendees a on (a.campaign_id,a.registration_id)=(r.campaign_id,r.id)
  join public.outreach_campaign_registrants registrant
    on (registrant.organization_id,registrant.campaign_id,registrant.id)=(r.organization_id,r.campaign_id,a.registrant_id)
  join public.households h on (h.organization_id,h.id)=(r.organization_id,r.household_id)
  join public.household_members member on (member.organization_id,member.household_id,member.person_id)=
    (r.organization_id,r.household_id,registrant.person_id)
  where r.status in ('submitted','confirmed','checked_in') and a.active and a.attending
    and h.status='active' and member.active;

revoke all on private.classroom_event_sources,private.classroom_session_registered_participants from public,anon,authenticated,service_role;

create function private.classroom_event_catalog(p_organization uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if private.classroom_staff_role(p_organization,auth.uid()) is distinct from 'admin' then
    raise exception 'Classroom administrator access is required' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(e)-'organization_id' order by e.starts_at desc nulls last,e.name,e.id),'[]')
    from private.classroom_event_sources e where e.organization_id=p_organization);
end
$$;

create function private.classroom_validate_session_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' then
    if (new.organization_id,new.event_key) is not distinct from (old.organization_id,old.event_key) then return new; end if;
  end if;
  if new.event_key ~ '^(platform|outreach):' and not exists (
    select 1 from private.classroom_event_sources e where (e.organization_id,e.key)=(new.organization_id,new.event_key)
  ) then raise exception 'Choose an available event in this organization' using errcode='23514'; end if;
  return new;
end
$$;

create trigger classroom_validate_session_event before insert or update of event_key,organization_id on private.classroom_sessions
  for each row execute function private.classroom_validate_session_event();

create function public.platform_events(p_organization uuid,p_action text,p_payload jsonb default '{}') returns jsonb
language sql security invoker set search_path = '' as $$ select private.platform_events_request(p_organization,p_action,p_payload) $$;
create function public.classroom_checkin_event_catalog(p_organization uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.classroom_event_catalog(p_organization) $$;

revoke all on function private.platform_events_request(uuid,text,jsonb),private.classroom_event_catalog(uuid),
  private.classroom_validate_session_event(),public.platform_events(uuid,text,jsonb),public.classroom_checkin_event_catalog(uuid)
  from public,anon,authenticated,service_role;
grant execute on function private.platform_events_request(uuid,text,jsonb),private.classroom_event_catalog(uuid),
  public.platform_events(uuid,text,jsonb),public.classroom_checkin_event_catalog(uuid) to authenticated;

-- Both blank registration search and per-child one-tap use the live source projection.
create or replace function private.classroom_household_view(p_org uuid,p_household uuid,p_session uuid,p_contact uuid default null)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('household_id',h.id,'household_name',h.name,'checkin_contact_id',g.id,
    'checkin_contact_name',concat_ws(' ',g.first_name,g.last_name),'checkin_contact_phone',g.phone,
    'guardians',(
      select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',concat_ws(' ',p.first_name,p.last_name),'phone',p.phone)
        order by p.last_name,p.first_name,p.id),'[]')
      from public.household_members a join public.organization_people p
        on (p.organization_id,p.id)=(a.organization_id,a.person_id)
      where (a.organization_id,a.household_id)=(p_org,h.id) and a.active and a.relationship='adult'
    ),'participants',(
      select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',concat_ws(' ',c.first_name,c.last_name),
        'relationship',m.relationship,
        'age',coalesce(extract(year from age(coalesce(campus.local_date,current_date),d.birth_date))::integer,d.age),
        'grade',d.grade,'allergies',coalesce(k.allergies,'{}'::text[]),'emergency_note',k.emergency_note,
        'medical_notes',k.medical_notes,'own_treats',coalesce(k.own_treats,false),'allergy_confirmed_at',k.allergy_confirmed_at,
        'registered',exists(select 1 from private.classroom_session_registered_participants e where
          (e.organization_id,e.session_id,e.household_id,e.participant_id)=(p_org,p_session,h.id,c.id)),
        'pickup_people',private.classroom_pickup_list(p_org,h.id,c.id),
        'eligible_room_ids',coalesce((select jsonb_agg(r.id order by r.name,r.id) from private.classroom_rooms r
          where (r.organization_id,r.campus_id)=(p_org,s.campus_id)
            and private.classroom_eligible(p_org,r.id,c.id,campus.local_date,h.id)),'[]')
      ) order by c.last_name,c.first_name,c.id),'[]')
      from public.household_members m join public.organization_people c
        on (c.organization_id,c.id)=(m.organization_id,m.person_id)
      left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(c.organization_id,c.id)
      left join private.classroom_participant_profiles k on (k.organization_id,k.person_id)=(c.organization_id,c.id)
      where (m.organization_id,m.household_id)=(p_org,h.id) and m.active
    ))
  from public.households h
  left join private.classroom_sessions s on (s.organization_id,s.id)=(p_org,p_session)
  cross join lateral (select private.classroom_campus_local_date(p_org,s.campus_id,s.starts_at) as local_date) campus
  left join lateral (
    select p.* from public.household_members m join public.organization_people p
      on (p.organization_id,p.id)=(m.organization_id,m.person_id)
    where (m.organization_id,m.household_id)=(p_org,h.id) and m.active and m.relationship='adult'
    order by (p.id is distinct from p_contact),m.is_family_manager desc,p.last_name,p.first_name,p.id
    limit 1
  ) g on true
  where (h.organization_id,h.id)=(p_org,p_household) and h.status='active'
$$;

create or replace function private.classroom_search(p_org uuid,p_session uuid,p_query text) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(private.classroom_household_view(p_org,found.id,p_session,found.checkin_contact_id)
    order by found.registered desc,found.name,found.id),'[]')
  from (
    select h.id,h.name,
      exists(select 1 from private.classroom_session_registered_participants e
        where (e.organization_id,e.session_id,e.household_id)=(p_org,p_session,h.id)) as registered,
      (select p.id from public.household_members m join public.organization_people p
        on (p.organization_id,p.id)=(m.organization_id,m.person_id)
        where (m.organization_id,m.household_id)=(p_org,h.id) and m.active and m.relationship='adult'
          and length(regexp_replace(p_query,'[^0-9]','','g')) >= 3
          and position(regexp_replace(p_query,'[^0-9]','','g') in regexp_replace(p.phone,'[^0-9]','','g')) > 0
        order by p.id limit 1) as checkin_contact_id
    from public.households h
    where h.organization_id=p_org and h.status='active'
      and exists(select 1 from public.household_members c
        where (c.organization_id,c.household_id)=(p_org,h.id) and c.active)
      and (case when length(p_query) < 2 then length(p_query)=0 and exists (
        select 1 from private.classroom_session_registered_participants e
        where (e.organization_id,e.session_id,e.household_id)=(p_org,p_session,h.id))
      else position(lower(p_query) in lower(h.name)) > 0 or exists (
        select 1 from public.household_members m join public.organization_people p
          on (p.organization_id,p.id)=(m.organization_id,m.person_id)
        where (m.organization_id,m.household_id)=(p_org,h.id) and m.active
          and (position(lower(p_query) in lower(concat_ws(' ',p.first_name,p.last_name))) > 0
            or (length(regexp_replace(p_query,'[^0-9]','','g')) >= 3
              and position(regexp_replace(p_query,'[^0-9]','','g') in regexp_replace(p.phone,'[^0-9]','','g')) > 0))
      ) end)
    order by registered desc,h.name,h.id limit 50
  ) found
$$;

create or replace function private.classroom_register_participant(p_org uuid,p_payload jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  session uuid := (p_payload->>'session_id')::uuid;
  household uuid := (p_payload->>'household_id')::uuid;
  child uuid := (p_payload->>'participant_id')::uuid;
  source_key text;
begin
  select s.event_key into source_key from private.classroom_sessions s where (s.organization_id,s.id)=(p_org,session) for share;
  if source_key ~ '^(platform|outreach):' then
    raise exception 'Use the source event registration or station walk-up check-in' using errcode='22023';
  end if;
  if source_key is null
    or not exists(select 1 from public.household_members m join public.households h
      on (h.organization_id,h.id)=(m.organization_id,m.household_id)
      where (m.organization_id,m.household_id,m.person_id)=(p_org,household,child)
        and m.active and h.status='active')
  then raise exception 'Select an event session and an active participant in this household' using errcode='22023'; end if;
  insert into private.classroom_event_registrations(organization_id,session_id,household_id,participant_id)
    values(p_org,session,household,child) on conflict do nothing;
  return jsonb_build_object('registered',true,'session_id',session,'household_id',household,'participant_id',child);
end
$$;

notify pgrst,'reload schema';
