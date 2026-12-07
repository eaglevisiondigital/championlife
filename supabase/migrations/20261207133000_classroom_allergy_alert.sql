-- Reuse the existing structured Classroom profile and stamp declarations made at new-family setup.
create or replace function private.classroom_create_family(p_org uuid,p_session uuid,p_payload jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  household uuid;
  guardian uuid;
  child uuid;
  adult_data jsonb;
  child_data jsonb;
  participants jsonb := coalesce(p_payload->'participants',p_payload->'children','[]');
  include_contact boolean := coalesce((p_payload->>'include_primary_contact')::boolean,false);
  relationship_value text;
  birth date;
  normalized_grade text;
  allergy_values text[];
begin
  if jsonb_typeof(participants) is distinct from 'array' then
    raise exception 'Enter the household participants' using errcode='22023'; end if;
  if jsonb_array_length(participants) > 20 or (jsonb_array_length(participants)=0 and not include_contact) then
    raise exception 'Enter at least one participant or include the primary contact' using errcode='22023'; end if;
  adult_data := private.member_intake_contact(jsonb_build_object(
    'first_name',p_payload->>'checkin_contact_first_name','last_name',p_payload->>'checkin_contact_last_name',
    'email',p_payload->>'checkin_contact_email','phone',p_payload->>'checkin_contact_phone'),false);
  if adult_data->>'phone' is null then raise exception 'Enter a primary contact phone number' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text,11606));
  guardian := private.member_intake_match(p_org,adult_data,null,null,null);
  if guardian is not null and (exists(select 1 from public.household_members m
    where (m.organization_id,m.person_id)=(p_org,guardian) and m.active)
    or exists(select 1 from public.organization_people p where (p.organization_id,p.id)=(p_org,guardian) and p.is_child))
  then raise exception 'A person already matches this contact. Search for the existing household' using errcode='23505'; end if;
  insert into private.member_intake_write_context(backend_id,transaction_id,organization_id,actor_user_id)
    values(pg_backend_pid(),txid_current(),p_org,auth.uid());
  if guardian is null then guardian := private.member_intake_person(p_org,null,adult_data,false); end if;
  insert into public.households(organization_id,name) values(p_org,nullif(btrim(p_payload->>'household_name'),''))
    returning id into household;
  insert into public.household_members(organization_id,household_id,person_id,relationship,is_family_manager)
    values(p_org,household,guardian,'adult',true);
  birth := nullif(p_payload->>'checkin_contact_birth_date','')::date;
  normalized_grade := nullif(btrim(p_payload->>'checkin_contact_grade'),'');
  if birth > current_date or coalesce(isfinite(birth),true)=false
    or (normalized_grade is not null and private.classroom_grade(normalized_grade) is null)
  then raise exception 'Enter a valid primary contact birth date and grade' using errcode='22023'; end if;
  if birth is not null or normalized_grade is not null then
    insert into private.member_intake_person_details as d (organization_id,person_id,birth_date,grade)
      values(p_org,guardian,birth,normalized_grade) on conflict (organization_id,person_id) do update
      set birth_date=coalesce(d.birth_date,excluded.birth_date),grade=coalesce(d.grade,excluded.grade);
  end if;
  for child_data in select value from jsonb_array_elements(participants) loop
    birth := nullif(child_data->>'birth_date','')::date;
    normalized_grade := nullif(btrim(child_data->>'grade'),'');
    relationship_value := coalesce(nullif(child_data->>'relationship',''),'child');
    if relationship_value not in ('adult','child','other') then
      raise exception 'Select a valid household relationship' using errcode='22023'; end if;
    if birth > current_date or coalesce(isfinite(birth),true)=false
      or (normalized_grade is not null and private.classroom_grade(normalized_grade) is null)
    then raise exception 'Enter a valid birth date and grade' using errcode='22023'; end if;
    insert into public.organization_people(organization_id,first_name,last_name,is_child)
      values(p_org,child_data->>'first_name',child_data->>'last_name',relationship_value='child') returning id into child;
    insert into public.household_members(organization_id,household_id,person_id,relationship)
      values(p_org,household,child,relationship_value);
    insert into private.member_intake_person_details(organization_id,person_id,birth_date,grade)
      values(p_org,child,birth,normalized_grade);
    if child_data ? 'allergies' and (jsonb_typeof(child_data->'allergies') is distinct from 'array' or exists (
      select 1 from jsonb_array_elements(
        case when jsonb_typeof(child_data->'allergies') = 'array' then child_data->'allergies' else '[]'::jsonb end
      ) entry where jsonb_typeof(entry) is distinct from 'string' or length(btrim(entry #>> '{}')) not between 1 and 100
    )) then raise exception 'Enter up to 30 allergies of 100 characters each.' using errcode = '22023'; end if;
    select coalesce(array_agg(btrim(entry) order by ordinal), '{}'::text[]) into allergy_values
    from jsonb_array_elements_text(coalesce(child_data->'allergies','[]')) with ordinality e(entry,ordinal);
    if cardinality(allergy_values) > 30 or length(array_to_string(allergy_values,'')) > 2000 then
      raise exception 'Enter up to 30 allergies of 100 characters each.' using errcode = '22023';
    end if;
    insert into private.classroom_participant_profiles (
      organization_id,person_id,allergies,emergency_note,medical_notes,own_treats,allergy_confirmed_at
    ) values (
      p_org,child,allergy_values,nullif(btrim(child_data->>'emergency_note'),''),
      nullif(btrim(child_data->>'medical_notes'),''),coalesce((child_data->>'own_treats')::boolean,false),
      case when child_data ? 'allergies' then clock_timestamp() end
    );
  end loop;
  delete from private.member_intake_write_context where (backend_id,transaction_id)=(pg_backend_pid(),txid_current());
  return private.classroom_household_view(p_org,household,p_session,guardian);
end
$$;

-- A Classroom-only preview can serve its Family Hub before Giving is installed.
create function private.classroom_family_giving_totals(p_organization uuid,p_household uuid)
returns jsonb language plpgsql stable set search_path = '' as $$
begin
  if to_regclass('public.giving_ledger') is null or to_regclass('public.giving_organization_config') is null then
    return '[]'::jsonb;
  end if;
  -- Explicit ledger attribution wins. An individual gift with no household can be
  -- combined only when its donor belongs to one unambiguous active household.
  return (with household_ledger as (
    select g.currency, g.amount_minor
    from public.giving_ledger g
    where g.organization_id = p_organization and g.household_id = p_household
    union all
    select g.currency, g.amount_minor
    from public.household_members m
    join public.giving_ledger g on g.organization_id = m.organization_id and g.person_id = m.person_id
    where m.organization_id = p_organization and m.household_id = p_household and m.active and g.household_id is null
      and not exists (
        select 1
        from public.household_members other
        join public.households home
          on home.organization_id = other.organization_id and home.id = other.household_id and home.status = 'active'
        where other.organization_id = p_organization and other.person_id = m.person_id
          and other.household_id <> p_household and other.active
      )
  ), totals as (
    select currency, sum(amount_minor)::text as amount_minor
    from household_ledger
    group by currency
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'currency', totals.currency, 'amount_minor', totals.amount_minor,
    'minor_unit_scale', config.minor_unit_scale
  ) order by totals.currency), '[]'::jsonb)
  from totals
  left join public.giving_organization_config config
    on config.organization_id = p_organization and config.currency = totals.currency);
