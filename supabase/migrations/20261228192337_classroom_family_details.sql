-- Keep notes with one visit. They do not belong in a permanent medical record.
alter table private.classroom_attendance add column teacher_note text check (length(teacher_note) <= 500);

create function private.classroom_family_details(p_action text, p_payload jsonb, p_organization uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  home uuid := (p_payload->>'household_id')::uuid;
  member record;
  child uuid;
  updated uuid;
begin
  if actor is null or p_organization is null or not private.outreach_verified(actor) then
    raise exception 'Sign in with your verified account.' using errcode='42501';
  end if;
  if p_action='member_details' then
    return (
      select coalesce(jsonb_agg(jsonb_build_object('household_id',h.household_id,
        'person_id',m.person_id,'relationship',m.relationship,
        'rooms',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'name',r.name) order by r.name),'[]')
          from private.classroom_room_assignments a
          join private.classroom_rooms r on (r.organization_id,r.id)=(a.organization_id,a.room_id)
          where (a.organization_id,a.household_id,a.participant_id)=(p_organization,h.household_id,m.person_id)
            and r.active and a.revoked_at is null),
        'pickup',case when m.can_edit and m.relationship='child' then (
          select coalesce(jsonb_agg(person->>'name'),'[]')
          from jsonb_array_elements(private.classroom_pickup_list(p_organization,h.household_id,m.person_id)) person
          where person->>'status' in ('household_adult','trusted')) end,
        'notes',case when m.can_edit and m.relationship='child' then (
          select jsonb_object_agg(a.id,a.teacher_note) from private.classroom_attendance a
          where (a.organization_id,a.household_id,a.participant_id)=(p_organization,h.household_id,m.person_id)
            and a.status in ('prechecked','checked_in') and a.teacher_note is not null) end
        )), '[]')
      from private.classroom_family_households(actor,p_organization) h
      cross join lateral private.classroom_family_participants(p_organization,h.household_id,h.checkin_contact_id,h.can_edit) m
    );
  end if;
  perform 1 from public.households where (organization_id,id)=(p_organization,home) for update;
  select * into member from private.classroom_family_households(actor,p_organization) h
    where h.household_id=home and h.can_edit;
  if not found then raise exception 'A family manager is required.' using errcode='42501'; end if;
  if p_action='teacher_note' then
    update private.classroom_attendance a set teacher_note=nullif(btrim(p_payload->>'note'),'')
    where (a.organization_id,a.household_id,a.id)=(p_organization,home,(p_payload->>'attendance_id')::uuid)
      and a.status in ('prechecked','checked_in')
      and exists (select 1 from private.classroom_family_participants(p_organization,home,member.checkin_contact_id,true) m
        where m.person_id=a.participant_id and m.relationship='child' and m.can_edit)
    returning id into updated;
    if updated is null then raise exception 'This visit is unavailable.' using errcode='42501'; end if;
    return jsonb_build_object('id',updated);
  elsif p_action='add_child' then
    if nullif(p_payload->>'birth_date','') is null then
      raise exception 'Enter the child’s date of birth.' using errcode='22023';
    end if;
    -- Reject duplicates instead of letting the intake helper update an existing child.
    if exists(select 1 from public.household_members m
      join public.organization_people p on (p.organization_id,p.id)=(m.organization_id,m.person_id)
      where (m.organization_id,m.household_id)=(p_organization,home)
        and lower(btrim(p.first_name))=lower(btrim(p_payload->>'first_name'))
        and lower(btrim(p.last_name))=lower(btrim(p_payload->>'last_name'))) then
      raise exception 'A family member has this name. Ask staff to check before adding a child.' using errcode='23505';
    end if;
    insert into private.member_intake_write_context values(pg_backend_pid(),txid_current(),p_organization,actor);
    child := private.member_intake_child(p_organization,home,jsonb_build_object(
      'first_name',p_payload->>'first_name','last_name',p_payload->>'last_name',
      'birth_date',p_payload->>'birth_date','grade',p_payload->>'grade'),false,array[member.checkin_contact_id]);
    delete from private.member_intake_write_context where backend_id=pg_backend_pid() and transaction_id=txid_current();
    return jsonb_build_object('id',child);
  end if;
  raise exception 'Invalid family request.' using errcode='22023';
end
$$;
revoke all on function private.classroom_family_details(text,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function private.classroom_family_details(text,jsonb,uuid) to authenticated;

create or replace function public.classroom_checkin_family(p_action text,p_payload jsonb default '{}'::jsonb,p_organization uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select case when p_action = 'profiles' then private.classroom_family_allergy_profiles(p_organization, p_payload)
    when p_action in ('member_details','teacher_note','add_child') then private.classroom_family_details(p_action,p_payload,p_organization)
    else private.classroom_checkin_family(p_action, p_payload, p_organization) end
$$;

create or replace function private.classroom_attendance_view(p_org uuid,p_attendance uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',a.id,'receipt_id',a.receipt_id,'participant_id',a.participant_id,'household_id',a.household_id,
    'name',concat_ws(' ',p.first_name,p.last_name),'relationship',participant.relationship,
    'room_id',r.id,'room_name',r.name,'status',a.status,
    'allergies',coalesce(m.allergies,'{}'::text[]),'emergency_note',m.emergency_note,'medical_notes',m.medical_notes,
    'teacher_note',a.teacher_note,
    'colors',coalesce(care.colors,'{}'::text[]) || array_remove(array[
      case when cardinality(m.allergies)>0 and not coalesce(care.colors && array['red','yellow'],false) then 'red' end,
      case when nullif(btrim(m.medical_notes),'') is not null and not coalesce('blue'=any(care.colors),false) then 'blue' end],null),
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
