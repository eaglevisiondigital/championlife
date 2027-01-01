-- A photo creates a care record with an empty array. It must not suppress
-- existing allergy or medical markers. Keep an explicit color choice intact.
create function private.classroom_care_colors(p_colors text[], p_allergies text[], p_medical_notes text)
returns text[] language sql immutable set search_path = '' as $$
  select case when cardinality(p_colors)>0 then p_colors else array_remove(array[
    case when cardinality(p_allergies)>0 then 'red' end,
    case when nullif(btrim(p_medical_notes),'') is not null then 'blue' end
  ],null) end
$$;
revoke all on function private.classroom_care_colors(text[],text[],text) from public,anon,authenticated,service_role;

-- Receipts, kiosk reviews and the staff roster read this same projection.
create or replace function private.classroom_attendance_view(p_org uuid,p_attendance uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',a.id,'receipt_id',a.receipt_id,'participant_id',a.participant_id,'household_id',a.household_id,
    'name',concat_ws(' ',p.first_name,p.last_name),'relationship',participant.relationship,
    'room_id',r.id,'room_name',r.name,'status',a.status,
    'allergies',coalesce(m.allergies,'{}'::text[]),'emergency_note',m.emergency_note,'medical_notes',m.medical_notes,
    'colors',private.classroom_care_colors(care.colors,m.allergies,m.medical_notes),
    'own_treats',coalesce(m.own_treats,false),'allergy_confirmed_at',m.allergy_confirmed_at,
    'checked_in_at',a.checked_in_at,'checked_in_by',a.checked_in_by,
    'checked_in_by_name',coalesce(ci.display_name,case when a.checked_in_by is not null then 'Parent' end),
    'checked_out_at',a.checked_out_at,'checked_out_by',a.checked_out_by,'checked_out_by_name',co.display_name,
    'closed_at',a.closed_at,'prechecked_at',(select k.occurred_at from private.classroom_audit k
      where (k.organization_id,k.attendance_id,k.event_type)=(a.organization_id,a.id,'prechecked') limit 1),
    'print_mode',batch.print_mode,'printed_at',batch.printed_at,'labels_collected_at',batch.labels_collected_at)
  from private.classroom_attendance a
  join private.classroom_receipts batch on (batch.organization_id,batch.id)=(a.organization_id,a.receipt_id)
  join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.participant_id)
  left join public.household_members participant
    on (participant.organization_id,participant.household_id,participant.person_id)=(a.organization_id,a.household_id,a.participant_id)
  join private.classroom_rooms r on (r.organization_id,r.id)=(a.organization_id,a.room_id)
  left join private.classroom_participant_profiles m on (m.organization_id,m.person_id)=(a.organization_id,a.participant_id)
  left join private.classroom_person_care care on (care.organization_id,care.person_id)=(a.organization_id,a.participant_id)
  left join public.organization_staff_directory ci on (ci.organization_id,ci.user_id)=(a.organization_id,a.checked_in_by)
  left join public.organization_staff_directory co on (co.organization_id,co.user_id)=(a.organization_id,a.checked_out_by)
  where (a.organization_id,a.id)=(p_org,p_attendance)
$$;