end
$$;

-- Keep the existing Family Hub projection and add the IDs used to attach authorized child editors.
create or replace function private.family_hub(p_organization text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tenant uuid;
  viewer_id uuid;
  result jsonb;
begin
  select o.id into tenant from public.organizations o
  where o.slug = p_organization or o.id::text = lower(p_organization)
  order by (o.slug = p_organization) desc limit 1;
  viewer_id := private.verified_member_person(tenant, auth.uid());
  if viewer_id is null then
    raise exception 'Family Hub access requires a verified linked member account' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(household_summary.view order by h.name, h.id), '[]'::jsonb)
  into result
  from public.households h
  join public.household_members viewer
    on viewer.organization_id = h.organization_id and viewer.household_id = h.id
    and viewer.person_id = viewer_id and viewer.active
  cross join lateral (
    select jsonb_build_object(
      'id', h.id, 'organization_id', h.organization_id, 'name', h.name,
      'is_family_manager', viewer.is_family_manager,
      'members', (
        select coalesce(jsonb_agg(
          jsonb_build_object(
            'id', p.id, 'first_name', p.first_name, 'last_name', p.last_name, 'email', p.email, 'phone', p.phone,
            'relationship', m.relationship, 'is_viewer', p.id = viewer_id,
            'birth_date', case when m.relationship = 'child' then d.birth_date end,
            'age', case when m.relationship = 'child' then
              coalesce(extract(year from age(current_date, d.birth_date))::integer, d.age) end,
            'grade', case when m.relationship = 'child' then d.grade end,
            'serving', private.person_serving_schedule(tenant, p.id)
          ) order by p.id <> viewer_id, m.relationship = 'child', p.last_name, p.first_name, p.id
        ), '[]'::jsonb)
        from public.household_members m
        join public.organization_people p on p.organization_id = m.organization_id and p.id = m.person_id
        left join private.member_intake_person_details d on d.organization_id = p.organization_id and d.person_id = p.id
        where m.organization_id = tenant and m.household_id = h.id and m.active
          and (viewer.is_family_manager or m.person_id = viewer_id)
      )
    ) || case when viewer.is_family_manager then jsonb_build_object(
      'home_address', h.home_address,
      'marital_status', h.marital_status,
      'anniversary', h.anniversary,
      'giving_totals', private.classroom_family_giving_totals(tenant, h.id)
    ) else '{}'::jsonb end as view
  ) household_summary
  where h.organization_id = tenant and h.status = 'active';

  return result;
