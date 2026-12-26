-- Apply once to rypmibgtfdynbxcrdtvc only. No grants to individual users.
-- Never infer an accounting code from a label, processor, frequency or amount.
do $guard$
begin
 if not exists (
    select from private.payments_nmi_accounts a join public.giving_gateway_accounts g
      on (g.organization_id,g.id)=(a.organization_id,a.gateway_id)
    where a.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
      and a.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
      and a.merchant_reference='1376550' and g.nonsecret_account_reference=a.merchant_reference
      and a.environment='sandbox' and g.environment='sandbox' and g.provider='nmi'
 ) then raise exception 'Expected the dedicated Giving TEST account'; end if;
end $guard$;

-- Owner-only read model. Reporting is independent of the checkout switches.
create or replace function private.gp_test_report_data() returns jsonb language sql stable security invoker
set search_path='' as $report$
with target as (
 select a.organization_id org,a.gateway_id gw,a.merchant_reference merchant,c.timezone tz
 from private.payments_nmi_accounts a
 join public.giving_gateway_accounts g on (g.organization_id,g.id)=(a.organization_id,a.gateway_id)
 join public.giving_organization_config c on c.organization_id=a.organization_id
 where a.organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
   and a.gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
   and a.merchant_reference='1376550' and g.nonsecret_account_reference=a.merchant_reference
   and g.provider='nmi' and a.environment='sandbox' and g.environment='sandbox'
), ruled(n,code,name) as (
 values (1,'1211','General Offering'),(2,'1212','Tithe'),
  (3,'21132','Outreach Monthly Partner'),(4,'21131','Outreach One Time Offering'),
  (5,'1217','Guest Minister'),(6,'1214','Children''s'),(7,'1215','Youth'),(8,'4144','St Thomas Mission Trip')
), destinations(id,designation) as (
 values ('7fd20a07-1839-40fb-a852-3a99dd2cbb31','Online'),
   ('7fd20a07-1839-40fb-a852-3a99dd2cbb32','Youth'),
   ('7fd20a07-1839-40fb-a852-3a99dd2cbb33','Kids'),
   ('7fd20a07-1839-40fb-a852-3a99dd2cbb34','SowGo Outreach')
), fund_map as (
 select f.id,f.name,r.code
 from target t join public.giving_funds f on f.organization_id=t.org
 join public.giving_destinations d on (d.organization_id,d.gateway_id,d.id)=(t.org,t.gw,f.destination_id)
 left join ruled r on r.code=coalesce(nullif(trim(f.accounting_code),''),f.code)
), legs as (
 select t.org,t.gw,t.tz,l.id,l.session_id,l.currency,l.provider_reference,
   l.status,l.amount_minor,l.route_snapshot,
   l.route_snapshot->>'external_processor_id' as processor,
   l.route_snapshot->>'fund_id' as fund_id,
   l.route_snapshot->>'fund_label' as label,coalesce(d.designation,'Unassigned') as designation
 from target t join public.giving_sessions s on s.organization_id=t.org and s.source='nmi_sandbox'
 join public.giving_transaction_legs l on (l.organization_id,l.session_id)=(t.org,s.id)
 left join destinations d on d.id=l.route_snapshot->>'destination_id'
 where l.route_snapshot->>'gateway_id'=t.gw::text and l.route_snapshot->>'environment'='sandbox'
   and l.route_snapshot->>'provider'='nmi' and l.currency=s.currency and s.currency in ('USD','CAD')
), verified_operations as (
 -- Accept stored provider results from the original dispatch or its linked
 -- status lookup. A captured sale alone is not settlement evidence.
 select l.id,op.operation,op.amount_minor,op.refund_id,a.provider_reference
 from legs l
 join private.payments_operations op on (op.organization_id,op.gateway_id,op.leg_id)=(l.org,l.gw,l.id)
 join private.nmi_giving_attempts a on (a.organization_id,a.session_id,a.id)=(l.org,l.session_id,op.id)
 join private.payments_nmi_routes r on r.organization_id=l.org and r.gateway_id=l.gw
   and r.route_id::text=l.route_snapshot->>'processor_route_id' and r.processor_id=l.processor
 where op.operation in ('sale','refund') and op.status='completed' and a.state='completed'
   and (r.processor_id,r.proof_reference) in (
     ('ccprocessora','DT-20261217-NMI-1376550-8548094'),('ccprocessorb','DT-20261217-NMI-1376550-8548095'))
   and exists (
     select from private.nmi_giving_attempts seen
     join private.payments_operations observed on (observed.organization_id,observed.gateway_id,observed.leg_id,observed.id)
       =(l.org,l.gw,l.id,seen.id)
     join private.nmi_giving_results res on res.organization_id=l.org and res.attempt_id=seen.id
     where seen.session_id=l.session_id and seen.organization_id=l.org
       and (seen.id=a.id or (seen.parent_attempt_id=a.id and observed.operation='transaction'))
       and res.authoritative and res.provider_reference=a.provider_reference
       and res.amount_minor=op.amount_minor and res.currency=l.currency and res.processor_id=l.processor
       and ((op.operation='sale' and res.status='settled' and op.amount_minor=l.amount_minor
             and a.provider_reference=l.provider_reference)
         or (op.operation='refund' and res.status='refunded'))
   )
), approved_refunds as (
 select l.id,v.amount_minor
 from legs l join verified_operations v on v.id=l.id and v.operation='refund'
 join public.giving_refunds f on (f.organization_id,f.leg_id,f.id)=(l.org,l.id,v.refund_id)
   and f.kind='refund' and f.status='recorded' and f.amount_minor=v.amount_minor
 join public.giving_refund_outcomes o on (o.organization_id,o.gateway_id,o.refund_id)=(l.org,l.gw,f.id)
   and o.provider_reference=v.provider_reference
 join private.payment_ops_approvals ap on ap.refund_id=f.id and ap.organization_id=l.org
   and ap.requested_by=f.created_by and ap.approved_by<>ap.requested_by
   and ap.route_snapshot=l.route_snapshot and ap.approved_at<=o.recorded_at
), movements as (
 select l.id as leg,z.id,z.kind,z.amount_minor,z.original_id,z.fund_id,z.gift_at,
   z.route_snapshot=l.route_snapshot and z.fund_id::text=l.fund_id as route_ok
 from legs l join public.giving_ledger z on (z.organization_id,z.session_id,z.leg_id,z.currency)=(l.org,l.session_id,l.id,l.currency)
 where z.source='nmi_sandbox'
), verified_legs as (
 -- Ledger refunds have no per-refund foreign key. Match the complete set of
 -- signed movements per original leg, retaining multiplicity for equal refunds.
 -- Hold the entire leg out of verified net when any adjustment is unresolved.
 select l.id from legs l join movements g on g.leg=l.id and g.kind='gift'
 where l.status in ('settled','refunded','partially_refunded') and g.route_ok
   and g.amount_minor=l.amount_minor and g.original_id is null
   and (select count(*) from verified_operations v where v.id=l.id and v.operation='sale')=1
   and (select count(*) from movements m where m.leg=l.id and m.kind='gift')=1
   and not exists(select from movements m where m.leg=l.id and m.id<>g.id
     and (m.kind<>'refund' or m.route_ok is not true or m.amount_minor>=0 or m.original_id is distinct from g.id))
   and array(select -m.amount_minor from movements m where m.leg=l.id and m.kind='refund' order by 1)
       =array(select a.amount_minor from approved_refunds a where a.id=l.id order by 1)
   and (select case l.status when 'settled' then sum(m.amount_minor)=l.amount_minor
              when 'refunded' then sum(m.amount_minor)=0
              else sum(m.amount_minor)>0 and sum(m.amount_minor)<l.amount_minor end
        from movements m where m.leg=l.id)
), posted as (
 select (z.gift_at at time zone l.tz)::date as day,l.currency,z.amount_minor::text as amount_minor,
   z.kind,f.code as fund_code,coalesce(f.name,l.label,'Unassigned') as fund,l.designation,
   l.session_id,l.provider_reference as transaction_id,v.id is not null as settlement_verified
 from legs l join movements z on z.leg=l.id
 left join verified_legs v on v.id=l.id
 left join fund_map f on f.id=z.fund_id
), problems as (
 select (a.created_at at time zone l.tz)::date as day,l.session_id,
   case when a.state='failed' then 'failed' else 'review' end as status,
   p.operation, l.currency,p.amount_minor::text as amount_minor,coalesce(f.name,l.label,'Unassigned') as fund,l.designation
 from legs l join private.payments_operations p on (p.organization_id,p.gateway_id,p.leg_id)=(l.org,l.gw,l.id)
 join private.nmi_giving_attempts a on (a.organization_id,a.session_id,a.id)=(l.org,l.session_id,p.id)
 left join fund_map f on f.id::text=l.fund_id
 where a.state in ('failed','review')
), schedules as (
 select coalesce(i.person_id,i.guest_session_id)::text as donor_id,i.status,coalesce(f.name,'Unassigned') as fund,
   i.currency,r.amount_minor::text as amount_minor,(i.next_run_at at time zone t.tz)::date as next_date
 from target t join public.giving_recurring_instructions i on i.organization_id=t.org
 join private.gp_test_monthly_runs m on m.instruction_id=i.id and m.cycle=0 and m.session_id=i.guest_session_id
 join public.giving_recurring_lines r on (r.organization_id,r.instruction_id)=(t.org,i.id)
 left join fund_map f on f.id=r.fund_id
 where i.frequency='monthly' and exists(select from legs l where l.session_id=m.session_id and l.currency=i.currency)
)
select jsonb_build_object('merchant',t.merchant,'sandbox',true,'as_of',statement_timestamp(),'timezone',t.tz,
 'can_export',false,
 'funds',(select jsonb_agg(jsonb_build_object('code',r.code,'name',r.name,'mapped',
    exists(select from fund_map f where f.code=r.code)) order by r.n) from ruled r),
 'entries',coalesce((select jsonb_agg(p order by day desc,session_id,transaction_id) from posted p),'[]'::jsonb),
 'queue',coalesce((select jsonb_agg(p order by day desc,session_id) from problems p),'[]'::jsonb),
 'recurring',coalesce((select jsonb_agg(s order by donor_id,next_date) from schedules s),'[]'::jsonb))
