-- Dedicated TEST 1376550 only. Apply in a transaction after monthly.sql while
-- held. Nothing here opens checkout or authorizes vault portability.
do $pin$
begin
  perform private.giving_lock('7fd20a07-1839-40fb-a852-3a99dd2cbb10');
  if to_regprocedure('private.gp_test_monthly_due(jsonb)') is null or
     not (private.gp_test_bindings_ok('1376550',private.gp_test_manifest(),false) or
          private.gp_test_bindings_ok('1376550',private.gp_test_manifest(),true))
  then raise exception 'Expected reviewed, held TEST checkout with monthly support'; end if;
end
$pin$;

-- Shared keys do not prove that a vault credential may be used on another
-- processor. An owner records the non-secret partner confirmation only after
-- verifying this exact processor pair on this TEST gateway. No default grant.
create table private.gp_test_vault_permissions(
  gateway_id uuid primary key default '7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
    check(gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'),
  merchant text not null default '1376550' check(merchant='1376550'),
  processors text[] not null default array['8548094','8548095']
    check(processors=array['8548094','8548095']),
  proof_reference text not null check(length(btrim(proof_reference)) between 8 and 120),
  verified_at timestamptz not null default now()
);
alter table private.gp_test_vault_permissions enable row level security;
revoke all on private.gp_test_vault_permissions from public,anon,authenticated,service_role;

-- Prepare every designation under one organization lock before sending the
-- first sale. A second submit can only read back the original order. The
-- checkout session is the common platform order. Provider order IDs must
-- stay distinct so Query can recover each dispatch independently.
create function private.gp_test_prepare_order(p jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $order$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  sid uuid:=(p->>'session_id')::uuid;
  first_leg uuid:=(p->>'leg_id')::uuid;
  checkout private.nmi_giving_checkouts;
  leg public.giving_transaction_legs;
  count_legs int;
  cross_route boolean;
  need_vault boolean;
  work jsonb:='[]';
  prepared jsonb;
  snapshot jsonb;
begin
  perform private.giving_payload(p,array['session_id','leg_id','request_key','operation','actor_id','capability_hash','save_method']);
  perform private.giving_lock(org);
  select * into strict checkout from private.nmi_giving_checkouts where
    organization_id=org and session_id=sid and form_id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
    and capability_hash=p->>'capability_hash' and expires_at>now();
  snapshot:=private.nmi_giving_view(org,sid);
  select count(*),count(distinct route_snapshot->>'processor_route_id')>1
    into count_legs,cross_route from public.giving_transaction_legs where organization_id=org and session_id=sid;
  need_vault:=count_legs>1 or checkout.frequency='monthly';
  if p->>'operation' is distinct from 'sale' or p->>'request_key' is null
    or count_legs not between 1 and 6 or jsonb_array_length(snapshot->'legs') is distinct from count_legs
    or checkout.frequency not in ('once','monthly') or (count_legs>1 and checkout.frequency<>'once')
    or (p->'save_method') is distinct from to_jsonb(need_vault)
    or not exists(select from public.giving_transaction_legs where id=first_leg and session_id=sid and organization_id=org)
  then raise exception 'Order, method consent or designation mismatch'; end if;
  if exists(select from private.nmi_giving_attempts where organization_id=org and session_id=sid)
  then return jsonb_build_object('existing',snapshot); end if;
  if not private.gp_test_layout_ok(true,true)
    or (cross_route and not exists(select from private.gp_test_vault_permissions where gateway_id=gw))
  then raise exception 'TEST window or cross-processor vault permission held'; end if;

  for leg in select * from public.giving_transaction_legs where organization_id=org and session_id=sid
      order by (id=first_leg) desc,id loop
    if leg.status<>'created' or leg.route_snapshot->>'gateway_id' is distinct from gw::text
      or leg.currency is distinct from snapshot->>'currency' or leg.currency not in ('USD','CAD')
      or (select count(*) from public.giving_session_lines where session_id=sid and leg_id=leg.id)<>1
      or not exists (select from public.giving_session_lines sl where sl.organization_id=org
        and sl.session_id=sid and sl.leg_id=leg.id and sl.amount_minor=leg.amount_minor
        and sl.route_snapshot=leg.route_snapshot
        and sl.route_snapshot-'nmi_route_proof'=private.gp_test_currency_route(org,sl.fund_id,null,sl.payment_purpose,leg.currency)
        and sl.route_snapshot->>'nmi_route_proof'=private.nmi_giving_route_fingerprint(org,(leg.route_snapshot->>'processor_route_id')::uuid))
    then raise exception 'Unsafe frozen TEST designation'; end if;
    prepared:=private.nmi_giving_execution('prepare',org,p || jsonb_build_object(
      'leg_id',leg.id,'request_key',case when leg.id=first_leg then (p->>'request_key')::uuid else gen_random_uuid() end,
      'save_method',need_vault and leg.id=first_leg));
    if prepared->>'state' is distinct from 'prepared' then raise exception 'Unexpected order replay'; end if;
    work:=work||jsonb_build_array(jsonb_build_object('id',prepared->>'id','leg_id',leg.id,
      'amount_minor',leg.amount_minor::text,'route_id',leg.route_snapshot->>'processor_route_id'));
  end loop;
  return jsonb_build_object('session_id',sid,'currency',snapshot->>'currency','frequency',checkout.frequency,
    'vault_route_authorized',count_legs>1,'attempts',work);
end
$order$;
revoke all on function private.gp_test_prepare_order(jsonb) from public,anon,authenticated,service_role;

-- No provider operation took place for a remaining prepared leg. Never
-- reclassify a claimed, dispatched or ambiguous attempt, or a posted leg.
create function private.gp_test_stop_order(p jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $stop$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  sid uuid:=(p->>'session_id')::uuid;
  item record;
begin
  perform private.giving_lock(org);
  perform private.giving_payload(p,array['session_id','capability_hash']);
  if not exists(select from private.nmi_giving_checkouts where organization_id=org and session_id=sid
    and frequency='once' and capability_hash=p->>'capability_hash')
  then raise exception 'Order unavailable'; end if;
  for item in select a.id,x.leg_id from private.nmi_giving_attempts a
    join private.payments_operations x on x.id=a.id and x.organization_id=org and x.operation='sale'
    join public.giving_transaction_legs l on l.id=x.leg_id and l.session_id=sid and l.status='created'
    where a.session_id=sid and a.organization_id=org and a.state='prepared' for update of a loop
    update private.nmi_giving_attempts set state='failed' where id=item.id;
    update private.payments_operations set status='failed' where id=item.id;
    update public.giving_transaction_legs set status='failed' where id=item.leg_id;
    perform private.giving_audit_event(org,'nmi.order.not_dispatched',item.id);
  end loop;
  perform private.giving_post_session(org,sid);
  perform private.nmi_giving_receipt(org,sid);
  return private.nmi_giving_view(org,sid);
end
$stop$;
revoke all on function private.gp_test_stop_order(jsonb) from public,anon,authenticated,service_role;

-- Add service-only actions behind the original service-role check. No new
-- exposed RPC, grants or caller-controlled vault identifiers.
do $patch$
declare
  target constant regprocedure:='private.nmi_giving_service(text,uuid,jsonb)'::regprocedure;
  body text:=pg_get_functiondef(target);
  anchor constant text:=$old$ if a not in('batch_scope','batch_record'$old$;
  lookup constant text:=$old$ insert into private.nmi_giving_attempts(id,organization_id,session_id,provider_reference)values(identifier,o,sid,p->>'provider_reference');$old$;
  -- Bind a signed sale event to the original dispatch, not the new lookup
  -- UUID. Later lookups for the same provider ID must use that same parent.
  linked constant text:=$new$ insert into private.nmi_giving_attempts(id,organization_id,session_id,provider_reference,parent_attempt_id)
 values(identifier,o,sid,p->>'provider_reference',(
   select orig.id from private.nmi_giving_attempts orig
     join private.payments_operations sale on sale.id=orig.id and sale.organization_id=o
    where o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and orig.organization_id=o and orig.session_id=sid
      and sale.leg_id=lid and sale.gateway_id=account.gateway_id and sale.operation in ('sale','authorize')
      and orig.provider_reference=p->>'provider_reference'));$new$;
  additions constant text:=$new$ if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' then
  if a='create' then
    result:=private.nmi_giving_execution(a,o,p);
    return result || jsonb_build_object('order_ready',
      (select count(distinct l.route_snapshot->>'processor_route_id')=1
         from public.giving_transaction_legs l where l.organization_id=o and l.session_id=(result->>'session_id')::uuid)
      or exists(select from private.gp_test_vault_permissions));
  end if;
  if a='prepare_order' then return private.gp_test_prepare_order(p); end if;
  if a='stop_order' then return private.gp_test_stop_order(p); end if;
  if a in ('claim','handoff','prepare') and
    (select count(*) from public.giving_transaction_legs l where l.organization_id=o and l.session_id=(p->>'session_id')::uuid)>1
  then
    perform private.giving_lock(o);
    if a='prepare' and p->>'operation' in ('sale','authorize') then
      raise exception 'Use the single checkout order';
    end if;
    if a in ('claim','handoff') and exists(select from private.payments_operations x where x.id=(p->>'id')::uuid
      and x.operation='sale' and x.organization_id=o) and
      (select count(distinct l.route_snapshot->>'processor_route_id') from public.giving_transaction_legs l
       where l.organization_id=o and l.session_id=(p->>'session_id')::uuid)>1 and
      not exists(select from private.gp_test_vault_permissions)
    then raise exception 'Cross-processor vault use revoked'; end if;
  end if;
 end if;
$new$;
begin
  if cardinality(string_to_array(body,anchor))<>2 or cardinality(string_to_array(body,lookup))<>2
    or position('NMI service authority required' in body)=0
  then raise exception 'Unexpected TEST service'; end if;
  execute replace(replace(body,anchor,additions||anchor),lookup,linked);
end
$patch$;