end
$$;

-- The Family Hub can read its managed children without loading attendance or receipts.
create function private.classroom_family_allergy_profiles(p_organization uuid,p_payload jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  payload jsonb := coalesce(p_payload, '{}'::jsonb);
  checked_at timestamptz := now();
begin
  if actor is null or not private.outreach_verified(actor) then
    raise exception 'Sign in with a verified account.' using errcode = '42501';
  end if;
  if jsonb_typeof(payload) is distinct from 'object'
    or (payload ? 'household_ids' and jsonb_typeof(payload->'household_ids') is distinct from 'array') then
    raise exception 'Invalid profile request.' using errcode = '22023';
  end if;
  return jsonb_build_object('households', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', h.household_id, 'organization_id', h.organization_id, 'name', h.name,
      'participants', children.profiles
    ) order by h.name, h.household_id), '[]'::jsonb)
    from private.classroom_family_households(actor, p_organization) h
    cross join lateral (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'first_name', p.first_name, 'last_name', p.last_name, 'can_edit', true,
        'allergies', coalesce(k.allergies, '{}'::text[]), 'emergency_note', k.emergency_note,
        'own_treats', coalesce(k.own_treats, false), 'allergy_confirmed_at', k.allergy_confirmed_at,
        'allergy_review_due', k.allergy_confirmed_at is null or k.allergy_confirmed_at <= checked_at - interval '6 months',
        'version', concat_ws('/', p.xmin::text, coalesce(d.xmin::text, ''), coalesce(k.xmin::text, ''))
      ) order by p.last_name, p.first_name, p.id), '[]'::jsonb) as profiles
      from private.classroom_family_participants(h.organization_id, h.household_id, h.checkin_contact_id, h.can_edit) member
      join public.organization_people p on (p.organization_id, p.id) = (h.organization_id, member.person_id)
      left join private.member_intake_person_details d on (d.organization_id, d.person_id) = (p.organization_id, p.id)
      left join private.classroom_participant_profiles k on (k.organization_id, k.person_id) = (p.organization_id, p.id)
      where member.relationship = 'child' and member.can_edit
    ) children
    where h.can_edit and (not (payload ? 'household_ids') or (payload->'household_ids') ? h.household_id::text)
  ));
end
$$;

create or replace function public.classroom_checkin_family(p_action text,p_payload jsonb default '{}'::jsonb,p_organization uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select case when p_action = 'profiles' then private.classroom_family_allergy_profiles(p_organization, p_payload)
    else private.classroom_checkin_family(p_action, p_payload, p_organization) end
$$;

-- Publishers and the full Kids team use the existing tenant portal rule and
-- verified staff identity. This role only grants the reporting actions below.
create function private.classroom_report_staff_role(p_org uuid) returns text
language sql stable set search_path = '' as $$
  select coalesce(private.classroom_staff_role(p_org, auth.uid()),
    case when private.people_chain_staff_consistent(p_org, auth.uid())
      and private.verified_member_person(p_org, auth.uid()) is not null
      and exists (
        select 1 from public.portal_areas a
        where a.organization_id = p_org and a.area_key = 'childrens_ministry'
          and private.portal_has_access(p_org, a.id)
      ) then 'allergy_roster' end)
$$;

create or replace function private.classroom_checkin_context() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'slug',o.slug,'name',o.name,'role',access.role)
    order by o.name,o.id),'[]')
  from public.organizations o
  join (
    select g.organization_id from private.classroom_staff_grants g where g.user_id = auth.uid() and g.revoked_at is null
    union
    select l.organization_id from public.portal_account_links l where l.user_id = auth.uid() and l.active
  ) candidate on candidate.organization_id = o.id
  cross join lateral (select private.classroom_report_staff_role(o.id) as role) access
  where access.role is not null
