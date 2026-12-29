-- Acceptance rypmibgtfdynbxcrdtvc only. Requires DT's existing records and the late-webhook patch.
-- One atomic migration. Installation cannot stage a key or open a window.
do $pin$
begin
  perform private.giving_lock('7fd20a07-1839-40fb-a852-3a99dd2cbb10');
  if not exists (select from private.payments_nmi_accounts a
    join public.giving_gateway_accounts g on a.gateway_id=g.id and a.organization_id=g.organization_id
    where a.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
      and g.id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' and g.configuration_status='held'
      and a.merchant_reference='1376550' and g.nonsecret_account_reference=a.merchant_reference
      and g.provider='nmi' and a.environment='sandbox' and g.environment='sandbox'
      and not g.enabled and not a.enabled and a.last_verified_at is null)
  or exists (select 1 from (values
    ('private.gp_test_window(text,boolean)','4ae56bd23555ff4207d7b9ec0a3f25163c27510698102d5a4d4e5e4c0345d888'),
    ('private.gp_stage_test_merchant(text,jsonb,text)','a1e3902f6785a7ad822e32b76999a468993b0ea892968e275456ca6735c68302'),
    ('private.nmi_giving_route_ok(uuid,uuid)','4c869f7d3f456b11f9455e692df9e91eb6f5b0a6574796247b0601454a6940c2'),
    ('private.nmi_giving_recovery_route_ok(uuid,uuid)','dbeab90b0dd5112e3bc4aa7332c52c3ac72790d652bbd2db831d7164fe8fd481'),
    ('private.nmi_giving_execution(text,uuid,jsonb)','33fad0b69d49a3f7bce703a33bb35be1a423855b8eee9321117e5b53fa0fd700')
  ) expected(fn,digest) left join pg_proc p on p.oid=to_regprocedure(fn)
    where encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') is distinct from digest)
  then raise exception 'Unexpected acceptance baseline'; end if;
end
$pin$;

-- The two permanent TEST processor records have no MID or settlement identifiers.
-- Preserve the original non-null rule for all other rows. Partial evidence is refused.
alter table private.nmi_giving_route_proofs
  add constraint gp_test_proof_scope check (
    case when organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
           and gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
    then merchant_reference='1376550' and mid_reference is null and settlement_reference is null
      and proof_reference is not null and (
        (route_id='7fd20a07-1839-40fb-a852-3a99dd2cbb21' and proof_reference='DT-20261217-NMI-1376550-8548094') or
        (route_id='7fd20a07-1839-40fb-a852-3a99dd2cbb24' and proof_reference='DT-20261217-NMI-1376550-8548095'))
    else mid_reference is not null and settlement_reference is not null end),
  alter column mid_reference drop not null,
  alter column settlement_reference drop not null;

create function private.gp_test_manifest() returns jsonb
language sql immutable security invoker set search_path='' as $manifest$
  with bindings as (
    select jsonb_build_object('processor_id','ccprocessora','proof_reference','DT-20261217-NMI-1376550-8548094') as a,
           jsonb_build_object('processor_id','ccprocessorb','proof_reference','DT-20261217-NMI-1376550-8548095') as b
  )
  select jsonb_build_object('online',a,'youth',a,'kids',a,'sowgo-outreach',b) from bindings
$manifest$;
revoke all on function private.gp_test_manifest() from public,anon,authenticated,service_role;

-- Check the actual join from each approved form fund to its destination, public and
-- private processor and, when staged, both copies of the same public component key.
create function private.gp_test_layout_ok(opened boolean,keyed boolean) returns boolean
language plpgsql stable security invoker set search_path='' as $layout$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  form constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  prefix constant text := '7fd20a07-1839-40fb-a852-3a99dd2cbb';
  manifest constant jsonb := private.gp_test_manifest();
begin
  if opened is null or keyed is null or (opened and not keyed) then return false; end if;
  return exists (
    select from public.giving_gateway_accounts g
    join private.payments_nmi_accounts a on a.organization_id=g.organization_id and a.gateway_id=g.id
    join private.nmi_giving_control c on c.organization_id=g.organization_id
    join private.nmi_giving_forms fm on fm.organization_id=g.organization_id and fm.id=form
    where g.organization_id=org and g.id=gw and g.provider='nmi' and g.environment='sandbox'
      and g.configuration_status='held' and not g.enabled and not g.verified
      and g.nonsecret_account_reference='1376550' and a.merchant_reference='1376550'
      and a.environment='sandbox' and a.secret_version=1 and not a.subscription_default_verified
      and a.enabled=opened and c.enabled=opened and fm.enabled=opened and c.environment='sandbox'
      and not fm.recurring_allowed and fm.currency='USD'
      and (not opened or a.last_verified_at is not null)
  )
  and (select count(*) from private.nmi_giving_forms where organization_id=org)=1
  and (select count(*) from private.nmi_giving_form_funds where form_id=form)=6
  and (select count(*) from public.giving_destinations where organization_id=org and gateway_id=gw)=4
  and (select count(*) from public.giving_processor_routes where organization_id=org and gateway_id=gw)=4
  and not exists (select from public.giving_processor_routes where gateway_id=gw and
    (payments_enabled or (active and id not in ((prefix||'21')::uuid,(prefix||'24')::uuid))))
  and (select count(*) from private.payments_nmi_routes where gateway_id=gw)=2
  and (select count(*) from private.nmi_giving_route_proofs where gateway_id=gw)=case when keyed then 2 else 0 end
  and (not keyed or (select count(distinct public_tokenization_key) from private.nmi_giving_route_proofs where gateway_id=gw)=1)
  and (select count(*) from (values
     (41,'online',31,'online',21),(42,'youth',32,'youth',21),(43,'kids',33,'kids',21),
     (44,'sowgo-outreach',34,'sowgo-outreach',24),(45,'online-b',31,'online',21),(46,'online-c',31,'online',21)
    ) v(fno,code,dno,leg,rno)
    join private.nmi_giving_form_funds ff on ff.form_id=form and ff.organization_id=org and ff.fund_id=(prefix||v.fno)::uuid
    join public.giving_funds f on f.organization_id=org and f.id=ff.fund_id and f.code=v.code
    join public.giving_destinations d on d.id=f.destination_id and d.id=(prefix||v.dno)::uuid and d.organization_id=org and d.gateway_id=gw
    join public.giving_processor_routes r on r.id=d.processor_route_id and r.id=(prefix||v.rno)::uuid and r.organization_id=org and r.gateway_id=gw
    join private.payments_nmi_routes n on n.route_id=r.id and n.organization_id=org and n.gateway_id=gw
    left join private.nmi_giving_route_proofs p on p.route_id=r.id and p.organization_id=org and p.gateway_id=gw
    where f.status='active' and f.is_public=opened and ff.purpose='charitable_contribution'
      and d.provider='nmi' and d.currency='USD' and d.purpose=v.leg and d.active=opened
      and r.environment='sandbox' and r.currency='USD' and r.active=opened and n.enabled=opened
      and r.provider_route_key=case when v.rno=21 then 'online' else 'sowgo-outreach' end
      and r.processor_reference=n.processor_id and r.external_processor_id=n.processor_id
      and r.mid_reference is null and r.descriptor='' and r.settlement_label=''
      and n.processor_id=manifest->v.leg->>'processor_id' and n.proof_reference=manifest->v.leg->>'proof_reference'
      and (not keyed or (p.merchant_reference='1376550' and p.enabled=opened
        and p.verified_at is not distinct from n.verified_at
        and p.mid_reference is null and p.settlement_reference is null and p.proof_reference=n.proof_reference
        and p.public_tokenization_key ~ '^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$'))
      and (not opened or n.verified_at is not null)
   )=6;
end
$layout$;
revoke all on function private.gp_test_layout_ok(boolean,boolean) from public,anon,authenticated,service_role;

create function private.gp_test_bindings_ok(merchant text,routes jsonb,require_key boolean)
returns boolean language sql stable security invoker set search_path='' as $held$
  select merchant is not distinct from '1376550'
    and routes is not distinct from private.gp_test_manifest()
    and private.gp_test_layout_ok(false,require_key)
    and not exists (select from public.giving_sessions where organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10')
    and not exists (select from private.payments_nmi_accounts where gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' and last_verified_at is not null)
    and not exists (select from private.payments_nmi_routes where gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' and verified_at is not null)
$held$;
revoke all on function private.gp_test_bindings_ok(text,jsonb,boolean) from public,anon,authenticated,service_role;

create or replace function private.gp_stage_test_merchant(p_merchant_id text,p_routes jsonb,public_tokenization_key text)
returns text language plpgsql security invoker set search_path='' as $stage$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
begin
  perform private.giving_lock(org);
  if not private.gp_test_bindings_ok(p_merchant_id,p_routes,false) then raise exception 'Expected unused held TEST bindings'; end if;
  if coalesce($3,'') !~ '^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$' then raise exception 'Invalid public tokenization key'; end if;
  insert into private.nmi_giving_route_proofs(organization_id,gateway_id,route_id,merchant_reference,
     public_tokenization_key,proof_reference,enabled)
    select org,gw,n.route_id,p_merchant_id,$3,n.proof_reference,false from private.payments_nmi_routes n
    where n.organization_id=org and n.gateway_id=gw and not n.enabled and n.verified_at is null;
  if not private.gp_test_bindings_ok(p_merchant_id,p_routes,true) then raise exception 'Staging failed read-back'; end if;
  return 'STAGED_HELD';
end
$stage$;
revoke all on function private.gp_stage_test_merchant(text,jsonb,text) from public,anon,authenticated,service_role;

-- Keep the original checks intact outside this dedicated gateway. The new branch
-- revalidates DT's two records and requires both key proofs for ordinary checkout.
-- Recovery still works while new sales are stopped.
do $guards$
declare
  fn regprocedure;
  original text;
  needle constant text := $old$proof.mid_reference=gr.mid_reference and length(proof.settlement_reference)>0$old$;
  branch constant text := $new$(case when proof.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' then
    o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and proof.merchant_reference='1376550'
    and proof.mid_reference is null and proof.settlement_reference is null and gr.mid_reference is null
    and gr.descriptor='' and gr.settlement_label='' and not gr.payments_enabled
    and gr.processor_reference=nr.processor_id and gr.external_processor_id=nr.processor_id
    and nr.proof_reference=proof.proof_reference and a.environment='sandbox' and a.secret_version=1
    and proof.public_tokenization_key ~ '^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$'
    and ((r='7fd20a07-1839-40fb-a852-3a99dd2cbb21' and nr.processor_id='ccprocessora' and nr.proof_reference='DT-20261217-NMI-1376550-8548094')
      or (r='7fd20a07-1839-40fb-a852-3a99dd2cbb24' and nr.processor_id='ccprocessorb' and nr.proof_reference='DT-20261217-NMI-1376550-8548095'))
$new$;
  ordinary constant regprocedure := 'private.nmi_giving_route_ok(uuid,uuid)'::regprocedure;
  dup constant text := $old$cc.created_at>now()-interval '15 minutes'$old$;
begin
  foreach fn in array array[ordinary,'private.nmi_giving_recovery_route_ok(uuid,uuid)'::regprocedure] loop
    original:=pg_get_functiondef(fn);
    if cardinality(string_to_array(original,needle))<>2 then raise exception 'Unexpected routing function'; end if;
    execute replace(original,needle,branch ||
       case when fn=ordinary then ' and private.gp_test_layout_ok(true,true)' else '' end ||
       ' else ' || needle || ' end)');
  end loop;
  original:=pg_get_functiondef('private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure);
  if cardinality(string_to_array(original,dup))<>2 or position('nmi.operation.late_ignored' in original)=0
    then raise exception 'Unexpected duplicate policy or missing late guard'; end if;
  execute replace(original,dup,$new$cc.created_at>now()-(case when o='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
    then interval '1200 seconds' else interval '15 minutes' end)$new$);
end
$guards$;

create or replace function private.gp_test_window(p_merchant_id text,p_open boolean)
returns text language plpgsql security invoker set search_path='' as $window$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  form constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  actor uuid;
  prior_subject text := current_setting('request.jwt.claim.sub',true);
begin
  perform private.giving_lock(org);
  if p_merchant_id is distinct from '1376550' or p_open is null then raise exception 'Explicit TEST window required'; end if;
  if p_open and not private.gp_test_layout_ok(false,true) then raise exception 'TEST bindings incomplete or changed'; end if;
  update private.nmi_giving_control set enabled=p_open,revision=revision+1 where organization_id=org;
  update private.nmi_giving_forms set enabled=p_open,revision=revision+1 where organization_id=org and id=form;
  update private.payments_nmi_accounts set enabled=p_open,last_verified_at=case when p_open then now() else last_verified_at end
    where organization_id=org and gateway_id=gw;
  update private.payments_nmi_routes set enabled=p_open,verified_at=case when p_open then now() else verified_at end
    where organization_id=org and gateway_id=gw;
  update private.nmi_giving_route_proofs set enabled=p_open,verified_at=case when p_open then now() else verified_at end
    where organization_id=org and gateway_id=gw;
  update public.giving_processor_routes set active=p_open where organization_id=org and gateway_id=gw
    and (not p_open or id in ('7fd20a07-1839-40fb-a852-3a99dd2cbb21','7fd20a07-1839-40fb-a852-3a99dd2cbb24'));
  update public.giving_destinations set active=p_open where organization_id=org and gateway_id=gw;
  -- Closing still works after loss of the audit actor.
  select u.id into actor from auth.users u where u.email='gp-item2-audit@example.invalid'
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and not exists (select from public.organization_staff_permissions s where s.user_id=u.id and s.revoked_at is null);
  if actor is not null then
    perform set_config('request.jwt.claim.sub',actor::text,true);
    if auth.uid() is distinct from actor then raise exception 'Synthetic audit context unavailable'; end if;
    update public.giving_funds set is_public=p_open where organization_id=org and is_public<>p_open and id in
      (select fund_id from private.nmi_giving_form_funds where form_id=form and organization_id=org);
    perform set_config('request.jwt.claim.sub',coalesce(prior_subject,''),true);
  elsif p_open then raise exception 'Expected unprivileged synthetic audit actor';
  end if;
  if p_open and (not private.gp_test_layout_ok(true,true) or
     (select count(*) from public.giving_processor_routes r where r.organization_id=org and r.gateway_id=gw
       and r.active and private.nmi_giving_route_ok(org,r.id))<>2)
    then raise exception 'TEST route check failed'; end if;
  return case when p_open then 'TEST_OPEN' else 'HELD' end;
end
$window$;
revoke all on function private.gp_test_window(text,boolean) from public,anon,authenticated,service_role;

do $check$
begin
  if not private.gp_test_bindings_ok('1376550',private.gp_test_manifest(),false)
    then raise exception 'Expected four confirmed destinations on two held TEST processors'; end if;
end
$check$;
