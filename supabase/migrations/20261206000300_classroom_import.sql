-- Planning Center source IDs identify records only within one organization.
-- The child classification comes from the source household relationship, not age or grade.
create table private.classroom_planning_households (
  organization_id uuid not null,
  external_id text not null check (length(external_id) between 1 and 100),
  household_id uuid not null,
  primary key (organization_id, external_id),
  unique (organization_id, household_id),
  foreign key (organization_id, household_id) references public.households(organization_id, id)
);
create table private.classroom_planning_children (
  organization_id uuid not null,
  external_id text not null check (length(external_id) between 1 and 100),
  person_id uuid not null,
  primary key (organization_id, external_id),
  unique (organization_id, person_id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);
create table private.classroom_planning_import_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  actor_user_id uuid not null references auth.users(id) on delete cascade,
  plan_hash bytea not null,
  expires_at timestamptz not null default (clock_timestamp() + interval '30 minutes')
);
create index classroom_planning_import_reviews_by_actor
  on private.classroom_planning_import_reviews (organization_id, actor_user_id, expires_at);
alter table private.classroom_planning_import_reviews enable row level security;
alter table private.classroom_planning_households enable row level security;
alter table private.classroom_planning_children enable row level security;
revoke all on private.classroom_planning_households, private.classroom_planning_children, private.classroom_planning_import_reviews
  from public, anon, authenticated, service_role;

create function private.classroom_import_note(existing text, incoming text) returns text
language sql immutable set search_path = '' as $$
  select case
    when incoming is null or strpos(coalesce(existing, ''), incoming) > 0 then existing
    else concat_ws(E'\n\n', nullif(existing, ''), incoming)
  end
$$;

create function private.classroom_import_child_plan(p_org uuid, p_home uuid, p_row jsonb) returns jsonb
language plpgsql set search_path = '' as $$
<<child_plan>>
declare
  external_id text := nullif(btrim(p_row->>'child_id'), '');
  first_name text := nullif(btrim(p_row->>'first_name'), '');
  last_name text := nullif(btrim(p_row->>'last_name'), '');
  birthday text := nullif(btrim(p_row->>'birth_date'), '');
  birth_date date;
  grade_value text := nullif(btrim(p_row->>'grade'), '');
  medical text := nullif(btrim(p_row->>'medical_notes'), '');
  emergency text := nullif(btrim(p_row->>'emergency_note'), '');
  treats boolean;
  allergies text[] := '{}';
  supplied_allergies text[];
  current_person public.organization_people;
  current_details private.member_intake_person_details;
  current_profile private.classroom_participant_profiles;
  child_id uuid;
  matches uuid[];
  changes text[] := '{}';
