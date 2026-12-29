-- PR 237. Staged TEST change only. Nothing is authorized by this artifact.
-- Use one transaction for one mode. See README for the preconditions and stop rules.
-- Two inspection modes run in a READ ONLY transaction. Changes and reversal share
-- the same seven exact replacements so the inverse cannot drift independently.
do $review$
declare
  mode text := current_setting('gp.review_237',true);
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  frm constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  protected_session uuid;
  protected_attempt uuid;
  protected_leg uuid;
  installing boolean;
  inspect_only boolean;
  wants_new boolean;
  checks record;
  prior pg_proc;
  fn regprocedure;
  expected text;
  observed text;
  cut text;
  insert_text text;
  old_ddl text;
  new_ddl text;
  old_path text := current_setting('search_path');
  old_timeout text := current_setting('lock_timeout');
  held_digest text;
  original_digest text;
begin
  if current_user <> 'postgres' or mode is null or mode not in (
    'rypmibgtfdynbxcrdtvc/1376550/verify-before','rypmibgtfdynbxcrdtvc/1376550/apply',
    'rypmibgtfdynbxcrdtvc/1376550/verify-after','rypmibgtfdynbxcrdtvc/1376550/rollback')
  then raise exception 'Expected dedicated TEST project and explicit review mode'; end if;
  installing := mode like '%/apply';
  inspect_only := mode like '%/verify-%';
  wants_new := mode like '%/rollback' or mode like '%/verify-after';
  if inspect_only is distinct from (current_setting('transaction_read_only')='on')
  then raise exception 'Inspection requires READ ONLY and changes require a separate transaction'; end if;

  perform set_config('search_path','pg_catalog, public',true);
  perform set_config('lock_timeout','4s',true);
  if not inspect_only then
    perform private.giving_lock(org);
    perform 1 from private.nmi_giving_control where organization_id=org for update;
    perform 1 from private.nmi_giving_forms where organization_id=org and id=frm for update;
    perform 1 from private.payments_nmi_accounts where organization_id=org and gateway_id=gw for update;
    if wants_new then
      if to_regclass('private.gp_test_early_lookup') is null or to_regclass('private.gp_test_early_sale') is null
        then raise exception 'Unexpected TEST function set or missing event history tables'; end if;
      lock table private.gp_test_early_lookup, private.gp_test_early_sale in access exclusive mode;
    end if;
  end if;

  -- Validate every invariant before touching DDL, then validate the reciprocal
  -- state before the caller can commit. A failing assertion aborts the statement.
  for phase in 1..2 loop
    if not exists(
      select from private.nmi_giving_control c
        join private.nmi_giving_forms f on f.organization_id=org and f.id=frm
        join private.payments_nmi_accounts m on m.organization_id=org and m.gateway_id=gw
        join public.giving_gateway_accounts g on g.organization_id=org and g.id=m.gateway_id
      where c.organization_id=org and c.environment='sandbox' and c.revision=7 and f.revision=7
        and not c.enabled and not f.enabled and not m.enabled and m.environment='sandbox'
        and g.provider='nmi' and g.environment='sandbox' and m.merchant_reference='1376550'
        and g.nonsecret_account_reference='1376550')
      or (select count(*) from private.nmi_giving_form_funds where organization_id=org and form_id=frm)<>9
      or exists(select from private.gp_test_fresh_intent)
      or exists(select from private.gp_test_line_terms where organization_id=org)
      or exists(select from private.nmi_giving_events where organization_id=org)
      or exists(select from public.giving_recurring_instructions where organization_id=org)
      or exists(select from public.giving_ledger where organization_id=org)
      or exists(select from public.giving_refunds where organization_id=org)
      or exists(select from public.giving_receipts where organization_id=org)
      or exists(select from private.nmi_giving_receipt_outbox where organization_id=org)
      or (select count(*) from public.giving_sessions where organization_id=org)<>1
      or (select count(*) from public.giving_transaction_legs where organization_id=org)<>1
      or (select count(*) from private.nmi_giving_attempts where organization_id=org)<>1
      or (select count(*) from private.payments_operations where organization_id=org)<>1
      or to_regprocedure('private.gp_test_take_refund_receipt(uuid,uuid,uuid,uuid,text,text,uuid,text)') is not null
    then raise exception 'Expected unused checkout, nine links and closed TEST revision 7'; end if;

    -- Resolve the protected tuple inside the database only. No donor fields,
    -- original identifiers or request bodies are returned to the caller.
    select s.id,a.id,l.id,encode(sha256(convert_to(jsonb_build_array(s,a,l,p,r,c)::text,'UTF8')),'hex')
      into strict protected_session,protected_attempt,protected_leg,held_digest
      from public.giving_sessions s
      join private.nmi_giving_checkouts c on c.organization_id=org and c.session_id=s.id and c.form_id=frm
      join public.giving_transaction_legs l on l.session_id=s.id and l.organization_id=org
      join private.payments_operations p on p.organization_id=org and p.gateway_id=gw and p.leg_id=l.id
      join private.nmi_giving_attempts a on a.id=p.id and a.organization_id=org and a.session_id=s.id
      join private.nmi_giving_results r on r.attempt_id=a.id and r.organization_id=org
     where s.organization_id=org and s.status='pending' and s.currency='USD' and s.intended_minor=500
       and s.source='nmi_sandbox' and p.operation='sale' and p.status='review'
       and a.state='review' and a.provider_reference is null and l.provider_reference is null
       and r.status='review' and r.provider_reference is null and not r.authoritative;
    if encode(sha256(convert_to(protected_session::text||':'||protected_attempt::text||':'||protected_leg::text,'UTF8')),'hex')
         is distinct from '16e72072b3e4178b2a0206c92f3bb1987be5fb0a029095a828c8692ec124d052'
       or (phase=2 and held_digest is distinct from original_digest)
    then raise exception 'Protected TEST evidence changed'; end if;
    original_digest := held_digest;

    -- Normalize just the three UUIDs used by the private scope checks. All
    -- other bytes, SECURITY mode, search path and exposed roles are pinned.
    for checks in select * from (values
      ('private.giving_lock(uuid)','cd9683730a389ae489746f3b8997d31d369054022ea52d6086b2f774fd4e61d2','cd9683730a389ae489746f3b8997d31d369054022ea52d6086b2f774fd4e61d2',false,false),
      ('private.gp_test_allow_fresh(uuid)','dbbd63c599364b5672a64f58a105b7c234d335792803e33d32821fb7dc236d74','dbbd63c599364b5672a64f58a105b7c234d335792803e33d32821fb7dc236d74',false,false),
      ('private.gp_test_delivered_refund(uuid,uuid)',null,'d254f46b717eeae8ab5a72b44077b400d9c8eb48cdf769287fc79026c5afa40b',false,false),
      ('private.gp_test_fresh_ready()','8c2ed266078edcb8eee41a7f31fbc45c818fca2f736420b9f1410c4367eb6331','8c2ed266078edcb8eee41a7f31fbc45c818fca2f736420b9f1410c4367eb6331',false,false),
      ('private.gp_test_layout_ok(boolean,boolean)','fc63de02c9536cd794391ab10c59ee5d5d276197cabdb79aac77feb3a071af62','fc63de02c9536cd794391ab10c59ee5d5d276197cabdb79aac77feb3a071af62',false,false),
      ('private.gp_test_note_receipt(uuid,uuid,text)','d75fe3cbce5a933871d141aec51ee812fd9ee9b23da8d762c388c48237473fc8','d75fe3cbce5a933871d141aec51ee812fd9ee9b23da8d762c388c48237473fc8',false,false),
      ('private.gp_test_outbox_guard()','81526869c3ffc5b19dcd4cf843e2ccc37a16449df8df440b501db472cadf2819','81526869c3ffc5b19dcd4cf843e2ccc37a16449df8df440b501db472cadf2819',false,false),
      ('private.gp_test_refund_origin(uuid,uuid,boolean)',null,'31da7cac13d1d1e630b477c19ba857d4107002383c2d2efc163b9cc1a41b9236',false,false),
      ('private.gp_test_report_data()','74faacb557dafee13fb1fd5f64f80455393b306cc608b7ae68e5b9a16e20a9de','d530d6c4db3a96effda11b216d627774ca53ffd96fc62eba43c2b341cb9634e6',false,false),
      ('private.gp_test_take_fresh(jsonb,text)','2a24a501cd1d865313fa838fc0ab0cf737532731688eaead4b4dd7aa7c192fb0','2a24a501cd1d865313fa838fc0ab0cf737532731688eaead4b4dd7aa7c192fb0',false,false),
      ('private.gp_test_take_receipt(uuid,text)','e68a72e7eeffb0f5640bef79aabbb97caf84a932b8cc09b3a82e7227d21aaffa','e68a72e7eeffb0f5640bef79aabbb97caf84a932b8cc09b3a82e7227d21aaffa',false,false),
      ('private.gp_test_take_refund_receipt(uuid,uuid,uuid,uuid,text,text,uuid,text,uuid)',null,'8d211181fe8fef34bd73ad1035d153854db433ad96a9f70495e0f02723cc165e',false,false),
      ('private.gp_test_window(text,boolean)','eaf9b13e93d548ab2b3974e3c9aa43a417e8cc475c14e0bac950273ed999617e','eaf9b13e93d548ab2b3974e3c9aa43a417e8cc475c14e0bac950273ed999617e',false,false),
      ('private.nmi_giving_execution(text,uuid,jsonb)','aa07c0d6511a342932f44926a9f0df7db0fdc6305c21d1a8d8e8f7a0f67e26fa','e18c51dd7a4aea41c43ee8c162615d76393b5baa93556589ba8989959dcf4fd7',true,false),
      ('private.nmi_giving_receipt(uuid,uuid)','085c8539da3940e85f336f1b8936bfe2aa8d837b7ea3466c1f3a33f4f423ac01','085c8539da3940e85f336f1b8936bfe2aa8d837b7ea3466c1f3a33f4f423ac01',true,false),
      ('private.nmi_giving_recovery_route_ok(uuid,uuid)','de56477f6feeeca823f594e53368e7ba31521d80b51cc7f5430a6cfa27815b9b','de56477f6feeeca823f594e53368e7ba31521d80b51cc7f5430a6cfa27815b9b',true,false),
      ('private.nmi_giving_service(text,uuid,jsonb)','cfc8ad47d0c634dcab20c003ac4a8f23869a7bdb8f5e519e41cc1134a5f3ba80','79c2b5222c54027e43364856643aa3bf6ca0a1a25ce8d4f8c163d2854674f16f',true,true),
      ('private.nmi_giving_view(uuid,uuid)','22ce9bf5bccd9313d53f0c1bb264d844e18c9de78c952ffdd04063b3ef05b9b1','22ce9bf5bccd9313d53f0c1bb264d844e18c9de78c952ffdd04063b3ef05b9b1',true,false)
    ) pins(signature,original,patched,definer,service_access) loop
      fn:=to_regprocedure(checks.signature);
      expected:=case when wants_new then checks.patched else checks.original end;
      if expected is null and fn is null then continue; end if;
      if expected is null or fn is null then raise exception 'Unexpected TEST function set (%)',checks.signature; end if;
      select * into strict prior from pg_proc where oid=fn;
      observed:=encode(sha256(convert_to(replace(replace(replace(prior.prosrc,
        protected_session::text,'@session@'),protected_attempt::text,'@attempt@'),protected_leg::text,'@leg@'),'UTF8')),'hex');
      if observed is distinct from expected or prior.proowner<>'postgres'::regrole
        or prior.prosecdef is distinct from checks.definer or prior.proconfig is distinct from array['search_path=""']
        or has_function_privilege('anon',fn,'execute') or has_function_privilege('authenticated',fn,'execute')
        or has_function_privilege('service_role',fn,'execute') is distinct from checks.service_access
      then raise exception 'Unexpected TEST body or rights (%)',checks.signature; end if;
    end loop;

    if private.gp_test_layout_ok(false,true) is not true or private.gp_test_layout_ok(true,true) is not false
      or private.gp_test_fresh_ready() is not false or exists(select from (values
        ('public.giving_receipts'::regclass,'giving_immutable','private.giving_immutable()'::regprocedure),
        ('public.giving_ledger'::regclass,'giving_immutable','private.giving_immutable()'::regprocedure),
        ('private.gp_test_receipt_events'::regclass,'gp_test_receipt_event_immutable','private.giving_immutable()'::regprocedure),
        ('private.nmi_giving_receipt_outbox'::regclass,'gp_test_receipt_queue','private.gp_test_outbox_guard()'::regprocedure)
      ) x(tbl,trg,handler) where not exists(select from pg_trigger t where t.tgrelid=x.tbl and t.tgname=x.trg
          and t.tgfoid=x.handler and t.tgenabled='O'))
    then raise exception 'TEST layout or receipt trigger drift'; end if;

    -- Fingerprint the added tables, view, indexes, constraints, RLS, owners,
    -- grants and immutable triggers. Object OIDs are not part of this pin.
    select encode(sha256(convert_to(replace(replace((
      select coalesce(jsonb_agg(jsonb_build_object('name',c.relname,'kind',c.relkind,'acl',c.relacl,
     'owner',c.relowner::regrole::text,'rls',c.relrowsecurity,'definition',case when c.relkind='v' then pg_get_viewdef(c.oid) when c.relkind='i' then pg_get_indexdef(c.oid) end,
     'cols',(select jsonb_agg(array[t.attname::text,t.atttypid::text,t.attnotnull::text] order by t.attnum)
       from pg_attribute t where t.attrelid=c.oid and t.attnum>0 and not t.attisdropped),
     'guards',(select jsonb_agg(array[t.tgenabled::text,pg_get_triggerdef(t.oid)] order by t.tgname)
       from pg_trigger t where t.tgrelid=c.oid and not t.tgisinternal),
     'constraints',(select jsonb_agg(pg_get_constraintdef(t.oid) order by t.conname)
        from pg_constraint t where t.conrelid=c.oid)) order by c.relname),'[]'::jsonb)
      from pg_class c where c.relnamespace='private'::regnamespace and c.relname ^@ 'gp_test_early_'
      )::text,protected_session::text,'@session@'),protected_attempt::text,'@attempt@'),'UTF8')),'hex')
      into observed;
    if observed is distinct from (case when wants_new then '6f9326a46b01efe48fa8dfa123fd270624b84ffa097998acaaa07e11917afe98'
        else '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945' end)
    then raise exception 'Unexpected TEST event objects or rights'; end if;
    if wants_new then
      if exists(select from private.gp_test_early_lookup) or exists(select from private.gp_test_early_sale)
      then raise exception 'Preserve retained TEST event history'; end if;
    end if;

    if inspect_only or phase=2 then
      raise notice 'Verified TEST 1376550 at closed revision 7, settlement changes present = %',wants_new;
      exit;
    end if;

    if installing then
      -- Only the two verified UUID values are substituted into the reviewed DDL.
      execute replace(replace($helpers$
-- Both preparation and completion require the original delivered version,
-- one-use authorization, one leg and distinct finance initiator and approver.
create function private.gp_test_refund_origin(p_session uuid,p_refund uuid,p_posted boolean)
returns uuid language sql stable security invoker set search_path='' as $origin$
select r.id from public.giving_receipts r
join public.giving_sessions s on s.id=r.session_id and s.organization_id=r.organization_id
join private.gp_test_fresh_intent fi on fi.request_key=s.request_key and fi.used_at is not null
join private.nmi_giving_checkouts c on c.session_id=s.id and c.organization_id=s.organization_id
join private.nmi_giving_receipt_outbox b on b.receipt_id=r.id and b.organization_id=s.organization_id
join private.gp_test_receipt_events claimed on claimed.receipt_id=r.id and claimed.phase='claimed'
join private.gp_test_receipt_events sent on sent.receipt_id=r.id and sent.phase='sent' and sent.channel=claimed.channel
join private.gp_test_receipt_events delivered on delivered.receipt_id=r.id and delivered.phase='delivered'
  and delivered.channel=claimed.channel and delivered.provider_id=sent.provider_id
join public.giving_transaction_legs l on l.organization_id=s.organization_id and l.session_id=s.id
join private.gp_test_line_terms t on t.leg_id=l.id and t.organization_id=s.organization_id and t.session_id=s.id
join public.giving_refunds ref on ref.leg_id=l.id and ref.organization_id=s.organization_id and ref.id=p_refund
join private.payment_ops_approvals ap on ap.refund_id=ref.id and ap.organization_id=s.organization_id
join private.payments_nmi_accounts a on a.organization_id=s.organization_id and a.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
where s.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and s.id=p_session
  and s.id<>'@session@' and r.version=1
  and s.source='nmi_sandbox' and s.status='completed' and s.currency='USD' and s.intended_minor=500
  and c.frequency='once' and c.form_id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
  and a.environment='sandbox' and a.merchant_reference='1376550'
  and b.state='delivered' and b.snapshot=r.snapshot and b.recipient=c.receipt_email
  and b.sender_identity=r.snapshot->>'receipt_identity'
  and r.snapshot @> jsonb_build_object('sandbox',true,'currency','USD','intended_minor','500',
    'session_id',s.id,'session_status','completed','total_minor','500','delivery','held')
  and jsonb_array_length(r.snapshot->'funds')=1 and r.snapshot#>>'{funds,0,fund}'='General Offering'
  and r.snapshot#>>'{funds,0,amount_minor}'='500'
  and t.frequency='once' and l.currency='USD' and l.amount_minor=500 and l.provider_reference is not null
  and l.route_snapshot->>'environment'='sandbox' and l.route_snapshot->>'gateway_id'=a.gateway_id::text
  and l.route_snapshot->>'external_processor_id'='ccprocessora'
  and l.route_snapshot->>'fund_id'='7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432'
  and l.route_snapshot->>'destination_id'='7fd20a07-1839-40fb-a852-3a99dd2cbb31'
  and ref.kind='refund' and ref.amount_minor=500 and ap.requested_by=ref.created_by
  and ap.approved_by<>ap.requested_by and ap.route_snapshot=l.route_snapshot
  and ((p_posted and ref.status='recorded' and l.status='refunded')
    or (not p_posted and ref.status in ('approved','execution_pending') and l.status='settled'))
  and (select count(*) from public.giving_transaction_legs where session_id=s.id)=1
  and (select count(*) from public.giving_receipts where session_id=s.id)=1
  and (select count(*) from public.giving_ledger where session_id=s.id)=case when p_posted then 2 else 1 end
  and exists(select from jsonb_array_elements(private.gp_test_report_data()->'entries') as e
    where e->>'session_id'=s.id::text and e->>'fund_code'='1211' and e->>'designation'='Online'
      and e->>'transaction_id'=l.provider_reference and e->>'kind'='gift' and e->>'amount_minor'='500'
      and e->>'currency'='USD' and e->>'settlement_verified'='true')
$origin$;
revoke all on function private.gp_test_refund_origin(uuid,uuid,boolean) from public,anon,authenticated,service_role;

create function private.gp_test_delivered_refund(p_session uuid,p_refund uuid)
returns void language plpgsql security invoker set search_path='' as $receipt$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  prev public.giving_receipts;
  movement public.giving_ledger;
  revised jsonb;
  rid uuid;
begin
  select * into strict prev from public.giving_receipts where id=private.gp_test_refund_origin(p_session,p_refund,true);
  select rev.* into strict movement from public.giving_ledger g
    join public.giving_ledger rev on rev.original_id=g.id and rev.organization_id=org and rev.session_id=p_session
      and rev.leg_id=g.leg_id and rev.fund_id=g.fund_id and rev.route_snapshot=g.route_snapshot and rev.tax_eligible=g.tax_eligible
    join public.giving_refunds f on f.id=p_refund and f.organization_id=org and f.leg_id=g.leg_id
    join public.giving_refund_outcomes o on o.refund_id=f.id and o.organization_id=org
      and o.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' and o.provider_reference is not null
    where g.organization_id=org and g.session_id=p_session and g.currency='USD' and g.kind='gift'
      and g.source='nmi_sandbox' and g.amount_minor=500 and g.original_id is null
      and rev.source='nmi_sandbox' and rev.kind='refund' and rev.currency='USD' and rev.amount_minor=-500;
  revised:=prev.snapshot || jsonb_build_object(
    'session_status','refunded','refund_id',p_refund,'original_receipt_id',prev.id,
    'original_minor','500','refunded_minor','500','adjustment_minor','500','total_minor','0','delivery','held',
    'funds',jsonb_build_array(jsonb_build_object('leg_id',movement.leg_id,'fund','General Offering',
      'tax_eligible',movement.tax_eligible,'original_minor','500','refunded_minor','500','amount_minor','0')));
  insert into public.giving_receipts(organization_id,session_id,person_id,receipt_number,version,snapshot)
    values(org,p_session,prev.person_id,'SANDBOX-REFUND-'||p_refund,2,revised) returning id into rid;
  insert into private.nmi_giving_receipt_outbox(organization_id,receipt_id,recipient,sender_identity,snapshot)
    select org,rid,b.recipient,b.sender_identity,revised from private.nmi_giving_receipt_outbox b
      where b.organization_id=org and b.receipt_id=prev.id and b.state='delivered';
  if not found then raise exception 'Missing delivered TEST gift'; end if;
  perform private.giving_audit_event(org,'nmi.refund.receipt.held',rid);
end
$receipt$;
revoke all on function private.gp_test_delivered_refund(uuid,uuid) from public,anon,authenticated,service_role;

-- Only a delivered original, known provider ID, and separately verified reversal qualify.
-- Do not rely on a receipt snapshot alone. Bind its financial identifiers to the ledger.
create function private.gp_test_take_refund_receipt(p_receipt uuid,p_order uuid,p_original uuid,
 p_adjustment uuid,p_sale text,p_refund text,p_gift_provider uuid,p_channel text,p_gateway_order uuid)
returns jsonb language plpgsql security invoker set search_path='' as $take$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  frm constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  protected constant uuid:='@session@';
  prior_attempt constant uuid:='@attempt@';
  fund constant uuid:='7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432';
  destination text;
  ids uuid[]:=array[p_receipt,p_order,p_original,p_adjustment,p_gift_provider,p_gateway_order];
  events integer;
begin
  perform private.giving_lock(org);
  if current_user<>'postgres' or p_channel is null or p_channel not in ('supervised','simulator')
   or (select count(distinct v) from unnest(ids) v)<>6
   or ids && array[protected,prior_attempt,'00000000-0000-0000-0000-000000000000'::uuid]
   or p_sale is null or p_refund is null or lower(p_sale)=lower(p_refund)
   or p_sale !~ '^[a-zA-Z0-9_-]{1,64}$' or p_refund !~ '^[a-zA-Z0-9_-]{1,64}$'
   or exists(select from unnest(ids||array[protected,prior_attempt]) v where v::text in (lower(p_sale),lower(p_refund)))
   or not exists(
      select from private.nmi_giving_control c join private.nmi_giving_forms f
      on f.organization_id=org and f.id=frm where c.organization_id=org and c.revision=f.revision
        and c.enabled=f.enabled and ((c.enabled and c.revision=8) or (not c.enabled and c.revision=9))
        and private.gp_test_layout_ok(c.enabled,true) is true)
  then raise exception 'Wrong TEST refund claim' using errcode='PT409'; end if;

  -- The original v1 and v2 remain immutable. Only the v2 outbox state changes.
  select b.recipient into destination
  from public.giving_sessions s
  join private.nmi_giving_checkouts c on c.organization_id=org and c.session_id=s.id and c.form_id=frm
  join public.giving_transaction_legs l on l.organization_id=org and l.session_id=s.id
  -- Require the original gateway order inside the private claim itself.
  -- A rehashed export and matching review cannot override the recorded order.
  join private.nmi_giving_attempts a on a.organization_id=org and a.session_id=s.id
    and a.id=p_gateway_order and a.parent_attempt_id is null and a.state='completed' and a.provider_reference=p_sale
  join private.payments_operations op on op.id=a.id and op.organization_id=org
    and op.gateway_id=gw and op.leg_id=l.id and op.operation='sale' and op.status='completed' and op.amount_minor=500
  join private.payments_nmi_accounts m on m.organization_id=org and m.gateway_id=gw
    and m.environment='sandbox' and m.merchant_reference='1376550'
  join private.gp_test_line_terms tm on tm.organization_id=org and tm.session_id=s.id and tm.leg_id=l.id
  join public.giving_refunds f on f.organization_id=org and f.leg_id=l.id and f.id=p_adjustment
  join public.giving_refund_outcomes o on o.organization_id=org and o.gateway_id=gw and o.refund_id=f.id
  join public.giving_receipts r on r.organization_id=org and r.session_id=s.id and r.id=p_receipt and r.version=2
  join public.giving_receipts v on v.organization_id=org and v.session_id=s.id and v.id=p_original and v.version=1
  join private.nmi_giving_receipt_outbox b on b.organization_id=org and b.receipt_id=r.id and b.state='held'
  join private.nmi_giving_receipt_outbox v1 on v1.organization_id=org and v1.receipt_id=v.id and v1.state='delivered'
  where s.organization_id=org and s.id=p_order and s.source='nmi_sandbox' and s.status='completed'
    and s.currency='USD' and s.intended_minor=500 and c.frequency='once' and tm.frequency='once'
    and l.status='refunded' and l.amount_minor=500 and l.currency='USD' and l.provider_reference=p_sale
    and l.route_snapshot->>'fund_id'=fund::text and l.route_snapshot->>'gateway_id'=gw::text
    and l.route_snapshot->>'external_processor_id'='ccprocessora'
    and l.route_snapshot->>'processor_route_id'='7fd20a07-1839-40fb-a852-3a99dd2cbb21'
    and l.route_snapshot->>'destination_id'='7fd20a07-1839-40fb-a852-3a99dd2cbb31'
    and f.kind='refund' and f.status='recorded' and f.amount_minor=500 and o.provider_reference=p_refund
    and (select count(*) from public.giving_refunds where leg_id=l.id)=1
    and (select count(*) from public.giving_transaction_legs where session_id=s.id)=1
    and (select count(*) from public.giving_ledger where session_id=s.id)=2
    and (select count(*) from public.giving_receipts where session_id=s.id)=2
    and not exists(select from private.nmi_giving_attempts where session_id=s.id and state<>'completed')
    and r.receipt_number='SANDBOX-REFUND-'||p_adjustment and v.receipt_number='SANDBOX-'||s.id
    and b.snapshot=r.snapshot and v1.snapshot=v.snapshot and b.sender_identity=v1.sender_identity
    and b.recipient=c.receipt_email and b.recipient=v1.recipient
    and v.snapshot->>'session_id'=s.id::text and v.snapshot->>'session_status'='completed'
    and v.snapshot->>'total_minor'='500' and v.snapshot->>'currency'='USD' and v.snapshot->'sandbox'='true'::jsonb
    and v.snapshot#>>'{funds,0,fund}'='General Offering' and v.snapshot#>>'{funds,0,amount_minor}'='500'
    and jsonb_array_length(v.snapshot->'funds')=1
    and r.snapshot->>'session_id'=s.id::text and r.snapshot->>'session_status'='refunded'
    and r.snapshot->>'original_receipt_id'=p_original::text and r.snapshot->>'refund_id'=p_adjustment::text
    and r.snapshot->>'currency'='USD' and r.snapshot->'sandbox'='true'::jsonb and r.snapshot->>'total_minor'='0'
    and r.snapshot->>'original_minor'='500' and r.snapshot->>'refunded_minor'='500'
    and r.snapshot->>'adjustment_minor'='500' and r.snapshot->>'intended_minor'='500'
    and jsonb_array_length(r.snapshot->'funds')=1 and r.snapshot#>>'{funds,0,fund}'='General Offering'
    and r.snapshot#>>'{funds,0,leg_id}'=l.id::text and r.snapshot#>>'{funds,0,amount_minor}'='0'
    and r.snapshot#>>'{funds,0,original_minor}'='500' and r.snapshot#>>'{funds,0,refunded_minor}'='500'
    and ((p_channel='simulator' and b.recipient='delivered@resend.dev'
         and p_sale ~ '^fixture-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
         and p_refund ~ '^fixture-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$')
      or (p_channel='supervised' and b.recipient=(select q.receipt_email from private.nmi_giving_checkouts q where q.organization_id=org and q.session_id=protected)
         and p_sale !~* '^(fixture|synthetic|mock|pending)' and p_refund !~* '^(fixture|synthetic|mock|pending)'
         and exists(select from private.gp_test_fresh_intent i join private.nmi_giving_checkouts prior
           on prior.organization_id=org and prior.session_id=protected
           where i.request_key=s.request_key and i.used_at>=i.granted_at and i.used_at<i.expires_at
            and prior.receipt_email=b.recipient and prior.capability_hash<>c.capability_hash)))
  for update of b;
  if not found then raise exception 'No eligible TEST refund receipt' using errcode='PT409'; end if;

  -- Match a v1 claim, acceptance, and terminal delivery on ONE channel and provider message.
  if (select count(*) from private.gp_test_receipt_events where receipt_id=p_original)<>3
    or exists(select from private.gp_test_receipt_events where receipt_id=p_receipt)
    or not exists(select from private.gp_test_receipt_events c
      join private.gp_test_receipt_events a on a.receipt_id=c.receipt_id and a.phase='sent'
      join private.gp_test_receipt_events d on d.receipt_id=c.receipt_id and d.phase='delivered'
      where c.receipt_id=p_original and c.phase='claimed' and c.channel=p_channel
       and a.channel=p_channel and d.channel=p_channel
       and a.provider_id=p_gift_provider and d.provider_id=p_gift_provider
       and a.observed_at>=c.observed_at and d.observed_at>=a.observed_at)
  then raise exception 'Missing original delivery evidence' using errcode='PT409'; end if;

  -- The existing read model independently matches both authoritative gateway results,
  -- signed ledger reversals, route ownership and different requester/approver actors.
  select count(*) into events from jsonb_array_elements(private.gp_test_report_data()->'entries') e
    where e->>'session_id'=p_order::text and e->>'transaction_id'=p_sale
      and e->>'currency'='USD' and e->>'fund_code'='1211' and e->>'designation'='Online'
      and e->'settlement_verified'='true'::jsonb
      and (e->>'kind',e->>'amount_minor') in (('gift','500'),('refund','-500'));
  if events<>2 then raise exception 'Unverified refund or ledger evidence' using errcode='PT409'; end if;

  insert into private.gp_test_receipt_events(receipt_id,phase,channel) values(p_receipt,'claimed',p_channel);
  update private.nmi_giving_receipt_outbox set state='claimed' where receipt_id=p_receipt and state='held';
  if not found then raise exception 'Concurrent TEST claim'; end if;
  return jsonb_build_object('channel',p_channel,'merchant','1376550','order_id',p_order,'receipt_id',p_receipt,
   'original_receipt_id',p_original,'adjustment_id',p_adjustment,'transaction_id',p_sale,'refund_transaction_id',p_refund,
   'gift_provider_id',p_gift_provider,'recipient',destination,'currency','USD','amount_minor',500,'original_minor',500,
   'adjustment_minor',500,'remaining_minor',0,'fund','General Offering','version',2,
   'idempotency_key','gp-test-1376550-'||p_receipt);
end
$take$;
revoke all on function private.gp_test_take_refund_receipt(uuid,uuid,uuid,uuid,text,text,uuid,text,uuid)
 from public,anon,authenticated,service_role;
 create table private.gp_test_early_sale(
   gateway_id uuid not null,event_id text not null,observed_during uuid not null,
   primary key(gateway_id,event_id),
   foreign key(gateway_id,event_id) references private.nmi_giving_events(gateway_id,event_id));
 alter table private.gp_test_early_sale enable row level security;
 create trigger gp_test_early_immutable before update or delete on private.gp_test_early_sale
   for each row execute function private.giving_immutable();

 create table private.gp_test_early_lookup(
   lookup_id uuid primary key references private.nmi_giving_attempts(id),
   sale_id uuid unique not null references private.nmi_giving_attempts(id),
   digest text not null check(digest ~ '^[0-9a-f]{64}$')
 );
 alter table private.gp_test_early_lookup enable row level security;
 create trigger gp_test_early_lookup_immutable before update or delete on private.gp_test_early_lookup
   for each row execute function private.giving_immutable();
 revoke all on private.gp_test_early_lookup from public,anon,authenticated,service_role;
 create view private.gp_test_early_scope as
   select s.id session_id,l.id leg_id,a.id sale_id,a.state sale_state,op.gateway_id gw,
      a.provider_reference tx,l.provider_reference leg_reference,l.status leg_status,rt.route_id
   from public.giving_sessions s join private.gp_test_fresh_intent f on f.request_key=s.request_key
     and f.used_at is not null and f.used_at<f.expires_at
   join private.nmi_giving_checkouts g on g.session_id=s.id and g.organization_id=s.organization_id
     and g.form_id='7fd20a07-1839-40fb-a852-3a99dd2cbb11' and g.frequency='once'
   join public.giving_transaction_legs l on l.organization_id=s.organization_id and l.session_id=s.id
     and l.currency='USD' and l.amount_minor=500 and l.route_snapshot->>'provider'='nmi'
     and l.route_snapshot->>'fund_id'='7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432'
     and l.route_snapshot->>'environment'='sandbox' and l.route_snapshot->>'external_processor_id'='ccprocessora'
   join private.gp_test_line_terms t on t.organization_id=s.organization_id and t.session_id=s.id
     and t.leg_id=l.id and t.frequency='once'
   join private.payments_operations op on op.organization_id=s.organization_id and op.leg_id=l.id
     and op.operation='sale' and op.amount_minor=500 and op.gateway_id::text=l.route_snapshot->>'gateway_id'
   join private.nmi_giving_attempts a on a.organization_id=s.organization_id and a.id=op.id and a.session_id=s.id
   join private.payments_nmi_accounts m on m.organization_id=s.organization_id and m.gateway_id=op.gateway_id
     and m.environment='sandbox' and m.merchant_reference='1376550'
   join private.payments_nmi_routes rt on rt.organization_id=s.organization_id and rt.gateway_id=op.gateway_id
     and rt.route_id::text=l.route_snapshot->>'processor_route_id' and rt.processor_id='ccprocessora'
     and rt.proof_reference='DT-20261217-NMI-1376550-8548094'
   where s.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
     and op.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
     and s.currency='USD' and s.intended_minor=500 and s.source='nmi_sandbox'
     and s.id<>'@session@' and a.id<>'@attempt@'
     and (select count(*) from public.giving_transaction_legs where session_id=s.id and organization_id=s.organization_id)=1
     and (select count(*) from private.payments_operations x where x.organization_id=s.organization_id and x.leg_id=l.id and x.operation='sale')=1;
 revoke all on private.gp_test_early_sale,private.gp_test_early_scope from public,anon,authenticated,service_role;

$helpers$,'@session@',protected_session::text),'@attempt@',protected_attempt::text);
    end if;

    -- Rewrite each of the three existing definitions atomically. The rollback
    -- traverses these fragments in reverse and swaps each source and target.
    for checks in
      select * from (values
      (1,'execution',$before$   amount:=refund.amount_minor;
   if kind='refund'$before$,$after$   if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and kind='refund'
      and exists(select from private.gp_test_fresh_intent intent where intent.request_key=s.request_key and intent.used_at is not null)
      and private.gp_test_refund_origin(sid,refund.id,false) is null
   then raise exception 'Expected full approved refund of the fresh delivered TEST gift'; end if;
   amount:=refund.amount_minor;
   if kind='refund'$after$),
      (2,'execution',$before$then 'refunded'else 'partially_refunded'end where id=l.id;$before$,$after$then 'refunded'else 'partially_refunded'end where id=l.id;
    if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and kind='refund' and st='refunded'
      and exists(select from private.gp_test_fresh_intent intent where intent.request_key=s.request_key and intent.used_at is not null)
    then perform private.gp_test_delivered_refund(sid,refund.id); end if;$after$),
      (3,'execution',$before$  insert into private.nmi_giving_results(organization_id,attempt_id,status,authoritative,provider_reference,amount_minor,currency,processor_id,category)$before$,$after$  -- Only the supervised, nonrecurring 1211 gift can use this recovery.
  -- Keep the review, immutable result and both records intact on uncertainty.
  if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and op.operation in ('transaction','refund') then
    if sid='@session@' or attempt.parent_attempt_id='@attempt@' then
      raise exception 'Protected evidence cannot be recovered';
    end if;
    if exists(select from private.gp_test_fresh_intent fi where fi.request_key=s.request_key and fi.used_at is not null) then
      -- The action ID of a refund must never be the sale transaction ID.
      if kind='refund' and st='refunded' and
        (l.provider_reference is null or lower(l.provider_reference)=lower(p->>'provider_reference'))
      then st:='review'; end if;
      if op.operation='transaction' and st not in ('review','pending')
         and exists(select from private.nmi_giving_attempts pa join private.payments_operations po on po.id=pa.id
           where pa.id=attempt.parent_attempt_id and (pa.state in ('review','dispatched') or po.status='review'))
      then
        -- The Edge Query adapter independently checks the original order, amount,
        -- currency, processor and transaction. We require its exact provisional ID here.
        update private.payments_operations po set status='completed'
        from private.nmi_giving_attempts pa
        join private.nmi_giving_results prior on prior.attempt_id=pa.id and prior.organization_id=o
        where po.id=attempt.parent_attempt_id and pa.id=po.id and pa.organization_id=o and pa.session_id=sid
          and pa.state='review' and po.status='review' and prior.status in ('review','pending')
          and not prior.authoritative and pa.provider_reference=p->>'provider_reference'
          and prior.provider_reference=pa.provider_reference
          and (attempt.provider_reference is null or attempt.provider_reference=pa.provider_reference)
          and po.organization_id=o and po.leg_id=l.id and po.gateway_id=op.gateway_id and po.operation=kind
          and op.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
          and po.amount_minor=500 and op.amount_minor=500 and p->>'amount_minor'='500'
          and (p->'authoritative')='true'::jsonb and p->>'currency'='USD' and p->>'processor_id'='ccprocessora'
          and s.source='nmi_sandbox' and s.currency='USD' and s.intended_minor=500 and c.frequency='once'
          and c.form_id='7fd20a07-1839-40fb-a852-3a99dd2cbb11' and l.currency='USD' and l.amount_minor=500
          and l.route_snapshot->>'environment'='sandbox' and l.route_snapshot->>'gateway_id'=op.gateway_id::text
          and l.route_snapshot->>'fund_id'='7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432'
          and l.route_snapshot->>'processor_route_id'='7fd20a07-1839-40fb-a852-3a99dd2cbb21'
          and l.route_snapshot->>'external_processor_id'='ccprocessora'
          and account.environment='sandbox' and account.merchant_reference='1376550'
          and (select count(*) from public.giving_transaction_legs where session_id=sid)=1
          and exists(select from private.gp_test_line_terms t where t.organization_id=o and t.session_id=sid
            and t.leg_id=l.id and t.frequency='once')
          and ((kind='sale' and st='settled' and l.status='created' and po.refund_id is null
            and l.provider_reference is null and not exists(select from public.giving_ledger g where g.session_id=sid))
          or (kind='refund' and st='refunded' and po.refund_id=rid and l.status='settled'
            and private.gp_test_refund_origin(sid,rid,false) is not null));
        if not found then st:='review'; else
          perform private.giving_audit_event(o,'nmi.test.recovery.verified',attempt.parent_attempt_id);
        end if;
      end if;
    end if;
  end if;
  insert into private.nmi_giving_results(organization_id,attempt_id,status,authoritative,provider_reference,amount_minor,currency,processor_id,category)$after$),
      (4,'execution',$before$and(aa.id=attempt.parent_attempt_id or aa.provider_reference=p->>'provider_reference');$before$,$after$and(aa.id=attempt.parent_attempt_id or (aa.provider_reference=p->>'provider_reference'
       and not (o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and exists(
         select from private.gp_test_fresh_intent fi where fi.request_key=s.request_key and fi.used_at is not null))));$after$),
      (5,'execution',$before$  return result;
 elsif a='complete'then$before$,$after$
  if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and a in ('claim','handoff')
     and account.environment='sandbox' and account.merchant_reference='1376550'
     and op.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' and
      (op.operation in ('refund','void') or (op.operation='transaction' and result->>'recovery_operation' in ('refund','void')))
  then
    result:=result||jsonb_build_object('original_order_reference',(
      select src.id from private.payments_operations src
      join private.nmi_giving_attempts issued on issued.id=src.id and issued.organization_id=o and issued.session_id=sid
      where src.organization_id=o and src.gateway_id=op.gateway_id and src.leg_id=l.id
        and src.amount_minor=l.amount_minor and src.status='completed' and issued.state='completed'
        and src.operation=case when coalesce(result->>'recovery_operation',op.operation)='refund' then 'sale' else 'authorize' end
        and sid<>'@session@' and src.id<>'@attempt@'
        and issued.provider_reference=l.provider_reference and issued.provider_reference=result->>'transaction_reference'
        and l.route_snapshot->>'external_processor_id'='ccprocessora' and l.currency='USD' and l.amount_minor=500
        and l.route_snapshot->>'fund_id'='7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432'
        and exists(select from private.nmi_giving_attempts aa join private.nmi_giving_results rr
            on rr.attempt_id=aa.id and rr.organization_id=o
          where (aa.id=src.id or aa.parent_attempt_id=src.id) and aa.organization_id=o and aa.session_id=sid
            and aa.state='completed' and rr.authoritative and rr.provider_reference=l.provider_reference
            and rr.currency=l.currency and rr.amount_minor=l.amount_minor and rr.processor_id='ccprocessora'
            and rr.status=case when src.operation='sale' then 'settled' else 'authorized' end)
    ));
  end if;
  return result;
 elsif a='complete'then$after$),
      (6,'service',$before$ if a not in('batch_scope','batch_record'$before$,$after$
 if a='webhook_scope' and o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and p->>'gateway_id'='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' then
   perform private.giving_payload(p,array['gateway_id']);
   select * into strict account from private.payments_nmi_accounts where organization_id=o and gateway_id=(p->>'gateway_id')::uuid and environment='sandbox' and merchant_reference='1376550' and last_verified_at is not null;
   return jsonb_build_object('merchant_reference',account.merchant_reference,'deferred_sale',true);
 end if;
 -- On the same earlier transaction, another signed transaction event must
 -- not accidentally enqueue a parallel lookup via the generic webhook path.
 if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and a='webhook'
    and not (p?'signed_sale') and p->>'kind'='transaction'
    and p->>'gateway_id'='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' then
   perform private.giving_lock(o);
   select d.observed_during into identifier
     from private.gp_test_early_sale d
     join private.nmi_giving_events e using(gateway_id,event_id)
     join private.gp_test_early_scope x on x.sale_id=d.observed_during and x.gw=d.gateway_id
     where d.gateway_id=(p->>'gateway_id')::uuid and e.organization_id=o
       and e.kind='transaction' and e.provider_reference=p->>'provider_reference'
       and x.leg_status in ('created','captured') and (x.tx is null or x.tx=e.provider_reference)
     order by e.created_at,e.event_id limit 1;
   -- A generic event can come first, even after the sale's commit. Keep
   -- its digest as counter-evidence, but do not infer a successful sale.
   if not found then
     select x.sale_id into identifier from private.gp_test_early_scope x
      where x.gw=(p->>'gateway_id')::uuid and x.tx=p->>'provider_reference'
        and x.leg_status='captured' and x.leg_reference=x.tx and x.sale_state='completed';
   end if;
   if found and not exists(select from private.nmi_giving_events ev
         where ev.gateway_id=(p->>'gateway_id')::uuid and ev.event_id=p->>'event_id') then
     perform private.giving_payload(p,array['gateway_id','event_id','digest','merchant_reference',
       'processor_id','provider_reference','kind','status']);
     if p->>'merchant_reference' is distinct from '1376550' or p->>'processor_id' is distinct from 'ccprocessora'
        or coalesce(p->>'digest','') !~ '^[a-f0-9]{64}$'
        or coalesce(p->>'event_id','') !~ '^[a-zA-Z0-9_-]{1,120}$'
        or not exists(select from private.payments_nmi_accounts a where a.gateway_id=(p->>'gateway_id')::uuid
          and a.organization_id=o and a.environment='sandbox' and a.merchant_reference='1376550'
          and a.last_verified_at is not null)
       then raise exception 'Unexpected concurrent event' using errcode='PT409'; end if;
     insert into private.nmi_giving_events(gateway_id,event_id,digest,organization_id,provider_reference,kind)
       values((p->>'gateway_id')::uuid,p->>'event_id',p->>'digest',o,p->>'provider_reference','transaction');
     -- Do not create a qualifying sale marker for a generic event.
     return jsonb_build_object('accepted',true,'review',true,'financial_posting',false);
   end if;
 end if;
 -- Check at the service boundary under the same lock as the final result.
 -- Only an immutable reservation from resolve_early_sale can enter this path.
 if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and a in ('claim','handoff','complete')
    and exists(select from private.gp_test_early_lookup k where k.lookup_id=(p->>'id')::uuid) then
   perform private.giving_lock(o);
   select count(*),min(ev.provider_reference),
     count(*) filter(where ev.digest=k.digest and k.digest=op.payload_digest)
     into count_items,state,matched
   from private.gp_test_early_lookup k
   join private.gp_test_early_scope x on x.sale_id=k.sale_id
   join private.nmi_giving_attempts q on q.id=k.lookup_id and q.parent_attempt_id=x.sale_id
      and q.session_id=x.session_id and q.organization_id=o and q.provider_reference=x.tx
   join private.payments_operations op on op.id=q.id and op.organization_id=o and op.gateway_id=x.gw
      and op.leg_id=x.leg_id and op.operation='transaction' and op.amount_minor=500
   join private.gp_test_early_sale d on d.observed_during=x.sale_id and d.gateway_id=x.gw
   join private.nmi_giving_events ev on ev.gateway_id=d.gateway_id and ev.event_id=d.event_id
      and ev.kind='transaction' and ev.organization_id=o and ev.provider_reference=x.tx
   where k.lookup_id=(p->>'id')::uuid and x.session_id=(p->>'session_id')::uuid
     and x.leg_status='captured' and x.leg_reference=x.tx and x.sale_state='completed'
     and private.nmi_giving_recovery_route_ok(o,x.route_id)
     and (select count(*) from private.nmi_giving_events all_ev
          where all_ev.organization_id=o and all_ev.gateway_id=x.gw and all_ev.kind='transaction'
            and all_ev.provider_reference=x.tx)=1
     and not exists(select from private.payments_operations extra where extra.organization_id=o
        and extra.leg_id=x.leg_id and extra.id not in (x.sale_id,k.lookup_id));
   if count_items<>1 or matched<>1 or state is null or
      (a='complete' and (p->>'status' is distinct from 'settled' or p->'authoritative' is distinct from 'true'::jsonb
       or p->>'processor_id' is distinct from 'ccprocessora' or p->>'provider_reference' is distinct from state
       or p->>'amount_minor' is distinct from '500' or p->>'currency' is distinct from 'USD')) then
     if a in ('claim','handoff') then
       return jsonb_build_object('claimed',false,'state','review');
     end if;
     -- Completion still goes through normal lease, role, immutable result
     -- and status checks. Do not return evidence of an unverified settlement.
     p:=jsonb_build_object('id',p->'id','session_id',p->'session_id','lease',p->'lease',
           'status','review','authoritative',false,'category','unknown');
   end if;
 end if;

 if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and a='webhook' and p?'signed_sale' then
   -- Only the receiver can ask through the existing service-role RPC. Require
   -- the exact verified event class, not another event mapped to captured.
   if p->'signed_sale' is distinct from 'true'::jsonb or p->>'kind' is distinct from 'transaction'
     or p->>'status' is distinct from 'captured' or p?'subscription_reference'
     or p->>'processor_id' is distinct from 'ccprocessora'
     or p->>'gateway_id' is distinct from '7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
     or p->>'merchant_reference' is distinct from '1376550'
     or coalesce(p->>'event_id','') !~ '^[a-zA-Z0-9_-]{1,120}$'
     or coalesce(p->>'provider_reference','') !~ '^[a-zA-Z0-9_-]{1,120}$'
     or p->>'provider_reference' ~ '^[0-9]{13,19}$'
   then raise exception 'Wrong TEST sale envelope'; end if;
   perform private.giving_lock(o);
   -- A distinct event ID for the same deferred provider transaction may
   -- arrive after sale completion. Record it without minting another lookup.
   perform private.giving_payload(p,array['gateway_id','event_id','digest','merchant_reference',
     'processor_id','provider_reference','kind','status','signed_sale']);
   if coalesce(p->>'digest','') !~ '^[a-f0-9]{64}$' then raise exception 'Wrong digest'; end if;
   select d.observed_during into identifier
      from private.gp_test_early_sale d
      join private.nmi_giving_events ev using(gateway_id,event_id)
      where d.gateway_id=(p->>'gateway_id')::uuid and ev.organization_id=o and ev.kind='transaction'
        and ev.provider_reference=p->>'provider_reference'
      order by ev.created_at,ev.event_id limit 1;
   if found and not exists(select from private.nmi_giving_events e where e.gateway_id=(p->>'gateway_id')::uuid
       and e.event_id=p->>'event_id') then
     insert into private.nmi_giving_events(gateway_id,event_id,digest,organization_id,provider_reference,kind)
       values((p->>'gateway_id')::uuid,p->>'event_id',p->>'digest',o,p->>'provider_reference','transaction');
     insert into private.gp_test_early_sale values((p->>'gateway_id')::uuid,p->>'event_id',identifier);
     return jsonb_build_object('accepted',true,'review',true,'financial_posting',false);
   end if;
   -- The sale committed just before notification. Use the same reserved
   -- lookup path regardless of which side of the commit the event reached.
   select x.sale_id,x.session_id into identifier,sid
    from private.gp_test_early_scope x
    where x.gw=(p->>'gateway_id')::uuid and x.tx=p->>'provider_reference'
      and x.leg_status='captured' and x.leg_reference=x.tx and x.sale_state='completed'
      and not exists(select from private.nmi_giving_events ev where ev.gateway_id=x.gw and ev.event_id=p->>'event_id');
   if found then
     insert into private.nmi_giving_events(gateway_id,event_id,digest,organization_id,provider_reference,kind)
       values((p->>'gateway_id')::uuid,p->>'event_id',p->>'digest',o,p->>'provider_reference','transaction');
     insert into private.gp_test_early_sale values((p->>'gateway_id')::uuid,p->>'event_id',identifier);
     result:=private.nmi_giving_service('resolve_early_sale',o,jsonb_build_object('id',identifier,'session_id',sid));
     return result||jsonb_build_object('accepted',true,'linked_sale',identifier,'financial_posting',false);
   end if;
   -- This calls the original verified event handler exactly once. Any failure
   -- rolls back the event and the companion marker as a single transaction.
   result:=private.nmi_giving_service(a,o,p-'signed_sale');
   if result->>'unmatched'='true' then
     insert into private.gp_test_early_sale(gateway_id,event_id,observed_during)
       select e.gateway_id,e.event_id,c.sale_id from private.nmi_giving_events e
       cross join private.gp_test_early_scope c
       where e.gateway_id=c.gw and e.organization_id=o and e.kind='transaction'
         and e.event_id=p->>'event_id' and e.digest=p->>'digest'
         and e.provider_reference=p->>'provider_reference'
         and c.sale_state in ('dispatched','review') and c.tx is null;
     if found then return result||jsonb_build_object('deferred',true); end if;
   end if;
   return result;
 end if;
 if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and a='resolve_early_sale' then
   -- Separate post-commit observation. The caller cannot supply the provider
   -- reference, event digest, amount, route or status. Never link by timing.
   perform private.giving_payload(p,array['session_id','id']);
   perform private.giving_lock(o);
   select to_jsonb(x) into item from private.gp_test_early_scope x
    join private.nmi_giving_results r on r.organization_id=o and r.attempt_id=x.sale_id
     and r.authoritative and r.status='captured' and r.currency='USD' and r.amount_minor=500
     and r.processor_id='ccprocessora' and r.provider_reference=x.tx
    where x.sale_id=(p->>'id')::uuid and x.session_id=(p->>'session_id')::uuid
     and x.sale_state='completed' and x.leg_status='captured' and x.leg_reference=x.tx
     and not exists(select from private.payments_operations op where op.organization_id=o
       and op.leg_id=x.leg_id and op.operation<>'sale')
     and private.nmi_giving_recovery_route_ok(o,x.route_id);
   if not found then return jsonb_build_object('matched',false); end if;
   select min(e.digest),count(*) into computed_digest,count_items
     from private.gp_test_early_sale d
     join private.nmi_giving_events e on e.gateway_id=d.gateway_id and e.event_id=d.event_id
     where d.gateway_id=(item->>'gw')::uuid and d.observed_during=(item->>'sale_id')::uuid
      and e.organization_id=o and e.kind='transaction' and e.provider_reference=item->>'tx';
   -- A previous signed conflict may have arrived before any marker.
   if count_items<>1 or (select count(*) from private.nmi_giving_events ev
       where ev.organization_id=o and ev.gateway_id=(item->>'gw')::uuid and ev.kind='transaction'
        and ev.provider_reference=item->>'tx')<>1 then
     return jsonb_build_object('matched',false);
   end if;
   sid:=(item->>'session_id')::uuid;
   lid:=(item->>'leg_id')::uuid;
   -- One durable nonfinancial lookup. If its reply is lost, surface it for
   -- separate review. Do not prepare a second transaction or a sale.
   insert into private.payments_operations(organization_id,leg_id,gateway_id,operation,request_key,payload_digest,amount_minor)
    values(o,lid,(item->>'gw')::uuid,'transaction',gen_random_uuid(),computed_digest,500) returning id into identifier;
   insert into private.nmi_giving_attempts(id,organization_id,session_id,provider_reference,parent_attempt_id)
    values(identifier,o,sid,item->>'tx',(item->>'sale_id')::uuid);
   insert into private.gp_test_early_lookup values(identifier,(item->>'sale_id')::uuid,computed_digest);
   return jsonb_build_object('matched',true,'lookup_id',identifier,'session_id',sid);
 end if;
 if a not in('batch_scope','batch_record'$after$),
      (7,'report',$before$ where a.state in ('failed','review')$before$,$after$ where a.state in ('failed','review')
   or (l.org='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and l.status='captured'
    and exists(
      select from private.gp_test_early_scope x
      left join private.gp_test_early_lookup k on k.sale_id=x.sale_id
      where x.session_id=l.session_id and x.leg_id=l.id and x.gw=l.gw
       and x.sale_state='completed' and x.tx=x.leg_reference and (
         (k.lookup_id is null and p.operation='sale' and a.id=x.sale_id)
         or (k.lookup_id=a.id and p.operation='transaction' and a.parent_attempt_id=x.sale_id
             and a.state in ('prepared','claimed','dispatched')))))$after$)
      ) changes(seq,target,original,patched)
      order by case when installing then seq else -seq end
    loop
      fn:=case checks.target
        when 'execution' then 'private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure
        when 'service' then 'private.nmi_giving_service(text,uuid,jsonb)'::regprocedure
        when 'report' then 'private.gp_test_report_data()'::regprocedure end;
      select * into strict prior from pg_proc where oid=fn;
      old_ddl:=pg_get_functiondef(fn);
      checks.patched:=replace(replace(checks.patched,'@session@',protected_session::text),'@attempt@',protected_attempt::text);
      cut:=case when installing then checks.original else checks.patched end;
      insert_text:=case when installing then checks.patched else checks.original end;
      if cardinality(string_to_array(old_ddl,cut))<>2 then
        raise exception 'Ambiguous TEST replacement (%)',checks.seq;
      end if;
      new_ddl:=replace(old_ddl,cut,insert_text);
      execute new_ddl;
      if pg_get_functiondef(fn) is distinct from new_ddl or not exists(
         select from pg_proc p where p.oid=fn and p.proowner=prior.proowner
           and p.proacl is not distinct from prior.proacl and p.proconfig is not distinct from prior.proconfig
           and p.prosecdef=prior.prosecdef and p.provolatile=prior.provolatile)
      then raise exception 'TEST function rights or definition changed unexpectedly'; end if;
    end loop;

    if not installing then
      -- No CASCADE. Any use, unreviewed dependency, drift or interrupted
      -- statement leaves the original data and all objects in place.
      drop function private.gp_test_take_refund_receipt(uuid,uuid,uuid,uuid,text,text,uuid,text,uuid) restrict;
      drop function private.gp_test_delivered_refund(uuid,uuid) restrict;
      drop function private.gp_test_refund_origin(uuid,uuid,boolean) restrict;
      drop view private.gp_test_early_scope restrict;
      drop table private.gp_test_early_lookup restrict;
      drop table private.gp_test_early_sale restrict;
    end if;
    wants_new:=installing;
  end loop;
  perform set_config('search_path',old_path,true);
  perform set_config('lock_timeout',old_timeout,true);
end
$review$;
