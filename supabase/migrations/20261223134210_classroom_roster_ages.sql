-- Derive whole years on the campus service date for the staff and care lists.
-- Dates of birth and pickup credentials remain outside both roster projections.
-- Do not widen family receipt or anonymous kiosk responses.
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
  || case when p.is_child and private.classroom_staff_role(p_org,auth.uid()) in ('admin','station')
      then jsonb_build_object('age',coalesce(
        extract(year from age((svc.starts_at at time zone campus.time_zone)::date,dob.birth_date))::integer,
        dob.age)) else '{}'::jsonb end
  from private.classroom_attendance a
  join private.classroom_receipts batch on (batch.organization_id,batch.id)=(a.organization_id,a.receipt_id)
  join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.participant_id)
  left join private.classroom_sessions svc on (svc.organization_id,svc.id)=(a.organization_id,a.session_id)
  left join private.classroom_campuses campus on (campus.organization_id,campus.id)=(svc.organization_id,svc.campus_id)
  left join private.member_intake_person_details dob on (dob.organization_id,dob.person_id)=(a.organization_id,a.participant_id)
  left join public.household_members participant
    on (participant.organization_id,participant.household_id,participant.person_id)=(a.organization_id,a.household_id,a.participant_id)
  join private.classroom_rooms r on (r.organization_id,r.id)=(a.organization_id,a.room_id)
  left join private.classroom_participant_profiles m on (m.organization_id,m.person_id)=(a.organization_id,a.participant_id)
  left join private.classroom_person_care care on (care.organization_id,care.person_id)=(a.organization_id,a.participant_id)
  left join public.organization_staff_directory ci on (ci.organization_id,ci.user_id)=(a.organization_id,a.checked_in_by)
  left join public.organization_staff_directory co on (co.organization_id,co.user_id)=(a.organization_id,a.checked_out_by)
  where (a.organization_id,a.id)=(p_org,p_attendance)
$$;

create or replace function private.classroom_report_rows(p_org uuid,p_session uuid,p_room uuid,p_allergy_only boolean,p_attendance uuid default null)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',a.id,'participant_id',a.participant_id,'name',concat_ws(' ',p.first_name,p.last_name),
    'room_id',a.room_id,'room_name',r.name,'status',a.status,'checked_in_at',a.checked_in_at,'is_child',p.is_child,
    'age',case when p.is_child then coalesce(
        extract(year from age((svc.starts_at at time zone campus.time_zone)::date,dob.birth_date))::integer,
        dob.age) end,
    'allergies',coalesce(k.allergies,'{}'::text[]),'emergency_note',k.emergency_note,'own_treats',coalesce(k.own_treats,false)
  ) order by r.name,r.id,p.last_name,p.first_name,a.id),'[]'::jsonb)
  from private.classroom_attendance a
  join public.organization_people p on (p.organization_id,p.id) = (a.organization_id,a.participant_id)
  join private.classroom_rooms r on (r.organization_id,r.id) = (a.organization_id,a.room_id)
  left join private.classroom_sessions svc on (svc.organization_id,svc.id)=(a.organization_id,a.session_id)
  left join private.classroom_campuses campus on (campus.organization_id,campus.id)=(svc.organization_id,svc.campus_id)
  left join private.member_intake_person_details dob on (dob.organization_id,dob.person_id)=(a.organization_id,a.participant_id)
  left join private.classroom_participant_profiles k on (k.organization_id,k.person_id) = (a.organization_id,a.participant_id)
  where (a.organization_id,a.session_id) = (p_org,p_session) and a.status = 'checked_in'
    and (p_room is null or a.room_id = p_room)
    and (p_attendance is null or a.id = p_attendance)
    and (not p_allergy_only or (p.is_child and cardinality(k.allergies) > 0))
$$;