begin
  if jsonb_typeof(p_row) is distinct from 'object' or external_id is null or length(external_id) > 100
    or first_name is null or length(first_name) > 100 or last_name is null or length(last_name) > 100
    or length(grade_value) > 40
    or (p_row ? 'own_treats' and jsonb_typeof(p_row->'own_treats') is distinct from 'boolean')
    or (p_row ? 'allergies' and jsonb_typeof(p_row->'allergies') is distinct from 'array')
  then raise exception 'Check child IDs, names, grades and allergy fields in the export.' using errcode = '22023'; end if;
  if birthday is not null then
    begin
      if birthday !~ '^\d{4}-\d{2}-\d{2}$' then raise invalid_datetime_format; end if;
      birth_date := birthday::date;
      if birth_date > current_date then raise datetime_field_overflow; end if;
    exception when invalid_datetime_format or datetime_field_overflow then
      raise exception 'A child has an invalid date of birth.' using errcode = '22023';
    end;
  end if;

  select array_agg(label order by first_position) into supplied_allergies
  from (
    select (array_agg(btrim(value) order by position))[1] as label, min(position) as first_position
    from jsonb_array_elements_text(coalesce(p_row->'allergies', '[]'::jsonb)) with ordinality as entry(value, position)
    where nullif(btrim(value), '') is not null
    group by lower(btrim(value))
  ) source;

  select link.person_id into child_id from private.classroom_planning_children link
  where link.organization_id = p_org and link.external_id = child_plan.external_id;
  if child_id is not null then
    if not exists (
      select 1 from public.household_members m
      where (m.organization_id, m.household_id, m.person_id) = (p_org, p_home, child_id)
        and m.relationship = 'child' and m.active
    ) then
      raise exception 'A mapped child belongs to a different or inactive household. Review the household before importing.'
        using errcode = '23505';
    end if;
  elsif p_home is not null then
    select array_agg(p.id) into matches
    from public.household_members m
    join public.organization_people p on (p.organization_id, p.id) = (m.organization_id, m.person_id)
    where m.organization_id = p_org and m.household_id = p_home and m.relationship = 'child' and m.active
      and lower(btrim(p.first_name)) = lower(child_plan.first_name)
      and lower(btrim(p.last_name)) = lower(child_plan.last_name);
    if cardinality(matches) > 1 then
      select array_agg(d.person_id) into matches from private.member_intake_person_details d
      where d.organization_id = p_org and d.person_id = any(matches) and d.birth_date = child_plan.birth_date;
      if coalesce(cardinality(matches), 0) <> 1 then
        raise exception 'A child name matches several members. Review dates of birth before importing.' using errcode = '23505';
      end if;
    end if;
    child_id := matches[1];
    if exists (select 1 from private.classroom_planning_children l
      where l.organization_id = p_org and l.person_id = child_id and l.external_id <> child_plan.external_id)
    then raise exception 'A child is linked to a different Planning Center ID.' using errcode = '23505'; end if;
  end if;

  if child_id is not null then
    select * into current_person from public.organization_people where organization_id = p_org and id = child_id for update;
    select * into current_details from private.member_intake_person_details where organization_id = p_org and person_id = child_id for update;
    select * into current_profile from private.classroom_participant_profiles where organization_id = p_org and person_id = child_id for update;
    if not exists (select 1 from private.classroom_planning_children l where l.organization_id = p_org
      and l.external_id = child_plan.external_id)
      and birth_date is not null and current_details.birth_date is not null and birth_date <> current_details.birth_date
    then raise exception 'A child name matches a different date of birth. Review the household before importing.' using errcode = '23505'; end if;
  end if;

  select coalesce(array_agg(label order by first_position), '{}'::text[]) into allergies
  from (
    select (array_agg(value order by position))[1] as label, min(position) as first_position
    from unnest(coalesce(current_profile.allergies, '{}') || coalesce(supplied_allergies, '{}')) with ordinality as entry(value, position)
    group by lower(btrim(value))
  ) combined;
  medical := private.classroom_import_note(current_profile.medical_notes, medical);
  emergency := private.classroom_import_note(current_profile.emergency_note, emergency);
  treats := coalesce((p_row->>'own_treats')::boolean, current_profile.own_treats, false);
  birth_date := coalesce(birth_date, current_details.birth_date);
  grade_value := coalesce(grade_value, current_details.grade);
  if cardinality(allergies) > 30 or exists (select 1 from unnest(allergies) value where length(value) > 120)
    or length(array_to_string(allergies, '')) > 2000 or length(medical) > 2000 or length(emergency) > 2000
  then raise exception 'A combined allergy or medical field exceeds the profile limit. Review the existing profile and CSV before importing.'
    using errcode = '22023'; end if;

  if child_id is not null then
    changes := array_remove(array[
      case when first_name is distinct from current_person.first_name then 'first name' end,
      case when last_name is distinct from current_person.last_name then 'last name' end,
      case when birth_date is distinct from current_details.birth_date then 'date of birth' end,
      case when grade_value is distinct from current_details.grade then 'grade' end,
      case when allergies is distinct from coalesce(current_profile.allergies, '{}') then 'allergies (merged)' end,
      case when medical is distinct from current_profile.medical_notes then 'medical notes (appended)' end,
      case when emergency is distinct from current_profile.emergency_note then 'emergency note (appended)' end,
      case when treats is distinct from coalesce(current_profile.own_treats, false) then 'own treats' end
    ], null);
  end if;
  return jsonb_build_object(
    'external_id', external_id, 'person_id', child_id, 'first_name', first_name, 'last_name', last_name,
    'birth_date', birth_date, 'grade', grade_value, 'allergies', to_jsonb(allergies),
    'medical_notes', medical, 'emergency_note', emergency, 'own_treats', treats,
    'changes', to_jsonb(changes), 'source_has_allergies', coalesce(cardinality(supplied_allergies), 0) > 0,
    'source_has_notes', nullif(btrim(p_row->>'medical_notes'), '') is not null or nullif(btrim(p_row->>'emergency_note'), '') is not null,
    'revision', current_person.updated_at, 'old_details', to_jsonb(current_details), 'old_profile', to_jsonb(current_profile)
  );
