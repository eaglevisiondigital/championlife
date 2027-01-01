-- Keep the teacher's date, active-room and assignment checks. Project colors on
-- the attendance row itself so children who share a name cannot be mixed up.
-- Participants outside the current teacher profile scope retain name/status only.
create or replace function private.classroom_teacher_resources(p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  org uuid := (p_payload->>'organization_id')::uuid;
  room private.classroom_rooms;
  service_day date := (p_payload->>'service_date')::date;
  zone text;
  assigned boolean;
begin
  if p_action is distinct from 'roster_summary' and p_action is distinct from 'roster' then
    return private.classroom_resource_actions(p_action,p_payload);
  end if;
  select * into room from private.classroom_rooms
    where (organization_id,id)=(org,(p_payload->>'room_id')::uuid) and active;
  assigned := private.classroom_teacher_access(org,room.id,actor);
  if actor is null or room.id is null or
    (private.classroom_staff_role(org,actor) is distinct from 'admin' and not assigned) then
    raise exception 'Classroom resources are restricted to assigned staff' using errcode='42501';
  end if;
  select time_zone into strict zone from private.classroom_campuses where (organization_id,id)=(org,room.campus_id);
  if p_action='roster' then
    return (
      select coalesce(jsonb_agg(
        jsonb_build_object('name',concat_ws(' ',p.first_name,p.last_name),'status',a.status)
        || case when assigned and a.status='checked_in' and p.is_child and m.active then jsonb_build_object(
          'age',coalesce(extract(year from age(service_day,d.birth_date))::integer,d.age),
          'service',s.name,'starts_at',s.starts_at,'checked_in_at',a.checked_in_at,
          'colors',private.classroom_care_colors(c.colors,k.allergies,k.medical_notes)
        ) else '{}'::jsonb end
        order by p.last_name,p.first_name,a.id),'[]'::jsonb)
      from private.classroom_attendance a
      join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.participant_id)
      join private.classroom_sessions s on (s.organization_id,s.id)=(a.organization_id,a.session_id)
      left join public.household_members m on (m.organization_id,m.household_id,m.person_id)
        =(a.organization_id,a.household_id,a.participant_id)
      left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(a.organization_id,a.participant_id)
      left join private.classroom_person_care c on (c.organization_id,c.person_id)=(a.organization_id,a.participant_id)
      left join private.classroom_participant_profiles k on (k.organization_id,k.person_id)=(a.organization_id,a.participant_id)
      where (a.organization_id,a.room_id)=(org,room.id) and s.campus_id=room.campus_id
        and s.starts_at >= service_day::timestamp at time zone zone
        and s.starts_at < (service_day+1)::timestamp at time zone zone
    );
  end if;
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
