-- Compare arrivals separately from occupancy. A child who leaves and returns
-- counts once in that room for that service. A missing prior slot is unknown.
-- The caller supplies a validated room, or null for the staff board's campus total.
create function private.classroom_service_comparison(p_org uuid,p_session uuid,p_room uuid)
returns jsonb language sql stable set search_path = '' as $$
  with selected as (
    select s.campus_id,s.event_key,c.time_zone,s.starts_at at time zone c.time_zone as local_start
    from private.classroom_sessions s
    join private.classroom_campuses c on (c.organization_id,c.id)=(s.organization_id,s.campus_id)
    where (s.organization_id,s.id)=(p_org,p_session)
  ), slot as (
    select *,local_start::date - extract(isodow from local_start)::integer as prior_sunday
    from selected
  ), previous as (
    select s.id
    from slot t join private.classroom_sessions s on (s.organization_id,s.campus_id)=(p_org,t.campus_id)
    where s.event_key is not distinct from t.event_key
      and s.starts_at >= t.prior_sunday::timestamp at time zone t.time_zone
      and s.starts_at < (t.prior_sunday+1)::timestamp at time zone t.time_zone
      and (s.starts_at at time zone t.time_zone)::time=t.local_start::time
  )
  select jsonb_build_object(
    'prior_sunday',t.prior_sunday,
    'service_check_ins',(select count(distinct a.participant_id)
      from private.classroom_attendance a
      where (a.organization_id,a.session_id)=(p_org,p_session) and a.checked_in_at is not null
        and a.status in ('checked_in','checked_out') and (p_room is null or a.room_id=p_room)),
    'prior_service_check_ins',case when exists(select 1 from previous)
      then (select count(distinct a.participant_id)
        from previous s join private.classroom_attendance a on (a.organization_id,a.session_id)=(p_org,s.id)
        where a.checked_in_at is not null and a.status in ('checked_in','checked_out')
          and (p_room is null or a.room_id=p_room)) end)
  from slot t
$$;
revoke all on function private.classroom_service_comparison(uuid,uuid,uuid) from public,anon,authenticated,service_role;

