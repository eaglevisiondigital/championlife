-- 1370202 private acceptance only. No membership for client roles, no login, ticket, control, or dispatch.
set local lock_timeout='2s';
set local statement_timeout='12s';
set local search_path=pg_catalog,pg_temp;
do $check$
begin
 if current_user <> 'postgres' or session_user <> 'postgres'
 or not exists (select from private.payments_nmi_accounts where organization_id='4e248565-53a4-4d16-a63a-bbbb88369100'
   and gateway_id='4e248565-53a4-4d16-a63a-bbbb88369101' and environment='sandbox' and merchant_reference='1370202')
 or not exists (select from private.nmi_giving_control where organization_id='4e248565-53a4-4d16-a63a-bbbb88369100'
   and revision=1 and not enabled and environment='sandbox')
 or exists(select from public.giving_processor_routes where payments_enabled)
 or exists(select from private.payments_control where payments_enabled_global)
 or exists(select from private.payments_org_control where enabled)
 or exists(select from pg_roles where rolname in ('gp_split_test_1370202_issuer','gp_split_test_1370202_runner','gp_split_test_1370202_stop'))
 or (select count(*) from pg_proc where pronamespace='gp_split_private'::regnamespace)<>3
 or (select count(*) from pg_proc where proowner='gp_split_test_1370202_owner'::regrole and prosecdef
   and (oid,encode(sha256(convert_to(prosrc,'UTF8')),'hex')) in (
     ('gp_split_private.issue(jsonb,text,text,jsonb)'::regprocedure,'a3e70e38d4686394a22bfc560b73a1c7eff26f86874ae8cdad23ee40b3aa6d27'),
     ('gp_split_private.step(text,text,text,jsonb)'::regprocedure,'91f4cc48e79c170848178a14b388c0dd11db2770f56e153374d866eebf5f0de0'),
     ('gp_split_private.revoke_ticket(uuid)'::regprocedure,'47153656d104d0debebe18eb1b1477470811dd9468d6e907252cf56a03d14b85'),
     ('gp_split_test.permission(text)'::regprocedure,'89e36895348ca7e1a689533b1c339862d701321f8ca0f4164b670340f1f6637e')))<>4
 then raise exception 'Acceptance scope or private gate mismatch'; end if;
end $check$;
set local role gp_split_test_1370202_owner;
do $unused$
declare r record; used boolean; n int:=0;
begin
 for r in select oid::regclass as rel,relowner,relrowsecurity from pg_class
   where relnamespace in ('gp_split_private'::regnamespace,'gp_split_test'::regnamespace) and relkind='r' order by relname loop
   n:=n+1;
   if r.relowner<>current_user::regrole or not r.relrowsecurity then raise exception 'Inventory changed'; end if;
   execute format('lock table %s in share mode nowait',r.rel);
   execute format('select exists(select from %s)',r.rel) into used;
   if used then raise exception 'Existing activity'; end if;
 end loop;
 if n<>16 then raise exception 'Unexpected inventory'; end if;
end $unused$;
reset role;
create role gp_split_test_1370202_issuer nologin noinherit;
create role gp_split_test_1370202_runner nologin noinherit;
create role gp_split_test_1370202_stop nologin noinherit;
set local role gp_split_test_1370202_owner;
grant usage on schema gp_split_private to gp_split_test_1370202_issuer,gp_split_test_1370202_runner,gp_split_test_1370202_stop;
grant execute on function gp_split_private.issue(jsonb,text,text,jsonb) to gp_split_test_1370202_issuer;
grant execute on function gp_split_private.step(text,text,text,jsonb) to gp_split_test_1370202_runner;
grant execute on function gp_split_private.revoke_ticket(uuid) to gp_split_test_1370202_stop;
reset role;
do $verify$ declare r record;
begin
 for r in select oid,rolname,rolcanlogin,rolinherit,rolsuper,rolcreaterole,rolcreatedb,rolbypassrls,
   case rolname when 'gp_split_test_1370202_issuer' then 'issue' when 'gp_split_test_1370202_runner' then 'step' else 'revoke_ticket' end as op
   from pg_roles where rolname in ('gp_split_test_1370202_issuer','gp_split_test_1370202_runner','gp_split_test_1370202_stop') loop
   if r.rolcanlogin or r.rolinherit or r.rolsuper or r.rolcreaterole or r.rolcreatedb or r.rolbypassrls
   or not has_schema_privilege(r.oid,'gp_split_private','USAGE') or has_schema_privilege(r.oid,'gp_split_private','CREATE')
   or has_schema_privilege(r.oid,'gp_split_test','USAGE')
   or exists(select from pg_proc p where p.pronamespace='gp_split_private'::regnamespace
       and has_function_privilege(r.oid,p.oid,'EXECUTE') is distinct from (p.proname=r.op))
   or exists(select from pg_class c where c.relnamespace in ('gp_split_test'::regnamespace,'gp_split_private'::regnamespace)
       and relkind='r' and has_table_privilege(r.oid,c.oid,'select,insert,update,delete,truncate,references,trigger'))
   then raise exception 'Unexpected access'; end if;
 end loop;
end $verify$;
