-- Family check-in uses the verified tenant Person and existing household links.
create table private.classroom_geofence_prompts (
  organization_id uuid not null,
  session_id uuid not null,
  parent_user_id uuid not null references auth.users(id) on delete cascade,
  fired_at timestamptz not null default clock_timestamp(),
  primary key (organization_id, session_id, parent_user_id),
  foreign key (organization_id, session_id) references private.classroom_sessions(organization_id, id)
);

create table private.classroom_family_profile_events (
  organization_id uuid not null,
  person_id uuid not null,
  actor_user_id uuid not null references auth.users(id),
  updated_at timestamptz not null default clock_timestamp(),
  allergy_confirmed boolean not null,
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

alter table private.classroom_geofence_prompts enable row level security;
alter table private.classroom_family_profile_events enable row level security;
revoke all on private.classroom_geofence_prompts, private.classroom_family_profile_events
  from public, anon, authenticated;

create function private.classroom_family_households(p_actor uuid, p_org uuid)
returns table(organization_id uuid, household_id uuid, name text, checkin_contact_id uuid, can_edit boolean)
language sql stable set search_path = '' as $$
  select h.organization_id, h.id, h.name, a.person_id, a.is_family_manager
  from public.portal_account_links l
  join public.household_members a
    on (a.organization_id, a.person_id) = (l.organization_id, l.person_id)
  join public.households h
    on (h.organization_id, h.id) = (a.organization_id, a.household_id)
  where l.user_id = p_actor and l.active
    and (p_org is null or l.organization_id = p_org)
    and a.active and a.relationship = 'adult' and h.status = 'active'
    and private.verified_member_person(l.organization_id, p_actor) = l.person_id
$$;

create function private.classroom_family_participants(p_org uuid, p_household uuid, p_member uuid, p_manager boolean)
returns table(person_id uuid, relationship text, can_edit boolean)
language sql stable set search_path = '' as $$
  select m.person_id, m.relationship, m.person_id = p_member or (p_manager and m.relationship = 'child')
  from public.household_members m
  where (m.organization_id, m.household_id) = (p_org, p_household) and m.active
    and private.classroom_checkin_contact_allowed(p_org, p_household, m.person_id, p_member)
$$;

create function private.classroom_family_session_open(p_session private.classroom_sessions, p_at timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select p_at >= p_session.starts_at - make_interval(mins => p_session.opens_minutes_before)
     and p_at < p_session.ends_at
$$;

create function private.classroom_family_receipt(p_receipt jsonb, p_session_name text)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_receipt->'id', 'session_id', p_receipt->'session_id', 'household_id', p_receipt->'household_id',
    'session_name', p_session_name, 'security_code', p_receipt->'security_code', 'scan_token', p_receipt->'scan_token',
    'print_mode', p_receipt->'print_mode', 'created_at', p_receipt->'created_at', 'printed_at', p_receipt->'printed_at',
    'labels_collected_at', p_receipt->'labels_collected_at', 'state', p_receipt->'state',
    'participants', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', child->'id', 'participant_id', child->'participant_id', 'name', child->'name', 'room_name', child->'room_name',
      'status', child->'status', 'checked_in_at', child->'checked_in_at'
    )), '[]'::jsonb) from jsonb_array_elements(p_receipt->'participants') child)
  )
$$;

