// Internal passive observer. It reads the existing signed-event store, the
// stored authoritative provider observation and the canonical ledger together.
// An event by itself proves neither ownership nor a settled gift.
import target from '../target.json' with {type:'json'};
import {reference} from '../../../supabase/functions/_shared/payments/nmi.mjs';

const unresolved=`o.state in ('claimed','review') and o.slot not like 'method-%'
  and o.reference is null and s.data->>'busy'=o.id::text
  and s.data->>'cycle'=o.cycle::text and s.data->>'merchant'='1376550'
  and s.data->>'status' in ('active','at_risk','lapsed','review')`;

// Discovery is intentionally passive. Operation rows remain durable across a
// crash. An early event is rechecked on later ticks even if no new event arrives.
export async function pending(db){
  return db.transaction(async tx=>(await tx.query(`
    select o.id from gp_care_1376550.operation o
    join gp_care_1376550.schedule s on s.id=o.gift
    where ${unresolved} order by o.at_time,o.id`)).rows);
}

export async function observedSettlement(tx,op){
  // Lock the care schedule before its operation, like service.complete. No
  // locks or writes on checkout, payments, webhooks, receipts or the ledger.
  const {rows:[job]}=await tx.query(`
    select s.data as g,s.person,o.actor,o.slot,o.cycle,o.id as op
    from gp_care_1376550.schedule s join gp_care_1376550.operation o on o.gift=s.id
    where o.id=$1 and ${unresolved} for update of s`,[op]);
  if(!job)return null;
  const {g}=job;
  const fund=target.funds.find(x=>x.id===g.fundId && x.code===g.code);
  const online=['1211','1212','1217'].includes(g.code);
  const processor=online?'ccprocessora':'ccprocessorb';
  if(!fund || (!online && !['21131','21132','4144'].includes(g.code)) ||
    g.processor!==(online?'Online':'SowGo') || g.processorId!==(online?'8548094':'8548095') ||
    !Number.isSafeInteger(g.cents) || g.cents<=0 || !['USD','CAD'].includes(g.currency) ||
    !['weekly','biweekly','monthly'].includes(g.frequency))return {state:'review'};

  const {rows}=await tx.query(`
    select a.provider_reference
    from private.nmi_giving_attempts a
    join private.payments_operations p on p.id=a.id and p.organization_id=a.organization_id
      and p.operation='sale' and p.status='completed' and p.refund_id is null
    join private.payments_nmi_accounts acct on acct.organization_id=p.organization_id and acct.gateway_id=p.gateway_id
      and acct.environment='sandbox' and acct.merchant_reference='1376550' and acct.last_verified_at is not null
    join public.giving_sessions s on s.id=a.session_id and s.organization_id=a.organization_id
      and s.person_id=$5 and s.source='nmi_sandbox' and s.currency=$7
    join public.giving_transaction_legs l on l.id=p.leg_id and l.session_id=s.id
      and l.organization_id=a.organization_id and l.status='settled' and l.currency=s.currency
      and l.amount_minor=p.amount_minor and l.provider_reference=a.provider_reference
    join private.nmi_giving_checkouts c on c.session_id=s.id and c.organization_id=a.organization_id
      and c.form_id=$10 and c.frequency=$11
    join public.giving_ledger g on g.organization_id=a.organization_id and g.session_id=s.id
      and g.leg_id=l.id and g.person_id=s.person_id and g.source='nmi_sandbox'
      and g.kind='gift' and g.original_id is null and g.fund_id=$6
      and g.currency=l.currency and g.amount_minor=l.amount_minor and g.route_snapshot=l.route_snapshot
    join public.giving_session_lines line on line.id=g.line_id and line.leg_id=g.leg_id
      and line.organization_id=g.organization_id and line.session_id=g.session_id
      and line.fund_id=g.fund_id and line.amount_minor=g.amount_minor and line.route_snapshot=g.route_snapshot
    where a.id=$1 and a.organization_id=$2 and p.gateway_id=$3 and a.instruction_id=$4
      and a.authority_kind='service' and a.parent_attempt_id is null and a.state='completed'
      and p.amount_minor=$8 and a.session_id<>'142b386e-c88e-4e16-b0b5-cc6da822824a'
      and a.id<>'960c7207-aea4-4036-990f-de78fcd47573'
      and l.route_snapshot->>'provider'='nmi' and l.route_snapshot->>'environment'='sandbox'
      and l.route_snapshot->>'external_processor_id'=$9 and l.route_snapshot->>'currency'=l.currency
      and l.route_snapshot->>'processor_route_id'=$12 and l.route_snapshot->>'gateway_id'=p.gateway_id::text
      and l.route_snapshot->>'fund_id'=g.fund_id::text
      and exists (select from private.nmi_giving_events e
        where e.gateway_id=p.gateway_id and e.organization_id=p.organization_id and e.kind='transaction'
          and e.provider_reference=a.provider_reference and e.digest ~ '^[a-f0-9]{64}$')
      and exists (select from private.nmi_giving_attempts obs
        join private.payments_operations x on x.id=obs.id and x.gateway_id=p.gateway_id
          and x.organization_id=a.organization_id and x.leg_id=l.id
        join private.nmi_giving_results r on r.attempt_id=obs.id and r.organization_id=a.organization_id
        where obs.organization_id=a.organization_id and obs.session_id=a.session_id
          and (obs.id=a.id or (obs.parent_attempt_id=a.id and x.operation='transaction'))
          and r.status='settled' and r.authoritative and r.provider_reference=a.provider_reference
          and r.processor_id=$9 and r.currency=l.currency and r.amount_minor=l.amount_minor)
      and not exists(select from public.giving_ledger extra where extra.organization_id=g.organization_id
        and (extra.original_id=g.id or (extra.leg_id=g.leg_id and extra.id<>g.id)))
      and not exists(select from private.nmi_giving_attempts other
        join private.payments_operations second on second.id=other.id and second.operation='sale'
        where second.gateway_id=p.gateway_id and other.provider_reference=a.provider_reference and other.id<>a.id)
  `,[op,target.organization,target.gateway,g.id,job.person,g.fundId,g.currency,g.cents,processor,
     target.form,g.frequency,target.organization.slice(0,-2)+(online?'21':'24')]);
  if(rows.length!==1)return {state:'review'};
  return {job:{...job,day:g.lastAttempt},result:{status:'paid',reference:reference(rows[0].provider_reference)}};
}
