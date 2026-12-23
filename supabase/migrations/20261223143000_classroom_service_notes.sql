-- A note belongs to this attendance, never to the child's ongoing care profile.
alter table private.classroom_attendance add column teacher_note text
  check (teacher_note is null or (length(teacher_note) between 1 and 500 and closed_at is null));

create function private.classroom_clear_service_note() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.closed_at is not null then new.teacher_note := null; end if;
  return new;
end
$$;
revoke all on function private.classroom_clear_service_note() from public,anon,authenticated,service_role;
create trigger classroom_clear_service_note before update of closed_at on private.classroom_attendance
  for each row execute function private.classroom_clear_service_note();

-- Keep the original family checks, including geofence claims. Only the active,
-- verified household manager can read, replace or clear a child's note.
alter function private.classroom_checkin_family(text,jsonb,uuid) rename to classroom_family_with_reminders;
revoke all on function private.classroom_family_with_reminders(text,jsonb,uuid) from public,anon,authenticated,service_role;
create function private.classroom_checkin_family(p_action text,p_payload jsonb,p_organization uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  item private.classroom_attendance;
  note text;
begin
  if p_action='add_child' then return private.classroom_add_child(p_organization,p_payload); end if;
  if p_action is distinct from 'teacher_note' then
    return private.classroom_family_with_reminders(p_action,p_payload,p_organization);
  end if;
  if actor is null or not private.outreach_verified(actor) or p_organization is null then
    raise exception 'Sign in with a verified household account.' using errcode='42501';
  end if;
  select a.* into item
  from private.classroom_attendance a
  join private.classroom_sessions s on (s.organization_id,s.id)=(a.organization_id,a.session_id)
  join private.classroom_family_households(actor,p_organization) h
    on (h.organization_id,h.household_id)=(a.organization_id,a.household_id)
  join lateral private.classroom_family_participants(h.organization_id,h.household_id,h.checkin_contact_id,h.can_edit) m
    on m.person_id=a.participant_id and m.relationship='child' and m.can_edit
  where (a.organization_id,a.session_id,a.id)=(p_organization,(p_payload->>'session_id')::uuid,(p_payload->>'attendance_id')::uuid)
    and a.status in ('prechecked','checked_in') and private.classroom_family_session_open(s,clock_timestamp())
  for update of a;
  if not found then
    raise exception 'This service is closed or you cannot edit this note.' using errcode='42501';
  end if;
  if not (p_payload ? 'note') then return jsonb_build_object('note',item.teacher_note); end if;
  note := nullif(btrim(p_payload->>'note'),'');
  if jsonb_typeof(p_payload->'note') is distinct from 'string' or length(note)>500 then
    raise exception 'Use up to 500 characters for this note.' using errcode='22023';
  end if;
  if exists(select 1 from private.classroom_receipts r
      where (r.organization_id,r.id)=(item.organization_id,item.receipt_id)
        and (strpos(upper(note),r.security_code)>0 or strpos(lower(note),r.scan_token::text)>0)) then
    raise exception 'Keep your pickup code private.' using errcode='22023';
  end if;
  update private.classroom_attendance set teacher_note=note
    where (organization_id,id)=(p_organization,item.id);
  return jsonb_build_object('note',note);
end
$$;
revoke all on function private.classroom_checkin_family(text,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function private.classroom_checkin_family(text,jsonb,uuid) to authenticated;

-- Explicit projection only. A station grant alone does not confer access.
-- Do not add the note to attendance_view, which also serves receipts and labels.
create function private.classroom_teacher_note(a private.classroom_attendance) returns jsonb
language plpgsql stable set search_path='' as $$
begin
  if a.teacher_note is null or a.status<>'checked_in' or
      not private.classroom_teacher_access(a.organization_id,a.room_id,auth.uid()) or not exists(
        select 1 from private.classroom_sessions s
        join private.classroom_rooms r on (r.organization_id,r.campus_id,r.id)=(s.organization_id,s.campus_id,a.room_id)
        join public.household_members m on (m.organization_id,m.household_id,m.person_id)=(a.organization_id,a.household_id,a.participant_id)
        where (s.organization_id,s.id)=(a.organization_id,a.session_id) and r.active and m.active and m.relationship='child'
          and private.classroom_family_session_open(s,statement_timestamp())
      ) then return '{}'::jsonb; end if;
  perform private.classroom_require_clearance(a.organization_id,a.room_id);
  return jsonb_build_object('teacher_note',a.teacher_note);
exception when insufficient_privilege then return '{}'::jsonb;
end
$$;
revoke all on function private.classroom_teacher_note(private.classroom_attendance) from public,anon,authenticated,service_role;

-- Retain the staff RPC's action, tenant, station, role and session checks. The
-- room's assigned staff see the note only from a classroom station in that room.
alter function private.classroom_checkin_staff(uuid,text,jsonb) rename to classroom_station_actions;
revoke all on function private.classroom_station_actions(uuid,text,jsonb) from public,anon,authenticated,service_role;
create function private.classroom_checkin_staff(p_organization uuid,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  result jsonb := private.classroom_station_actions(p_organization,p_action,p_payload);
  station private.classroom_stations;
begin
  if p_action is distinct from 'roster' then return result; end if;
  station := private.classroom_station_session(p_organization,(p_payload->>'station_id')::uuid,(p_payload->>'session_id')::uuid);
  if station.mode<>'classroom' or not private.classroom_teacher_access(p_organization,station.room_id,auth.uid()) then
    return result;
  end if;
  return (select coalesce(jsonb_agg(line || private.classroom_teacher_note(a) order by position),'[]'::jsonb)
    from jsonb_array_elements(result) with ordinality listed(line,position)
    join private.classroom_attendance a on (a.organization_id,a.id,a.room_id,a.session_id)
      =(p_organization,(line->>'id')::uuid,station.room_id,(p_payload->>'session_id')::uuid));
end
$$;
revoke all on function private.classroom_checkin_staff(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.classroom_checkin_staff(uuid,text,jsonb) to authenticated;

-- Join by attendance, never by a name or by the date alone. The existing
-- summary and resource paths do not receive any content from a child's note.
alter function private.classroom_teacher_resources(text,jsonb) rename to classroom_dated_resources;
revoke all on function private.classroom_dated_resources(text,jsonb) from public,anon,authenticated,service_role;
create function private.classroom_teacher_resources(p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  org uuid := (p_payload->>'organization_id')::uuid;
  room private.classroom_rooms;
  service_day date := (p_payload->>'service_date')::date;
  zone text;
begin
  if p_action is distinct from 'roster' or not private.classroom_teacher_access(org,(p_payload->>'room_id')::uuid,actor) then
    return private.classroom_dated_resources(p_action,p_payload);
  end if;
  select * into room from private.classroom_rooms
    where (organization_id,id)=(org,(p_payload->>'room_id')::uuid) and active;
  if room.id is null then
    raise exception 'Classroom resources are restricted to assigned staff' using errcode='42501';
  end if;
  select time_zone into strict zone from private.classroom_campuses where (organization_id,id)=(org,room.campus_id);
  return (
    select coalesce(jsonb_agg(
      jsonb_build_object('name',concat_ws(' ',p.first_name,p.last_name),'status',a.status)
      || case when a.status='checked_in' and p.is_child and m.active then jsonb_build_object(
        'age',coalesce(extract(year from age(service_day,d.birth_date))::integer,d.age),
        'service',s.name,'starts_at',s.starts_at,'checked_in_at',a.checked_in_at,
        'colors',private.classroom_care_colors(c.colors,k.allergies,k.medical_notes)
      ) || private.classroom_teacher_note(a) else '{}'::jsonb end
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
end
$$;
revoke all on function private.classroom_teacher_resources(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.classroom_teacher_resources(text,jsonb) to authenticated;
notify pgrst,'reload schema';