from target t
$report$;
revoke all on function private.gp_test_report_data() from public,anon,authenticated,service_role;

-- Only a verified, authorized member of this TEST organization can request the report.
create function private.gp_test_giving_report() returns jsonb language plpgsql security definer
set search_path='' as $access$
declare org constant uuid := '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  report jsonb;
begin
 if (private.outreach_verified(auth.uid()) and private.giving_authorized(org,'finance.reports.read')
     and private.giving_authorized(org,'finance.gifts.read')
     and private.giving_authorized(org,'finance.recurring.read')) is not true
 then raise exception 'Giving TEST report access denied' using errcode='42501'; end if;
 report:=private.gp_test_report_data();
 if report is null then raise exception 'Giving TEST account unavailable';end if;
 return report || jsonb_build_object('can_export',private.giving_authorized(org,'finance.export') is true);
end $access$;
revoke all on function private.gp_test_giving_report() from public,anon,authenticated,service_role;
grant execute on function private.gp_test_giving_report() to authenticated;
create function public.gp_test_giving_report() returns jsonb language sql security invoker
set search_path='' as $$ select private.gp_test_giving_report() $$;
revoke all on function public.gp_test_giving_report() from public,anon,authenticated,service_role;
grant execute on function public.gp_test_giving_report() to authenticated;