-- Keep the station, campus and role checks on the staff-only board. The daily
-- report counts a person once per service even if that person checked in again.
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
        and starts_at >= local_day::timestamp at time zone campus_zone
        and starts_at < (local_day + 1)::timestamp at time zone campus_zone
    ), prior_services as (
      select id,starts_at from private.classroom_sessions
      where (organization_id,campus_id)=(p_organization,station.campus_id)
        and starts_at >= (prior_sunday::timestamp at time zone campus_zone)
        and starts_at < ((prior_sunday + 1)::timestamp at time zone campus_zone)
    ), prior_arrivals as (
      select distinct a.session_id,a.participant_id from prior_services s
      join private.classroom_attendance a on (a.organization_id,a.session_id)=(p_organization,s.id)
      where a.checked_in_at is not null and a.status in ('checked_in','checked_out')
    ), attendance as (
      select a.* from private.classroom_attendance a join service_rows s on s.id=a.session_id
      where a.organization_id=p_organization
    ), arrivals as (
      select a.*, exists(select 1 from private.classroom_audit event
        where (event.organization_id,event.attendance_id,event.event_type)=(p_organization,a.id,'prechecked')) as app_precheck
      from attendance a where checked_in_at is not null and status in ('checked_in','checked_out')
    ), occupancy_changes as (
      select room_id, checked_in_at as at_time, 1 as change from arrivals
      union all
      select room_id, checked_out_at, -1 from arrivals where checked_out_at is not null
    ), occupancy as (
      select room_id, sum(sum(change)) over(partition by room_id order by at_time) as present
      from occupancy_changes group by room_id,at_time
    ), flagged as (
      select a.room_id,a.session_id,a.participant_id,a.status
      from arrivals a
      left join private.classroom_person_care c on (c.organization_id,c.person_id)=(a.organization_id,a.participant_id)
      left join private.classroom_participant_profiles p on (p.organization_id,p.person_id)=(a.organization_id,a.participant_id)
      where case when cardinality(c.colors)>0 then 'red'=any(c.colors) else cardinality(p.allergies)>0 end
    ), first_visits as (
      select distinct a.household_id from arrivals a where not exists (
        select 1 from private.classroom_attendance past
        join private.classroom_sessions service on (service.organization_id,service.id)=(past.organization_id,past.session_id)
        where (past.organization_id,past.household_id)=(p_organization,a.household_id)
          and past.checked_in_at is not null and past.status in ('checked_in','checked_out')
          and service.starts_at < local_day::timestamp at time zone campus_zone
      )
    ), live_rooms as (
      select r.id,r.name,r.capacity,
        (select count(distinct f.participant_id) from flagged f where f.room_id=r.id
          and f.session_id=p_session and f.status='checked_in') as allergies,count(a.id) filter(where a.status='checked_in') as checked_in,
        count(distinct a.participant_id) filter(where a.status='checked_out') as picked_up,
        count(a.id) filter(where a.status='prechecked') as expected
      from private.classroom_rooms r left join attendance a on a.room_id=r.id and a.session_id=p_session
      where (r.organization_id,r.campus_id)=(p_organization,station.campus_id) and r.active
      group by r.id,r.name,r.capacity
    ), room_details as (
      select r.id,r.name,to_jsonb(r) || private.classroom_service_comparison(p_organization,p_session,r.id) as details
      from live_rooms r
    )
    select private.classroom_service_comparison(p_organization,p_session,null) || jsonb_build_object(
      'date',local_day,
      'room',(select details from room_details where id=station.room_id),
      'checked_in',(select count(*) from attendance where session_id=p_session and status='checked_in'),
      'rooms',(select coalesce(jsonb_agg(details order by name,id),'[]') from room_details),
      'report',jsonb_build_object(
        'check_ins',(select count(distinct (session_id,participant_id)) from arrivals),
        'prior_sunday_check_ins',case when exists(select 1 from prior_services)
          then (select count(*) from prior_arrivals) end,
        'families',(select count(distinct household_id) from arrivals),
        'first_time_families',(select count(*) from first_visits),
        'prechecked',(select count(distinct (session_id,participant_id)) from arrivals where app_precheck),
        'services',(select jsonb_agg(jsonb_build_object('name',s.name,'check_ins',
          (select count(distinct a.participant_id) from arrivals a where a.session_id=s.id)) order by s.starts_at,s.id) from service_rows s),
        'rooms',(select coalesce(jsonb_agg(jsonb_build_object('name',r.name,
          'capacity',r.capacity,'peak',coalesce((select max(present) from occupancy where room_id=r.id),0),
          'allergies',(select count(distinct participant_id) from flagged where room_id=r.id),'check_ins',
          (select count(distinct (a.session_id,a.participant_id)) from arrivals a where a.room_id=r.id)) order by r.name,r.id),'[]') from live_rooms r)
      )
    )
  );
end
$$;

