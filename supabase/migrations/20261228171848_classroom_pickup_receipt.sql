-- Keep the existing RPC grants and station checks. Change pickup_review only.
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
  if p_action='family_assignments' then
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
      select distinct m.household_id,x.id,concat_ws(' ',x.first_name,x.last_name) as name,x.is_child
      from private.classroom_attendance a join private.classroom_sessions s on (s.organization_id,s.id)=(a.organization_id,a.session_id)
      join public.household_members m on (m.organization_id,m.household_id)=(a.organization_id,a.household_id)
      join public.organization_people x on (x.organization_id,x.id)=(m.organization_id,m.person_id)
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
        'is_child',person_row.is_child,'colors', coalesce(c.colors,case
          when cardinality(profile.allergies)>0 then array['red']::text[]
          when nullif(btrim(profile.medical_notes),'') is not null then array['blue']::text[]
          else '{}'::text[] end)) order by a.id),'[]'::jsonb)
        from private.classroom_attendance a join public.organization_people person_row
        on (person_row.organization_id,person_row.id)=(a.organization_id,a.participant_id)
        left join private.classroom_person_care c on (c.organization_id,c.person_id)=(a.organization_id,a.participant_id)
        left join private.classroom_participant_profiles profile on (profile.organization_id,profile.person_id)=(a.organization_id,a.participant_id)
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
    -- The desk can see the whole household. Only the names still on this
    -- receipt count toward release and the adult's pickup permissions.
    return (
      with on_receipt as (
        select a.participant_id,a.status,r.name as room_name
        from private.classroom_attendance a
        join private.classroom_rooms r on (r.organization_id,r.id)=(a.organization_id,a.room_id)
        where (a.organization_id,a.receipt_id)=(org,receipt.id) and a.removed_before_print_by is null
      ), family as (
        select m.person_id from public.household_members m
        where (m.organization_id,m.household_id)=(org,receipt.household_id) and m.active
        union
        select m.person_id from private.classroom_pickup_people m
        join on_receipt a on a.participant_id=m.participant_id where m.organization_id=org
        union
        select participant_id from on_receipt
      )
      select jsonb_build_object(
        'receipt_id',receipt.id,
        'state',(select case when bool_and(status='checked_in') then 'checked_in'
                             when bool_and(status='checked_out') then 'already_checked_out'
                             else 'manual_required' end from on_receipt),
        'people',coalesce(jsonb_agg(jsonb_build_object(
          'id',x.id,'name',concat_ws(' ',x.first_name,x.last_name),'photo',encode(c.photo,'base64'),
          'is_child',x.is_child,'guardian',x.id=receipt.checkin_contact_id,
          'dropoff',x.id=receipt.dropoff_person_id,'participant',a.participant_id is not null,
          'room_name',a.room_name,'status',a.status,
          'authorized',not x.is_child and coalesce((select bool_and(
            private.classroom_checkin_contact_allowed(org,receipt.household_id,k.participant_id,x.id)
          ) from on_receipt k),false)
        ) order by a.participant_id is null,x.last_name,x.first_name,x.id),'[]'::jsonb)
      )
      from family f
      join public.organization_people x on (x.organization_id,x.id)=(org,f.person_id)
      left join private.classroom_person_care c on (c.organization_id,c.person_id)=(org,x.id)
      left join on_receipt a on a.participant_id=x.id
    );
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
