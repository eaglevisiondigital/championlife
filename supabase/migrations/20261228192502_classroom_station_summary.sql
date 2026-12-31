-- Show the service-specific arrival state without returning a pickup credential.
-- Only the month and day are needed for staff to confirm a child's birthday.
create or replace function private.classroom_household_view(p_org uuid,p_household uuid,p_session uuid,p_contact uuid default null)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('household_id',h.id,'household_name',h.name,'checkin_contact_id',g.id,
    'checkin_contact_name',concat_ws(' ',g.first_name,g.last_name),'checkin_contact_phone',g.phone,
    'new_today',private.classroom_campus_local_date(p_org,s.campus_id,h.created_at)=campus.local_date
      and not exists(select 1 from private.classroom_attendance a
        where (a.organization_id,a.household_id)=(p_org,h.id) and a.checked_in_at is not null),
    'arrival',(
      select jsonb_build_object('status',a.status,'created_at',r.created_at,'printed_at',r.printed_at)
      from private.classroom_receipts r
      join private.classroom_attendance a on (a.organization_id,a.receipt_id)=(r.organization_id,r.id)
      where (r.organization_id,r.session_id,r.household_id)=(p_org,p_session,h.id)
        and a.removed_before_print_by is null and a.status in ('prechecked','checked_in')
      order by r.created_at desc, r.id limit 1
    ),'guardians',(
      select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',concat_ws(' ',p.first_name,p.last_name),'phone',p.phone)
        order by p.last_name,p.first_name,p.id),'[]')
      from public.household_members a join public.organization_people p
        on (p.organization_id,p.id)=(a.organization_id,a.person_id)
      where (a.organization_id,a.household_id)=(p_org,h.id) and a.active and a.relationship='adult'
    ),'participants',(
      select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',concat_ws(' ',c.first_name,c.last_name),
        'relationship',m.relationship,
        'birthday',case when m.relationship='child' then to_char(d.birth_date,'Mon FMDD') end,
        'age',coalesce(extract(year from age(coalesce(campus.local_date,current_date),d.birth_date))::integer,d.age),
        'grade',d.grade,'colors',coalesce(care.colors,'{}'::text[]),'allergies',coalesce(k.allergies,'{}'::text[]),'emergency_note',k.emergency_note,
        'medical_notes',k.medical_notes,'own_treats',coalesce(k.own_treats,false),'allergy_confirmed_at',k.allergy_confirmed_at,
        'registered',exists(select 1 from private.classroom_session_registered_participants e where
          (e.organization_id,e.session_id,e.household_id,e.participant_id)=(p_org,p_session,h.id,c.id)),
        'pickup_people',private.classroom_pickup_list(p_org,h.id,c.id),
        'eligible_room_ids',coalesce((select jsonb_agg(r.id order by r.name,r.id) from private.classroom_rooms r
          where (r.organization_id,r.campus_id)=(p_org,s.campus_id)
            and private.classroom_eligible(p_org,r.id,c.id,campus.local_date,h.id)),'[]')
      ) order by c.last_name,c.first_name,c.id),'[]')
      from public.household_members m join public.organization_people c
        on (c.organization_id,c.id)=(m.organization_id,m.person_id)
      left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(c.organization_id,c.id)
      left join private.classroom_person_care care on (care.organization_id,care.person_id)=(c.organization_id,c.id)
      left join private.classroom_participant_profiles k on (k.organization_id,k.person_id)=(c.organization_id,c.id)
      where (m.organization_id,m.household_id)=(p_org,h.id) and m.active
    ))
  from public.households h
  left join private.classroom_sessions s on (s.organization_id,s.id)=(p_org,p_session)
  cross join lateral (select private.classroom_campus_local_date(p_org,s.campus_id,s.starts_at) as local_date) campus
  left join lateral (
    select p.* from public.household_members m join public.organization_people p
      on (p.organization_id,p.id)=(m.organization_id,m.person_id)
    where (m.organization_id,m.household_id)=(p_org,h.id) and m.active and m.relationship='adult'
    order by (p.id is distinct from p_contact),m.is_family_manager desc,p.last_name,p.first_name,p.id
    limit 1
  ) g on true
  where (h.organization_id,h.id)=(p_org,p_household) and h.status='active'
$$;
