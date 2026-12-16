-- Serve Teams extends tenant Person and household records through private joins.
-- All browser reads and writes go through the same tenant-scoped RPC.
create table private.serve_config (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  label text not null default 'Serve Teams' check (length(btrim(label)) between 1 and 100),
  time_zone text not null default 'UTC',
  week_reminder_days smallint default 7 check (week_reminder_days between 1 and 90),
  day_reminder_days smallint default 1 check (day_reminder_days between 1 and 90),
  check (week_reminder_days is null or day_reminder_days is null or week_reminder_days > day_reminder_days)
);

create table private.serve_teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  requirement_note text check (length(btrim(requirement_note)) between 1 and 600),
  unique (organization_id, id)
);
create unique index serve_teams_name_idx on private.serve_teams (organization_id, lower(name));

create table private.serve_positions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  team_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 100),
  needed_count smallint not null check (needed_count between 1 and 100),
  unique (organization_id, team_id, id),
  foreign key (organization_id, team_id) references private.serve_teams(organization_id, id)
);
create unique index serve_positions_name_idx on private.serve_positions (organization_id, team_id, lower(name));

create table private.serve_team_leaders (
  organization_id uuid not null,
  team_id uuid not null,
  person_id uuid not null,
  primary key (organization_id, team_id, person_id),
  foreign key (organization_id, team_id) references private.serve_teams(organization_id, id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);
create index serve_team_leaders_person_idx on private.serve_team_leaders (organization_id, person_id);

create table private.serve_memberships (
  organization_id uuid not null,
  team_id uuid not null,
  position_id uuid not null,
  person_id uuid not null,
  active boolean not null default true,
  primary key (organization_id, position_id, person_id),
  foreign key (organization_id, team_id, position_id) references private.serve_positions(organization_id, team_id, id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);
create index serve_memberships_person_idx on private.serve_memberships (organization_id, person_id, team_id)
  where active;
create index serve_memberships_team_idx on private.serve_memberships (organization_id, team_id, person_id)
  where active;

create table private.serve_team_requirements (
  organization_id uuid not null,
  team_id uuid not null,
  person_id uuid not null,
  requirement_met boolean not null,
  primary key (organization_id, team_id, person_id),
  foreign key (organization_id, team_id) references private.serve_teams(organization_id, id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

create table private.serve_service_types (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  unique (organization_id, id)
);
create unique index serve_service_types_name_idx on private.serve_service_types (organization_id, lower(name));

create table private.serve_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  service_type_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 100),
  day_of_week smallint not null check (day_of_week between 0 and 6),
  service_time time not null check (service_time < time '24:00'),
  foreign key (organization_id, service_type_id) references private.serve_service_types(organization_id, id)
);
create unique index serve_templates_name_idx on private.serve_templates (organization_id, lower(name));

create table private.serve_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  service_type_id uuid not null,
  plan_date date not null check (isfinite(plan_date)),
  service_time time not null check (service_time < time '24:00'),
  time_zone text not null,
  starts_at timestamptz not null check (isfinite(starts_at)),
  unique (organization_id, id),
  unique (organization_id, service_type_id, plan_date, service_time),
  foreign key (organization_id, service_type_id) references private.serve_service_types(organization_id, id)
);
create index serve_plans_date_idx on private.serve_plans (organization_id, plan_date, starts_at, id);
create index serve_plans_time_idx on private.serve_plans (organization_id, starts_at, id);

create table private.serve_blockouts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  person_id uuid not null,
  start_date date not null check (isfinite(start_date)),
  end_date date not null check (isfinite(end_date)),
  check (end_date >= start_date),
  unique (organization_id, person_id, start_date, end_date),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

create table private.serve_availability (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  person_id uuid not null,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  week_of_month smallint check (week_of_month between 1 and 5),
  start_time time,
  end_time time,
  available boolean not null,
  check ((start_time is null and end_time is null) or
    (start_time is not null and end_time is not null and start_time < end_time)),
  unique nulls not distinct (organization_id, person_id, day_of_week, week_of_month, start_time, end_time, available),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

create table private.serve_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  plan_id uuid not null,
  team_id uuid not null,
  position_id uuid not null,
  person_id uuid not null,
  state text not null check (state in ('pending','confirmed','declined','removed')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  responded_at timestamptz,
  acknowledged_warnings text[] not null default '{}',
  unique (organization_id, id),
  foreign key (organization_id, plan_id) references private.serve_plans(organization_id, id),
  foreign key (organization_id, team_id, position_id) references private.serve_positions(organization_id, team_id, id),
  foreign key (organization_id, position_id, person_id) references private.serve_memberships(organization_id, position_id, person_id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);
create unique index serve_assignment_active_idx on private.serve_assignments (organization_id, plan_id, position_id, person_id)
  where state in ('pending','confirmed');
create index serve_assignment_person_idx on private.serve_assignments (organization_id, person_id, plan_id);
create index serve_assignment_roster_idx on private.serve_assignments (organization_id, plan_id, team_id, position_id);
create index serve_assignments_confirmed_idx on private.serve_assignments (organization_id, plan_id, person_id)
  where state = 'confirmed';

alter table private.serve_config enable row level security;
alter table private.serve_teams enable row level security;
alter table private.serve_positions enable row level security;
alter table private.serve_team_leaders enable row level security;
alter table private.serve_memberships enable row level security;
alter table private.serve_team_requirements enable row level security;
alter table private.serve_service_types enable row level security;
alter table private.serve_templates enable row level security;
alter table private.serve_plans enable row level security;
alter table private.serve_blockouts enable row level security;
alter table private.serve_availability enable row level security;
alter table private.serve_assignments enable row level security;
revoke all on private.serve_config, private.serve_teams, private.serve_positions, private.serve_team_leaders,
  private.serve_memberships, private.serve_team_requirements, private.serve_service_types, private.serve_templates,
  private.serve_plans, private.serve_blockouts, private.serve_availability, private.serve_assignments
  from public, anon, authenticated, service_role;

create function private.serve_admin(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.people_chain_staff_consistent(p_org, auth.uid())
    and private.has_staff_permission(p_org, 'staff.manage')
$$;

create function private.serve_schedulable(p_org uuid, p_team uuid, p_person uuid, p_admin boolean)
returns boolean language sql stable set search_path = '' as $$
  select p_admin or exists (
    select 1 from private.serve_team_leaders
    where organization_id = p_org and team_id = p_team and person_id = p_person
  )
$$;

create function private.serve_person_conflicts(
  p_org uuid, p_team uuid, p_person uuid, p_plan private.serve_plans
) returns jsonb language sql stable set search_path = '' as $$
  with warnings(code, message, ordinal) as (
    select 'blockout', 'This person has blocked out the service date.', 1
    where exists (
      select 1 from private.serve_blockouts b
      where b.organization_id = p_org and b.person_id = p_person
        and p_plan.plan_date between b.start_date and b.end_date
    )
    union all
    select 'recurring_availability', 'This service is outside this person’s recurring availability.', 2
    where exists (
      select 1 from private.serve_availability r
      where r.organization_id = p_org and r.person_id = p_person and not r.available
        and r.day_of_week = extract(dow from p_plan.plan_date)
        and (r.week_of_month is null or r.week_of_month = (extract(day from p_plan.plan_date)::integer - 1) / 7 + 1)
        and (r.start_time is null or (p_plan.service_time >= r.start_time and p_plan.service_time < r.end_time))
    ) or (
      exists (
        select 1 from private.serve_availability r
        where r.organization_id = p_org and r.person_id = p_person and r.available
      )
      and not exists (
        select 1 from private.serve_availability r
        where r.organization_id = p_org and r.person_id = p_person and r.available
          and r.day_of_week = extract(dow from p_plan.plan_date)
          and (r.week_of_month is null or r.week_of_month = (extract(day from p_plan.plan_date)::integer - 1) / 7 + 1)
          and (r.start_time is null or (p_plan.service_time >= r.start_time and p_plan.service_time < r.end_time))
      )
    )
    union all
    select 'double_booking', 'This person is already scheduled on another team at the same service time.', 3
    where exists (
      select 1 from private.serve_assignments a
      join private.serve_plans p on (p.organization_id, p.id) = (a.organization_id, a.plan_id)
      where a.organization_id = p_org and a.person_id = p_person and a.team_id <> p_team
        and a.state in ('pending','confirmed') and p.starts_at = p_plan.starts_at
    )
    union all
    select 'household', 'Another parent or guardian in this household is scheduled at the same service time.', 4
    where exists (
      select 1 from public.household_members own
      join public.households h on (h.organization_id, h.id) = (own.organization_id, own.household_id)
      join public.household_members other
        on (other.organization_id, other.household_id) = (own.organization_id, own.household_id)
      join private.serve_assignments a on (a.organization_id, a.person_id) = (other.organization_id, other.person_id)
      join private.serve_plans p on (p.organization_id, p.id) = (a.organization_id, a.plan_id)
      where own.organization_id = p_org and own.person_id = p_person
        and own.active and own.relationship = 'adult' and h.status = 'active'
        and other.active and other.relationship = 'adult' and other.person_id <> p_person
        and (
          (own.is_family_manager and other.is_family_manager) or exists (
            select 1 from private.member_intake_spouses s
            where (s.organization_id, s.household_id) = (h.organization_id, h.id)
              and ((s.primary_person_id, s.spouse_person_id) = (own.person_id, other.person_id)
                or (s.spouse_person_id, s.primary_person_id) = (own.person_id, other.person_id))
          )
        )
        and a.state in ('pending','confirmed') and p.starts_at = p_plan.starts_at
    )
  )
  select coalesce(jsonb_agg(jsonb_build_object('code', code, 'message', message) order by ordinal), '[]')
  from warnings
$$;

create function private.serve_add_plan(p_org uuid, p_service_type uuid, p_date date, p_time time, p_zone text)
returns uuid language plpgsql set search_path = '' as $$
declare
  plan_id uuid;
  start_local timestamp;
  start_instant timestamptz;
begin
  select id into plan_id from private.serve_plans
  where organization_id = p_org and service_type_id = p_service_type
    and plan_date = p_date and service_time = p_time;
  if plan_id is not null then return plan_id; end if;

  start_local := p_date + p_time;
  start_instant := start_local at time zone p_zone;
  if (start_instant at time zone p_zone) is distinct from start_local then
    raise exception 'That service time does not exist on this date in the tenant time zone' using errcode = '22023';
  end if;
  insert into private.serve_plans (organization_id, service_type_id, plan_date, service_time, time_zone, starts_at)
  values (p_org, p_service_type, p_date, p_time, p_zone, start_instant)
  on conflict (organization_id, service_type_id, plan_date, service_time) do nothing
  returning id into plan_id;
  if plan_id is null then
    select id into plan_id from private.serve_plans
    where organization_id = p_org and service_type_id = p_service_type
      and plan_date = p_date and service_time = p_time;
  end if;
  return plan_id;
end
$$;

create function private.serve_snapshot(
  p_org uuid, p_person uuid, p_admin boolean, p_start date, p_end date
) returns jsonb language sql stable set search_path = '' as $$
  with visible_teams as (
    select t.id, t.name, t.requirement_note,
      private.serve_schedulable(p_org, t.id, p_person, p_admin) as can_schedule,
      coalesce(r.requirement_met, false) as requirement_met
    from private.serve_teams t
    left join private.serve_team_requirements r
      on (r.organization_id, r.team_id, r.person_id) = (t.organization_id, t.id, p_person)
    where t.organization_id = p_org and (
      private.serve_schedulable(p_org, t.id, p_person, p_admin) or exists (
        select 1 from private.serve_memberships m
        where (m.organization_id, m.team_id, m.person_id) = (t.organization_id, t.id, p_person) and m.active
      )
    )
  ), candidates as (
    select m.person_id
    from private.serve_memberships m
    join visible_teams t on t.id = m.team_id
    where m.organization_id = p_org and m.active and t.can_schedule
    union
    select l.person_id
    from private.serve_team_leaders l
    join visible_teams t on t.id = l.team_id
    where l.organization_id = p_org and t.can_schedule
  ), next_plans as (
    select p.id
    from private.serve_plans p
    where p.organization_id = p_org and p.starts_at >= now()
      and exists (select 1 from visible_teams t where t.can_schedule)
    order by p.starts_at, p.id limit 4
  ), visible_plans as (
    select p.id, p.service_type_id, p.plan_date, p.service_time, p.time_zone, p.starts_at, s.name
    from private.serve_plans p
    join private.serve_service_types s on (s.organization_id, s.id) = (p.organization_id, p.service_type_id)
    where p.organization_id = p_org and (
      (exists (select 1 from visible_teams t where t.can_schedule) and (
        p.plan_date between p_start and p_end or exists (select 1 from next_plans n where n.id = p.id)
      )) or (
        p.plan_date between p_start and p_end and exists (
          select 1 from private.serve_assignments a
          join visible_teams t on t.id = a.team_id
          where a.organization_id = p_org and a.plan_id = p.id and a.person_id = p_person and a.state <> 'removed'
        )
      )
    )
  )
  select jsonb_build_object(
    'config', jsonb_build_object(
      'label', coalesce(c.label, 'Serve Teams'),
      'time_zone', coalesce(c.time_zone, 'UTC'),
      'week_reminder_days', case when c.organization_id is null then 7 else c.week_reminder_days end,
      'day_reminder_days', case when c.organization_id is null then 1 else c.day_reminder_days end
    ),
    'person_id', p_person, 'can_admin', p_admin,
    'teams', coalesce((select jsonb_agg(to_jsonb(t) order by t.name, t.id) from visible_teams t), '[]'),
    'positions', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'team_id', p.team_id, 'name', p.name,
        'needed_count', p.needed_count) order by p.name, p.id)
      from private.serve_positions p join visible_teams t on t.id = p.team_id
      where p.organization_id = p_org
    ), '[]'),
    'leaders', coalesce((
      select jsonb_agg(jsonb_build_object('team_id', l.team_id, 'person_id', l.person_id) order by l.team_id, l.person_id)
      from private.serve_team_leaders l join visible_teams t on t.id = l.team_id
      where l.organization_id = p_org and t.can_schedule
    ), '[]'),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object('team_id', m.team_id, 'position_id', m.position_id, 'person_id', m.person_id,
        'requirement_met', coalesce(r.requirement_met, false)) order by m.team_id, m.position_id, m.person_id)
      from private.serve_memberships m
      join visible_teams t on t.id = m.team_id
      left join private.serve_team_requirements r
        on (r.organization_id, r.team_id, r.person_id) = (m.organization_id, m.team_id, m.person_id)
      where m.organization_id = p_org and m.active and (t.can_schedule or m.person_id = p_person)
    ), '[]'),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'first_name', p.first_name, 'last_name', p.last_name)
        order by p.last_name, p.first_name, p.id)
      from public.organization_people p
      where p.organization_id = p_org and (p_admin or p.id = p_person or exists (
        select 1 from candidates x where x.person_id = p.id
      ))
    ), '[]'),
    'blockouts', coalesce((
      select jsonb_agg(jsonb_build_object('person_id', b.person_id, 'start_date', b.start_date, 'end_date', b.end_date)
        order by b.start_date, b.end_date, b.id)
      from private.serve_blockouts b
      where b.organization_id = p_org and (p_admin or exists (select 1 from candidates x where x.person_id = b.person_id))
        and ((b.end_date >= p_start and b.start_date <= p_end) or exists (
          select 1 from next_plans n
          join visible_plans p on p.id = n.id where p.plan_date between b.start_date and b.end_date
        ))
    ), '[]'),
    'service_types', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) order by s.name, s.id)
      from private.serve_service_types s where s.organization_id = p_org
        and (p_admin or exists (select 1 from visible_plans p where p.service_type_id = s.id))
    ), '[]'),
    'templates', coalesce((
      select jsonb_agg(to_jsonb(t) - 'organization_id' order by t.name, t.id)
      from private.serve_templates t where t.organization_id = p_org and p_admin
    ), '[]'),
    'plans', coalesce((select jsonb_agg(to_jsonb(p) order by p.starts_at, p.id) from visible_plans p), '[]'),
    'assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'plan_id', a.plan_id, 'team_id', a.team_id, 'position_id', a.position_id,
        'person_id', a.person_id, 'state', a.state, 'first_name', p.first_name, 'last_name', p.last_name
      ) order by v.starts_at, a.team_id, a.position_id, p.last_name, p.first_name, a.id)
      from private.serve_assignments a
      join visible_teams t on t.id = a.team_id
      join visible_plans v on v.id = a.plan_id
      join public.organization_people p on (p.organization_id, p.id) = (a.organization_id, a.person_id)
      where a.organization_id = p_org and a.state <> 'removed' and (t.can_schedule or a.person_id = p_person)
    ), '[]'),
    'needs_plan_ids', coalesce((
      select jsonb_agg(p.id order by p.starts_at, p.id)
      from next_plans n join visible_plans p on p.id = n.id
    ), '[]')
  )
  from (values (p_org)) tenant(id)
  left join private.serve_config c on c.organization_id = tenant.id