end
$$;

create function private.classroom_import_household_plan(p_org uuid, p_row jsonb) returns jsonb
language plpgsql set search_path = '' as $$
<<household_plan>>
declare
  external_id text := nullif(btrim(p_row->>'household_id'), '');
  household_name text := nullif(btrim(p_row->>'name'), '');
  adult jsonb;
  adult_id uuid;
  adult_home uuid;
  mapped_home uuid;
  home uuid;
  household_revision integer;
  children jsonb;
  child jsonb;
  child_count integer;
begin
  if jsonb_typeof(p_row) is distinct from 'object' or external_id is null or length(external_id) > 100
    or household_name is null or length(household_name) > 150
    or jsonb_typeof(p_row->'children') is distinct from 'array'
  then raise exception 'Check household IDs, names and child rows in the export.' using errcode = '22023'; end if;
  child_count := jsonb_array_length(p_row->'children');
  if child_count not between 1 and 100 then
    raise exception 'Each imported household must contain 1 to 100 children.' using errcode = '22023';
  end if;
  adult := private.member_intake_contact(p_row->'adult', false);
  if adult->>'email' is null and adult->>'phone' is null then
    raise exception 'Each household needs a primary adult email address or phone number.' using errcode = '22023';
  end if;

  adult_id := private.member_intake_match(p_org, adult, null, null, null);
  if adult_id is not null then
    perform 1 from public.organization_people p
    where (p.organization_id, p.id) = (p_org, adult_id)
      and not p.is_child
      and lower(btrim(p.first_name)) = lower(adult->>'first_name')
      and lower(btrim(p.last_name)) = lower(adult->>'last_name') for update;
    if not found then
      raise exception 'A primary adult contact matches a different person. Review their contact and household first.'
        using errcode = '23505';
    end if;
    adult_home := private.member_intake_household_of(p_org, adult_id);
  end if;

  select l.household_id into mapped_home from private.classroom_planning_households l
  where l.organization_id = p_org and l.external_id = household_plan.external_id;
  if mapped_home is not null and adult_home is distinct from mapped_home then
    raise exception 'A mapped household has a different primary adult. Review the household before importing.'
      using errcode = '23505';
  end if;
  home := coalesce(mapped_home, adult_home);
  if home is not null then
    select h.revision into household_revision from public.households h
    join public.household_members m on (m.organization_id, m.household_id) = (h.organization_id, h.id)
    where (h.organization_id, h.id) = (p_org, home) and h.status = 'active'
      and m.person_id = adult_id and m.relationship = 'adult' and m.active for update of h, m;
    if not found or exists (select 1 from private.classroom_planning_households l
      where l.organization_id = p_org and l.household_id = home and l.external_id <> household_plan.external_id)
    then raise exception 'A matching household is unavailable or linked to a different Planning Center ID.' using errcode = '23505'; end if;
  end if;

  children := '[]'::jsonb;
  for child in select value from jsonb_array_elements(p_row->'children') loop
    children := children || jsonb_build_array(private.classroom_import_child_plan(p_org, home, child));
  end loop;
  return jsonb_build_object('external_id', external_id, 'name', household_name, 'household_id', home,
    'adult_id', adult_id, 'adult', adult, 'revision', household_revision, 'children', children);
end
$$;