-- Keep the existing account, room, station and household checks. Only
-- checked-in children in the teacher's room need colors on this list.
create or replace function private.classroom_walkthrough(p_action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  org uuid := (p->>'organization_id')::uuid;
  person uuid := (p->>'person_id')::uuid;
  home uuid := (p->>'household_id')::uuid;
  station private.classroom_stations;
  receipt private.classroom_receipts;
  staff_role text := private.classroom_staff_role(org,actor);
  credential text := btrim(p->>'credential');
  staff_allowed boolean := coalesce(staff_role in ('admin','station'),false);
  color_values text[];
begin
  if actor is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if p_action='family_cards' then
    -- Use the same verified membership and per-child permission as the family form.
    -- Return only active placements and authorized pickup names for editable children.
    return (select coalesce(jsonb_agg(jsonb_build_object(
      'household_id',f.household_id,'person_id',m.person_id,'relationship',m.relationship,
      'rooms',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'campus_id',r.campus_id)
        order by r.name,r.id),'[]'::jsonb) from private.classroom_room_assignments a
        join private.classroom_rooms r on (r.organization_id,r.campus_id,r.id)=(a.organization_id,a.campus_id,a.room_id)
        where (a.organization_id,a.household_id,a.participant_id)=(org,f.household_id,m.person_id)
          and a.revoked_at is null and r.active),
      'pickup',case when m.can_edit and m.relationship='child' then (
        select coalesce(jsonb_agg(value->>'name'),'[]'::jsonb)
        from jsonb_array_elements(private.classroom_pickup_list(org,f.household_id,m.person_id))
        where value->>'status' in ('trusted','household_adult')
      ) else '[]'::jsonb end
    )), '[]'::jsonb)
    from private.classroom_family_households(actor,org) f
    cross join lateral private.classroom_family_participants(org,f.household_id,f.checkin_contact_id,f.can_edit) m
    where f.organization_id=org);
  elsif p_action='family_assignments' then
    return (select coalesce(jsonb_agg(jsonb_build_object('household_id',a.household_id,'person_id',a.participant_id,
      'room_id',a.room_id)),'[]'::jsonb)
      from private.classroom_family_households(actor,org) f
      join private.classroom_room_assignments a on (a.organization_id,a.household_id)=(f.organization_id,f.household_id)
      where a.revoked_at is null);
  elsif p_action='teacher_profiles' then
    if not private.classroom_teacher_access(org,(p->>'room_id')::uuid,actor) then
      raise exception 'Classroom resources are restricted to assigned staff' using errcode='42501';
    end if;
    return (select coalesce(jsonb_agg(to_jsonb(family_member) order by family_member.name),'[]'::jsonb) from (
      select distinct m.household_id,x.id,concat_ws(' ',x.first_name,x.last_name) as name,x.is_child,
        case when x.is_child and x.id=a.participant_id then
          private.classroom_care_colors(c.colors,profile.allergies,profile.medical_notes) end as colors
      from private.classroom_attendance a join private.classroom_sessions s on (s.organization_id,s.id)=(a.organization_id,a.session_id)
      join public.household_members m on (m.organization_id,m.household_id)=(a.organization_id,a.household_id)
      join public.organization_people x on (x.organization_id,x.id)=(m.organization_id,m.person_id)
      left join private.classroom_person_care c on (c.organization_id,c.person_id)=(a.organization_id,a.participant_id)
      left join private.classroom_participant_profiles profile on (profile.organization_id,profile.person_id)=(a.organization_id,a.participant_id)
      where (a.organization_id,a.room_id)=(org,(p->>'room_id')::uuid) and a.status='checked_in' and m.active
      and (m.person_id=a.participant_id or m.relationship='adult')
      and private.classroom_campus_local_date(org,s.campus_id,s.starts_at)=(p->>'service_date')::date
    ) family_member);
  elsif p_action='settings' and staff_allowed then
    if p ? 'print_enabled' then
      if staff_role<>'admin' then raise exception 'Classroom administrator required' using errcode='42501'; end if;
      insert into private.classroom_security_tag_settings values(org,(p->>'print_enabled')::boolean)
        on conflict(organization_id) do update set print_enabled=excluded.print_enabled;
    end if;
    return jsonb_build_object('print_enabled',coalesce((select print_enabled from private.classroom_security_tag_settings where organization_id=org),false));
  elsif p_action in ('pickup_review','room_staff','roster_colors','reprint_family') then
    if not staff_allowed then raise exception 'Classroom station access required' using errcode='42501'; end if;
    station := private.classroom_station_session(org,(p->>'station_id')::uuid,(p->>'session_id')::uuid);
    if p_action='reprint_family' then
      return (select private.classroom_receipt_view(org,r.id,true) from private.classroom_receipts r
        where (r.organization_id,r.session_id,r.household_id)=(org,(p->>'session_id')::uuid,home)
        and (station.room_id is null or exists(select 1 from private.classroom_attendance a
          where (a.organization_id,a.receipt_id,a.room_id)=(org,r.id,station.room_id)))
        order by r.created_at desc limit 1);
    elsif p_action='roster_colors' then
      return (select coalesce(jsonb_agg(private.classroom_attendance_view(org,a.id) || jsonb_build_object(
        'is_child',person_row.is_child) order by a.id),'[]'::jsonb)
        from private.classroom_attendance a join public.organization_people person_row
        on (person_row.organization_id,person_row.id)=(a.organization_id,a.participant_id)
        where (a.organization_id,a.session_id)=(org,(p->>'session_id')::uuid) and a.status='checked_in'
        and (station.room_id is null or a.room_id=station.room_id));
    elsif p_action='room_staff' then
      return (select coalesce(jsonb_object_agg(r.id,jsonb_build_object(
        'teacher',(select string_agg(concat_ws(' ',x.first_name,x.last_name),', ' order by x.last_name,x.first_name)
          from private.classroom_teacher_assignments a join public.organization_people x on (x.organization_id,x.id)=(a.organization_id,a.person_id)
          where (a.organization_id,a.room_id,a.role)=(org,r.id,'teacher')),
        'helper',(select string_agg(concat_ws(' ',x.first_name,x.last_name),', ' order by x.last_name,x.first_name)
          from private.classroom_teacher_assignments a join public.organization_people x on (x.organization_id,x.id)=(a.organization_id,a.person_id)
          where (a.organization_id,a.room_id,a.role)=(org,r.id,'main_helper')),
        'check_in',(select string_agg(distinct coalesce(d.display_name,nullif(concat_ws(' ',dropoff.first_name,dropoff.last_name),''),'Parent via app'),', ')
          from private.classroom_attendance a left join public.organization_staff_directory d
            on (d.organization_id,d.user_id)=(a.organization_id,a.checked_in_by)
          join private.classroom_receipts batch on (batch.organization_id,batch.id)=(a.organization_id,a.receipt_id)
          left join public.organization_people dropoff on (dropoff.organization_id,dropoff.id)=(batch.organization_id,batch.dropoff_person_id)
          where (a.organization_id,a.room_id,a.session_id)=(org,r.id,(p->>'session_id')::uuid) and a.checked_in_at is not null)
      )),'{}'::jsonb) from private.classroom_rooms r where (r.organization_id,r.campus_id)=(org,station.campus_id) and r.active);
    end if;
    if station.mode<>'volunteer' then raise exception 'Use a volunteer pickup station' using errcode='42501'; end if;
    select * into receipt from private.classroom_receipts r
      where (r.organization_id,r.session_id)=(org,(p->>'session_id')::uuid)
      and (r.security_code=upper(credential) or r.scan_token::text=lower(credential));
    if receipt.id is null then raise exception 'No receipt matches this code for the selected session' using errcode='22023'; end if;
    return jsonb_build_object('people',(select coalesce(jsonb_agg(jsonb_build_object(
      'id',x.id,'name',concat_ws(' ',x.first_name,x.last_name),'photo',encode(c.photo,'base64'),
      'participant',exists(select 1 from private.classroom_attendance a where a.receipt_id=receipt.id and a.participant_id=x.id and a.organization_id=org),
      'authorized',not exists(select 1 from private.classroom_attendance a
        where a.receipt_id=receipt.id and a.organization_id=org and
        not private.classroom_checkin_contact_allowed(org,receipt.household_id,a.participant_id,x.id))
      ) order by x.last_name,x.first_name),'[]'::jsonb)
      from public.organization_people x left join private.classroom_person_care c on (c.organization_id,c.person_id)=(x.organization_id,x.id)
      where x.organization_id=org and (
        exists(select 1 from public.household_members m where (m.organization_id,m.household_id,m.person_id)=(org,receipt.household_id,x.id) and m.active)
        or exists(select 1 from private.classroom_pickup_people m join private.classroom_attendance a on (a.organization_id,a.participant_id)=(m.organization_id,m.participant_id) where a.receipt_id=receipt.id and (m.organization_id,m.person_id)=(org,x.id)))));
  end if;

  if not exists(select 1 from public.household_members m where (m.organization_id,m.household_id,m.person_id)=(org,home,person) and m.active)
    or not (staff_allowed or exists(select 1 from private.classroom_family_households(actor,org) f
      join public.household_members m on (m.organization_id,m.household_id)=(f.organization_id,f.household_id)
      where (f.household_id,m.person_id)=(home,person) and m.active
        and (f.checkin_contact_id=person or (f.can_edit and m.relationship='child')))
    or exists(select 1 from private.classroom_room_assignments a join public.household_members m
      on (m.organization_id,m.household_id)=(a.organization_id,a.household_id)
      where (a.organization_id,a.household_id,m.person_id)=(org,home,person) and m.active and a.revoked_at is null
      and (a.participant_id=person or m.relationship='adult') and private.classroom_teacher_access(org,a.room_id,actor))
    or exists(select 1 from private.classroom_attendance a join public.household_members m
      on (m.organization_id,m.household_id)=(a.organization_id,a.household_id)
      where (a.organization_id,a.household_id,m.person_id)=(org,home,person) and m.active and a.status='checked_in'
      and (a.participant_id=person or m.relationship='adult') and private.classroom_teacher_access(org,a.room_id,actor))) then
    raise exception 'This household profile is unavailable' using errcode='42501';
  end if;
  if p_action='profile' then
    return coalesce((select jsonb_build_object('photo',encode(photo,'base64'),'colors',colors)
      from private.classroom_person_care where (organization_id,person_id)=(org,person)), '{}');
  end if;
  if p_action='photo' then
    if p->>'photo' is null or length(p->>'photo')>349528 then raise exception 'Choose an image up to 256 KiB after resizing' using errcode='22023'; end if;
    insert into private.classroom_person_care(organization_id,person_id,photo) values(org,person,decode(p->>'photo','base64'))
      on conflict(organization_id,person_id) do update set photo=excluded.photo;
  elsif p_action='colors' then
    select coalesce(array_agg(distinct color),'{}') into color_values from jsonb_array_elements_text(p->'colors') color;
    insert into private.classroom_person_care(organization_id,person_id,colors) values(org,person,color_values)
      on conflict(organization_id,person_id) do update set colors=excluded.colors;
  else raise exception 'Unknown classroom action' using errcode='22023';
  end if;
  return 'true'::jsonb;
end
$$;
