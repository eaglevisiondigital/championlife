-- Run as the owner of the existing Family Hub functions. Neither stage replaces them.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';
set local search_path = pg_catalog;

do $baseline$
begin
  if not pg_try_advisory_xact_lock(hashtextextended('serve-teams-release', 0)) then
    raise exception 'Another Serve Teams release is running';
  end if;
  if current_setting('server_version_num')::int < 150000
     or to_regclass('public.organizations') is null
     or to_regclass('public.organization_people') is null
     or to_regclass('auth.users') is null
     or to_regclass('private.person_serving_entries') is null
     or to_regclass('private.member_intake_spouses') is null
     or to_regprocedure('private.person_serving_schedule(uuid,uuid)') is null
     or to_regprocedure('private.verified_member_person(uuid,uuid)') is null
     or to_regrole('anon') is null or to_regrole('authenticated') is null
     or to_regrole('service_role') is null then
    raise exception 'Missing Family Hub prerequisites';
  end if;
  if not exists (
    select from pg_proc
    where oid = to_regprocedure('private.family_hub(text)') and prosecdef
      and proowner = current_user::regrole
      and encode(sha256(convert_to(prosrc,'UTF8')),'hex') =
        '5032a5b08d506536e5f80e09aea68b2826734213cda7b97987d3477c6373cea6'
  ) or not exists (
    select from pg_proc
    where oid = to_regprocedure('public.family_hub(text)') and not prosecdef
      and proowner = current_user::regrole
      and encode(sha256(convert_to(prosrc,'UTF8')),'hex') =
        'b5193426c2903871f88c5bb5d6d4939ddd2b82aa2590aaa46a3830d7f1a5eeb9'
  ) then
    raise exception 'Family Hub differs from the reviewed #258 baseline or has another owner';
  end if;
end
$baseline$;