create function private.classroom_apply_import_plan(p_org uuid, p_plan jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  household jsonb;
  child jsonb;
  adult jsonb;
  home uuid;
  guardian uuid;
  child_id uuid;
  child_allergies text[];
begin
  insert into private.member_intake_write_context (backend_id, transaction_id, organization_id, actor_user_id)
  values (pg_backend_pid(), txid_current(), p_org, auth.uid());
  for household in select value from jsonb_array_elements(p_plan) loop
    home := (household->>'household_id')::uuid;
    guardian := (household->>'adult_id')::uuid;
    adult := household->'adult';
    if home is null then
      if guardian is null then guardian := private.member_intake_person(p_org, null, adult, false); end if;
      insert into public.households (organization_id, name) values (p_org, household->>'name') returning id into home;
      insert into public.household_members (organization_id, household_id, person_id, relationship, is_family_manager)
      values (p_org, home, guardian, 'adult', true);
    end if;
    insert into private.classroom_planning_households (organization_id, external_id, household_id)
    values (p_org, household->>'external_id', home) on conflict (organization_id, external_id) do nothing;

    for child in select value from jsonb_array_elements(household->'children') loop
      child_id := (child->>'person_id')::uuid;
      if child_id is null then
        insert into public.organization_people (organization_id, first_name, last_name, is_child)
        values (p_org, child->>'first_name', child->>'last_name', true) returning id into child_id;
        insert into public.household_members (organization_id, household_id, person_id, relationship)
        values (p_org, home, child_id, 'child');
      else
        update public.organization_people p set first_name = child->>'first_name', last_name = child->>'last_name', is_child = true
        where (p.organization_id, p.id) = (p_org, child_id)
          and (p.first_name, p.last_name, p.is_child) is distinct from (child->>'first_name', child->>'last_name', true);
      end if;
      insert into private.classroom_planning_children (organization_id, external_id, person_id)
      values (p_org, child->>'external_id', child_id) on conflict (organization_id, external_id) do nothing;

      if child->>'birth_date' is not null or child->>'grade' is not null then
        insert into private.member_intake_person_details as stored (organization_id, person_id, birth_date, grade)
        values (p_org, child_id, (child->>'birth_date')::date, child->>'grade')
        on conflict (organization_id, person_id) do update set birth_date = excluded.birth_date, grade = excluded.grade
        where (stored.birth_date, stored.grade) is distinct from (excluded.birth_date, excluded.grade);
      end if;
      select array(select jsonb_array_elements_text(child->'allergies')) into child_allergies;
      if cardinality(child_allergies) > 0 or child->>'medical_notes' is not null
        or child->>'emergency_note' is not null or (child->>'own_treats')::boolean
        or exists (select 1 from private.classroom_participant_profiles p where (p.organization_id, p.person_id) = (p_org, child_id))
      then
        insert into private.classroom_participant_profiles as stored (organization_id, person_id, allergies, medical_notes, emergency_note, own_treats)
        values (p_org, child_id, child_allergies, child->>'medical_notes', child->>'emergency_note', (child->>'own_treats')::boolean)
        on conflict (organization_id, person_id) do update
        set allergies = excluded.allergies, medical_notes = excluded.medical_notes, emergency_note = excluded.emergency_note,
          own_treats = excluded.own_treats,
          allergy_confirmed_at = case when (stored.allergies, stored.emergency_note) is distinct from
            (excluded.allergies, excluded.emergency_note) then null else stored.allergy_confirmed_at end
        where (stored.allergies, stored.medical_notes, stored.emergency_note, stored.own_treats) is distinct from
          (excluded.allergies, excluded.medical_notes, excluded.emergency_note, excluded.own_treats);
      end if;
    end loop;
  end loop;
  delete from private.member_intake_write_context
  where backend_id = pg_backend_pid() and transaction_id = txid_current_if_assigned();
end
$$;

create function public.classroom_planning_center_import(p_org uuid, p_rows jsonb, p_confirmation text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  plan jsonb := '[]';
  import_row jsonb;
  verdict jsonb;
  review_id uuid;
  fingerprint bytea;
  child_count integer;
begin
  if auth.uid() is null then raise exception 'Check-In administrator access is required.' using errcode = '42501'; end if;
  if p_org is null and p_rows is null and p_confirmation is null then
    return jsonb_build_object('organizations', (select coalesce(jsonb_agg(
      jsonb_build_object('id', o.id, 'name', o.name) order by o.name, o.id), '[]')
      from public.organizations o where private.classroom_staff_role(o.id, auth.uid()) = 'admin'));
  end if;
  if private.classroom_staff_role(p_org, auth.uid()) is distinct from 'admin' then
    raise exception 'Check-In administrator access is required.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or pg_column_size(p_rows) > 2500000 then
    raise exception 'Choose a valid household and children export under 2 MB.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) not between 1 and 1000 then
    raise exception 'Import 1 to 1,000 households per file.' using errcode = '22023';
  end if;

  -- Serialize with normal member intake so concurrent imports can't assign the same contact to two households.
  perform pg_advisory_xact_lock(hashtextextended(p_org::text, 0));
  if private.classroom_staff_role(p_org, auth.uid()) is distinct from 'admin' then
    raise exception 'Check-In administrator access is required.' using errcode = '42501';
  end if;
  for import_row in select value from jsonb_array_elements(p_rows) loop
    plan := plan || jsonb_build_array(private.classroom_import_household_plan(p_org, import_row));
  end loop;
  select count(*) into child_count
  from jsonb_array_elements(plan) h cross join lateral jsonb_array_elements(h.value->'children') c;
  if child_count > 1500 then raise exception 'Import at most 1,500 children per file.' using errcode = '22023'; end if;

  if exists (
    select 1 from jsonb_array_elements(plan) h
    group by h.value->>'external_id' having count(*) > 1
  ) or exists (
    select 1 from jsonb_array_elements(plan) h
    group by coalesce(h.value->>'adult_id', lower(h.value#>>'{adult,email}'),
      private.member_intake_phone(h.value#>>'{adult,phone}'))
    having count(*) > 1
  ) or exists (
    select 1 from jsonb_array_elements(plan) h cross join lateral jsonb_array_elements(h.value->'children') c
    group by c.value->>'external_id' having count(*) > 1
  ) or exists (
    select 1 from jsonb_array_elements(plan) h cross join lateral jsonb_array_elements(h.value->'children') c
    where c.value->>'person_id' is not null group by c.value->>'person_id' having count(*) > 1
  ) then raise exception 'Source IDs or contact records overlap. Review the CSV before importing.' using errcode = '23505'; end if;

  fingerprint := sha256(convert_to(plan::text, 'UTF8'));
  if p_confirmation is null then
    delete from private.classroom_planning_import_reviews r
    where r.organization_id = p_org and r.actor_user_id = auth.uid() and r.expires_at <= clock_timestamp();
    insert into private.classroom_planning_import_reviews (organization_id, actor_user_id, plan_hash)
    values (p_org, auth.uid(), fingerprint) returning id into review_id;
  else
    delete from private.classroom_planning_import_reviews r
    where r.organization_id = p_org and r.actor_user_id = auth.uid() and r.expires_at > clock_timestamp()
      and r.id::text = p_confirmation and r.plan_hash = fingerprint;
    if not found then
      raise exception 'The data changed or the review expired. Run a new dry run.' using errcode = '40001';
    end if;
  end if;

  with households as (
    select value as row_data, position from jsonb_array_elements(plan) with ordinality as h(value, position)
  ), children as (
    select h.position as household_position, c.position, c.value as row_data
    from households h cross join lateral jsonb_array_elements(h.row_data->'children') with ordinality as c(value, position)
  )
  select jsonb_build_object(
    'confirmation', review_id,
    'households_matched', (select count(*) from households where row_data->>'household_id' is not null),
    'households_created', (select count(*) from households where row_data->>'household_id' is null),
    'children_matched', (select count(*) from children where row_data->>'person_id' is not null),
    'children_created', (select count(*) from children where row_data->>'person_id' is null),
    'children_with_allergies', (select count(*) from children where (row_data->>'source_has_allergies')::boolean),
    'children_with_notes', (select count(*) from children where (row_data->>'source_has_notes')::boolean),
    'changes', (select coalesce(jsonb_agg(jsonb_build_object(
      'label', concat_ws(' ', row_data->>'first_name', row_data->>'last_name'), 'fields', row_data->'changes')
      order by household_position, position), '[]') from children where jsonb_array_length(row_data->'changes') > 0)
  ) into verdict;
  if p_confirmation is not null then perform private.classroom_apply_import_plan(p_org, plan); end if;
  return verdict;
end
$$;

revoke all on function private.classroom_import_note(text, text), private.classroom_import_child_plan(uuid, uuid, jsonb),
  private.classroom_import_household_plan(uuid, jsonb), private.classroom_apply_import_plan(uuid, jsonb),
  public.classroom_planning_center_import(uuid, jsonb, text) from public, anon, authenticated, service_role;
grant execute on function public.classroom_planning_center_import(uuid, jsonb, text) to authenticated;
notify pgrst, 'reload schema';