$$;

-- Reports share the station and session boundary. The allergy desk copy may
-- span rooms at its campus. A classroom station sees its designated room.
create function private.classroom_report_rows(p_org uuid,p_session uuid,p_room uuid,p_allergy_only boolean,p_attendance uuid default null)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',a.id,'participant_id',a.participant_id,'name',concat_ws(' ',p.first_name,p.last_name),
    'room_id',a.room_id,'room_name',r.name,'status',a.status,'checked_in_at',a.checked_in_at,'is_child',p.is_child,
    'allergies',coalesce(k.allergies,'{}'::text[]),'emergency_note',k.emergency_note,'own_treats',coalesce(k.own_treats,false)
  ) order by r.name,r.id,p.last_name,p.first_name,a.id),'[]'::jsonb)
  from private.classroom_attendance a
  join public.organization_people p on (p.organization_id,p.id) = (a.organization_id,a.participant_id)
  join private.classroom_rooms r on (r.organization_id,r.id) = (a.organization_id,a.room_id)
  left join private.classroom_participant_profiles k on (k.organization_id,k.person_id) = (a.organization_id,a.participant_id)
  where (a.organization_id,a.session_id) = (p_org,p_session) and a.status = 'checked_in'
    and (p_room is null or a.room_id = p_room)
    and (p_attendance is null or a.id = p_attendance)
    and (not p_allergy_only or (p.is_child and cardinality(k.allergies) > 0))
$$;

