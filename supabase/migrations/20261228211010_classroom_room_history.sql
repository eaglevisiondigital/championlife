-- A room can have earlier visits even if the selected service has an empty roster.
create index classroom_room_checkins on private.classroom_attendance
  (organization_id,room_id,checked_in_at desc,id desc)
  where checked_in_at is not null and removed_before_print_by is null;

create function private.classroom_room_history(
  p_organization uuid, p_room uuid, p_station uuid, p_session uuid, p_page integer
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  staff_role text := private.classroom_staff_role(p_organization,actor);
  station private.classroom_stations;
  zone text;
begin
  if actor is null then raise exception 'Sign in to view classroom history.' using errcode='42501'; end if;
  if p_station is not null or p_session is not null then
    station := private.classroom_station_session(p_organization,p_station,p_session);
    if not coalesce(staff_role in ('admin','station'),false) or station.mode <> 'classroom'
      or station.room_id is distinct from p_room then
      raise exception 'Choose your classroom station.' using errcode='42501';
    end if;
  elsif staff_role is distinct from 'admin'
    and not private.classroom_teacher_access(p_organization,p_room,actor) then
    raise exception 'Choose one of your assigned classrooms.' using errcode='42501';
  end if;
  select c.time_zone into zone from private.classroom_rooms r
    join private.classroom_campuses c on (c.organization_id,c.id)=(r.organization_id,r.campus_id)
    where (r.organization_id,r.id)=(p_organization,p_room) and r.active;
  if not found then raise exception 'Classroom unavailable.' using errcode='42501'; end if;
  perform private.classroom_require_clearance(p_organization,p_room);
  if p_page is null or p_page<0 then raise exception 'Choose a history page.' using errcode='22023'; end if;

  -- Include only actual arrivals. Do not return pickup credentials or care details.
  return (with visits as (
    select a.id,a.checked_in_at,a.checked_out_at,s.name as service,concat_ws(' ',p.first_name,p.last_name) as name
    from private.classroom_attendance a
    join private.classroom_sessions s on (s.organization_id,s.id)=(a.organization_id,a.session_id)
    join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.participant_id)
    where (a.organization_id,a.room_id)=(p_organization,p_room)
      and a.checked_in_at is not null and a.removed_before_print_by is null
    order by a.checked_in_at desc,a.id desc limit 26 offset (25::bigint*p_page)
  ) select jsonb_build_object(
    'time_zone',zone,'more',(select count(*)>25 from visits),
    'visits',coalesce((select jsonb_agg(to_jsonb(v)-'id' order by v.checked_in_at desc,v.id desc)
      from (select * from visits order by checked_in_at desc,id desc limit 25) v),'[]'::jsonb))
  );
end
$$;

create function public.classroom_room_history(
  p_organization uuid, p_room uuid, p_station uuid default null, p_session uuid default null, p_page integer default 0
) returns jsonb language sql stable security invoker set search_path='' as $$
  select private.classroom_room_history(p_organization,p_room,p_station,p_session,p_page)
$$;
revoke all on function private.classroom_room_history(uuid,uuid,uuid,uuid,integer),
  public.classroom_room_history(uuid,uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function private.classroom_room_history(uuid,uuid,uuid,uuid,integer),
  public.classroom_room_history(uuid,uuid,uuid,uuid,integer) to authenticated;