create function private.classroom_checkin_family(p_action text, p_payload jsonb, p_organization uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  tenant uuid := p_organization;
  payload jsonb := coalesce(p_payload, '{}'::jsonb);
  organizations jsonb;
  selected_household record;
  target_session_id uuid;
  selected_session private.classroom_sessions%rowtype;
  selected_person public.organization_people%rowtype;
  demographics private.member_intake_person_details%rowtype;
  profile private.classroom_participant_profiles%rowtype;
  participant_id uuid;
  household_id uuid;
  new_first_name text;
  new_last_name text;
  birth_date date;
  grade text;
  allergies text[];
  emergency_note text;
  medical_notes text;
  own_treats boolean;
  confirmed boolean;
  version text;
  added integer;
  checked_at timestamptz := clock_timestamp();
begin
  if actor is null or not private.outreach_verified(actor) then
    raise exception 'Sign in with a verified account.' using errcode = '42501';
  end if;
  if jsonb_typeof(payload) <> 'object' then
    raise exception 'Invalid check-in request.' using errcode = '22023';
  end if;

  if p_action = 'context' then
    select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name) order by o.name, o.id), '[]'::jsonb)
    into organizations
    from public.organizations o
    where o.id in (select h.organization_id from private.classroom_family_households(actor, null) h);
    if tenant is null and jsonb_array_length(organizations) = 1 then
      tenant := (organizations->0->>'id')::uuid;
    end if;
    if tenant is null then
      return jsonb_build_object('organizations', organizations);
    end if;
  end if;

  if not exists (select 1 from private.classroom_family_households(actor, tenant) where organization_id = tenant) then
    raise exception 'Check-in requires a verified adult account linked to an active household.' using errcode = '42501';
  end if;

  if p_action = 'context' then
    perform private.classroom_expire(tenant, null);
    return jsonb_build_object(
      'organization', (select jsonb_build_object('id', o.id, 'name', o.name) from public.organizations o where o.id = tenant),
      'organizations', organizations,
      'households', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', h.household_id, 'name', h.name, 'can_edit', h.can_edit,
          'participants', (
            select coalesce(jsonb_agg(jsonb_build_object(
              'id', p.id, 'first_name', p.first_name, 'last_name', p.last_name, 'can_edit', member.can_edit,
              'allergy_review_due', (member.can_edit or member.relationship = 'child')
                and (k.allergy_confirmed_at is null or k.allergy_confirmed_at <= checked_at - interval '6 months')
            ) || case when member.can_edit then jsonb_build_object(
              'birth_date', d.birth_date, 'grade', d.grade,
              'allergies', coalesce(k.allergies, '{}'::text[]), 'emergency_note', k.emergency_note,
              'medical_notes', k.medical_notes, 'own_treats', coalesce(k.own_treats, false),
              'allergy_confirmed_at', k.allergy_confirmed_at,
              'version', concat_ws('/', p.xmin::text, coalesce(d.xmin::text, ''), coalesce(k.xmin::text, ''))
            ) else '{}'::jsonb end order by p.last_name, p.first_name, p.id), '[]'::jsonb)
            from private.classroom_family_participants(h.organization_id, h.household_id, h.checkin_contact_id, h.can_edit) member
            join public.organization_people p on (p.organization_id, p.id) = (h.organization_id, member.person_id)
            left join private.member_intake_person_details d on (d.organization_id, d.person_id) = (p.organization_id, p.id)
            left join private.classroom_participant_profiles k on (k.organization_id, k.person_id) = (p.organization_id, p.id)
          )
        ) order by h.name, h.household_id), '[]'::jsonb)
        from private.classroom_family_households(actor, tenant) h
      ),
      'sessions', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', s.id, 'name', s.name, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'print_mode', s.print_mode,
          'campus', jsonb_build_object('id', c.id, 'name', c.name, 'time_zone', c.time_zone, 'latitude', c.latitude,
                                      'longitude', c.longitude, 'radius_miles', c.radius_miles),
          'rooms', (
            select coalesce(jsonb_agg(jsonb_build_object(
              'id', r.id, 'name', r.name, 'eligible_people_by_household', (
                select coalesce(jsonb_object_agg(allowed.household_id, allowed.people), '{}'::jsonb)
                from (
                  select h.household_id, jsonb_agg(member.person_id order by member.person_id) as people
                  from private.classroom_family_households(actor, tenant) h
                  cross join lateral private.classroom_family_participants(h.organization_id, h.household_id, h.checkin_contact_id, h.can_edit) member
                  where private.classroom_eligible(tenant, r.id, member.person_id,
                    private.classroom_campus_local_date(tenant,s.campus_id,s.starts_at), h.household_id)
                  group by h.household_id
                ) allowed
              )
            ) order by r.name, r.id), '[]'::jsonb)
            from private.classroom_rooms r
            where (r.organization_id, r.campus_id) = (s.organization_id, s.campus_id) and r.active
          )
        ) order by s.starts_at, s.name, s.id), '[]'::jsonb)
        from private.classroom_sessions s
        join private.classroom_campuses c on (c.organization_id, c.id) = (s.organization_id, s.campus_id)
        where s.organization_id = tenant and private.classroom_family_session_open(s, checked_at)
      ),
      'receipts', (
        select coalesce(jsonb_agg(receipt.view order by receipt.created_at desc), '[]'::jsonb)
        from (
          select r.created_at, private.classroom_family_receipt(private.classroom_receipt_view(tenant, r.id), s.name) as view
          from private.classroom_receipts r
          join private.classroom_sessions s on (s.organization_id, s.id) = (r.organization_id, r.session_id)
          join private.classroom_family_households(actor, tenant) h
            on (h.organization_id, h.household_id) = (r.organization_id, r.household_id)
          where r.organization_id = tenant
            and r.created_at >= checked_at - interval '30 days'
            and (h.checkin_contact_id in (r.checkin_contact_id, r.dropoff_person_id) or h.can_edit or exists (
              select 1 from private.classroom_attendance own
              where (own.organization_id, own.receipt_id, own.participant_id) = (r.organization_id, r.id, h.checkin_contact_id)
            ))
            and not exists (
              select 1 from private.classroom_attendance a
              where (a.organization_id, a.receipt_id) = (r.organization_id, r.id)
                and not private.classroom_checkin_contact_allowed(tenant, h.household_id, a.participant_id, h.checkin_contact_id)
            )
          order by r.created_at desc limit 30
        ) receipt
      )
    );
  end if;

  if p_action = 'geofence_prompt' then
    -- The client checks the device position locally. This request never accepts coordinates.
    if (payload - 'session_id') <> '{}'::jsonb then
      raise exception 'Invalid nearby prompt request.' using errcode = '22023';
    end if;
    target_session_id := (payload->>'session_id')::uuid;
    insert into private.classroom_geofence_prompts (organization_id, session_id, parent_user_id)
    select s.organization_id, s.id, actor
    from private.classroom_sessions s
    join private.classroom_campuses c on (c.organization_id, c.id) = (s.organization_id, s.campus_id)
    where s.organization_id = tenant and s.id = target_session_id and private.classroom_family_session_open(s, checked_at)
      and c.latitude is not null and c.longitude is not null
    on conflict do nothing;
    get diagnostics added = row_count;
    return jsonb_build_object('prompt', added = 1);
  end if;

  household_id := (payload->>'household_id')::uuid;
  -- Membership writes also lock this row. Recheck the person's current role after the lock.
  perform 1 from public.households h where (h.organization_id, h.id) = (tenant, household_id) for update;
  select h.* into selected_household from private.classroom_family_households(actor, tenant) h
  where h.household_id = (payload->>'household_id')::uuid;
  if not found then
    raise exception 'This household is unavailable.' using errcode = '42501';
  end if;

  if p_action = 'precheck' then
    select s.* into selected_session from private.classroom_sessions s
    where s.organization_id = tenant and s.id = (payload->>'session_id')::uuid;
    if not found or not private.classroom_family_session_open(selected_session, clock_timestamp()) then
      raise exception 'This session is outside its check-in window.' using errcode = '22023';
    end if;
    return private.classroom_family_receipt(private.classroom_issue_receipt(tenant, selected_session.id, null, household_id,
      selected_household.checkin_contact_id, payload->'participants', true, payload->>'print_mode'), selected_session.name);
  end if;

  if p_action is distinct from 'update_profile' then
    raise exception 'Check-in action is unavailable.' using errcode = '42501';
  end if;
  participant_id := coalesce(payload->>'person_id', payload->>'participant_id')::uuid;
  select p.* into selected_person from public.organization_people p
  where (p.organization_id, p.id) = (tenant, participant_id) for update;
  if not exists (
    select 1 from private.classroom_family_participants(tenant, household_id, selected_household.checkin_contact_id, selected_household.can_edit) member
    where member.person_id = participant_id and member.can_edit
  ) then
    raise exception 'You can edit your own profile or a child’s profile if you are their household manager.' using errcode = '42501';
  end if;
  select d.* into demographics from private.member_intake_person_details d
  where (d.organization_id, d.person_id) = (tenant, participant_id) for update;
  select k.* into profile from private.classroom_participant_profiles k
  where (k.organization_id, k.person_id) = (tenant, participant_id) for update;
  select concat_ws('/', p.xmin::text, coalesce(d.xmin::text, ''), coalesce(k.xmin::text, '')) into version
  from public.organization_people p
  left join private.member_intake_person_details d on (d.organization_id, d.person_id) = (p.organization_id, p.id)
  left join private.classroom_participant_profiles k on (k.organization_id, k.person_id) = (p.organization_id, p.id)
  where (p.organization_id, p.id) = (tenant, participant_id);
  if payload->>'version' is distinct from version then
    raise exception 'This profile changed. Refresh before saving.' using errcode = '40001';
  end if;

  new_first_name := btrim(coalesce(payload->>'first_name', selected_person.first_name));
  new_last_name := btrim(coalesce(payload->>'last_name', selected_person.last_name));
  birth_date := case when payload ? 'birth_date' then nullif(payload->>'birth_date', '')::date else demographics.birth_date end;
  grade := case when payload ? 'grade' then nullif(btrim(payload->>'grade'), '') else demographics.grade end;
  own_treats := case when payload ? 'own_treats' then (payload->>'own_treats')::boolean else coalesce(profile.own_treats, false) end;
  confirmed := coalesce((payload->>'confirm_allergies')::boolean, false);
  emergency_note := case when payload ? 'emergency_note' then nullif(btrim(payload->>'emergency_note'), '') else profile.emergency_note end;
  medical_notes := case when payload ? 'medical_notes' then nullif(btrim(payload->>'medical_notes'), '') else profile.medical_notes end;
  allergies := coalesce(profile.allergies, '{}'::text[]);
  if payload ? 'allergies' then
    if jsonb_typeof(payload->'allergies') <> 'array' then
      raise exception 'Enter one allergy per line.' using errcode = '22023';
    end if;
    if jsonb_array_length(payload->'allergies') > 30 or exists (
      select 1 from jsonb_array_elements(payload->'allergies') entry
      where jsonb_typeof(entry) <> 'string' or length(btrim(entry #>> '{}')) not between 1 and 100
    ) then raise exception 'Enter up to 30 allergies of 100 characters each.' using errcode = '22023'; end if;
    select coalesce(array_agg(btrim(entry) order by ordinal), '{}'::text[]) into allergies
    from jsonb_array_elements_text(payload->'allergies') with ordinality e(entry, ordinal);
  end if;
  if length(new_first_name) not between 1 and 100 or length(new_last_name) not between 1 and 100
     or (birth_date is not null and (not isfinite(birth_date) or birth_date > current_date)) or length(grade) > 40
     or length(array_to_string(allergies, '')) > 2000
     or length(emergency_note) > 2000 or length(medical_notes) > 2000 or own_treats is null then
    raise exception 'Check the profile fields and try again.' using errcode = '22023';
  end if;

  if (new_first_name, new_last_name) <> (selected_person.first_name, selected_person.last_name) then
    -- Reuse the existing protected member-write path after authorizing the household and participant.
    insert into private.member_intake_write_context values (pg_backend_pid(), txid_current(), tenant, actor);
    update public.organization_people p set first_name = new_first_name, last_name = new_last_name
    where (p.organization_id, p.id) = (tenant, participant_id);
    delete from private.member_intake_write_context where backend_id = pg_backend_pid() and transaction_id = txid_current();
  end if;
  insert into private.member_intake_person_details (organization_id, person_id, birth_date, age, grade)
  values (tenant, participant_id, birth_date,
    case when extract(year from age(current_date, birth_date)) <= 120
         then extract(year from age(current_date, birth_date))::int
         when birth_date is null and demographics.birth_date is null then demographics.age end, grade)
  on conflict on constraint member_intake_person_details_pkey do update set
    birth_date = excluded.birth_date, age = excluded.age, grade = excluded.grade;
  insert into private.classroom_participant_profiles (organization_id, person_id, allergies, emergency_note, medical_notes, own_treats, allergy_confirmed_at)
  values (tenant, participant_id, allergies, emergency_note, medical_notes, own_treats,
    case when confirmed then clock_timestamp()
         when allergies = coalesce(profile.allergies, '{}'::text[])
              and emergency_note is not distinct from profile.emergency_note then profile.allergy_confirmed_at end)
  on conflict (organization_id, person_id) do update set allergies = excluded.allergies,
    emergency_note = excluded.emergency_note, medical_notes = excluded.medical_notes,
    own_treats = excluded.own_treats, allergy_confirmed_at = excluded.allergy_confirmed_at;
  insert into private.classroom_family_profile_events (organization_id, person_id, actor_user_id, allergy_confirmed)
  values (tenant, participant_id, actor, confirmed);
  return jsonb_build_object('saved', true);
end
$$;

create function public.classroom_checkin_family(p_action text, p_payload jsonb default '{}'::jsonb, p_organization uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.classroom_checkin_family(p_action, p_payload, p_organization)
$$;

-- Supabase's scheduled worker closes expired pre-check-ins even if no station is open.
-- The station and parent reads also enforce expiry when pg_cron is unavailable.
create function private.classroom_expire_ended_sessions()
returns void language plpgsql set search_path = '' as $$
begin
  perform private.classroom_expire(s.organization_id, s.id)
  from private.classroom_sessions s
  where s.ends_at <= clock_timestamp() and exists (
    select 1 from private.classroom_attendance a
    where (a.organization_id, a.session_id) = (s.organization_id, s.id) and a.status = 'prechecked'
  );
end
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('classroom-no-show-expiry', '* * * * *', 'select private.classroom_expire_ended_sessions()');
  end if;
end
$$;

revoke all on function private.classroom_family_households(uuid, uuid),
  private.classroom_family_participants(uuid, uuid, uuid, boolean),
  private.classroom_family_session_open(private.classroom_sessions, timestamptz), private.classroom_family_receipt(jsonb, text),
  private.classroom_checkin_family(text, jsonb, uuid), public.classroom_checkin_family(text, jsonb, uuid),
  private.classroom_expire_ended_sessions() from public, anon, authenticated, service_role;
grant execute on function private.classroom_checkin_family(text, jsonb, uuid),
  public.classroom_checkin_family(text, jsonb, uuid) to authenticated;

notify pgrst, 'reload schema';
