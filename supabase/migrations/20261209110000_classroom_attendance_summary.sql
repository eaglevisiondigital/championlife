create function private.classroom_attendance_summary(p_organization uuid,p_station uuid,p_session uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  station private.classroom_stations;
  selected private.classroom_sessions;
  local_day date;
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

  return (
    with service_rows as (
      select id,name,starts_at from private.classroom_sessions
      where (organization_id,campus_id)=(p_organization,station.campus_id)
        and private.classroom_campus_local_date(p_organization,station.campus_id,starts_at)=local_day
    ), attendance as (
      select a.* from private.classroom_attendance a join service_rows s on s.id=a.session_id
      where a.organization_id=p_organization
    ), arrivals as (
      select a.*, exists(select 1 from private.classroom_audit event
        where (event.organization_id,event.attendance_id,event.event_type)=(p_organization,a.id,'prechecked')) as app_precheck
      from attendance a where checked_in_at is not null
    ), live_rooms as (
      select r.id,r.name,count(a.id) filter(where a.status='checked_in') as checked_in,
        count(a.id) filter(where a.status='checked_out') as picked_up,
        count(a.id) filter(where a.status='prechecked') as expected
      from private.classroom_rooms r left join attendance a on a.room_id=r.id and a.session_id=p_session
      where (r.organization_id,r.campus_id)=(p_organization,station.campus_id) and r.active
      group by r.id,r.name
    )
    select jsonb_build_object(
      'date',local_day,
      'room',(select to_jsonb(r) from live_rooms r where r.id=station.room_id),
      'checked_in',(select count(*) from attendance where session_id=p_session and status='checked_in'),
      'rooms',(select coalesce(jsonb_agg(to_jsonb(r) order by r.name,r.id),'[]') from live_rooms r),
      'report',jsonb_build_object(
        'check_ins',(select count(*) from arrivals),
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

create function public.classroom_attendance_summary(p_organization uuid,p_station uuid,p_session uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.classroom_attendance_summary(p_organization,p_station,p_session)
$$;

revoke all on function private.classroom_attendance_summary(uuid,uuid,uuid) from public,anon;
grant execute on function private.classroom_attendance_summary(uuid,uuid,uuid) to authenticated;
revoke all on function public.classroom_attendance_summary(uuid,uuid,uuid) from public,anon;
grant execute on function public.classroom_attendance_summary(uuid,uuid,uuid) to authenticated;
