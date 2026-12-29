-- TEST 1376550 only, acceptance rypmibgtfdynbxcrdtvc, Dec 23.
-- Install after the accounting assignment and before ruled-funds.sql.
-- No DDL, window operation, payment operation, MID creation or form activation.
do $routing$
declare
  org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  gw constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  prefix constant text := '7fd20a07-1839-40fb-a852-3a99dd2cbb';
  actor uuid;
  prior_sub text := current_setting('request.jwt.claim.sub',true);
  changed integer;
  snapshot jsonb;
begin
  perform private.giving_lock(org);
  perform 1 from public.giving_funds where organization_id=org order by id for update;
  perform 1 from public.giving_destinations where organization_id=org and gateway_id=gw order by id for update;
  if current_user<>'postgres' or not exists(
      select from private.payments_nmi_accounts a join public.giving_gateway_accounts g
      on (g.organization_id,g.id)=(a.organization_id,a.gateway_id)
      where a.organization_id=org and a.gateway_id=gw and a.merchant_reference='1376550'
      and a.environment='sandbox' and g.provider='nmi' and g.environment='sandbox'
      and g.nonsecret_account_reference='1376550' and a.enabled)
    or private.gp_test_fresh_ready() is not true
    or exists(select from private.gp_test_fresh_intent)
    or (select count(*) from private.nmi_giving_form_funds where organization_id=org)<>7
    or (select count(*) from public.giving_funds where organization_id=org and accounting_code<>'')<>8
    or exists(select from public.giving_form_routes where organization_id=org)
    or exists(select from public.giving_ledger where organization_id=org)
    or exists(select from public.giving_recurring_instructions where organization_id=org)
    or exists(select from public.giving_session_lines l join public.giving_funds f on f.id=l.fund_id
      where f.organization_id=org and f.accounting_code in ('1214','1215','21131','4144'))
    or (select count(*) from private.payments_nmi_routes r where r.organization_id=org and r.gateway_id=gw
      and r.enabled and r.verified_at is not null and (r.route_id,r.processor_id,r.proof_reference) in
      (((prefix||'21')::uuid,'ccprocessora','DT-20261217-NMI-1376550-8548094'),
       ((prefix||'24')::uuid,'ccprocessorb','DT-20261217-NMI-1376550-8548095')))<>2
  then raise exception 'Expected TEST 1376550, open revision 6 and original unused accounting assignment'; end if;
  snapshot:=private.gp_test_report_data()-'as_of';
  select id into strict actor from auth.users u where u.email='gp-item2-audit@example.invalid'
    and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and not exists(select from public.organization_staff_permissions s where s.user_id=u.id and s.revoked_at is null) for share;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  if auth.uid() is distinct from actor then raise exception 'TEST audit subject missing'; end if;

  -- Both existing ministry destinations stay separate; only the sandbox card
  -- transport is shared. No live account, settlement or legal labels are set.
  update public.giving_destinations d set checkout_label=v.title,
    merchant_label='SYNTHETIC '||v.title,revision=d.revision+1
  from (values ('33','kids','Kids','Champion Kids'),('32','youth','Youth','Champion Youth')) v(suffix,slug,prior,title)
  where d.organization_id=org and d.gateway_id=gw and d.id=(prefix||v.suffix)::uuid
    and d.purpose=v.slug and d.provider='nmi' and d.active and d.revision=2
    and d.checkout_label=v.prior and d.merchant_label='SYNTHETIC '||v.prior
    and d.processor_route_id=(prefix||'21')::uuid and d.settlement_label='' and d.deposit_label='';
  get diagnostics changed=row_count;
  if changed<>2 then raise exception 'Ministry designation mismatch'; end if;

  update public.giving_funds f set name=v.title,destination_id=(prefix||'34')::uuid,
    revision=f.revision+1,updated_at=clock_timestamp()
  from (values
    ('21131','outreach-one-time-offering','Outreach One Time Offering','34','Outreach One-Time'),
    ('4144','st-thomas-mission-trip','St Thomas Mission Trip','31','St Thomas Missions Payments')
  ) v(acct,slug,prior,old_dest,title)
  where f.organization_id=org and f.accounting_code=v.acct and f.code=v.slug
    and f.destination_id=(prefix||v.old_dest)::uuid and f.revision=1 and f.name=v.prior
    and f.status='active' and not f.is_public
    and not exists(select from private.nmi_giving_form_funds l where l.organization_id=org and l.fund_id=f.id);
  get diagnostics changed=row_count;
  if changed<>2 then raise exception 'Expected both original TEST fund titles'; end if;
  perform set_config('request.jwt.claim.sub',coalesce(prior_sub,''),true);
  if (select count(*) from (values
        ('1211','General Offering','31','online','21'),('1212','Tithe','31','online','21'),
        ('1217','Guest Minister','31','online','21'),('21132','Outreach Monthly Partner','34','sowgo-outreach','24'),
        ('21131','Outreach One-Time','34','sowgo-outreach','24'),('4144','St Thomas Missions Payments','34','sowgo-outreach','24'),
        ('1214','Kids','33','kids','21'),('1215','Youth','32','youth','21')
      ) v(acct,title,dno,slug,rno)
      join public.giving_funds f on f.organization_id=org and f.accounting_code=v.acct
        and f.name=v.title and f.status='active'
      join public.giving_destinations d on d.organization_id=org and d.gateway_id=gw and d.active
        and d.id=f.destination_id and d.id=(prefix||v.dno)::uuid and d.purpose=v.slug
        and d.processor_route_id=(prefix||v.rno)::uuid)<>8
    or (select count(distinct e.subject_id) from public.giving_configuration_events e
      join public.giving_funds f on f.organization_id=org and e.subject_id=f.id
      where e.organization_id=org and e.entity_type='fund' and e.actor_user_id=actor and e.action='updated'
       and f.accounting_code in ('21131','4144') and e.after_state->>'name'=f.name)<>2
    or private.gp_test_fresh_ready() is not true or private.gp_test_layout_ok(true,true) is not true
    or private.gp_test_report_data()-'as_of' is distinct from snapshot
    then raise exception 'Unexpected TEST accounting, destination, audit or protected state'; end if;
end
$routing$;
