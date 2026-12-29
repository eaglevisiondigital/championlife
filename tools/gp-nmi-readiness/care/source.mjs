// Server-only boundary. Read the same canonical ownership and route records as
// monthly.sql + line-frequency.sql. The browser never supplies an owner or an amount.
export const org='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
const gateway='7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
export async function authorize(tx,user,staff) {
  if(staff){
    const r=await tx.query("select private.nmi_giving_actor($1,$2,'payments.recurring.manage') as allowed",[org,user]);
    return r.rows[0]?.allowed===true ? 'staff' : null;
  }
  const r=await tx.query(`select person_id from private.giving_donor_account_links
    where organization_id=$1 and user_id=$2 and active and private.outreach_verified($2)`,[org,user]);
  return r.rows.length===1?r.rows[0].person_id:null;
}

export async function enrollment(tx,id) {
  const r=await tx.query(`select i.id, i.person_id as person, i.frequency, i.currency, i.starts_on::text as anchor,
    (i.next_run_at at time zone 'UTC')::date::text as "nextDue", i.ends_on::text as "endDate",
    ln.fund_id as "fundId", ln.amount_minor::int as cents, l.route_snapshot->>'external_processor_id' as route,
    v.provider_reference as "vaultRef", a.provider_reference as "initialTransactionId"
    from public.giving_recurring_instructions i
    join private.gp_test_monthly_runs r on r.instruction_id=i.id and r.cycle=0 and r.session_id=i.guest_session_id
    join private.nmi_giving_attempts a on a.id=r.attempt_id and a.state='completed'
    join private.payments_operations x on x.id=a.id and x.gateway_id=$3 and x.operation='sale'
    join public.giving_transaction_legs l on l.id=x.leg_id and l.session_id=r.session_id and l.status='settled'
      and l.organization_id=i.organization_id and l.provider_reference=a.provider_reference and l.currency=i.currency
    join public.giving_recurring_lines ln on ln.instruction_id=i.id and ln.route_snapshot=l.route_snapshot
      and ln.organization_id=i.organization_id and ln.amount_minor=l.amount_minor and ln.amount_minor=x.amount_minor
    join private.gp_test_line_terms t on t.leg_id=l.id and t.frequency=i.frequency
    join private.nmi_giving_vault_bindings v on v.session_id=r.session_id and v.gateway_id=$3 and v.active
      and v.organization_id=i.organization_id and sha256(convert_to(v.provider_reference,'UTF8'))=r.vault_digest
      and (v.route_id=(l.route_snapshot->>'processor_route_id')::uuid or
        exists(select from private.gp_test_vault_permissions where gateway_id=$3))
    where i.id=$1 and i.organization_id=$2 and i.person_id is not null and i.status='active'
      and l.route_snapshot->>'nmi_route_proof'=private.nmi_giving_route_fingerprint($2,(l.route_snapshot->>'processor_route_id')::uuid)
      and l.route_snapshot-'nmi_route_proof'=private.gp_test_currency_route($2,ln.fund_id,null,'charitable_contribution',l.currency)
      and not exists(select from private.payment_ops_recurring p where p.instruction_id=i.id and p.status<>'active')
      for update of i`,[id,org,gateway]);
  if(r.rows.length!==1) throw Error('Unverified recurring instruction');
  return r.rows[0];
}

// Server only. Supabase verifies the bearer on each request. No session in a link.
export function signedIn(auth) {
  return async token=>{
    const {data,error}=await auth.getUser(token);
    if(error||!data?.user?.email_confirmed_at) throw Error('Sign in required');
    return data.user.id;
  };
}
export function poolTransactions(pool) {
  return {async transaction(fn){
    const client=await pool.connect();
    try{
      await client.query('BEGIN');
      const result=await fn(client);
      await client.query('COMMIT');
      return result;
    }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}
    finally{client.release();}
  }};
}
