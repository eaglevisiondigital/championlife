// Private staff inbox and brief public overlay. No sender, donor address,
// amount or free-form message field. Each alert belongs to one paid order.
import {check,uuid,soulFund,origin} from './saved.mjs';
import {org} from '../care/source.mjs';
const alerts='gp_soul_1376550.alerts';
const join=`from ${alerts} a join gp_soul_1376550.orders o on o.order_id=a.order_id
  where o.state='paid'`;
const reply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
const validName=n=>typeof n==='string' && n.length<=24 && /^\p{L}+(?:[-’']\p{L}+)?$/u.test(n);

export function moderation(row,decision,profile){
  check(['pending','published'].includes(row.status) && row.recognitionConsent===true);
  if(decision==='hide')return {status:'hidden',firstName:null};
  check(row.status==='pending');
  if(decision==='anonymous')return {status:'published',firstName:null};
  check(decision==='name' && row.anonymous===false && profile?.nameConsent===true &&
    profile.person===row.person && profile.orderId===row.orderId && validName(profile.firstName));
  return {status:'published',firstName:profile.firstName};
}

export function overlayText(row){
  check(row.status==='published' && row.recognitionConsent===true && uuid(row.id));
  if(row.firstName!==null)check(row.anonymous===false && validName(row.firstName));
  return {id:row.id,text:row.firstName?`Thank you, ${row.firstName}, for supporting SowGo Outreach!`:
    'Thank you to an anonymous supporter of SowGo Outreach!'};
}

export function recognition(d){
  async function permission(tx,actor,stream){
    check(uuid(actor) && soulFund(stream));
    const {rows:[r]}=await tx.query(`select private.nmi_giving_actor($1,$2,'payments.recurring.manage') as allowed`,[org,actor]);
    check(r.allowed===true && await d.moderator(tx,actor,stream)===true);
  }
  async function handleStaff(req){
    try{
      check(req.method==='POST' && req.url===origin+'/api/soul-fuel-staff' && req.headers.get('origin')===origin &&
        req.headers.get('content-type')?.split(';')[0]==='application/json');
      const auth=/^Bearer ([^\s]+)$/.exec(req.headers.get('authorization')||'');
      check(auth);
      const actor=await d.authenticate(auth[1]);
      const b=await req.json();
      return reply(await d.db.transaction(async tx=>{
        if(b.action==='alerts' && Object.keys(b).length===2){
          await permission(tx,actor,b.stream);
          const {rows}=await tx.query(`select a.id,a.status,a.created_at as "createdAt",o.stream,
            o.terms->'anonymous' as anonymous,o.terms->'recognitionConsent' as "recognitionConsent"
            ${join} and o.stream=$1 order by a.created_at desc limit 100`,[b.stream]);
          return {alerts:rows.map(r=>({...r,canName:r.anonymous===false && r.recognitionConsent===true &&
            r.status==='pending'}))};
        }
        check(b.action==='moderate' && Object.keys(b).length===3 && uuid(b.id));
        const {rows:[r]}=await tx.query(`select a.status,o.person,o.order_id as "orderId",o.stream,
          o.terms->'anonymous' as anonymous,o.terms->'recognitionConsent' as "recognitionConsent"
          ${join} and a.id=$1 for update of a`,[b.id]);
        await permission(tx,actor,r.stream);
        if(b.decision!=='hide')check(await d.streamLive(tx,r.stream)===true);
        const profile=b.decision==='name'?await d.approvedName(tx,r.person,r.orderId):null;
        const m=moderation(r,b.decision,profile);
        await tx.query(`update ${alerts} set status=$1,first_name=$2,moderator=$3,moderated_at=now() where id=$4`,
          [m.status,m.firstName,actor,b.id]);
        return {ok:true};
      }));
    }catch{return reply({ok:false},409);}
  }

  async function handleOverlay(req){
    try{
      const url=new URL(req.url),stream=url.searchParams.get('stream');
      check(req.method==='GET' && url.origin===origin && url.pathname==='/api/soul-fuel-overlay' &&
        url.searchParams.size===1 && soulFund(stream));
      return reply(await d.db.transaction(async tx=>{
        check(await d.streamLive(tx,stream)===true);
        const {rows}=await tx.query(`select a.id,a.status,a.first_name as "firstName",
          o.terms->'anonymous' as anonymous,o.terms->'recognitionConsent' as "recognitionConsent"
          ${join} and o.stream=$1 and a.status='published'
          and a.moderated_at between now()-interval '90 seconds' and now()
          order by a.moderated_at desc limit 8`,[stream]);
        return {acknowledgments:rows.map(overlayText)};
      }));
    }catch{return reply({acknowledgments:[]},409);}
  }
  return Object.freeze({handleStaff,handleOverlay});
}
