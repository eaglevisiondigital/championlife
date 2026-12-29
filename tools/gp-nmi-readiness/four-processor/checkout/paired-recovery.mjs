// Socket-only, disposable PostgreSQL. A lost reply never grants consent.
// Neither function calls accept(), issues payment work, or retries a write.
import {isDeepStrictEqual as same} from 'node:util';

const local=db=>typeof db?.host==='string' && /^\/tmp\/gp-recur-[a-zA-Z0-9]+\/socket$/.test(db.host);
const check=ok=>{if(!ok)throw Error('Pair recovery held')};
const hold=reason=>({outcome:'held',reason});

// A single statement compares the immutable decision and schedule rows.
// Read the history even if a later edit or cancellation changed projections.
// Keep timestamps in PostgreSQL JSON, preserving microseconds.
async function observe(db,owner,decision,xid){
  check(local(db) && decision?.storeMethod===true && decision.repeatUntilCancelled===true);
  const {terms}=decision;
  check(terms?.merchant==='1370202' && Array.isArray(terms.editCodes) &&
    new Set(terms.editCodes).size===2 && terms.editCodes.length===2);
  const {rows:[row]}=await db.query(`
    select (select system_identifier::text from pg_control_system()) as cluster,
      (select oid::text from pg_database where datname=current_database()) as database,
      current_setting('transaction_read_only')='on' as read_only,
      current_setting('listen_addresses')='' and inet_server_addr() is null as local,
      pg_current_xact_id_if_assigned()::text as writer,
      case when $3::text is not null then pg_xact_status($3::text::xid8) end as status,
      to_jsonb(r) as review, to_jsonb(a) as consent,a.xmin::text as consent_xid,
      coalesce((select jsonb_agg(to_jsonb(s)||jsonb_build_object('writer',s.xmin::text)
        order by s.code) from gp_recurring_rehearsal.schedules s where s.review_id=r.id),'[]') as schedules,
      exists(select from gp_recurring_rehearsal.reviews v where v.previous_id=r.id) as newer,
      exists(select from gp_recurring_rehearsal.cancellations c where c.root_id=r.root_id
        and c.code=any(r.target_codes)) as cancelled
    from gp_recurring_rehearsal.reviews r
    left join gp_recurring_rehearsal.acceptances a on a.review_id=r.id
    where r.id=$1 and r.owner_id=$2`,[terms.review,owner,xid]);
  check(row?.local && same(row.review.terms,terms) && same(row.review.target_codes,terms.editCodes));
  return row;
}

function evidence(row,xid){
  const {cluster,database,review,consent,consent_xid,schedules}=row;
  const {terms}=review;
  // The full xid8 identifies the transaction. xmin contains its low 32 bits.
  const writer=BigInt.asUintN(32,BigInt(xid)).toString();
  check(consent && consent_xid===writer && consent.review_id===review.id &&
    consent.owner_id===review.owner_id && consent.store_method && consent.repeat_until_cancelled &&
    consent.accepted_at && schedules.length===2 && schedules[0].id!==schedules[1].id);
  for(const code of terms.editCodes){
    const s=schedules.find(l=>l.code===code);
    const term=terms.lines.find(l=>l.code===code);
    check(s && term?.next && s.writer===writer && s.review_id===review.id &&
      s.currency===terms.currency && s.anchor===terms.anchor && s.frequency===term.frequency &&
      String(s.amount_minor)===term.amount_minor && s.projected_next===term.next);
  }
  return {cluster,database,xid,review,consent,schedules};
}

// Retain on the caller side after both inserts but before requesting COMMIT.
// This describes staged rows. It is never by itself proof of a commit.
export async function stagePairEvidence(db,owner,decision){
  const row=await observe(db,owner,decision,null);
  check(!row.read_only && row.writer && !row.newer && !row.cancelled);
  return evidence(row,row.writer);
}

// Use a separate, read-only connection. Missing or aged-out transaction
// evidence, disconnects and inconsistent snapshots all leave the pair held.
export async function recoverPair(db,owner,decision,retained){
  try{
    check(typeof retained?.xid==='string' && /^[1-9][0-9]{0,19}$/.test(retained.xid));
    const row=await observe(db,owner,decision,retained.xid);
    check(row.read_only && row.cluster===retained.cluster && row.database===retained.database &&
      same(row.review,retained.review));
    if(row.status!=='committed'){
      if(row.consent || row.schedules.length)return hold('inconsistent');
      return hold(row.status==='in progress'?'in_progress':row.status==='aborted'?'aborted':'unknown');
    }
    check(same(evidence(row,retained.xid),retained));
    return {outcome:'committed',historical:row.cancelled || row.newer};
  }catch{
    return hold('unverified');
  }
}
