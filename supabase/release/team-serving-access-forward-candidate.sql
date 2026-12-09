-- Trusted provisioning binds each team to an explicit tenant department.
-- Department affiliation alone never authorizes access to a team schedule.
begin;
set local lock_timeout = '3s';

do $preflight$
begin
  if to_regclass('private.person_serving_entries') is null
     or to_regclass('private.person_serving_background_checks') is null
     or to_regclass('public.person_department_affiliations') is null
     or to_regprocedure('private.people_chain_staff_consistent(uuid,uuid)') is null then
    raise exception 'The People serving foundation is required';
  end if;
end
$preflight$;

lock table private.person_serving_entries in access exclusive mode nowait;

create table private.team_serving_departments (
  organization_id uuid not null,
  team_key text not null check (team_key in ('youth', 'worship')),
  department_id uuid not null,
  primary key (organization_id, team_key),
  unique (organization_id, department_id),
  unique (organization_id, team_key, department_id),
  foreign key (organization_id, department_id) references public.organization_departments(organization_id, id)
);

create table private.team_serving_grants (
  organization_id uuid not null,
  user_id uuid not null,
  person_id uuid not null,
  team_key text not null,
  department_id uuid not null,
  can_manage boolean not null default false,
  effective_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  reason text not null check (length(btrim(reason)) between 1 and 500),
  granted_by uuid not null references auth.users(id),
  primary key (organization_id, user_id, team_key),
  foreign key (organization_id, team_key, department_id)
    references private.team_serving_departments(organization_id, team_key, department_id),
  foreign key (organization_id, user_id) references public.organization_staff_directory(organization_id, user_id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id),
  check (expires_at is null or expires_at > effective_at)
);

alter table private.person_serving_entries add column revision integer not null default 1;
create index person_serving_team_schedule_idx
  on private.person_serving_entries (organization_id, area, area_name, starts_at, id);

create table private.team_serving_changes (
  id bigint generated always as identity primary key,
  organization_id uuid not null,
  team_key text not null,
  entry_id uuid not null,
  actor_id uuid not null references auth.users(id),
  recorded_at timestamptz not null default clock_timestamp(),
  before_state jsonb,
  after_state jsonb,
  check (before_state is not null or after_state is not null)
);

alter table private.team_serving_departments enable row level security;
alter table private.team_serving_grants enable row level security;
alter table private.team_serving_changes enable row level security;
revoke all on private.team_serving_departments, private.team_serving_grants, private.team_serving_changes
  from public, anon, authenticated, service_role;

create function private.team_serving_access()
returns table (organization_id uuid, organization_name text, team_key text, department_id uuid, can_manage boolean)
language sql stable security definer set search_path = '' as $$
  select g.organization_id, o.name, g.team_key, g.department_id, g.can_manage
  from private.team_serving_grants g
  join public.organizations o on o.id = g.organization_id
  join public.organization_departments dept
    on (dept.organization_id, dept.id) = (g.organization_id, g.department_id) and dept.active
  join public.organization_staff_directory staff
    on (staff.organization_id, staff.user_id, staff.person_id) = (g.organization_id, g.user_id, g.person_id)
  join auth.users u on u.id = g.user_id
  where g.user_id = auth.uid() and g.revoked_at is null
    and g.effective_at <= now() and (g.expires_at is null or g.expires_at > now())
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    and private.people_chain_staff_consistent(g.organization_id, g.user_id)
$$;
revoke all on function private.team_serving_access() from public, anon, authenticated, service_role;

