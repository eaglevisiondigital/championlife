-- Run this whole file as one batch on the held acceptance database or a local copy.
-- The original ten cases were unavailable. These ten exercise the deployed SQL
-- after signature validation. An exception rolls back every fixture, even on success.
-- No keys, network calls, owner staging, checkout enablement or outbound delivery.
do $regression$
declare
  org uuid := gen_random_uuid();
  gw uuid := gen_random_uuid();
  route uuid := gen_random_uuid();
  dest uuid := gen_random_uuid();
  fund uuid := gen_random_uuid();
  form uuid := gen_random_uuid();
  audit_actor uuid;
  prior_sub text := current_setting('request.jwt.claim.sub',true);
  prior_role text := current_setting('role');
  frozen jsonb := jsonb_build_object('processor_route_id',route,'gateway_id',gw,'fund_id',fund,
    'processor_revision',1,'environment','sandbox','provider','nmi');
  item record;
  sid uuid;
  leg uuid;
  original uuid;
  lookup uuid;
  lease_id uuid;
  provider_ref text;
  event jsonb;
  result jsonb;
  gift uuid;
  before_ledger jsonb;
  before_session jsonb;
  receipts int;
  passed text[] := '{}';
begin
  if not exists (
    select from private.payments_nmi_accounts a
    join private.nmi_giving_control c using(organization_id)
    join private.nmi_giving_forms f using(organization_id)
    where a.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
      and a.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
      and f.id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
      and a.environment='sandbox' and a.merchant_reference='1376550'
      and not a.enabled and not c.enabled and not f.enabled
  ) then raise exception 'Expected the held GP Giving acceptance fixture'; end if;

  begin
    -- Nothing below uses an actual merchant route. Even the temporary route
    -- belongs to a fresh organization and has no MID, key, proof or permission.
    insert into public.organizations(id,slug,name,kind)
      values(org,'rollback-'||org,'SYNTHETIC late webhook regression','church');
    insert into public.giving_gateway_accounts(id,organization_id,provider,label,configuration_status)
      values(gw,org,'nmi','SYNTHETIC','held');
    insert into private.payments_nmi_accounts(organization_id,gateway_id,merchant_reference,last_verified_at)
      values(org,gw,'synthetic',now());
    insert into public.giving_processor_routes(id,organization_id,gateway_id,label,processor_reference,active)
      values(route,org,gw,'SYNTHETIC','synthetic',false);
    insert into private.payments_nmi_routes(organization_id,gateway_id,route_id,processor_id)
      values(org,gw,route,'synthetic');
    insert into private.nmi_giving_control(organization_id,receipt_identity) values(org,'SYNTHETIC');
    insert into private.nmi_giving_forms(id,organization_id,slug,label) values(form,org,'synthetic','SYNTHETIC');
    insert into public.giving_destinations(id,organization_id,purpose,provider,checkout_label,merchant_label,
        gateway_id,processor_route_id,active)
      values(dest,org,'synthetic','nmi','SYNTHETIC','SYNTHETIC',gw,route,false);

    -- The fund insert audit requires the existing unprivileged fixture actor.
    select u.id into strict audit_actor from auth.users u
      where u.email='gp-item2-audit@example.invalid' and u.email_confirmed_at is not null
        and not coalesce(u.is_anonymous,false) and not exists (
          select from public.organization_staff_permissions s where s.user_id=u.id and s.revoked_at is null
        );
    perform set_config('request.jwt.claim.sub',audit_actor::text,true);
    insert into public.giving_funds(id,organization_id,destination_id,name,code)
      values(fund,org,dest,'SYNTHETIC','synthetic');
    perform set_config('request.jwt.claim.sub',coalesce(prior_sub,''),true);

    for item in select * from (values
      ('refunded',          'settled',    'refunded'),
      ('refunded',          'captured',   'refunded'),
      ('refunded',          'authorized', 'refunded'),
      ('refunded',          'failed',     'refunded'),
      ('partially_refunded','settled',    'partially_refunded'),
      ('partially_refunded','captured',   'partially_refunded'),
      ('voided',            'settled',    'voided'),
      ('disputed',          'settled',    'disputed'),
      ('pending',           'settled',    'settled'),
      ('authorized',        'captured',   'captured')
    ) as cases(initial,incoming,expected) loop
      sid := gen_random_uuid();
      leg := gen_random_uuid();
      original := gen_random_uuid();
      lease_id := gen_random_uuid();
      provider_ref := 'synthetic-'||original;
      insert into public.giving_sessions(id,organization_id,currency,intended_minor,source,request_key)
        values(sid,org,'USD',100,'nmi_sandbox',gen_random_uuid());
      insert into private.nmi_giving_checkouts(organization_id,session_id,form_id,capability_hash,payload_digest,
          duplicate_digest,network_hash,receipt_email,donor_name)
        values(org,sid,form,repeat('0',64),'synthetic',sid::text,repeat('1',64),'fixture@example.invalid','SYNTHETIC');
      insert into public.giving_transaction_legs(id,organization_id,session_id,amount_minor,route_snapshot,
          route_key,currency,status,provider_reference)
        values(leg,org,sid,100,frozen,'synthetic','USD',item.initial,provider_ref);
      insert into public.giving_session_lines(organization_id,session_id,leg_id,fund_id,amount_minor,route_snapshot,
          tax_eligible,payment_purpose)
        values(org,sid,leg,fund,100,frozen,false,'charitable_contribution');
      insert into private.payments_operations(id,organization_id,leg_id,gateway_id,operation,request_key,
          payload_digest,amount_minor,status)
        values(original,org,leg,gw,case when item.initial in ('authorized','voided') then 'authorize' else 'sale' end,
          gen_random_uuid(),'synthetic',100,'completed');
      insert into private.nmi_giving_attempts(id,organization_id,session_id,provider_reference,state)
        values(original,org,sid,provider_ref,'completed');

      -- Seed previously posted principal and the linked full or partial reversal.
      perform private.giving_post_session(org,sid);
      perform private.nmi_giving_receipt(org,sid);
      if item.initial in ('refunded','partially_refunded') then
        select id into strict gift from public.giving_ledger where leg_id=leg and kind='gift';
        insert into public.giving_ledger(organization_id,fund_id,session_id,leg_id,original_id,kind,amount_minor,
            currency,gift_at,source,payment_method,route_snapshot,tax_eligible)
          values(org,fund,sid,leg,gift,'refund',case when item.initial='refunded' then -100 else -40 end,
            'USD',now(),'nmi_sandbox','card',frozen,false);
      end if;
      select jsonb_agg(g order by g.id) into before_ledger from public.giving_ledger g where g.session_id=sid;
      select to_jsonb(s) into before_session from public.giving_sessions s where s.id=sid;
      select count(*) into receipts from public.giving_receipts where session_id=sid;

      event := jsonb_build_object('gateway_id',gw,'event_id',gen_random_uuid(),'digest',repeat('a',64),
        'merchant_reference','synthetic','processor_id','synthetic','provider_reference',provider_ref,
        'kind','transaction','status',item.incoming);
      set local role service_role;
      result := public.nmi_giving_service('webhook',org,event);
      lookup := (result->>'lookup_id')::uuid;
      if lookup is null or (result->>'session_id')::uuid is distinct from sid
          or result->>'financial_posting' is distinct from 'false'
          or public.nmi_giving_service('webhook',org,event)->>'duplicate' is distinct from 'true'
      then raise exception 'Webhook lookup or replay failed'; end if;
      perform set_config('role',prior_role,true);

      -- Simulate only the dispatched lookup and its response. Never claim a route or contact NMI.
      update private.nmi_giving_attempts set state='dispatched',lease=lease_id
        where organization_id=org and id=lookup and session_id=sid and state='prepared';
      if not found then raise exception 'Missing synthetic lookup'; end if;
      set local role service_role;
      result := public.nmi_giving_service('complete',org,jsonb_build_object(
        'session_id',sid,'id',lookup,'lease',lease_id,'authoritative',true,'status',item.incoming,
        'provider_reference',provider_ref,'amount_minor',100,'processor_id','synthetic','currency','USD'));
      perform set_config('role',prior_role,true);

      if result->>'operation_status' is distinct from item.incoming
        or not exists (select from public.giving_transaction_legs where id=leg and status=item.expected
          and provider_reference=provider_ref and route_snapshot=frozen)
        or not exists (select from private.nmi_giving_attempts where id=original
          and state='completed' and provider_reference=provider_ref)
        or not exists (select from private.nmi_giving_results where attempt_id=lookup and authoritative
          and provider_reference=provider_ref and status=item.incoming and amount_minor=100)
      then raise exception '% + % failed state, identity or lookup evidence',item.initial,item.incoming; end if;

      if item.expected=item.initial then
        if not exists (select from public.giving_audit where subject_id=lookup and action='nmi.operation.late_ignored')
          or exists (select from private.payment_ops_observations where operation_id=lookup)
          or (select jsonb_agg(g order by g.id) from public.giving_ledger g where g.session_id=sid) is distinct from before_ledger
          or (select to_jsonb(s) from public.giving_sessions s where s.id=sid) is distinct from before_session
          or (select count(*) from public.giving_receipts where session_id=sid)<>receipts
        then raise exception '% + % failed audit or changed history',item.initial,item.incoming; end if;
      else
        if before_ledger is not null or receipts<>0
          or (select count(*) from public.giving_ledger where session_id=sid)<>1
          or not exists (select from public.giving_ledger where leg_id=leg and kind='gift' and amount_minor=100)
          or (select count(*) from public.giving_receipts where session_id=sid)<>1
          or not exists (select from public.giving_audit where subject_id=lookup and action='nmi.operation.'||item.incoming)
        then raise exception '% + % failed forward posting',item.initial,item.incoming; end if;
      end if;
      passed := array_append(passed,item.initial||' + '||item.incoming||' -> '||item.expected);
    end loop;
    raise exception 'Rollback synthetic fixtures' using errcode='ZLW01';
  exception when sqlstate 'ZLW01' then null;
  end;

  if cardinality(passed)<>10 or exists (select from public.organizations where id=org)
    or exists (select from public.giving_sessions where organization_id=org)
    or exists (select from public.giving_ledger where organization_id=org)
    or exists (select from private.nmi_giving_events where organization_id=org)
    or exists (select from private.nmi_giving_receipt_outbox where organization_id=org)
    or current_setting('role') is distinct from prior_role
  then raise exception 'Incomplete regression or failed fixture rollback'; end if;
  perform set_config('gp.late_webhook_test',jsonb_build_object(
    'passed',cardinality(passed),'cases',passed,'fixtures_rolled_back',true)::text,true);
end
$regression$;

select current_setting('gp.late_webhook_test')::jsonb as regression;
