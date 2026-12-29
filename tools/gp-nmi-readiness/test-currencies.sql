-- Apply once, as one transaction, after shared-test.sql on the dedicated acceptance
-- project rypmibgtfdynbxcrdtvc. No keys, new routes, change of window or payments.
-- Both TEST processors support both presentment currencies. The shared form,
-- destination and processor records retain their USD default. Only the pinned
-- NMI checkout can select another allowed currency, never a conversion rate.
do $pin$
begin
  perform private.giving_lock('7fd20a07-1839-40fb-a852-3a99dd2cbb10');
  if exists (
    select from (values
      ('private.nmi_giving_execution(text,uuid,jsonb)','1130faaeb0aa2d148e491a5c30055d5185a2b9bcaa653ba539965ecd8058fd9a'),
      ('private.payments_route(uuid,uuid,uuid,text,text)','8adee01ee79cf305772a689005752b9ec0a70f5bd4ba075a10c0cfb5a66b4f54'),
      ('private.gp_test_layout_ok(boolean,boolean)','fe66ffcaa2882b8b4a2622fd035e7d56072065228aac2e23d5431d10c115a27e')
    ) expected(fn,digest) left join pg_proc p on p.oid=to_regprocedure(fn)
    where encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') is distinct from digest
  ) or not (private.gp_test_bindings_ok('1376550',private.gp_test_manifest(),false)
            or private.gp_test_bindings_ok('1376550',private.gp_test_manifest(),true))
  then raise exception 'Expected unused held TEST 1376550 and reviewed checkout'; end if;
end
$pin$;

-- Re-resolve on create, claim and handoff. Native route validation checks
-- eligibility, default currency, revisions and environment. The additional
-- TEST layout check binds every form fund to its exact destination and private
-- processor proof. No alternate currency may escape to generic payments.
create function private.gp_test_currency_route(o uuid,fund uuid,destination uuid,purpose text,currency text)
returns jsonb language plpgsql stable security invoker set search_path='' as $route$
declare
  route jsonb;
  form constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
begin
  if o is distinct from '7fd20a07-1839-40fb-a852-3a99dd2cbb10'::uuid then
    return private.payments_route(o,fund,destination,purpose,currency);
  end if;
  if currency is null or currency not in ('USD','CAD') or destination is not null
    or purpose is distinct from 'charitable_contribution'
    or not exists (select from private.nmi_giving_form_funds ff where ff.organization_id=o
                    and ff.form_id=form and ff.fund_id=fund and ff.purpose=$4)
  then raise exception 'Unsupported TEST fund or currency'; end if;
  route := private.payments_route(o,fund,null,purpose,'USD');
  if route->>'gateway_id' is distinct from gw::text
    or route->>'environment' is distinct from 'sandbox'
    or route->>'provider' is distinct from 'nmi'
    or not private.nmi_giving_route_ok(o,(route->>'processor_route_id')::uuid)
    or not exists (
      select from (values
        ('7fd20a07-1839-40fb-a852-3a99dd2cbb21','ccprocessora','DT-20261217-NMI-1376550-8548094'),
        ('7fd20a07-1839-40fb-a852-3a99dd2cbb24','ccprocessorb','DT-20261217-NMI-1376550-8548095')
      ) approved(id,processor,evidence)
      join private.payments_nmi_routes r on r.route_id=approved.id::uuid and r.organization_id=o and r.gateway_id=gw
      where r.enabled and r.processor_id=approved.processor and r.proof_reference=approved.evidence
        and route->>'external_processor_id'=approved.processor and route->>'processor_route_id'=approved.id)
  then raise exception 'Unverified TEST currency route'; end if;
  return route || jsonb_build_object('currency',currency);
end
$route$;
revoke all on function private.gp_test_currency_route(uuid,uuid,uuid,text,text) from public,anon,authenticated,service_role;

do $patch$
declare
  target constant regprocedure := 'private.nmi_giving_execution(text,uuid,jsonb)'::regprocedure;
  body text := pg_get_functiondef(target);
  edit record;
begin
  -- Only the local form record takes the chosen presentment currency. The
  -- persisted session, immutable line snapshot, leg, provider claim, receipt
  -- and ledger already derive their currency from this single source.
  for edit in select * from (values
    ($old$  return jsonb_build_object('available',true,'sandbox',true,'form_id',form.id$old$,
     $new$  return (case when o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and form.id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
      then jsonb_build_object('currencies',array['USD','CAD']) else '{}'::jsonb end)
      || jsonb_build_object('available',true,'sandbox',true,'form_id',form.id$new$),
    ($old$  perform private.giving_payload(p,array['form_id','request_key','capability_hash','network_hash','receipt_email','donor_name','frequency','starts_on','lines','actor_id']);$old$,
     $new$  if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and (p->>'form_id')::uuid='7fd20a07-1839-40fb-a852-3a99dd2cbb11' then
    if p ? 'currency' and (p->>'currency' is null or p->>'currency' not in ('USD','CAD'))
    then raise exception 'Unsupported TEST currency'; end if;
    p := p || jsonb_build_object('currency',coalesce(p->>'currency','USD'),'frequency',coalesce(p->>'frequency','once'));
  end if;
  perform private.giving_payload(
    case when o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and (p->>'form_id')::uuid='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
         then p-'currency' else p end,
    array['form_id','request_key','capability_hash','network_hash','receipt_email','donor_name','frequency','starts_on','lines','actor_id']);$new$),
    ($old$  if p->>'capability_hash'!~$old$,
     $new$  if o='7fd20a07-1839-40fb-a852-3a99dd2cbb10' and form.id='7fd20a07-1839-40fb-a852-3a99dd2cbb11'
    then form.currency:=p->>'currency'; end if;
  if p->>'capability_hash'!~$new$),
    ($old$'lines',p->'lines','form',form.id,'frequency'$old$,
     $new$'lines',p->'lines','form',case when o='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
            then jsonb_build_array(form.id,form.currency) else to_jsonb(form.id) end,'frequency'$new$),
    ($old$private.payments_route(o,(row->>'fund_id')::uuid,null,purpose,form.currency)$old$,
     $new$private.gp_test_currency_route(o,(row->>'fund_id')::uuid,null,purpose,form.currency)$new$),
    ($old$private.payments_route(o,sl.fund_id,null,sl.payment_purpose,l.currency)$old$,
     $new$private.gp_test_currency_route(o,sl.fund_id,null,sl.payment_purpose,l.currency)$new$)
  ) changes(needle,replacement) loop
    if cardinality(string_to_array(body,edit.needle))<>2 then raise exception 'Unexpected checkout definition'; end if;
    body := replace(body,edit.needle,edit.replacement);
  end loop;
  execute body;
  if pg_get_functiondef(target) is distinct from body
    or has_function_privilege('anon',target,'execute')
    or has_function_privilege('authenticated',target,'execute')
    or has_function_privilege('service_role',target,'execute')
  then raise exception 'Unexpected TEST execution change'; end if;
end
$patch$;