$$;

create function private.serve_teams(p_org uuid, p_action text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  admin boolean;
  viewer uuid;
  actor uuid := auth.uid();
  selected_id uuid := (p_payload->>'id')::uuid;
  target_person uuid := (p_payload->>'person_id')::uuid;
  team_id_value uuid := (p_payload->>'team_id')::uuid;
  position_id_value uuid := (p_payload->>'position_id')::uuid;
  service_type uuid := (p_payload->>'service_type_id')::uuid;
  row_id uuid;
  plan private.serve_plans;
  template private.serve_templates;
  assignment private.serve_assignments;
  position_count integer;
  period_start date;
  period_end date;
  plan_date_value date;
  tz text;
  next_state text;
  warnings jsonb;
  acknowledged jsonb;
  warning_codes text[];
  plan_ids jsonb := '[]';
begin
  if actor is null or p_org is null or not exists (select 1 from public.organizations where id = p_org) then
    raise exception 'Serve Teams access is unavailable' using errcode = '42501';
  end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'Expected a Serve Teams operation object' using errcode = '22023';
  end if;

  -- Availability edits, staffing edits, assignments, and responses share this
  -- tenant lock, so warning and headcount checks see preceding writes.
  if p_action is distinct from 'snapshot' then
    perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':serve-teams', 0));
  end if;

  admin := private.serve_admin(p_org);
  viewer := private.verified_member_person(p_org, actor);
  if not admin and viewer is null then
    raise exception 'Serve Teams access is unavailable' using errcode = '42501';
  end if;

  if p_action = any (array[
    'save_config','save_team','save_position','set_leader','set_membership','set_requirement',
    'save_service_type','save_template','save_plan','generate_plans'
  ]) and not admin then
    raise exception 'Serve Teams administrator required' using errcode = '42501';
  end if;

  select coalesce((select time_zone from private.serve_config where organization_id = p_org), 'UTC') into tz;
  if p_action = 'snapshot' then
    period_start := coalesce((p_payload->>'start_date')::date, date_trunc('month', now() at time zone tz)::date);
    period_end := coalesce((p_payload->>'end_date')::date, (period_start + interval '1 month' - interval '1 day')::date);
    if not isfinite(period_start) or not isfinite(period_end)
      or period_end < period_start or period_end - period_start > 366 then
      raise exception 'Choose a valid schedule date range of at most 367 days' using errcode = '22023';
    end if;
    return private.serve_snapshot(p_org, viewer, admin, period_start, period_end);
  end if;

  case p_action
    when 'save_config' then
      tz := btrim(p_payload->>'time_zone');
      if not exists (select 1 from pg_timezone_names where name = tz) then
        raise exception 'Choose a valid tenant time zone' using errcode = '22023';
      end if;
      insert into private.serve_config (organization_id, label, time_zone, week_reminder_days, day_reminder_days)
      values (p_org, btrim(p_payload->>'label'), tz,
        case when p_payload ? 'week_reminder_days' then (p_payload->>'week_reminder_days')::smallint else 7 end,
        case when p_payload ? 'day_reminder_days' then (p_payload->>'day_reminder_days')::smallint else 1 end)
      on conflict (organization_id) do update set label = excluded.label, time_zone = excluded.time_zone,
        week_reminder_days = excluded.week_reminder_days, day_reminder_days = excluded.day_reminder_days
      returning organization_id into row_id;

    when 'save_team' then
      if selected_id is null then
        insert into private.serve_teams (organization_id, name, requirement_note)
        values (p_org, btrim(p_payload->>'name'), nullif(btrim(p_payload->>'requirement_note'), ''))
        returning id into row_id;
        insert into private.serve_team_leaders (organization_id, team_id, person_id)
        values (p_org, row_id, (p_payload->>'leader_id')::uuid);
      else
        update private.serve_teams
        set name = btrim(p_payload->>'name'), requirement_note = nullif(btrim(p_payload->>'requirement_note'), '')
        where organization_id = p_org and id = selected_id returning id into row_id;
      end if;

    when 'save_position' then
      if selected_id is null then
        insert into private.serve_positions (organization_id, team_id, name, needed_count)
        values (p_org, team_id_value, btrim(p_payload->>'name'), (p_payload->>'needed_count')::smallint)
        returning id into row_id;
      else
        update private.serve_positions
        set name = btrim(p_payload->>'name'), needed_count = (p_payload->>'needed_count')::smallint
        where organization_id = p_org and id = selected_id and team_id = team_id_value returning id into row_id;
      end if;

    when 'set_leader' then
      if jsonb_typeof(p_payload->'active') is distinct from 'boolean' then
        raise exception 'Specify whether the team leader assignment is active' using errcode = '22023';
      end if;
      if (p_payload->>'active')::boolean then
        insert into private.serve_team_leaders (organization_id, team_id, person_id)
        values (p_org, team_id_value, target_person)
        on conflict do nothing;
      else
        if exists (
          select 1 from private.serve_team_leaders
          where organization_id = p_org and team_id = team_id_value and person_id = target_person
        ) and not exists (
          select 1 from private.serve_team_leaders
          where organization_id = p_org and team_id = team_id_value and person_id <> target_person
        ) then
          raise exception 'Add another leader before removing this team’s final leader' using errcode = '23514';
        end if;
        delete from private.serve_team_leaders
        where organization_id = p_org and team_id = team_id_value and person_id = target_person;
      end if;
      return '{}'::jsonb;

    when 'set_membership' then
      if jsonb_typeof(p_payload->'active') is distinct from 'boolean' then
        raise exception 'Specify whether the position membership is active' using errcode = '22023';
      end if;
      select team_id into team_id_value from private.serve_positions where organization_id = p_org and id = position_id_value;
      if not found then raise exception 'Serve Teams position unavailable' using errcode = '42501'; end if;
      if (p_payload->>'active')::boolean then
        insert into private.serve_memberships (organization_id, team_id, position_id, person_id)
        values (p_org, team_id_value, position_id_value, target_person)
        on conflict (organization_id, position_id, person_id) do update set active = true;
      else
        update private.serve_memberships set active = false
        where organization_id = p_org and position_id = position_id_value and person_id = target_person;
      end if;
      return '{}'::jsonb;

    when 'set_requirement' then
      if jsonb_typeof(p_payload->'requirement_met') is distinct from 'boolean' or not exists (
        select 1 from private.serve_memberships
        where organization_id = p_org and team_id = team_id_value and person_id = target_person and active
      ) then
        raise exception 'Choose an active team member and their requirement status' using errcode = '22023';
      end if;
      insert into private.serve_team_requirements (organization_id, team_id, person_id, requirement_met)
      values (p_org, team_id_value, target_person, (p_payload->>'requirement_met')::boolean)
      on conflict (organization_id, team_id, person_id) do update set requirement_met = excluded.requirement_met;
      return '{}'::jsonb;

    when 'save_service_type' then
      if selected_id is null then
        insert into private.serve_service_types (organization_id, name)
        values (p_org, btrim(p_payload->>'name')) returning id into row_id;
      else
        update private.serve_service_types set name = btrim(p_payload->>'name')
        where organization_id = p_org and id = selected_id returning id into row_id;
      end if;

    when 'save_template' then
      if selected_id is null then
        insert into private.serve_templates (organization_id, service_type_id, name, day_of_week, service_time)
        values (p_org, service_type, btrim(p_payload->>'name'), (p_payload->>'day_of_week')::smallint,
          (p_payload->>'service_time')::time)
        returning id into row_id;
      else
        update private.serve_templates set service_type_id = service_type, name = btrim(p_payload->>'name'),
          day_of_week = (p_payload->>'day_of_week')::smallint, service_time = (p_payload->>'service_time')::time
        where organization_id = p_org and id = selected_id returning id into row_id;
      end if;

    when 'save_plan' then
      row_id := private.serve_add_plan(p_org, service_type, (p_payload->>'plan_date')::date,
        (p_payload->>'service_time')::time, tz);

    when 'generate_plans' then
      select * into template from private.serve_templates
      where organization_id = p_org and id = (p_payload->>'template_id')::uuid;
      if not found then raise exception 'Serve Teams template unavailable' using errcode = '42501'; end if;
      period_start := (p_payload->>'start_date')::date;
      period_end := (p_payload->>'end_date')::date;
      if period_start is null or period_end is null or not isfinite(period_start) or not isfinite(period_end)
        or period_end < period_start or period_end - period_start > 366 then
        raise exception 'Choose a valid template date range of at most 367 days' using errcode = '22023';
      end if;
      for plan_date_value in
        select period_start + d.day_number
        from generate_series(0, period_end - period_start) d(day_number)
        where extract(dow from period_start + d.day_number) = template.day_of_week
      loop
        row_id := private.serve_add_plan(p_org, template.service_type_id, plan_date_value, template.service_time, tz);
        plan_ids := plan_ids || jsonb_build_array(row_id);
      end loop;
      return jsonb_build_object('plan_ids', plan_ids);

    when 'assign' then
      select * into plan from private.serve_plans
      where organization_id = p_org and id = (p_payload->>'plan_id')::uuid;
      select team_id, needed_count into team_id_value, position_count from private.serve_positions
      where organization_id = p_org and id = position_id_value;
      if plan.id is null or position_id_value is null or team_id_value is null
        or not private.serve_schedulable(p_org, team_id_value, viewer, admin) then
        raise exception 'You cannot schedule this team or service' using errcode = '42501';
      end if;
      if not exists (
        select 1 from private.serve_memberships m
        where (m.organization_id, m.position_id, m.person_id) = (p_org, position_id_value, target_person) and m.active
      ) then
        raise exception 'Choose an active person qualified for this position' using errcode = '23514';
      end if;
      select a.id into row_id from private.serve_assignments a
      where (a.organization_id, a.plan_id, a.position_id, a.person_id) = (p_org, plan.id, position_id_value, target_person)
        and a.state in ('pending','confirmed');
      if row_id is not null then return jsonb_build_object('id', row_id, 'warnings', '[]'::jsonb); end if;
      if position_count <= (
        select count(*) from private.serve_assignments a
        where (a.organization_id, a.plan_id, a.position_id) = (p_org, plan.id, position_id_value)
          and a.state in ('pending','confirmed')
      ) then
        raise exception 'This position is already full for the service' using errcode = '23514';
      end if;
      warnings := private.serve_person_conflicts(p_org, team_id_value, target_person, plan);
      acknowledged := coalesce(p_payload->'acknowledged_warnings', '[]');
      if jsonb_typeof(acknowledged) <> 'array' then
        raise exception 'Warning acknowledgments must be a list' using errcode = '22023';
      end if;
      select coalesce(array_agg(w.item->>'code'), '{}') into warning_codes from jsonb_array_elements(warnings) w(item);
      if not (acknowledged ?& warning_codes) then
        return jsonb_build_object('id', null, 'warnings', warnings);
      end if;
      if p_payload ? 'confirmed' and jsonb_typeof(p_payload->'confirmed') is distinct from 'boolean' then
        raise exception 'Choose a request or directly confirmed assignment' using errcode = '22023';
      end if;
      next_state := case when (p_payload->>'confirmed')::boolean then 'confirmed' else 'pending' end;
      insert into private.serve_assignments
        (organization_id, plan_id, team_id, position_id, person_id, state, created_by, acknowledged_warnings)
      values (p_org, plan.id, team_id_value, position_id_value, target_person, next_state, actor, warning_codes)
      returning id into row_id;
      return jsonb_build_object('id', row_id, 'warnings', warnings);

    when 'respond' then
      next_state := p_payload->>'state';
      if next_state is null or next_state not in ('confirmed','declined') then
        raise exception 'Choose Accept or Decline' using errcode = '22023';
      end if;
      select * into assignment from private.serve_assignments a
      where a.organization_id = p_org and a.id = (p_payload->>'assignment_id')::uuid
        and a.person_id = viewer;
      if not found then raise exception 'This serving request is unavailable' using errcode = '42501'; end if;
      if assignment.state = next_state and assignment.responded_at is not null then
        return jsonb_build_object('id', assignment.id, 'state', next_state);
      end if;
      if assignment.state <> 'pending' then
        raise exception 'This serving request has already been resolved' using errcode = '23514';
      end if;
      update private.serve_assignments set state = next_state, updated_at = clock_timestamp(),
        responded_at = clock_timestamp() where id = assignment.id;
      return jsonb_build_object('id', assignment.id, 'state', next_state);

    when 'remove_assignment' then
      select * into assignment from private.serve_assignments a
      where a.organization_id = p_org and a.id = (p_payload->>'assignment_id')::uuid;
      if not found or not private.serve_schedulable(p_org, assignment.team_id, viewer, admin) then
        raise exception 'You cannot remove this serving assignment' using errcode = '42501';
      end if;
      update private.serve_assignments set state = 'removed', updated_at = clock_timestamp()
      where id = assignment.id and state in ('pending','confirmed');
      return jsonb_build_object('id', assignment.id);

    when 'add_blockout', 'remove_blockout', 'add_availability', 'remove_availability' then
      if viewer is null then raise exception 'A linked Person record is required' using errcode = '42501'; end if;
      case p_action
        when 'add_blockout' then
          period_start := (p_payload->>'start_date')::date;
          period_end := coalesce((p_payload->>'end_date')::date, period_start);
          insert into private.serve_blockouts (organization_id, person_id, start_date, end_date)
          values (p_org, viewer, period_start, period_end)
          on conflict (organization_id, person_id, start_date, end_date) do nothing
          returning id into row_id;
          if row_id is null then
            select id into row_id from private.serve_blockouts where organization_id = p_org
              and person_id = viewer and start_date = period_start and end_date = period_end;
          end if;
        when 'remove_blockout' then
          delete from private.serve_blockouts where organization_id = p_org and person_id = viewer and id = selected_id;
          return '{}'::jsonb;
        when 'add_availability' then
          insert into private.serve_availability
            (organization_id, person_id, day_of_week, week_of_month, start_time, end_time, available)
          values (p_org, viewer, (p_payload->>'day_of_week')::smallint, (p_payload->>'week_of_month')::smallint,
            (p_payload->>'start_time')::time, (p_payload->>'end_time')::time, (p_payload->>'available')::boolean)
          on conflict (organization_id, person_id, day_of_week, week_of_month, start_time, end_time, available) do nothing
          returning id into row_id;
          if row_id is null then
            select id into row_id from private.serve_availability
            where organization_id = p_org and person_id = viewer
              and day_of_week = (p_payload->>'day_of_week')::smallint
              and week_of_month is not distinct from (p_payload->>'week_of_month')::smallint
              and start_time is not distinct from (p_payload->>'start_time')::time
              and end_time is not distinct from (p_payload->>'end_time')::time
              and available = (p_payload->>'available')::boolean;
          end if;
        when 'remove_availability' then
          delete from private.serve_availability where organization_id = p_org and person_id = viewer and id = selected_id;
          return '{}'::jsonb;
      end case;

    else
      raise exception 'Unknown Serve Teams operation' using errcode = '22023';
  end case;

  if row_id is null then raise exception 'Serve Teams record unavailable' using errcode = '42501'; end if;
  return jsonb_build_object('id', row_id);
