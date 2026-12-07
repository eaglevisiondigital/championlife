-- Apply after tenant-dashboard-access-forward-candidate.sql on the same project.
begin;

create function private.tenant_account_home_access(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  tenant uuid;
begin
  select id into tenant from public.organizations where slug = p_slug;
  if tenant is null then
    raise exception 'Tenant access denied' using errcode = '42501';
  end if;
  return private.tenant_dashboard_access(tenant) ||
    pg_catalog.jsonb_build_object('organization_id', tenant);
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

commit;
