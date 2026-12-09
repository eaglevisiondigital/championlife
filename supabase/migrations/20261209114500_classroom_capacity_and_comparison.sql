alter table private.classroom_rooms add column capacity integer check (capacity > 0);

create or replace function private.classroom_save_configuration(p_org uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  key uuid := coalesce(nullif(p_payload->>'id','')::uuid,gen_random_uuid());
  campus uuid := nullif(p_payload->>'campus_id','')::uuid;
  chosen_time_zone text;
  clearance_area text;
  result jsonb;
begin
  case p_action
  when 'save_campus' then
    chosen_time_zone := nullif(btrim(p_payload->>'time_zone'),'');
    if chosen_time_zone is not null and not private.classroom_known_time_zone(chosen_time_zone) then
      raise exception 'Choose a valid campus time zone' using errcode='22023'; end if;
    insert into private.classroom_campuses as c (organization_id,id,name,time_zone,latitude,longitude,radius_miles)
    values(p_org,key,btrim(p_payload->>'name'),coalesce(chosen_time_zone,'UTC'),nullif(p_payload->>'latitude','')::numeric,
      nullif(p_payload->>'longitude','')::numeric,coalesce(nullif(p_payload->>'radius_miles','')::numeric,0.5))
    on conflict (organization_id,id) do update set name=excluded.name,latitude=excluded.latitude,
      longitude=excluded.longitude,radius_miles=excluded.radius_miles,time_zone=coalesce(chosen_time_zone,c.time_zone)
      returning to_jsonb(c) into result;
  when 'save_room' then
    clearance_area := nullif(p_payload->>'background_check_area','');
    insert into private.classroom_rooms as r (organization_id,id,campus_id,name,assignment_only,min_age,max_age,
      min_age_months,max_age_months,min_grade,max_grade,label_logo,requires_background_check,background_check_area,active,capacity)
    values(p_org,key,campus,btrim(p_payload->>'name'),coalesce((p_payload->>'assignment_only')::boolean,false),
      nullif(p_payload->>'min_age','')::integer,nullif(p_payload->>'max_age','')::integer,
      nullif(p_payload->>'min_age_months','')::integer,nullif(p_payload->>'max_age_months','')::integer,
      nullif(p_payload->>'min_grade','')::integer,nullif(p_payload->>'max_grade','')::integer,
      nullif(btrim(p_payload->>'label_logo'),''),coalesce((p_payload->>'requires_background_check')::boolean,false),
      coalesce(clearance_area,'kids'),coalesce((p_payload->>'active')::boolean,true),nullif(p_payload->>'capacity','')::integer)
    on conflict (organization_id,id) do update set name=excluded.name,assignment_only=excluded.assignment_only,
      min_age=excluded.min_age,max_age=excluded.max_age,min_age_months=excluded.min_age_months,
      max_age_months=excluded.max_age_months,min_grade=excluded.min_grade,max_grade=excluded.max_grade,label_logo=excluded.label_logo,
      requires_background_check=excluded.requires_background_check,
      background_check_area=coalesce(clearance_area,r.background_check_area),active=excluded.active,
      capacity=case when p_payload ? 'capacity' then excluded.capacity else r.capacity end
    where r.campus_id=excluded.campus_id returning to_jsonb(r) into result;
  when 'save_station' then
    insert into private.classroom_stations as t(organization_id,id,campus_id,room_id,name,mode)
    values(p_org,key,campus,nullif(p_payload->>'room_id','')::uuid,btrim(p_payload->>'name'),p_payload->>'mode')
    on conflict (organization_id,id) do update set room_id=excluded.room_id,name=excluded.name,mode=excluded.mode
    where t.campus_id=excluded.campus_id returning to_jsonb(t) into result;
  when 'save_session' then
    insert into private.classroom_sessions as s(organization_id,id,campus_id,name,starts_at,ends_at,opens_minutes_before,print_mode,event_key)
    values(p_org,key,campus,btrim(p_payload->>'name'),(p_payload->>'starts_at')::timestamptz,
      (p_payload->>'ends_at')::timestamptz,coalesce(nullif(p_payload->>'opens_minutes_before','')::integer,60),
      coalesce(nullif(p_payload->>'print_mode',''),'parent_choice'),nullif(btrim(p_payload->>'event_key'),''))
    on conflict (organization_id,id) do update set name=excluded.name,starts_at=excluded.starts_at,ends_at=excluded.ends_at,
      opens_minutes_before=excluded.opens_minutes_before,print_mode=excluded.print_mode,event_key=excluded.event_key
    where s.campus_id=excluded.campus_id returning to_jsonb(s) into result;
  else
    raise exception 'Unknown Classroom configuration action' using errcode='22023';
  end case;
  if result is null then raise exception 'A saved room, station or session stays at its original campus' using errcode='23514'; end if;
  return result - 'organization_id';
end
$$;

create or replace function private.classroom_attendance_summary(p_organization uuid,p_station uuid,p_session uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  station private.classroom_stations;
  selected private.classroom_sessions;
  local_day date;
  prior_sunday date;
  campus_zone text;
  actor_role text := private.classroom_staff_role(p_organization,auth.uid());
begin
  if actor_role is null or actor_role not in ('station','admin') then
    raise exception 'Active Classroom station access required' using errcode='42501';
  end if;
  select * into station from private.classroom_stations
    where (organization_id,id)=(p_organization,p_station) and mode='classroom';
  if not found then raise exception 'Use a classroom station' using errcode='42501'; end if;
  select * into selected from private.classroom_sessions
    where (organization_id,campus_id,id)=(p_organization,station.campus_id,p_session);
  if not found then raise exception 'Service unavailable at this campus' using errcode='42501'; end if;
  local_day := private.classroom_campus_local_date(p_organization,station.campus_id,selected.starts_at);

  select time_zone into strict campus_zone from private.classroom_campuses
    where (organization_id,id)=(p_organization,station.campus_id);
  prior_sunday := local_day - extract(isodow from local_day)::integer;

  return (
    with service_rows as (
      select id,name,starts_at from private.classroom_sessions
      where (organization_id,campus_id)=(p_organization,station.campus_id)
        and private.classroom_campus_local_date(p_organization,station.campus_id,starts_at)=local_day
    ), prior_services as (
      select id,starts_at from private.classroom_sessions
      where (organization_id,campus_id)=(p_organization,station.campus_id)
        and starts_at >= (prior_sunday::timestamp at time zone campus_zone)
        and starts_at < ((prior_sunday + 1)::timestamp at time zone campus_zone)
    ), prior_arrivals as (
      select a.session_id from private.classroom_attendance a join prior_services s on s.id=a.session_id
      where a.organization_id=p_organization and a.checked_in_at is not null
    ), prior_slot as (
      select id from prior_services where (starts_at at time zone campus_zone)::time =
        (selected.starts_at at time zone campus_zone)::time
    ), attendance as (
      select a.* from private.classroom_attendance a join service_rows s on s.id=a.session_id
      where a.organization_id=p_organization
    ), arrivals as (
      select a.*, exists(select 1 from private.classroom_audit event
        where (event.organization_id,event.attendance_id,event.event_type)=(p_organization,a.id,'prechecked')) as app_precheck
      from attendance a where checked_in_at is not null
    ), live_rooms as (
      select r.id,r.name,r.capacity,count(a.id) filter(where a.status='checked_in') as checked_in,
        count(a.id) filter(where a.status='checked_out') as picked_up,
        count(a.id) filter(where a.status='prechecked') as expected
      from private.classroom_rooms r left join attendance a on a.room_id=r.id and a.session_id=p_session
      where (r.organization_id,r.campus_id)=(p_organization,station.campus_id) and r.active
      group by r.id,r.name,r.capacity
    )
    select jsonb_build_object(
      'date',local_day,
      'prior_sunday',prior_sunday,
      'prior_service_check_ins',case when exists(select 1 from prior_slot)
        then (select count(*) from prior_arrivals a join prior_slot s on s.id=a.session_id) end,
      'service_check_ins',(select count(*) from arrivals where session_id=p_session),
      'room',(select to_jsonb(r) from live_rooms r where r.id=station.room_id),
      'checked_in',(select count(*) from attendance where session_id=p_session and status='checked_in'),
      'rooms',(select coalesce(jsonb_agg(to_jsonb(r) order by r.name,r.id),'[]') from live_rooms r),
      'report',jsonb_build_object(
        'check_ins',(select count(*) from arrivals),
        'prior_sunday_check_ins',case when exists(select 1 from prior_services)
          then (select count(*) from prior_arrivals) end,
        'families',(select count(distinct household_id) from arrivals),
        'prechecked',(select count(*) from arrivals where app_precheck),
        'services',(select jsonb_agg(jsonb_build_object('name',s.name,'check_ins',
          (select count(*) from arrivals a where a.session_id=s.id)) order by s.starts_at,s.id) from service_rows s),
        'rooms',(select coalesce(jsonb_agg(jsonb_build_object('name',r.name,'check_ins',
          (select count(*) from arrivals a where a.room_id=r.id)) order by r.name,r.id),'[]') from live_rooms r)
      )
    )
  );
end
$$;