end
$$;

create function private.serve_teams_by_slug(p_organization text, p_action text, p_payload jsonb)
returns jsonb language sql security definer set search_path = '' as $$
  select private.serve_teams((select id from public.organizations where slug = p_organization), p_action, p_payload)
$$;

create function private.serve_teams_context() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'slug', o.slug, 'name', o.name) order by o.name, o.id), '[]')
  from public.organizations o
  where auth.uid() is not null and
    (private.serve_admin(o.id) or private.verified_member_person(o.id, auth.uid()) is not null)
$$;

create function public.serve_teams(p_org uuid, p_action text, p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.serve_teams(p_org, p_action, p_payload)
$$;

create function public.serve_teams_by_slug(p_organization text, p_action text, p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.serve_teams_by_slug(p_organization, p_action, p_payload)
$$;

create function public.serve_teams_context() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.serve_teams_context()
$$;

revoke all on function private.serve_admin(uuid), private.serve_schedulable(uuid, uuid, uuid, boolean),
  private.serve_person_conflicts(uuid, uuid, uuid, private.serve_plans),
  private.serve_add_plan(uuid, uuid, date, time, text), private.serve_snapshot(uuid, uuid, boolean, date, date),
  private.serve_teams(uuid, text, jsonb), private.serve_teams_by_slug(text, text, jsonb), private.serve_teams_context(),
  public.serve_teams(uuid, text, jsonb), public.serve_teams_by_slug(text, text, jsonb), public.serve_teams_context()
  from public, anon, authenticated, service_role;
grant execute on function
  private.serve_teams(uuid, text, jsonb), private.serve_teams_by_slug(text, text, jsonb), private.serve_teams_context(),
  public.serve_teams(uuid, text, jsonb), public.serve_teams_by_slug(text, text, jsonb), public.serve_teams_context()
  to authenticated;

notify pgrst, 'reload schema';
