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
create function private.gp_test_report_data() returns jsonb language sql stable security invoker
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
   l.route_snapshot->>'fund_id' as fund_id,
   l.route_snapshot->>'fund_label' as label,coalesce(d.designation,'Unassigned') as designation
 from target t join public.giving_sessions s on s.organization_id=t.org and s.source='nmi_sandbox'
 join public.giving_transaction_legs l on (l.organization_id,l.session_id)=(t.org,s.id)
 left join destinations d on d.id=l.route_snapshot->>'destination_id'
 where l.route_snapshot->>'gateway_id'=t.gw::text and l.route_snapshot->>'environment'='sandbox'
   and l.route_snapshot->>'provider'='nmi' and l.currency=s.currency and s.currency in ('USD','CAD')
), posted as (
 select (z.gift_at at time zone l.tz)::date as day,z.currency,z.amount_minor::text as amount_minor,
   z.kind,f.code as fund_code,coalesce(f.name,l.label,'Unassigned') as fund,l.designation,
   z.session_id,l.provider_reference as transaction_id
 from legs l join public.giving_ledger z on (z.organization_id,z.session_id,z.leg_id,z.currency)=(l.org,l.session_id,l.id,l.currency)
 left join fund_map f on f.id=z.fund_id
 where z.source='nmi_sandbox'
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
