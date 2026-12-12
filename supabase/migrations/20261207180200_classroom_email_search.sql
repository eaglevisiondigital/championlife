-- Search canonical household records by exact email without returning email addresses.
create or replace function private.classroom_search(p_org uuid,p_session uuid,p_query text) returns jsonb
language sql stable set search_path = '' as $$
  with input as (
    select left(btrim(p_query),321) as value
  ), mode as (
    select value,position('@' in value)>0 and value !~ '[[:space:]]' as by_email from input
  ), terms as (
    select case when by_email then lower(value) else lower(left(value,150)) end as value,
      regexp_replace(left(value,150),'[^0-9]','','g') as digits,
      by_email,
      by_email and length(value)<=320 and value ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' as exact_email
    from mode
  )
  select coalesce(jsonb_agg(private.classroom_household_view(p_org,found.id,p_session,found.checkin_contact_id)
    || case when q.by_email and found.checkin_contact_id is null
      then '{"checkin_contact_id":null,"checkin_contact_name":null,"checkin_contact_phone":null}'::jsonb else '{}'::jsonb end
    order by found.registered desc,found.name,found.id),'[]')
  from terms q
  cross join lateral (
    select h.id,h.name,
      exists(select 1 from private.classroom_session_registered_participants e
        where (e.organization_id,e.session_id,e.household_id)=(p_org,p_session,h.id)) as registered,
      (select p.id from public.household_members m join public.organization_people p
        on (p.organization_id,p.id)=(m.organization_id,m.person_id)
        where (m.organization_id,m.household_id)=(p_org,h.id) and m.active and m.relationship='adult'
          and (case when q.by_email then q.exact_email and not p.is_child
            and not exists (
              select 1 from private.classroom_pickup_people restriction
              join public.household_members participant
                on (participant.organization_id,participant.person_id)=(restriction.organization_id,restriction.participant_id)
              where (restriction.organization_id,restriction.person_id)=(p_org,p.id)
                and participant.household_id=h.id and participant.active and restriction.status='not_authorized'
            )
          else length(q.digits)>=3 and position(q.digits in regexp_replace(p.phone,'[^0-9]','','g'))>0 end)
        order by case when q.by_email then lower(btrim(p.email)) is distinct from q.value end,
          case when q.by_email then m.is_family_manager end desc,
          case when q.by_email then p.last_name end,
          case when q.by_email then p.first_name end,p.id limit 1) as checkin_contact_id
    from public.households h
    where h.organization_id=p_org and h.status='active'
      and exists(select 1 from public.household_members c
        where (c.organization_id,c.household_id)=(p_org,h.id) and c.active)
      and (case when q.by_email then q.exact_email and exists (
        select 1 from public.household_members m join public.organization_people p
          on (p.organization_id,p.id)=(m.organization_id,m.person_id)
        where (m.organization_id,m.household_id)=(p_org,h.id) and m.active and lower(btrim(p.email))=q.value)
      when length(q.value)<2 then length(q.value)=0 and exists (
        select 1 from private.classroom_session_registered_participants e
        where (e.organization_id,e.session_id,e.household_id)=(p_org,p_session,h.id))
      else position(q.value in lower(h.name))>0 or exists (
        select 1 from public.household_members m join public.organization_people p
          on (p.organization_id,p.id)=(m.organization_id,m.person_id)
        where (m.organization_id,m.household_id)=(p_org,h.id) and m.active
          and (position(q.value in lower(concat_ws(' ',p.first_name,p.last_name)))>0
            or (length(q.digits)>=3 and position(q.digits in regexp_replace(p.phone,'[^0-9]','','g'))>0))
      ) end)
    order by registered desc,h.name,h.id limit 50
  ) found
$$;