-- anon has no access to the private schema. Keep this boundary narrow: no
-- client-supplied organization, room, station, staff identity or arbitrary action.
create or replace function public.classroom_kiosk(p_action text,p_key text,p_credential text default null,
  p_labels_collected boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  kiosk private.classroom_kiosks;
  station private.classroom_stations;
  service private.classroom_sessions;
  org uuid;
  slug text;
  room_name text;
  room_capacity integer;
  token text;
  response jsonb;
  receipt jsonb;
  fingerprint bytea;
  credential text := btrim(p_credential);
  invalid_receipt constant jsonb := '{"error":{"code":"22023","message":"Check the security code or ask a volunteer."}}';
begin
  if p_action = 'pair' and p_key ~ '^[0-9]{10}$' then
    select * into kiosk from private.classroom_kiosks
      where code_hash=sha256(convert_to(p_key,'UTF8')) and code_until>clock_timestamp() and failed_attempts<6
      for update;
    if not found then
      -- Limit guesses for each live code. Returning a generic denial commits
      -- the attempt counter, unlike raising an exception.
      update private.classroom_kiosks set failed_attempts=failed_attempts+1
        where code_prefix=left(p_key,4) and code_until>clock_timestamp() and failed_attempts<6;
      return '{"error":{"code":"42501","message":"Ask for a new station code."}}'::jsonb;
    end if;
  elsif p_action in ('status','lookup','complete','sign_out') and length(p_key)=36 then
    select * into kiosk from private.classroom_kiosks where token_hash=sha256(convert_to(p_key,'UTF8')) for update;
  end if;
  org := kiosk.organization_id;
  if org is null then raise exception 'Sign in to this station.' using errcode='42501'; end if;
  if p_action='sign_out' then
    delete from private.classroom_kiosks where (organization_id,station_id)=(org,kiosk.station_id);
    return jsonb_build_object('signed_out',true);
  end if;

  select * into station from private.classroom_stations where (organization_id,id)=(org,kiosk.station_id) for share;
  select * into service from private.classroom_sessions where (organization_id,id)=(org,kiosk.session_id) for share;
  if station.room_id is distinct from kiosk.room_id or station.campus_id<>service.campus_id
    or clock_timestamp() < service.starts_at-make_interval(mins => service.opens_minutes_before)
    or clock_timestamp() >= least(kiosk.expires_at,service.ends_at)
    or private.classroom_staff_role(org,kiosk.issued_by) is null
    or not exists(select 1 from private.classroom_staff_grants
      where (organization_id,user_id)=(org,kiosk.issued_by) and granted_at<=kiosk.issued_at and revoked_at is null for share)
  then raise exception 'Ask a volunteer to reopen this station.' using errcode='42501'; end if;
  select o.slug into slug from public.organizations o where o.id=org;
  if p_action in ('pair','status') then
    response := jsonb_build_object('station_name',station.name,'session_name',service.name,'slug',slug,
      'ends_at',least(kiosk.expires_at,service.ends_at),'mode',case when station.mode='volunteer' then 'family' else 'classroom' end);
    if station.mode='classroom' then
      select r.name,r.capacity into room_name,room_capacity from private.classroom_rooms r
        where (r.organization_id,r.id)=(org,kiosk.room_id) and r.active;
      if not found then raise exception 'This room is closed.' using errcode='42501'; end if;
      perform private.classroom_require_clearance(org,kiosk.room_id,kiosk.issued_by);
      response := response || private.classroom_service_comparison(org,kiosk.session_id,kiosk.room_id)
        || jsonb_build_object('room_name',room_name,'capacity',room_capacity,'checked_in_count',(
          select count(*) from private.classroom_attendance a
          where (a.organization_id,a.session_id,a.room_id)=(org,kiosk.session_id,kiosk.room_id) and a.status='checked_in'));
    end if;
    if p_action='pair' then
      token := gen_random_uuid()::text;
      update private.classroom_kiosks set token_hash=sha256(convert_to(token,'UTF8')),code_hash=null,
        code_prefix=null,failed_attempts=0
        where (organization_id,station_id)=(org,kiosk.station_id) and code_until>clock_timestamp();
      if not found then raise exception 'The station code expired.' using errcode='42501'; end if;
      response := response || jsonb_build_object('token',token);
    end if;
    return response;
  end if;

  if station.mode<>'volunteer' or p_action not in ('lookup','complete') then
    raise exception 'Use the family station.' using errcode='42501';
  end if;
  if credential is null or credential !~* '^([0-9a-f]{8}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$'
    or (kiosk.failed_attempts>=6 and kiosk.last_failure>clock_timestamp()-interval '1 minute') then
    return invalid_receipt;
  end if;
  begin
    receipt := private.classroom_arrival(org,station,kiosk.session_id,'kiosk_lookup',
      jsonb_build_object('credential',credential),kiosk.issued_by);
  exception when insufficient_privilege or check_violation then
    raise exception 'Ask a volunteer to help with this check-in.' using errcode='23514';
  end;
  if receipt is null then
    update private.classroom_kiosks set last_failure=clock_timestamp(),review_hash=null,reviewed_at=null,
      failed_attempts=case when last_failure>clock_timestamp()-interval '1 minute' then failed_attempts+1 else 1 end
      where (organization_id,station_id)=(org,kiosk.station_id);
    return invalid_receipt;
  end if;

  -- Require a recent review of the same batch. A staff edit invalidates it.
  fingerprint := sha256(convert_to(receipt::text,'UTF8'));
  if p_action='lookup' then
    if receipt->>'print_mode'='immediate' and receipt->>'printed_at' is null then
      -- Only the staff desk can review and release a queued label batch.
      return jsonb_build_object('print_mode','immediate','printed_at',null);
    end if;
    update private.classroom_kiosks set review_hash=fingerprint,reviewed_at=clock_timestamp(),
      failed_attempts=0,last_failure=null where (organization_id,station_id)=(org,kiosk.station_id);
    return jsonb_build_object('slug',slug,'print_mode',receipt->'print_mode','printed_at',receipt->'printed_at',
      'scan_token',receipt->'scan_token','created_at',receipt->'created_at',
      'print_enabled',coalesce((select print_enabled from private.classroom_security_tag_settings where organization_id=org),false),
      'participants',(select jsonb_agg(jsonb_build_object('name',item->'name','room_name',item->'room_name',
        'label_logo',item->'label_logo','colors',coalesce(nullif(item->'colors','null'::jsonb),to_jsonb(array_remove(array[
          case when jsonb_array_length(item->'allergies')>0 then 'red' end,
          case when nullif(btrim(item->>'medical_notes'),'') is not null then 'blue' end
        ],null))))) from jsonb_array_elements(receipt->'participants') item where item->>'status'='prechecked'));
  end if;
  if kiosk.review_hash is distinct from fingerprint or kiosk.reviewed_at<clock_timestamp()-interval '2 minutes'
    or p_labels_collected is not true then
    raise exception 'Review the check-in and collect the labels first.' using errcode='23514';
  end if;
  begin
    perform private.classroom_arrival(org,station,kiosk.session_id,'arrival_complete',
      jsonb_build_object('credential',credential,'receipt_id',receipt->'id'),kiosk.issued_by);
  exception when insufficient_privilege then
    raise exception 'Ask a volunteer to help with this check-in.' using errcode='23514';
  end;
  update private.classroom_kiosks set review_hash=null,reviewed_at=null where (organization_id,station_id)=(org,kiosk.station_id);
  return jsonb_build_object('checked_in',true);
end
$$;
revoke all on function public.classroom_kiosk(text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.classroom_kiosk(text,text,text,boolean) to anon;

-- The teacher view selects a date rather than a station. Keep each service
-- separate, and return only the assigned classroom. Never grant the teacher
-- a station token, a campus attendance board or another room's roster.
alter function private.classroom_teacher_resources(text,jsonb) rename to classroom_resource_actions;
revoke all on function private.classroom_resource_actions(text,jsonb) from public,anon,authenticated,service_role;

create function private.classroom_teacher_resources(p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  org uuid := (p_payload->>'organization_id')::uuid;
  room private.classroom_rooms;
  service_day date := (p_payload->>'service_date')::date;
  zone text;
begin
  if p_action is distinct from 'roster_summary' then
    return private.classroom_resource_actions(p_action,p_payload);
  end if;
  select * into room from private.classroom_rooms
    where (organization_id,id)=(org,(p_payload->>'room_id')::uuid) and active;
  if actor is null or room.id is null or
    (private.classroom_staff_role(org,actor) is distinct from 'admin'
      and not private.classroom_teacher_access(org,room.id,actor)) then
    raise exception 'Classroom resources are restricted to assigned staff' using errcode='42501';
  end if;
  select time_zone into strict zone from private.classroom_campuses where (organization_id,id)=(org,room.campus_id);
  return (
    with services as (
      select id,name,starts_at from private.classroom_sessions
      where (organization_id,campus_id)=(org,room.campus_id)
        and starts_at >= service_day::timestamp at time zone zone
        and starts_at < (service_day+1)::timestamp at time zone zone
    ), team as (
      select a.role,concat_ws(' ',p.first_name,p.last_name) as name
      from private.classroom_teacher_assignments a
      join public.organization_people p on (p.organization_id,p.id)=(org,a.person_id)
      where (a.organization_id,a.room_id)=(org,room.id)
    ), arrivals as (
      select a.session_id,a.status,d.display_name
      from services s join private.classroom_attendance a on (a.organization_id,a.session_id)=(org,s.id)
      left join public.organization_staff_directory d on (d.organization_id,d.user_id)=(org,a.checked_in_by)
      where a.room_id=room.id and a.checked_in_at is not null and a.status in ('checked_in','checked_out')
    )
    select jsonb_build_object(
      'capacity',room.capacity,
      'teacher',(select string_agg(name,', ' order by name) from team where role='teacher'),
      'helper',(select string_agg(name,', ' order by name) from team where role='main_helper'),
      'check_in',(select string_agg(distinct display_name,', ' order by display_name) from arrivals),
      'services',(select coalesce(jsonb_agg(jsonb_build_object(
        'name',s.name,'capacity',room.capacity,
        'checked_in',(select count(*) from arrivals where session_id=s.id and status='checked_in')
      ) || private.classroom_service_comparison(org,s.id,room.id) order by s.starts_at,s.id),'[]'::jsonb)
        from services s)
    )
  );
end
$$;
revoke all on function private.classroom_teacher_resources(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.classroom_teacher_resources(text,jsonb) to authenticated;
notify pgrst,'reload schema';