create function private.team_serving_workspace(p_action text, p_org uuid, p_team text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  department uuid;
  manages boolean;
  serving_area text;
  team_label text;
  result jsonb;
  allowed_fields text[];
  page_offset integer;
  page_start timestamptz;
  roster_query text;
  entry uuid;
  person uuid;
  role_label text;
  starts_text text;
  starts timestamptz;
  warning_time timestamptz;
  before_entry private.person_serving_entries;
  after_entry private.person_serving_entries;
begin
  if actor is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text) > 4000 then
    raise exception 'Invalid team schedule request' using errcode = '22023';
  end if;

  if p_action = 'context' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'organization_id', a.organization_id, 'organization_name', a.organization_name,
      'team_key', a.team_key, 'team_name', case a.team_key when 'youth' then 'Champion Youth' else 'Worship' end,
      'department_id', a.department_id, 'can_manage', a.can_manage
    ) order by a.organization_name, a.team_key), '[]'::jsonb) into result
    from private.team_serving_access() a;
    return jsonb_build_object('teams', result);
  end if;

  select a.department_id, a.can_manage into department, manages
  from private.team_serving_access() a where a.organization_id = p_org and a.team_key = p_team;
  if not found or (p_action is distinct from 'list' and not manages) then
    raise exception 'Team schedule unavailable' using errcode = '42501';
  end if;

  serving_area := case p_team when 'youth' then 'youth' else 'other' end;
  team_label := case p_team when 'youth' then 'Champion Youth' else 'Worship' end;
  allowed_fields := case p_action
    when 'list' then array['offset', 'from']
    when 'roster' then array['offset', 'search']
    when 'add' then array['person_id', 'role', 'starts_at', 'acknowledge_warning']
    when 'edit' then array['id', 'revision', 'role', 'starts_at', 'acknowledge_warning']
    when 'remove' then array['id', 'revision']
  end;
  if allowed_fields is null or p_payload - allowed_fields <> '{}'::jsonb then
    raise exception 'Unsupported team schedule request' using errcode = '22023';
  end if;

  if p_action in ('list', 'roster') then
    page_offset := coalesce((p_payload->>'offset')::integer, 0);
    if page_offset < 0 or page_offset > 100000 then raise exception 'Invalid page' using errcode = '22023'; end if;

    if p_action = 'list' then
      page_start := (p_payload->>'from')::timestamptz;
      select coalesce(jsonb_agg(to_jsonb(page) order by page.starts_at, page.id), '[]'::jsonb) into result
      from (
        select e.id, e.revision, e.role, e.starts_at, concat_ws(' ', p.first_name, p.last_name) as person_name,
          p_team = 'youth' and not coalesce(c.passed, false) as background_warning
        from private.person_serving_entries e
        join public.organization_people p on (p.organization_id, p.id) = (e.organization_id, e.person_id)
        left join private.person_serving_background_checks c
          on (c.organization_id, c.person_id, c.area) = (e.organization_id, e.person_id, e.area)
        where e.organization_id = p_org and e.area = serving_area and e.area_name = team_label
          and (page_start is null or e.starts_at >= page_start)
        order by e.starts_at, e.id limit 101 offset page_offset
      ) page;
    else
      roster_query := btrim(coalesce(p_payload->>'search', ''));
      if length(roster_query) > 100 then raise exception 'Name search is too long' using errcode = '22023'; end if;
      select coalesce(jsonb_agg(to_jsonb(page) order by page.person_name, page.id), '[]'::jsonb) into result
      from (
        select p.id, concat_ws(' ', p.first_name, p.last_name) as person_name
        from public.person_department_affiliations a
        join public.organization_people p on (p.organization_id, p.id) = (a.organization_id, a.person_id)
        where a.organization_id = p_org and a.department_id = department and a.active
          and a.effective_at <= now() and (a.expires_at is null or a.expires_at > now())
          and strpos(lower(concat_ws(' ', p.first_name, p.last_name)), lower(roster_query)) > 0
        order by person_name, p.id limit 101 offset page_offset
      ) page;
    end if;

    return jsonb_build_object('items', result - 100, 'more', jsonb_array_length(result) > 100);
  end if;

  if p_action = 'add' then
    person := (p_payload->>'person_id')::uuid;
  else
    entry := (p_payload->>'id')::uuid;
    select e.person_id into person from private.person_serving_entries e
    where e.organization_id = p_org and e.area = serving_area and e.area_name = team_label and e.id = entry;
  end if;
  if person is null then raise exception 'Team assignment or volunteer unavailable' using errcode = '42501'; end if;

  -- Use the original staff serving lock to serialize clearance and assignment changes.
  perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':serving:' || person::text, 0));
  -- Serialize with grant, department, staff and Auth updates before rechecking access.
  perform 1 from private.team_serving_grants g
  join public.organization_departments dept on (dept.organization_id, dept.id) = (g.organization_id, g.department_id)
  join public.organization_staff_directory staff
    on (staff.organization_id, staff.user_id, staff.person_id) = (g.organization_id, g.user_id, g.person_id)
  join public.portal_account_links link
    on (link.organization_id, link.person_id, link.user_id) = (g.organization_id, g.person_id, g.user_id)
  join auth.users u on u.id = g.user_id
  where (g.organization_id, g.user_id, g.team_key, g.department_id) = (p_org, actor, p_team, department)
  for share of g, dept, staff, link, u;
  if not found or not exists (select 1 from private.team_serving_access() a
                 where a.organization_id = p_org and a.team_key = p_team and a.department_id = department and a.can_manage) then
    raise exception 'Team schedule unavailable' using errcode = '42501';
  end if;

  if p_action = 'add' then
    perform 1 from public.person_department_affiliations a
    where (a.organization_id, a.department_id, a.person_id) = (p_org, department, person) and a.active
      and a.effective_at <= now() and (a.expires_at is null or a.expires_at > now()) for share;
    if not found then raise exception 'Volunteer unavailable for this team' using errcode = '42501'; end if;
  else
    select e.* into before_entry from private.person_serving_entries e
    where e.organization_id = p_org and e.area = serving_area and e.area_name = team_label and e.id = entry for update;
    if not found then raise exception 'Team assignment unavailable' using errcode = '42501'; end if;
    if before_entry.revision is distinct from (p_payload->>'revision')::integer then
      raise exception 'Assignment changed. Reload the schedule.' using errcode = '40001';
    end if;
  end if;

  if p_action in ('add', 'edit') then
    role_label := btrim(p_payload->>'role');
    starts_text := p_payload->>'starts_at';
    if role_label is null or length(role_label) not between 1 and 100
      or starts_text is null or starts_text !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$' then
      raise exception 'Enter a role and a date and time with a timezone' using errcode = '22023';
    end if;
    starts := starts_text::timestamptz;

    if p_team = 'youth' and not exists (
      select 1 from private.person_serving_background_checks c
      where (c.organization_id, c.person_id, c.area) = (p_org, person, 'youth') and c.passed for share
    ) then
      if p_payload->'acknowledge_warning' is distinct from 'true'::jsonb then
        raise exception 'Background check passed is not recorded. Acknowledge the warning to continue.' using errcode = '23514';
      end if;
      warning_time := clock_timestamp();
    end if;
  end if;

  if p_action = 'add' then
    insert into private.person_serving_entries
      (organization_id, person_id, area, area_name, role, starts_at, created_by, warning_acknowledged_at)
    values (p_org, person, serving_area, team_label, role_label, starts, actor, warning_time)
    on conflict (organization_id, person_id, starts_at, area, area_name, role) do nothing returning * into after_entry;
    if after_entry.id is null then return jsonb_build_object('saved', true); end if;
    entry := after_entry.id;
  elsif p_action = 'edit' then
    update private.person_serving_entries e
    set role = role_label, starts_at = starts, revision = e.revision + 1, warning_acknowledged_at = warning_time
    where e.id = entry returning * into after_entry;
  else
    delete from private.person_serving_entries e where e.id = entry;
  end if;

  insert into private.team_serving_changes (organization_id, team_key, entry_id, actor_id, before_state, after_state)
  values (p_org, p_team, entry, actor, case when before_entry.id is not null then to_jsonb(before_entry) end,
    case when after_entry.id is not null then to_jsonb(after_entry) end);
  return jsonb_build_object('saved', true, 'id', entry);
end
$$;

create function public.team_serving_workspace(
  p_action text, p_org uuid default null, p_team text default null, p_payload jsonb default '{}'::jsonb
) returns jsonb language sql security invoker set search_path = '' as $$
  select private.team_serving_workspace(p_action, p_org, p_team, p_payload)
$$;
revoke all on function private.team_serving_workspace(text, uuid, text, jsonb),
  public.team_serving_workspace(text, uuid, text, jsonb) from public, anon, authenticated, service_role;
grant execute on function private.team_serving_workspace(text, uuid, text, jsonb),
  public.team_serving_workspace(text, uuid, text, jsonb) to authenticated;

notify pgrst, 'reload schema';

commit;
