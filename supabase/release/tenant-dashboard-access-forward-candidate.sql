-- Apply after tenant-identity-forward-candidate.sql on the isolated preview.
begin;

create function private.tenant_dashboard_access(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  person uuid := private.tenant_dashboard_person(p_org, actor);
  member_person uuid;
  church_access boolean;
  kids_access boolean := false;
  serving_access boolean;
  family_access boolean;
  partner_access boolean;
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
    execute 'select private.classroom_staff_role($1, $2) is not null'
      into kids_access using p_org, actor;
  end if;

  select exists (
    select 1 from public.portal_areas area
    where area.organization_id = p_org and area.area_key = 'dream_team'
      and private.portal_has_access(p_org, area.id)
  ) or exists (
    select 1 from private.person_serving_entries entry
    where (entry.organization_id, entry.person_id) = (p_org, member_person)
  ) or (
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
      select private.serve_admin($1) or exists (
        select 1 from private.serve_memberships membership
        where (membership.organization_id, membership.person_id) = ($1, $2) and membership.active
      ) or exists (
        select 1 from private.serve_team_leaders leader
        where (leader.organization_id, leader.person_id) = ($1, $2)
      )
    $serve$ into module_access using p_org, member_person;
    serving_access := serving_access or module_access;
  end if;

  select count(*) > 0, coalesce(bool_or(own.is_family_manager), false)
    into family_access, household_finance
  from public.household_members own
  join public.households household
    on (household.organization_id, household.id) = (own.organization_id, own.household_id)
  where (own.organization_id, own.person_id) = (p_org, member_person)
    and own.active and household.status = 'active';

  select exists (
    select 1 from public.portal_areas area
    where area.organization_id = p_org and area.area_key in ('sowgo_partner', 'partner_platform')
      and private.portal_has_access(p_org, area.id)
  ) into partner_access;
  select partner_access or private.guest_team_has_access(p_org) or (
    private.has_staff_permission(p_org, 'people.read')
    and private.has_staff_permission(p_org, 'followup.read')
  ) or (
    private.has_staff_permission(p_org, 'outreach.view')
    and private.has_staff_permission(p_org, 'finance.read')
  ) or exists (
    select 1 from public.outreach_campaigns campaign
    where campaign.organization_id = p_org and (
      private.outreach_registration_can(campaign.id, 'registration.view')
      or private.outreach_volunteer_can(campaign.id)
    )
  ) into connect_access;

  partner_only := partner_access
    and not (church_access or kids_access or serving_access or family_access or staff_finance);
  -- Groups becomes available once a real membership source exists.
  dashboards := array_remove(array[
    case when kids_access then 'kids' end,
    case when church_access then 'church' end,
    case when serving_access then 'serve-teams' end,
    case when family_access then 'family-hub' end,
    case when connect_access then 'connect-follow-up' end,
    case when not partner_only and member_person is not null then 'my-account' end
  ], null);
  if cardinality(dashboards) = 0 then
    raise exception 'Tenant access unavailable' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'dashboard_ids', dashboards,
    'initial_dashboard_id', case when partner_only then 'connect-follow-up' end,
    'finance', jsonb_build_object('personal', personal_finance, 'household', household_finance,
      'staff', staff_finance)
  );
end;
$$;

create function public.tenant_dashboard_access(p_org uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.tenant_dashboard_access(p_org)
$$;

revoke all on function private.tenant_dashboard_access(uuid), public.tenant_dashboard_access(uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.tenant_dashboard_access(uuid), public.tenant_dashboard_access(uuid)
  to authenticated;

notify pgrst, 'reload schema';
commit;
