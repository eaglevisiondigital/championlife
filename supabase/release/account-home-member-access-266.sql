do $guard$
begin
  if exists (
    select 1 from pg_catalog.pg_proc
    where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
      and proname in ('tenant_account_home_access', 'tenant_dashboard_access')
  ) then
    raise exception 'Existing Home or dashboard resolver. Review before installing.';
  end if;
end
$guard$;

create function private.tenant_account_home_access(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  tenant uuid;
  person uuid;
  church_access boolean;
  family_access boolean;
  manager boolean;
  dashboards text[];
begin
  select o.id into tenant
  from public.organizations o
  where o.slug = p_slug;

  if tenant is null or actor is null or not exists (
    select 1 from auth.users u
    where u.id = actor and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  ) then
    raise exception 'Tenant access unavailable' using errcode = '42501';
  end if;

  person := private.verified_member_person(tenant, actor);
  if person is null then
    raise exception 'Tenant access unavailable' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.organization_affiliations a
    where a.organization_id = tenant and a.user_id = actor
      and a.affiliation = 'church_member'
  ) or exists (
    select 1 from public.portal_areas a
    where a.organization_id = tenant and a.area_key = 'church_member'
      and private.portal_has_access(tenant, a.id)
  ) into church_access;

  select count(*) > 0, coalesce(bool_or(m.is_family_manager), false)
    into family_access, manager
  from public.household_members m
  join public.households h
    on (h.organization_id, h.id) = (m.organization_id, m.household_id)
  where m.organization_id = tenant and m.person_id = person
    and m.active and h.status = 'active';

  if not (church_access or family_access) then
    raise exception 'Tenant access unavailable' using errcode = '42501';
  end if;

  dashboards := array_remove(array[
    case when church_access then 'church' end,
    case when family_access then 'family-hub' end,
    'my-account'
  ], null);
  return jsonb_build_object(
    'organization_id', tenant,
    'dashboard_ids', dashboards,
    'initial_dashboard_id', null,
    'finance', jsonb_build_object('personal', false, 'household', manager, 'staff', false),
    'groups', '[]'::jsonb,
    'serving_teams', '[]'::jsonb,
    'features', '{}'::jsonb
  );
end;
$$;

create function public.tenant_account_home_access(p_slug text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.tenant_account_home_access(p_slug);
$$;

revoke all on function private.tenant_account_home_access(text), public.tenant_account_home_access(text)
  from public, anon, authenticated, service_role;
grant execute on function private.tenant_account_home_access(text), public.tenant_account_home_access(text)
  to authenticated;

notify pgrst, 'reload schema';