create function private.classroom_set_own_treats(p_org uuid,p_session uuid,p_room uuid,p_payload jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  attendance_id uuid := nullif(p_payload->>'attendance_id','')::uuid;
  participant uuid;
  new_value boolean;
begin
  if jsonb_typeof(p_payload->'own_treats') is distinct from 'boolean' then
    raise exception 'Choose whether the participant brings their own treats.' using errcode = '22023';
  end if;
  new_value := (p_payload->>'own_treats')::boolean;
  select a.participant_id into participant from private.classroom_attendance a
  where (a.organization_id,a.session_id,a.id) = (p_org,p_session,attendance_id)
    and a.status = 'checked_in' and (p_room is null or a.room_id = p_room)
  for update;
  if not found then
    raise exception 'Choose a checked-in participant at this station.' using errcode = '42501';
  end if;

  -- Parent edits lock the same Person before touching the profile. A staff
  -- update changes only the treats flag.
  perform 1 from public.organization_people p where (p.organization_id,p.id) = (p_org,participant) for update;
  insert into private.classroom_participant_profiles as k (organization_id,person_id,own_treats)
  values (p_org,participant,new_value)
  on conflict (organization_id,person_id) do update set own_treats = excluded.own_treats
  where k.own_treats is distinct from excluded.own_treats;
  return private.classroom_report_rows(p_org,p_session,p_room,false,attendance_id)->0;
end
$$;

create or replace function private.classroom_checkin_staff(p_organization uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  org uuid := p_organization;
  actor_role text := private.classroom_report_staff_role(p_organization);
  station private.classroom_stations;
  station_key uuid := nullif(p_payload->>'station_id','')::uuid;
  session_key uuid := nullif(p_payload->>'session_id','')::uuid;
  search_query text := left(btrim(coalesce(p_payload->>'query','')),150);
begin
  if actor_role is null then raise exception 'An active Classroom Check-In grant is required' using errcode='42501'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'Enter a check-in request' using errcode='22023'; end if;
  if actor_role = 'allergy_roster' and (p_action is null or p_action not in
    ('bootstrap','allergy_roster','classroom_roster','set_own_treats')) then
    raise exception 'An active Classroom Check-In grant is required' using errcode = '42501';
  end if;
  if p_action in ('save_campus','save_room','save_station','save_session','register_participant','save_pickup',
    'assign_participant_to_room','revoke_participant_from_room','list_room_assignments') then
    if actor_role<>'admin' then raise exception 'Classroom administrator access is required' using errcode='42501'; end if;
    case p_action
    when 'register_participant' then return private.classroom_register_participant(org,p_payload);
    when 'save_pickup' then return private.classroom_save_pickup(org,p_payload);
    when 'assign_participant_to_room','revoke_participant_from_room','list_room_assignments' then
      return private.classroom_manage_room_assignment(org,p_action,p_payload);
    else return private.classroom_save_configuration(org,p_action,p_payload);
    end case;
  end if;
  if p_action='bootstrap' then
    if station_key is not null then
      select * into station from private.classroom_stations where (organization_id,id)=(org,station_key);
      if not found then raise exception 'This station is unavailable' using errcode='42501'; end if;
    end if;
    return jsonb_build_object('role',actor_role,
      'campuses',(select coalesce(jsonb_agg(to_jsonb(c)-'organization_id' order by c.name,c.id),'[]')
        from private.classroom_campuses c where c.organization_id=org),
      'stations',(select coalesce(jsonb_agg(to_jsonb(t)-'organization_id' order by t.name,t.id),'[]')
        from private.classroom_stations t where t.organization_id=org),
      'rooms',(select coalesce(jsonb_agg(to_jsonb(r)-'organization_id' order by r.name,r.id),'[]')
        from private.classroom_rooms r where r.organization_id=org and (station.campus_id is null or r.campus_id=station.campus_id)),
      'sessions',(select coalesce(jsonb_agg(to_jsonb(s)-'organization_id' order by s.starts_at desc,s.id),'[]')
        from private.classroom_sessions s where s.organization_id=org and (station.campus_id is null or s.campus_id=station.campus_id)));
  end if;
  station := private.classroom_station_session(org,station_key,session_key);
  if p_action in ('allergy_roster','classroom_roster') then
    return private.classroom_report_rows(org,session_key,station.room_id,p_action = 'allergy_roster');
  elsif p_action = 'set_own_treats' then
    return private.classroom_set_own_treats(org,session_key,station.room_id,p_payload);
  end if;
  perform private.classroom_expire(org,session_key);
  case p_action
  when 'search' then return private.classroom_search(org,session_key,search_query);
  when 'create_family' then
    if station.mode<>'volunteer' then raise exception 'Use a volunteer station to create families' using errcode='42501'; end if;
    return private.classroom_create_family(org,session_key,p_payload);
  when 'check_in' then return private.classroom_issue_receipt(org,session_key,station_key,
      (p_payload->>'household_id')::uuid,(p_payload->>'checkin_contact_id')::uuid,p_payload->'participants',false);
  when 'roster' then
    return (select coalesce(jsonb_agg(private.classroom_attendance_view(org,a.id)||jsonb_build_object(
        'pickup_people',private.classroom_pickup_list(org,a.household_id,a.participant_id))
        order by r.name,p.last_name,p.first_name,a.id),'[]')
      from private.classroom_attendance a join public.organization_people p on (p.organization_id,p.id)=(a.organization_id,a.participant_id)
      join private.classroom_rooms r on (r.organization_id,r.id)=(a.organization_id,a.room_id)
      where (a.organization_id,a.session_id)=(org,session_key) and (station.room_id is null or a.room_id=station.room_id));
  when 'checkout' then return private.classroom_checkout(org,station,session_key,p_payload);
  when 'print_queue','print_claim','print_release','print_ack','arrival_lookup','arrival_complete' then
    return private.classroom_arrival(org,station,session_key,p_action,p_payload);
  else raise exception 'Unknown Classroom station action' using errcode='22023';
  end case;
end
$$;

revoke all on function private.classroom_family_giving_totals(uuid,uuid),private.classroom_family_allergy_profiles(uuid,jsonb),
  private.classroom_report_staff_role(uuid),private.classroom_report_rows(uuid,uuid,uuid,boolean,uuid),
  private.classroom_set_own_treats(uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.classroom_family_allergy_profiles(uuid,jsonb) to authenticated;

notify pgrst,'reload schema';
