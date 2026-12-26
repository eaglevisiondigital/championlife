-- TEST 1376550 only. New fund inherits the Outreach destination.
-- Keep the numeric accounting code empty. The URL-safe slug is not a GL code.
do $trip$
declare
  org constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid:='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  old_sub text:=current_setting('request.jwt.claim.sub',true);
  actor uuid;
  trip uuid;
begin
  perform private.giving_lock(org);
  if current_user<>'postgres' or private.gp_test_fresh_ready() is not true
    or private.gp_test_layout_ok(true,true) is not true
    or exists(select from private.gp_test_fresh_intent)
    or exists(select from public.giving_ledger where organization_id=org)
    or (select count(*) from public.giving_funds where organization_id=org)<>13
    or (select count(*) from private.nmi_giving_form_funds where organization_id=org)<>8
    or exists(select from public.giving_funds where organization_id=org
       and (code='greece-lebanon-trip' or name='Support for Greece/Lebanon Trip'))
    then raise exception 'Expected original eight-fund TEST layout'; end if;
  select id into strict actor from auth.users u where u.email='gp-item2-audit@example.invalid'
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and not exists(select from public.organization_staff_permissions s where s.user_id=u.id and s.revoked_at is null) for share;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  if auth.uid() is distinct from actor then raise exception 'TEST audit subject missing'; end if;
  insert into public.giving_funds(organization_id,destination_id,name,code,description,accounting_code,display_order,is_public)
  select org,d.id,'Support for Greece/Lebanon Trip','greece-lebanon-trip',
    'TEST ONLY. Accounting code UNASSIGNED. David must approve a code before production.','',19,false
    from public.giving_destinations d
    join private.payments_nmi_accounts a on a.gateway_id=d.gateway_id and a.organization_id=d.organization_id
    join private.payments_nmi_routes r on r.gateway_id=d.gateway_id and r.organization_id=d.organization_id and r.route_id=d.processor_route_id
    where d.organization_id=org and d.gateway_id=gw and a.environment='sandbox' and a.merchant_reference='1376550'
      and d.id='7fd20a07-1839-40fb-a852-3a99dd2cbb34' and d.active and d.provider='nmi' and d.purpose='sowgo-outreach'
      and r.enabled and r.processor_id='ccprocessorb' and r.proof_reference='DT-20261217-NMI-1376550-8548095'
  returning id into strict trip;
  perform set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
  if private.gp_test_fresh_ready() is not true
    or not exists(select from public.giving_configuration_events where organization_id=org and subject_id=trip
     and entity_type='fund' and action='created' and actor_user_id=actor)
    then raise exception 'TEST configuration or audit mismatch'; end if;
end
$trip$;
