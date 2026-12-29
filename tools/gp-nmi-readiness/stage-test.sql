-- One-time acceptance install, run as a single migration only on rypmibgtfdynbxcrdtvc.
-- No auth fixtures, secret values, subscriptions, generic payment bindings or enabled routes.
-- The prior held form is a read-only ancestry check. Never reuse its gateway or route data.
do $install$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  form constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  prefix constant text := '7fd20a07-1839-40fb-a852-3a99dd2cbb';
  item record;
  actor uuid;
  prior_subject text := current_setting('request.jwt.claim.sub',true);
begin
  perform private.giving_lock(org);
  if not exists (
    select 1 from public.organizations o join private.nmi_giving_forms f on f.organization_id=o.id
    where o.id='4e248565-53a4-4d16-a63a-bbbb88369100' and o.slug='gp-giving-item2-acceptance'
      and f.id='4e248565-53a4-4d16-a63a-bbbb88369102' and f.slug='gp-giving-item2' and not f.enabled
  ) or position('with ordinality' in pg_get_functiondef('private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure))=0
    or position('''fund_id'',l.route_snapshot' in pg_get_functiondef('private.nmi_giving_view(uuid,uuid)'::regprocedure))=0
  then raise exception 'Expected held acceptance fixture and designation migration'; end if;

  -- The existing fund audit trigger requires the project's unprivileged fixture actor.
  select u.id into strict actor from auth.users u where u.email='gp-item2-audit@example.invalid'
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and not exists (select from public.organization_staff_permissions s where s.user_id=u.id and s.revoked_at is null);
  perform set_config('request.jwt.claim.sub',actor::text,true);
  if auth.uid() is distinct from actor then raise exception 'Synthetic audit context unavailable'; end if;

  insert into public.organizations(id,slug,name,kind)
  values(org,'gp-giving-test-1376550','SYNTHETIC GP Giving TEST 1376550','church');
  insert into public.giving_organization_config(organization_id,manual_enabled,pledges_enabled)
  values(org,false,false);
  insert into public.giving_gateway_accounts(id,organization_id,provider,label,environment,configuration_status,nonsecret_account_reference)
  values(gw,org,'nmi','Champion Life Giving TEST','sandbox','held','1376550');
  insert into private.payments_nmi_accounts(organization_id,gateway_id,merchant_reference,environment,secret_version)
  values(org,gw,'1376550','sandbox',1);
  insert into private.nmi_giving_control(organization_id,receipt_identity,fallback_path)
  values(org,'SYNTHETIC GP Giving TEST • no delivery','/give.html');
  insert into private.nmi_giving_forms(id,organization_id,slug,label,min_minor)
  values(form,org,'gp-giving-test','SYNTHETIC GP Giving TEST',75);

  for item in select * from (values
    (1,1,'online','Online'), (2,2,'youth','Youth'), (3,3,'kids','Kids'),
    (4,4,'sowgo-outreach','SowGo Outreach'), (5,1,'online-b','Online B'), (6,1,'online-c','Online C')
  ) as f(i,route_no,code,label) loop
    if item.i=item.route_no then
      -- processor_reference is mandatory. The colon makes this invalid as an NMI processor ID.
      insert into public.giving_processor_routes(id,organization_id,gateway_id,label,provider_route_key,processor_reference,active)
      values((prefix||'2'||item.i)::uuid,org,gw,item.label,item.code,'unbound:'||item.code,false);
      insert into public.giving_destinations(id,organization_id,purpose,provider,checkout_label,merchant_label,gateway_id,processor_route_id,active)
      values((prefix||'3'||item.i)::uuid,org,item.code,'nmi',item.label,'SYNTHETIC '||item.label,gw,(prefix||'2'||item.i)::uuid,false);
    end if;
    insert into public.giving_funds(id,organization_id,destination_id,name,code,display_order)
    values((prefix||'4'||item.i)::uuid,org,(prefix||'3'||item.route_no)::uuid,item.label,item.code,item.i);
    insert into private.nmi_giving_form_funds(organization_id,form_id,fund_id)
    values(org,form,(prefix||'4'||item.i)::uuid);
  end loop;
  perform set_config('request.jwt.claim.sub',coalesce(prior_subject,''),true);
end;
$install$;

-- Parameter 3 is the PUBLIC tokenization key. No private credential is accepted here.
-- Bind parameters over an owner-only connection. The only return value is a status.
create function private.gp_stage_test_merchant(p_merchant_id text,p_routes jsonb,public_tokenization_key text)
returns text language plpgsql security invoker set search_path='' as $stage$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  labels constant text[] := array['online','youth','kids','sowgo-outreach'];
  fields constant text[] := array['processor_id','mid_reference','settlement_reference','descriptor','proof_reference'];
  code text;
  binding jsonb;
  rid uuid;
begin
  perform private.giving_lock(org);
  if p_merchant_id is distinct from '1376550' or not exists (
    select 1 from public.giving_gateway_accounts g
    join private.payments_nmi_accounts a on a.organization_id=g.organization_id and a.gateway_id=g.id
    join private.nmi_giving_control c on c.organization_id=g.organization_id
    where g.id=gw and g.organization_id=org and g.provider='nmi' and g.environment='sandbox'
      and g.nonsecret_account_reference=p_merchant_id and a.merchant_reference=p_merchant_id
      and a.environment='sandbox' and a.secret_version=1 and not a.enabled and not c.enabled
  ) or exists (select from public.giving_sessions where organization_id=org)
    or exists (select from private.nmi_giving_forms where organization_id=org and enabled)
  then raise exception 'Expected unused held TEST account'; end if;

  if jsonb_typeof(p_routes) is distinct from 'object' or not (p_routes ?& labels)
     or p_routes-labels <> '{}'::jsonb
     or coalesce($3,'') !~ '^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$'
  then raise exception 'Expected four TEST route proofs and public tokenization key'; end if;

  foreach code in array labels loop
    binding := p_routes->code;
    if jsonb_typeof(binding) is distinct from 'object' or not (binding ?& fields)
       or binding-fields <> '{}'::jsonb
       or binding->>'processor_id' !~ '^[A-Za-z0-9_-]{1,50}$'
       or binding->>'mid_reference' !~ '^[A-Za-z0-9_-]{1,120}$'
       or exists (
         select from jsonb_each(binding) e
         where jsonb_typeof(e.value)<>'string' or length(binding->>e.key) not between 1 and 120
           or btrim(binding->>e.key)<>binding->>e.key
           or binding->>e.key ~* '(^[<]|^pending|^unknown|^unbound|^placeholder|^tbd|[[:cntrl:]])'
       )
    then raise exception 'Invalid proof for %', code; end if;
  end loop;
  if (select count(distinct value->>'processor_id') from jsonb_each(p_routes))<>4
     or (select count(distinct value->>'mid_reference') from jsonb_each(p_routes))<>4
  then raise exception 'Four distinct TEST processors and MIDs required'; end if;

  -- Corrections are possible only while held and before the first checkout.
  foreach code in array labels loop
    binding := p_routes->code;
    update public.giving_processor_routes set processor_reference=binding->>'processor_id',
        external_processor_id=binding->>'processor_id',mid_reference=binding->>'mid_reference',
        descriptor=binding->>'descriptor',revision=revision+1
      where organization_id=org and gateway_id=gw and provider_route_key=code
        and environment='sandbox' and not active and not payments_enabled
      returning id into strict rid;
    insert into private.payments_nmi_routes(organization_id,gateway_id,route_id,processor_id,proof_reference)
    values(org,gw,rid,binding->>'processor_id',binding->>'proof_reference')
    on conflict(route_id) do update set processor_id=excluded.processor_id,proof_reference=excluded.proof_reference,
      enabled=false,verified_at=null;
    insert into private.nmi_giving_route_proofs(organization_id,gateway_id,route_id,merchant_reference,mid_reference,
      settlement_reference,proof_reference,public_tokenization_key)
    values(org,gw,rid,p_merchant_id,binding->>'mid_reference',binding->>'settlement_reference',binding->>'proof_reference',$3)
    on conflict(route_id) do update set merchant_reference=excluded.merchant_reference,mid_reference=excluded.mid_reference,
      settlement_reference=excluded.settlement_reference,proof_reference=excluded.proof_reference,
      public_tokenization_key=excluded.public_tokenization_key,enabled=false,verified_at=null;
  end loop;
  return 'STAGED_HELD';
end;
$stage$;
revoke all on function private.gp_stage_test_merchant(text,jsonb,text) from public,anon,authenticated,service_role;

-- Owner's separate supervised window. The generic giving/payment switches stay off.
-- Closing blocks new charges, preserving original proofs for recovery.
create function private.gp_test_window(p_merchant_id text,p_open boolean)
returns text language plpgsql security invoker set search_path='' as $window$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  form constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  route_count integer;
  mid_count integer;
  component_count integer;
  actor uuid;
  prior_subject text := current_setting('request.jwt.claim.sub',true);
begin
  perform private.giving_lock(org);
  if p_merchant_id is distinct from '1376550' or p_open is null then
    raise exception 'Explicit TEST window required';
  end if;
  if p_open then
    select count(*),count(distinct p.mid_reference),count(distinct p.public_tokenization_key)
    into route_count,mid_count,component_count
    from public.giving_gateway_accounts g
    join private.payments_nmi_accounts a on a.organization_id=g.organization_id and a.gateway_id=g.id
    join public.giving_processor_routes r on r.gateway_id=g.id and r.organization_id=g.organization_id
    join private.payments_nmi_routes n on n.route_id=r.id and n.gateway_id=g.id and n.organization_id=org
    join private.nmi_giving_route_proofs p on p.route_id=r.id and p.gateway_id=g.id and p.organization_id=org
    where g.organization_id=org and g.id=gw and g.environment='sandbox' and g.provider='nmi'
      and g.nonsecret_account_reference=p_merchant_id and a.environment='sandbox' and a.secret_version=1
      and not a.subscription_default_verified and a.merchant_reference=p_merchant_id and p.merchant_reference=p_merchant_id
      and r.environment='sandbox' and r.currency='USD' and not r.payments_enabled
      and r.processor_reference=n.processor_id and r.external_processor_id=n.processor_id
      and r.mid_reference=p.mid_reference and length(btrim(r.descriptor))>0
      and p.proof_reference=n.proof_reference and length(btrim(p.proof_reference))>0
      and length(btrim(p.settlement_reference))>0
      and p.public_tokenization_key ~ '^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$';
    if route_count<>4 or mid_count<>4 or component_count<>1
       or (select count(*) from public.giving_processor_routes where organization_id=org)<>4
       or (select count(*) from private.nmi_giving_form_funds where organization_id=org)<>6
       or not exists (select from private.nmi_giving_forms where organization_id=org and id=form and not recurring_allowed)
       or (select count(*) from private.nmi_giving_form_funds ff
           join public.giving_funds f on f.id=ff.fund_id and f.organization_id=org
           join public.giving_destinations d on d.id=f.destination_id and d.organization_id=org and d.gateway_id=gw
           join public.giving_processor_routes r on r.id=d.processor_route_id and r.gateway_id=gw
           where ff.form_id=form and ff.organization_id=org and ff.purpose='charitable_contribution'
             and f.status='active' and d.provider='nmi' and d.currency='USD' and d.purpose=r.provider_route_key
             and f.code in ('online','youth','kids','sowgo-outreach','online-b','online-c')
             and r.provider_route_key=case when f.code in ('online-b','online-c') then 'online' else f.code end)<>6
    then raise exception 'TEST bindings incomplete or changed'; end if;
  end if;

  update private.nmi_giving_control set enabled=p_open,revision=revision+1 where organization_id=org;
  update private.nmi_giving_forms set enabled=p_open,revision=revision+1 where organization_id=org and id=form;
  update private.payments_nmi_accounts set enabled=p_open,last_verified_at=case when p_open then now() else last_verified_at end
    where organization_id=org and gateway_id=gw;
  update private.payments_nmi_routes set enabled=p_open,verified_at=case when p_open then now() else verified_at end
    where organization_id=org and gateway_id=gw;
  update private.nmi_giving_route_proofs set enabled=p_open,verified_at=case when p_open then now() else verified_at end
    where organization_id=org and gateway_id=gw;
  update public.giving_processor_routes set active=p_open where organization_id=org and gateway_id=gw;
  update public.giving_destinations set active=p_open where organization_id=org and gateway_id=gw;
  -- Do not let loss of the audit actor block an emergency shutdown.
  select u.id into actor from auth.users u where u.email='gp-item2-audit@example.invalid'
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and not exists (select from public.organization_staff_permissions s where s.user_id=u.id and s.revoked_at is null);
  if actor is not null then
    perform set_config('request.jwt.claim.sub',actor::text,true);
    if auth.uid() is distinct from actor then raise exception 'Synthetic audit context unavailable'; end if;
    update public.giving_funds set is_public=p_open where organization_id=org and is_public<>p_open and id in
      (select fund_id from private.nmi_giving_form_funds where form_id=form and organization_id=org);
    perform set_config('request.jwt.claim.sub',coalesce(prior_subject,''),true);
  elsif p_open then
    raise exception 'Expected unprivileged synthetic audit actor';
  end if;
  if p_open and (select count(*) from public.giving_processor_routes r where r.organization_id=org
    and r.gateway_id=gw and private.nmi_giving_route_ok(org,r.id))<>4 then
    raise exception 'TEST route check failed';
  end if;
  return case when p_open then 'TEST_OPEN' else 'HELD' end;
end;
$window$;
revoke all on function private.gp_test_window(text,boolean) from public,anon,authenticated,service_role;
