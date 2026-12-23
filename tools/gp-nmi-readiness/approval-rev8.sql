-- Acceptance rypmibgtfdynbxcrdtvc only, merchant 1376550. Single atomic step.
-- Change one exact revision predicate in one private readiness function.
-- No opening, reservation, payment, contact with NMI or changes to order data.
do $approval_pin$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  frm constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  target constant regprocedure := 'private.gp_test_fresh_ready()'::regprocedure;
  old_pin constant text := 'a50d893bdc55b144d9ac56eb938cb86bcd5cf3d7807913a24b3d4ea5a1909f06';
  new_pin constant text := 'cd1606c8fe2f8615fec54d74daf2be1643e5107f88e9c75c0e9680dff5af7aa8';
  old_check constant text := 'ctl.revision=6 and fm.revision=6';
  new_check constant text := 'ctl.revision=8 and fm.revision=8';
  definition text;
  owner_before oid;
  grants_before aclitem[];
  config_before text[];
begin
  perform set_config('lock_timeout','4s',true);
  perform private.giving_lock(org);
  perform 1 from private.nmi_giving_control where organization_id=org for update;
  perform 1 from private.nmi_giving_forms where organization_id=org and id=frm for update;
  if current_user <> 'postgres' or not exists(
      select from private.nmi_giving_control c
      join private.nmi_giving_forms f on f.organization_id=c.organization_id and f.id=frm
      join private.payments_nmi_accounts a on a.organization_id=c.organization_id and a.gateway_id=gw
      join public.giving_gateway_accounts g on g.organization_id=a.organization_id and g.id=a.gateway_id
      where c.organization_id=org and c.environment='sandbox' and c.revision=7 and f.revision=7
        and c.enabled is false and f.enabled is false and a.enabled is false
        and g.provider='nmi' and a.environment='sandbox' and g.environment='sandbox'
        and a.merchant_reference='1376550' and g.nonsecret_account_reference='1376550')
    or exists(select from (values
      (target,old_pin),
      ('private.gp_test_layout_ok(boolean,boolean)'::regprocedure,'fc63de02c9536cd794391ab10c59ee5d5d276197cabdb79aac77feb3a071af62'),
      ('private.gp_test_window(text,boolean)'::regprocedure,'eaf9b13e93d548ab2b3974e3c9aa43a417e8cc475c14e0bac950273ed999617e'),
      ('private.gp_test_allow_fresh(uuid)'::regprocedure,'dbbd63c599364b5672a64f58a105b7c234d335792803e33d32821fb7dc236d74'),
      ('private.gp_test_take_fresh(jsonb,text)'::regprocedure,'7a224a502e9050fbba9e7dd2dd1fa9e6758b73346dc4b182aa78ce42358f3d6c')
    ) x(fn,pin) left join pg_proc p on p.oid=x.fn
        where encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') is distinct from x.pin
          or p.prosecdef or has_function_privilege('anon',p.oid,'EXECUTE')
          or has_function_privilege('authenticated',p.oid,'EXECUTE')
          or has_function_privilege('service_role',p.oid,'EXECUTE'))
    or private.gp_test_layout_ok(false,true) is not true
    or private.gp_test_layout_ok(true,true) is not false
    or private.gp_test_fresh_ready() is not false
    or exists(select from private.gp_test_fresh_intent)
    or exists(select from private.gp_test_line_terms where organization_id=org)
    or exists(select from public.giving_recurring_instructions where organization_id=org)
    or exists(select from public.giving_ledger where organization_id=org)
    or exists(select from public.giving_receipts where organization_id=org)
    or exists(select from private.nmi_giving_receipt_outbox where organization_id=org)
    or (select count(*) from private.nmi_giving_form_funds where organization_id=org and form_id=frm)<>9
    or (select count(*) from public.giving_sessions where organization_id=org)<>1
    or (select count(*) from private.nmi_giving_attempts where organization_id=org)<>1
    or not exists(select from public.giving_sessions s
      join private.nmi_giving_attempts a on a.organization_id=s.organization_id and a.session_id=s.id
      where s.organization_id=org and s.id='142b386e-c88e-4e16-b0b5-cc6da822824a'
        and s.source='nmi_sandbox' and s.status='pending' and s.currency='USD' and s.intended_minor=500
        and a.id='960c7207-aea4-4036-990f-de78fcd47573' and a.state='review' and a.provider_reference is null)
  then raise exception 'Expected held TEST merchant 1376550 at revision 7 with its existing unconsumed protection'; end if;
  select pg_get_functiondef(p.oid),p.proowner,p.proacl,p.proconfig
    into strict definition,owner_before,grants_before,config_before
    from pg_proc p join pg_language l on p.prolang=l.oid
    where p.oid=target and p.provolatile='s' and l.lanname='sql' and p.prorettype='boolean'::regtype;
  if array_length(string_to_array(definition,old_check),1) is distinct from 2
    then raise exception 'Expected a single revision check'; end if;
  execute replace(definition,old_check,new_check);
  if not exists(select from pg_proc p where p.oid=target
        and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=new_pin
        and p.proowner=owner_before and p.proacl is not distinct from grants_before
        and p.proconfig is not distinct from config_before and not p.prosecdef and p.provolatile='s'
        and pg_get_functiondef(p.oid)=replace(definition,old_check,new_check))
    or private.gp_test_fresh_ready() is not false
    or private.gp_test_layout_ok(false,true) is not true
    or exists(select from private.gp_test_fresh_intent)
    then raise exception 'Unexpected TEST readiness result or function metadata'; end if;
end
$approval_pin$;
