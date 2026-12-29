-- Acceptance database only. Allow the trusted server connection to select isolated capabilities per transaction, never inherit them.
set local search_path = pg_catalog,pg_temp;
do $scope$
begin
 if current_user<>'postgres' or session_user<>'postgres'
 or not exists (select from private.payments_nmi_accounts where organization_id='4e248565-53a4-4d16-a63a-bbbb88369100' and gateway_id='4e248565-53a4-4d16-a63a-bbbb88369101' and environment='sandbox' and merchant_reference='1370202')
 or not exists (select from private.nmi_giving_control where organization_id='4e248565-53a4-4d16-a63a-bbbb88369100' and environment='sandbox' and revision=1 and not enabled)
 or exists(select from public.giving_processor_routes where payments_enabled)
 or exists(select from private.payments_control where payments_enabled_global)
 or exists(select from private.payments_org_control where enabled)
 or (select count(*) from pg_roles r where rolname in ('gp_split_test_1370202_issuer','gp_split_test_1370202_runner','gp_split_test_1370202_stop')
   and not (rolcanlogin or rolsuper or rolbypassrls or rolcreaterole or rolcreatedb or rolinherit)
   and not has_schema_privilege(r.oid,'gp_split_test','USAGE')
   and has_schema_privilege(r.oid,'gp_split_private','USAGE')
   and not exists(select from pg_proc p where p.pronamespace='gp_split_private'::regnamespace
      and has_function_privilege(r.oid,p.oid,'EXECUTE') is distinct from
       (p.proname=case r.rolname when 'gp_split_test_1370202_issuer' then 'issue' when 'gp_split_test_1370202_runner' then 'step' else 'revoke_ticket' end))
   and not exists(select from pg_auth_members a where a.member=r.oid)
   and not exists(select from pg_auth_members a where a.roleid=r.oid and a.member<>current_user::regrole and (a.inherit_option or a.set_option))
  )<>3 then raise exception 'Not the reviewed 1370202 TEST runtime'; end if;
end $scope$;
grant gp_split_test_1370202_issuer, gp_split_test_1370202_runner, gp_split_test_1370202_stop to postgres with inherit false, set true;
do $assert$ begin
 if exists(select from pg_roles r where rolname in ('gp_split_test_1370202_issuer','gp_split_test_1370202_runner','gp_split_test_1370202_stop') and (not pg_has_role(current_user,r.oid,'SET') or pg_has_role(current_user,r.oid,'USAGE'))) then raise exception 'Role inheritance mismatch'; end if;
end $assert$;
