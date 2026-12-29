-- Offline candidate for dedicated acceptance rypmibgtfdynbxcrdtvc only.
-- Rehearse as one transaction after orders.sql, before opening TEST 1376550.
-- No delivery, receipt updates, new grants or changes to payment routing.
do $pin$
begin
  perform private.giving_lock('7fd20a07-1839-40fb-a852-3a99dd2cbb10');
  if (private.gp_test_bindings_ok('1376550',private.gp_test_manifest(),true)
      or private.gp_test_bindings_ok('1376550',private.gp_test_manifest(),false)) is not true
    or exists (
      select from (values
        ('private.gp_test_prepare_order(jsonb)','677988e525fb8613fe1319560f114d1005e6849487288e5bc35789d31cbdb02d'),
        ('private.nmi_giving_execution(text,uuid,jsonb)','b8c5d12202d9259ecb6455ee09eaa97aeb1296781fb3f2c64415176adcbaf648'),
        ('private.nmi_giving_receipt(uuid,uuid)','3b3249a04f95f55c439ad4ea1684ec2487230e7a595d220827804d0130b80e82'),
        ('private.nmi_giving_view(uuid,uuid)','36f7f502bfa6d18511083e80461a91d03ba5e42c4bcd1e67826a125d16d81d32')
      ) expected(fn,digest) left join pg_proc p on p.oid=to_regprocedure(fn)
      where encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') is distinct from digest)
  then raise exception 'Expected unused, held TEST 1376550 with reviewed order and receipt code'; end if;
end
$pin$;

-- Called under the existing organization lock, once inside the new outcome
-- branch. Use signed ledger amounts, including previously posted refunds.
-- Preserve the recipient and identity from the original held outbox.
create function private.gp_test_refund_receipt(sid uuid,adjustment uuid)
returns void language plpgsql security invoker set search_path='' as $receipt$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  previous public.giving_receipts;
  outcome_amount bigint;
  gross bigint;
  net bigint;
  allocations jsonb;
  valid boolean;
  revised jsonb;
  new_receipt uuid;
begin
  select r.amount_minor into strict outcome_amount
    from public.giving_refunds r
    join public.giving_refund_outcomes o on o.refund_id=r.id and o.organization_id=org and o.gateway_id=gw
    join public.giving_transaction_legs l on l.id=r.leg_id and l.organization_id=org and l.session_id=sid
    where r.organization_id=org and r.id=adjustment and r.kind='refund' and r.status='recorded'
      and l.status in ('refunded','partially_refunded') and l.route_snapshot->>'gateway_id'=gw::text;
  select * into strict previous from public.giving_receipts
    where organization_id=org and session_id=sid order by version desc limit 1;

  -- Each order leg has one designation. A full refund of just one leg
  -- leaves the other donated amounts intact, including equal-value gifts.
  with lines as (
    select g.leg_id, f.name, g.tax_eligible,
      sum(g.amount_minor) filter(where g.kind='gift') as original,
      sum(g.amount_minor) as remaining,
      count(*) filter(where g.kind='gift')=1 and bool_and(
        g.source='nmi_sandbox' and g.currency=previous.snapshot->>'currency'
        and (g.kind='gift' or (g.kind='refund' and g.amount_minor<0))) as consistent
    from public.giving_ledger g
    join public.giving_funds f on f.id=g.fund_id and f.organization_id=org
    where g.organization_id=org and g.session_id=sid
    group by g.leg_id,g.fund_id,f.name,g.tax_eligible
  )
  select sum(original),sum(remaining),bool_and(consistent and remaining between 0 and original),
    jsonb_agg(jsonb_build_object('leg_id',leg_id,'fund',name,'tax_eligible',tax_eligible,
      'original_minor',original::text,'refunded_minor',(original-remaining)::text,
      'amount_minor',remaining::text) order by leg_id)
    into gross,net,valid,allocations from lines;
  if valid is not true or previous.snapshot->>'sandbox' is distinct from 'true'
    or gross is distinct from coalesce(previous.snapshot->>'original_minor',previous.snapshot->>'total_minor')::bigint
    or net is distinct from (previous.snapshot->>'total_minor')::bigint-outcome_amount
  then raise exception 'TEST refund receipt does not match the ledger'; end if;

  revised:=previous.snapshot || jsonb_build_object(
    'session_status',case when net=0 then 'refunded' else 'partially_refunded' end,
    'original_minor',gross::text,'refunded_minor',(gross-net)::text,
    'adjustment_minor',outcome_amount::text,'total_minor',net::text,
    'funds',allocations,'delivery','held');
  insert into public.giving_receipts(organization_id,session_id,person_id,receipt_number,version,snapshot)
    values(org,sid,previous.person_id,'SANDBOX-REFUND-'||adjustment,previous.version+1,revised)
    returning id into new_receipt;
  insert into private.nmi_giving_receipt_outbox(organization_id,receipt_id,recipient,sender_identity,snapshot)
    select org,new_receipt,b.recipient,b.sender_identity,revised
    from private.nmi_giving_receipt_outbox b join public.giving_receipts r on r.id=b.receipt_id
    where b.organization_id=org and b.state='held' and r.organization_id=org and r.session_id=sid and r.version=1;
  if not found then raise exception 'Missing held TEST gift receipt'; end if;
  perform private.giving_audit_event(org,'nmi.refund.receipt.held',new_receipt);
end
$receipt$;
revoke all on function private.gp_test_refund_receipt(uuid,uuid) from public,anon,authenticated,service_role;

do $patch$
declare
  target constant regprocedure:='private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure;
  body text:=pg_get_functiondef(target);
  -- Do not start a refund for a still-processing checkout without a gift receipt.
  prepare constant text:=$old$   amount:=refund.amount_minor;
   if kind='refund'$old$;
  guard constant text:=$new$   if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and kind='refund'
      and c.form_id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
      and l.route_snapshot->>'gateway_id'='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
      and not exists(select from public.giving_receipts rec
        join private.nmi_giving_receipt_outbox b on b.receipt_id=rec.id and b.organization_id=o
        where rec.organization_id=o and rec.session_id=sid and rec.version=1 and b.state='held')
   then raise exception 'TEST gift receipt required before refund'; end if;
$new$;
  posted constant text:=$old$then 'refunded'else 'partially_refunded'end where id=l.id;$old$;
  append_receipt constant text:=$new$
    if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and c.form_id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
      and op.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' and kind='refund' and st='refunded'
    then perform private.gp_test_refund_receipt(sid,refund.id); end if;$new$;
begin
  if cardinality(string_to_array(body,prepare))<>2 or cardinality(string_to_array(body,posted))<>2
  then raise exception 'Unexpected TEST refund branch'; end if;
  body:=replace(replace(body,prepare,guard||prepare),posted,posted||append_receipt);
  execute body;
  if pg_get_functiondef(target) is distinct from body
     or exists(select from unnest(array['anon','authenticated','service_role']) u
       where has_function_privilege(u,target,'execute')
          or has_function_privilege(u,'private.gp_test_refund_receipt(uuid,uuid)','execute'))
  then raise exception 'Unexpected TEST receipt change'; end if;
end
$patch$;
