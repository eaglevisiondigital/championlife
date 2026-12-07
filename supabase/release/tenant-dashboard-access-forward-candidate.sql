-- Apply after tenant-identity-forward-candidate.sql on the isolated preview.
-- Reapply this candidate to upgrade an existing Phase A/B dashboard and Home RPC.
begin;

create table if not exists private.tenant_groups (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 160),
  active boolean not null default true,
  unique (organization_id, id),
  unique (organization_id, name)
);

-- The operator records approved memberships here. The public Connection Card
-- writes interest tags only and has no permission to add or change this roster.
create table if not exists private.tenant_group_memberships (
  organization_id uuid not null,
  group_id uuid not null,
  person_id uuid not null,
  active boolean not null default true,
  primary key (organization_id, group_id, person_id),
  foreign key (organization_id, group_id) references private.tenant_groups(organization_id, id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

create index if not exists tenant_group_memberships_person_idx
  on private.tenant_group_memberships (organization_id, person_id) where active;
alter table private.tenant_groups enable row level security;
alter table private.tenant_group_memberships enable row level security;
revoke all on private.tenant_groups, private.tenant_group_memberships
  from public, anon, authenticated, service_role;

create or replace function private.tenant_dashboard_access(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  person uuid := private.tenant_dashboard_person(p_org, actor);
  member_person uuid;
  church_access boolean;
  classroom_role text;
  serving_access boolean;
  serving_names text[];
  scheduled_team_names text[] := '{}';
  family_access boolean;
  group_names jsonb;
  partner_access boolean;
  partner_platform_access boolean;
  guest_team_access boolean;
  follow_up_access boolean;
  outreach_finance_access boolean;
  outreach_registration_access boolean;
  outreach_volunteer_access boolean;
  outreach_access boolean;
  connect_access boolean;
  personal_finance boolean;
  household_finance boolean;
  staff_finance boolean;
  partner_only boolean;
  module_access boolean;
  dashboards text[];
begin
  if person is null then
    raise exception 'Tenant access unavailable' using errcode = '42501';
  end if;

  member_person := private.verified_member_person(p_org, actor);
  select exists (
    select 1 from private.giving_donor_account_links link
    where (link.organization_id, link.user_id, link.person_id) = (p_org, actor, person)
      and link.active
  ) into personal_finance;
  select exists (
    select 1 from unnest(private.giving_permissions() || array['payments.view']) permission(key)
    where private.has_staff_permission(p_org, permission.key)
  ) into staff_finance;

  select personal_finance or private.has_staff_permission(p_org, 'discipleship.read') or exists (
    select 1 from public.organization_affiliations affiliation
    where (affiliation.organization_id, affiliation.user_id) = (p_org, actor)
      and affiliation.affiliation = 'church_member'
  ) or exists (
    select 1 from public.portal_areas area
    where area.organization_id = p_org and area.area_key = 'church_member'
      and private.portal_has_access(p_org, area.id)
  ) into church_access;

  -- The Classroom grant owns Kids access. Outreach campaign check-in and
  -- platform capability names have separate scopes.
  if to_regprocedure('private.classroom_staff_role(uuid,uuid)') is not null then
    execute 'select private.classroom_staff_role($1, $2)'
      into classroom_role using p_org, actor;
  end if;

  select coalesce(array_agg(distinct entry.area_name), '{}') into serving_names
  from private.person_serving_entries entry
  where (entry.organization_id, entry.person_id) = (p_org, member_person);

  select exists (
    select 1 from public.portal_areas area
    where area.organization_id = p_org and area.area_key = 'dream_team'
      and private.portal_has_access(p_org, area.id)
  ) or cardinality(serving_names) > 0 or (
    private.people_chain_staff_consistent(p_org, actor)
    and private.has_staff_permission(p_org, 'people.read')
    and private.has_staff_permission(p_org, 'dream_team.application.read')
    and private.has_staff_permission(p_org, 'dream_team.application.manage')
  ) into serving_access;

  -- Keep the two reviewed scheduling paths optional until they are installed.
  if to_regprocedure('private.team_serving_access()') is not null then
    execute 'select exists (select 1 from private.team_serving_access() a where a.organization_id = $1)'
      into module_access using p_org;
    serving_access := serving_access or module_access;
  end if;
  if to_regprocedure('private.serve_admin(uuid)') is not null then
    execute $serve$
      select private.serve_admin($1), array(
        select team.name
        from private.serve_teams team
        where team.organization_id = $1 and (exists (
          select 1 from private.serve_memberships membership
          where (membership.organization_id, membership.team_id, membership.person_id) =
            (team.organization_id, team.id, $2) and membership.active
        ) or exists (
          select 1 from private.serve_team_leaders leader
          where (leader.organization_id, leader.team_id, leader.person_id) =
            (team.organization_id, team.id, $2)
        ))
      )
    $serve$ into module_access, scheduled_team_names using p_org, member_person;
    serving_access := serving_access or module_access or cardinality(scheduled_team_names) > 0;
  end if;

  select count(*) > 0, coalesce(bool_or(own.is_family_manager), false)
    into family_access, household_finance
  from public.household_members own
  join public.households household
    on (household.organization_id, household.id) = (own.organization_id, own.household_id)
  where (own.organization_id, own.person_id) = (p_org, member_person)
    and own.active and household.status = 'active';

  select coalesce(jsonb_agg(g.name order by g.name, g.id), '[]'::jsonb)
  into group_names
  from private.tenant_group_memberships membership
  join private.tenant_groups g
    on (g.organization_id, g.id) = (membership.organization_id, membership.group_id)
  where (membership.organization_id, membership.person_id) = (p_org, member_person)
    and membership.active and g.active;

  select count(*) > 0, coalesce(bool_or(area.area_key = 'partner_platform'), false)
    into partner_access, partner_platform_access
  from public.portal_areas area
  where area.organization_id = p_org and area.area_key in ('sowgo_partner', 'partner_platform')
    and private.portal_has_access(p_org, area.id);
  guest_team_access := private.guest_team_has_access(p_org);
  follow_up_access := private.has_staff_permission(p_org, 'people.read')
    and private.has_staff_permission(p_org, 'followup.read');
  outreach_finance_access := private.has_staff_permission(p_org, 'outreach.view')
    and private.has_staff_permission(p_org, 'finance.read');
  select exists (
    select 1 from public.outreach_campaigns campaign
    where campaign.organization_id = p_org
      and private.outreach_registration_can(campaign.id, 'registration.view')
  ), exists (
    select 1 from public.outreach_campaigns campaign
    where campaign.organization_id = p_org and private.outreach_volunteer_can(campaign.id)
  ) into outreach_registration_access, outreach_volunteer_access;
  outreach_access := outreach_finance_access or outreach_registration_access or outreach_volunteer_access;
  connect_access := partner_access or guest_team_access or follow_up_access or outreach_access;

  partner_only := partner_access and not (
    church_access or classroom_role is not null or serving_access or family_access or staff_finance
    or jsonb_array_length(group_names) > 0 or guest_team_access or follow_up_access or outreach_access
  );
  dashboards := array_remove(array[
    case when classroom_role is not null then 'kids' end,
    case when church_access then 'church' end,
    case when serving_access then 'serve-teams' end,
    case when family_access then 'family-hub' end,
    case when connect_access then 'connect-follow-up' end,
    case when jsonb_array_length(group_names) > 0 then 'groups' end
  ], null);
  if member_person is not null and not partner_only and (cardinality(dashboards) > 0 or staff_finance) then
    dashboards := array_append(dashboards, 'my-account');
  end if;
  if cardinality(dashboards) = 0 then
    raise exception 'Tenant access unavailable' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'dashboard_ids', dashboards,
    'initial_dashboard_id', case when partner_only then 'connect-follow-up' end,
    'finance', jsonb_build_object('personal', personal_finance, 'household', household_finance,
      'staff', staff_finance),
    'groups', group_names,
    'serving_teams', array(select distinct name
      from unnest(serving_names || scheduled_team_names) name order by name),
    'features', jsonb_build_object(
      'classroom_role', classroom_role,
      'finance_overview', private.has_staff_permission(p_org, 'finance.reports.read'),
      'sowgo_partner', partner_platform_access,
      'guest_team', guest_team_access,
      'follow_up', follow_up_access,
      'outreach', outreach_access,
      'outreach_finance', outreach_finance_access,
      'outreach_registration', outreach_registration_access,
      'outreach_volunteers', outreach_volunteer_access
    )
  );
end;
$$;

create or replace function public.tenant_dashboard_access(p_org uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.tenant_dashboard_access(p_org) - array['groups', 'serving_teams', 'features']
$$;

revoke all on function private.tenant_dashboard_access(uuid), public.tenant_dashboard_access(uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.tenant_dashboard_access(uuid), public.tenant_dashboard_access(uuid)
  to authenticated;

notify pgrst, 'reload schema';
commit;