-- Validate and limit the complete search input before matching.
create or replace function private.classroom_checkin_staff(p_organization uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  org uuid := p_organization;
  actor_role text := private.classroom_report_staff_role(p_organization);
  station private.classroom_stations;
  station_key uuid := nullif(p_payload->>'station_id','')::uuid;
  session_key uuid := nullif(p_payload->>'session_id','')::uuid;
  search_query text := coalesce(p_payload->>'query','');
begin
  if actor_role is null then raise exception 'An active Classroom Check-In grant is required' using errcode='42501'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'Enter a check-in request' using errcode='22023'; end if;
  if actor_role = 'allergy_roster' and (p_action is null or p_action not in
    ('bootstrap','allergy_roster','classroom_roster','set_own_treats')) then
    raise exception 'An active Classroom Check-In grant is required' using errcode = '42501';
  end if;
  if p_action in ('save_campus','save_room','save_station','save_session','register_participant','save_pickup',
    'assign_participant_to_room','revoke_participant_from_room','list_room_assignments') then
    if actor_role<>'admin' then raise exception 'Classroom administrator access is required' using errcode='42501'; end if;
    case p_action
    when 'register_participant' then return private.classroom_register_participant(org,p_payload);
    when 'save_pickup' then return private.classroom_save_pickup(org,p_payload);
    when 'assign_participant_to_room','revoke_participant_from_room','list_room_assignments' then
      return private.classroom_manage_room_assignment(org,p_action,p_payload);
    else return private.classroom_save_configuration(org,p_action,p_payload);
    end case;
  end if;
  if p_action='bootstrap' then
    if station_key is not null then
      select * into station from private.classroom_stations where (organization_id,id)=(org,station_key);
      if not found then raise exception 'This station is unavailable' using errcode='42501'; end if;
    end if;
    return jsonb_build_object('role',actor_role,
      'campuses',(select coalesce(jsonb_agg(to_jsonb(c)-'organization_id' order by c.name,c.id),'[]')
        from private.classroom_campuses c where c.organization_id=org),
      'stations',(select coalesce(jsonb_agg(to_jsonb(t)-'organization_id' order by t.name,t.id),'[]')
        from private.classroom_stations t where t.organization_id=org),
      'rooms',(select coalesce(jsonb_agg(to_jsonb(r)-'organization_id' order by r.name,r.id),'[]')
        from private.classroom_rooms r where r.organization_id=org and (station.campus_id is null or r.campus_id=station.campus_id)),
      'sessions',(select coalesce(jsonb_agg(to_jsonb(s)-'organization_id' order by s.starts_at desc,s.id),'[]')
        from private.classroom_sessions s where s.organization_id=org and (station.campus_id is null or s.campus_id=station.campus_id)));
  end if;
  station := private.classroom_station_session(org,station_key,session_key);
  if p_action in ('allergy_roster','classroom_roster') then
    return private.classroom_report_rows(org,session_key,station.room_id,p_action = 'allergy_roster');
  elsif p_action = 'set_own_treats' then
    return private.classroom_set_own_treats(org,session_key,station.room_id,p_payload);
  end if;
  perform private.classroom_expire(org,session_key);
  case p_action
  when 'search' then return private.classroom_search(org,session_key,search_query);
  when 'create_family' then
    if station.mode<>'volunteer' then raise exception 'Use a volunteer station to create families' using errcode='42501'; end if;
    return private.classroom_create_family(org,session_key,p_payload);
  when 'check_in' then return private.classroom_issue_receipt(org,session_key,station_key,
      (p_payload->>'household_id')::uuid,(p_payload->>'checkin_contact_id')::uuid,p_payload->'participants',false);
  when 'roster' then
    return (select coalesce(jsonb_agg(private.classroom_attendance_view(org,a.id)||jsonb_build_object(
        'pickup_people',private.classroom_pickup_list(org,a.household_id,a.participant_id))
        order by r.name,p.last_name,p.first_name,a.id),'[]')
      from private.classroom_attendance a join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.participant_id)
      join private.classroom_rooms r on (r.organization_id,r.id)=(a.organization_id,a.room_id)
      where (a.organization_id,a.session_id)=(org,session_key) and (station.room_id is null or a.room_id=station.room_id));
  when 'checkout' then return private.classroom_checkout(org,station,session_key,p_payload);
  when 'print_queue','print_claim','print_release','print_ack','arrival_lookup','arrival_complete' then
    return private.classroom_arrival(org,station,session_key,p_action,p_payload);
  else raise exception 'Unknown Classroom station action' using errcode='22023';
  end case;
end
$$;

notify pgrst,'reload schema';
