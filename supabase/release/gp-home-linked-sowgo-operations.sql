-- Champion Life production project exdocjbmylgxssanymjk.
-- Preserves the existing dashboard payload and adds SowGo operational navigation
-- to the existing Connect & Follow-Up dashboard for a reviewed coordinator.
begin;
set local lock_timeout = '5s';

do $preflight$
begin
  if not exists (
    select 1 from pg_proc p
    where p.oid = to_regprocedure('private.tenant_account_home_access(text)')
      and pg_get_userbyid(p.proowner) = 'postgres'
      and p.prosecdef and p.provolatile = 's'
      and p.proacl::text = '{postgres=X/postgres,authenticated=X/postgres}'
      and md5(pg_get_functiondef(p.oid)) in (
        'bf1dbe0a3a2fb1ebc3e1232a6541c30e',
        '84a210c3afa61f081ff9abf6060f358f'
      )
  ) or md5(pg_get_functiondef(to_regprocedure('public.tenant_account_home_access(text)')))
    is distinct from '3779fed61531342beb15c2ad0004f5cc'
    or md5(pg_get_functiondef(to_regprocedure('private.tenant_dashboard_access(uuid)')))
    is distinct from '59fc124a944a3b9c4f28ad04c3062b88'
    or md5(pg_get_functiondef(to_regprocedure('private.outreach_coordinator_now(uuid,uuid)')))
    is distinct from 'cb806c18c5a1222196e16a9aff7239fd'
    or md5(pg_get_functiondef(to_regprocedure('private.outreach_registration_can(uuid,text)')))
    is distinct from 'eb81d0f38fa9b7803e2547cb50b54219'
    or md5(pg_get_functiondef(to_regprocedure('private.outreach_volunteer_can(uuid)')))
    is distinct from '5c2ccf9d249c264e1f6dc0c1a9f77aba'
    or md5(pg_get_functiondef(to_regprocedure('private.outreach_team_can(uuid,text)')))
    is distinct from '8d758ede0dddc674d022067fd094d812'
    or (select count(*) from public.organizations where slug in ('champion-life', 'sowgo')) <> 2
  then
    raise exception 'Production Home prerequisite drift';
  end if;
end
$preflight$;

create or replace function private.tenant_account_home_access(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
declare
  tenant uuid;
  sowgo uuid;
  actor uuid := auth.uid();
  home jsonb;
  registration boolean;
  volunteers boolean;
  team_travel boolean;
begin
  select id into tenant from public.organizations where slug = p_slug;
  if tenant is null then
    raise exception 'Tenant access denied' using errcode = '42501';
  end if;

  home := private.tenant_dashboard_access(tenant)
    || pg_catalog.jsonb_build_object('organization_id', tenant);
  if p_slug <> 'champion-life'
    or not coalesce((home->'dashboard_ids') ? 'connect-follow-up', false)
  then
    return home;
  end if;

  select id into sowgo from public.organizations where slug = 'sowgo';
  if not coalesce(private.outreach_coordinator_now(sowgo, actor), false)
    or private.tenant_dashboard_person(sowgo, actor) is null
  then
    return home;
  end if;

  select exists (
           select 1 from public.outreach_campaigns c
           where c.organization_id = sowgo
             and private.outreach_registration_can(c.id, 'registration.view')
         ), exists (
           select 1 from public.outreach_campaigns c
           where c.organization_id = sowgo
             and private.outreach_volunteer_can(c.id)
         ), exists (
           select 1 from public.outreach_campaigns c
           where c.organization_id = sowgo
             and private.outreach_team_can(c.id, 'team.view')
             and private.outreach_team_can(c.id, 'travel.view')
         )
    into registration, volunteers, team_travel;
  if not (registration or volunteers or team_travel) then
    return home;
  end if;

  return pg_catalog.jsonb_set(home, '{features}', (home->'features')
    || pg_catalog.jsonb_build_object(
      'outreach', true,
      'outreach_registration', registration or coalesce((home#>>'{features,outreach_registration}')::boolean, false),
      'outreach_volunteers', volunteers or coalesce((home#>>'{features,outreach_volunteers}')::boolean, false),
      'outreach_team_travel', team_travel
    ), false);
end;
$function$;

do $postflight$
begin
  if md5(pg_get_functiondef('private.tenant_account_home_access(text)'::regprocedure))
      is distinct from '84a210c3afa61f081ff9abf6060f358f'
    or not exists (
      select 1 from pg_proc p
      where p.oid = 'private.tenant_account_home_access(text)'::regprocedure
        and pg_get_userbyid(p.proowner) = 'postgres'
        and p.prosecdef and p.provolatile = 's'
        and p.proacl::text = '{postgres=X/postgres,authenticated=X/postgres}'
    )
  then
    raise exception 'Production Home candidate or ACL differs from the reviewed definition';
  end if;
end
$postflight$;

commit;
