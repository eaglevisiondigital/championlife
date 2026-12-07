import assert from 'node:assert/strict';import{PGlite}from'@electric-sql/pglite';import{readFileSync,writeFileSync,mkdirSync}from'node:fs';import{createHash}from'node:crypto';import{baselineOrder,candidateOrder}from'./migration-order.mjs';
import {guestFlowBase,guestFlowCandidateBlobs,guestIntakeBase,guestIntakeCandidateBlobs} from './nmi-integration-inventory.mjs';
const productionMain='f0d6fe9e07140dab6ed829ed5ccfdbb7af12e2fd',read=f=>readFileSync(new URL('../../supabase/migrations/'+f,import.meta.url),'utf8'),foundation=read(candidateOrder[0]),draft=read(candidateOrder[1]),db=new PGlite(),q=(s,p=[])=>db.query(s,p);let n=0;const ok=(x,l)=>{assert.ok(x,l);n++;console.log('PASS '+l)};
const expectedTables=['private.outreach_registration_rate',...['campaign_admins','campaigns','campaign_assignments','campaign_registrants','campaign_audit','campaign_events','prize_participants','registration_settings','waiver_versions','event_registrations','event_attendees','waiver_signatures','waiver_corrections'].map(x=>'public.outreach_'+x)].sort();
const expectedFunctions=[...['verified','admin','audit','event','immutable','csv_cell','registration_address','registration_can','registration_open','registration_config','registration_public_config','registration_coverage','registration_answers','registration_attendee','registration_sign','registration_submit','registration_gateway','registration_detail','registration_workspace'].map(x=>'private.outreach_'+x),...['config','gateway','workspace'].map(x=>'public.outreach_registration_'+x)].sort();
const catalog=async()=>{
 const tables=(await q("select n.nspname||'.'||c.relname name,c.relrowsecurity rls,c.relacl::text acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private') and c.relkind='r' order by 1")).rows;
 const columns=(await q("select n.nspname||'.'||c.relname||'.'||a.attname name,format_type(a.atttypid,a.atttypmod) type,a.attnotnull not_null,pg_get_expr(d.adbin,d.adrelid) default_value from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace left join pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum where n.nspname in ('public','private') and c.relkind='r' and a.attnum>0 and not a.attisdropped order by 1")).rows;
 const functions=(await q("select n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')' name,p.proacl::text acl,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.prokind='f' order by 1")).rows;
 const constraints=(await q("select conrelid::regclass::text||'.'||conname name,pg_get_constraintdef(oid) definition from pg_constraint where connamespace in ('public'::regnamespace,'private'::regnamespace) order by 1")).rows;
 const indexes=(await q("select schemaname||'.'||indexname name,indexdef definition from pg_indexes where schemaname in ('public','private') order by 1")).rows;
 const triggers=(await q("select tgrelid::regclass::text||'.'||tgname name,pg_get_triggerdef(oid) definition from pg_trigger where not tgisinternal and tgrelid in(select oid from pg_class where relnamespace in ('public'::regnamespace,'private'::regnamespace)) order by 1")).rows;
 const policies=(await q("select schemaname||'.'||tablename||'.'||policyname name,cmd,roles,qual,with_check from pg_policies where schemaname in ('public','private') order by 1")).rows;
 const views=(await q("select schemaname||'.'||viewname name,definition from pg_views where schemaname in ('public','private') order by 1")).rows;
 return{tables,columns,functions,constraints,indexes,triggers,policies,views};};
async function rejected(sql,label){await db.exec('begin');let failed=false;try{await db.exec(sql)}catch{failed=true}await db.exec('rollback');ok(failed,label)}
try{
 await db.exec(readFileSync(new URL('fixtures/supabase-test-bootstrap.sql',import.meta.url),'utf8'));await db.exec(readFileSync(new URL('../../supabase/bootstrap/automatic-rls.sql',import.meta.url),'utf8'));
 ok(baselineOrder.length===22&&candidateOrder.length===2,'exact 22 baseline plus two candidates only');for(const f of baselineOrder){const {execFileSync}=await import('node:child_process');assert.equal(read(f),execFileSync('git',['show',productionMain+':supabase/migrations/'+f],{encoding:'utf8'}));await db.exec(read(f));}ok(true,'all 22 baseline migration bytes match exact production main');
 const before=await catalog();const oldData=async()=>{const result={};for(const t of before.tables)result[t.name]=(await q('select coalesce(jsonb_agg(x order by x::text),\'[]\'::jsonb) v from (select to_jsonb(z) x from '+t.name+' z) a')).rows[0].v;return result};const dataBefore=await oldData();
 await rejected('create table public.outreach_event_attendees(id uuid);'+foundation,'partial prerequisite collision fails entire transaction');ok(!(await q("select to_regclass('public.outreach_campaigns') v")).rows[0].v,'failed foundation leaves no campaign prefix');
 await db.exec('begin;'+foundation+'commit;');const afterFoundation=await catalog();
 for(const group of Object.keys(before)){const map=new Map(afterFoundation[group].map(o=>[o.name,o]));ok(before[group].every(o=>JSON.stringify(o)===JSON.stringify(map.get(o.name))),'baseline '+group+' unchanged');}
 const delta=Object.fromEntries(Object.keys(before).map(k=>[k,afterFoundation[k].filter(o=>!before[k].some(b=>b.name===o.name))]));assert.deepEqual(delta.tables.map(x=>x.name).sort(),expectedTables);ok(true,'exact documented 14-table addition and no unrelated table');assert.deepEqual(delta.functions.map(x=>x.name.split('(')[0]).sort(),expectedFunctions);ok(true,'exact 22 function addition and no unrelated RPC');ok(delta.views.length===0&&delta.policies.length===0,'no new bypass views or permissive direct table policies');ok(delta.tables.every(x=>x.rls),'all new tables including private rate state have RLS');
 for(const role of ['anon','authenticated']){
  for(const t of expectedTables){const access=(await q("select has_table_privilege($1,$2,'select,insert,update,delete') v",[role,t])).rows[0].v;ok(!access,role+' no raw access '+t)}
  const actual=(await q("select n.nspname||'.'||p.proname name from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname||'.'||p.proname=any($1::text[]) and has_function_privilege($2,p.oid,'execute') order by 1",[expectedFunctions,role])).rows.map(x=>x.name);
  assert.deepEqual(actual,role==='anon'?['public.outreach_registration_config']:['private.outreach_registration_workspace','public.outreach_registration_config','public.outreach_registration_workspace']);ok(true,role+' exact least-privilege execute grants');
 }
 await rejected(foundation,'manual duplicate foundation fails closed without rewriting objects');
 await rejected("update organizations set slug='sowgo-missing' where slug='sowgo';"+draft,'missing owner organization fails closed');
 const fixture=(code,slug)=>`insert into outreach_campaigns(organization_id,code,name,public_slug,city,country,timezone) select id,'${code}','Synthetic conflict','${slug}','Test','US','UTC' from organizations where slug='sowgo';`;
 await rejected(fixture('huntsville_al_2026','synthetic-conflict')+draft,'conflicting campaign code rejected');
 await rejected(fixture('synthetic_conflict','huntsville-2026')+draft,'conflicting campaign slug rejected');
 await rejected(fixture('synthetic_conflict','synthetic-conflict')+"insert into outreach_registration_settings(campaign_id,public_slug) select id,'huntsville-2026' from outreach_campaigns where code='synthetic_conflict';"+draft,'conflicting registration slug rejected');
 ok((await q('select count(*) n from outreach_campaigns')).rows[0].n===0,'every failed draft transaction leaves zero campaigns');
 await db.exec('begin;'+draft+'commit;');const final=await catalog();assert.deepEqual(final,afterFoundation);ok(true,'configuration adds no hidden schema objects');
 ok((await q("select count(*) n from outreach_campaigns where code='huntsville_al_2026' and status='draft'")).rows[0].n===1,'creates Huntsville without requiring an existing draft');
 ok((await q('select count(*) n from outreach_campaigns')).rows[0].n===1,'only one campaign created; no Bessemer seed');
 ok((await q('select count(*) n from outreach_registration_settings where not enabled')).rows[0].n===1,'registration remains disabled');
 ok((await q('select count(*) n from outreach_waiver_versions')).rows[0].n===0,'no invented legal publisher or automatic activation');
 ok((await q('select (select count(*) from outreach_campaign_admins)+(select count(*) from outreach_campaign_assignments) n')).rows[0].n===0,'no user grants');
 await rejected(draft,'manual duplicate draft refuses overwrite');assert.deepEqual(await oldData(),dataBefore);ok(true,'every baseline table/data row preserved including existing outreach and giving');
 // Preserve the original production Netlify contract; allow only exact reviewed Watch and sermon booklet header changes.
 const approvedWatchNetlifyExtension="\n[[headers]]\n  for = \"/watch.html\"\n  [headers.values]\n    Cache-Control = \"no-store\"\n    Content-Security-Policy = \"default-src 'none'; script-src 'self' https://www.youtube.com 'sha256-2B7IcJY8go43Gz1AwXRH3ZlkE0Wgin7RwSF4ib81JIk='; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src 'self' about: https://www.youtube.com https://www.facebook.com; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'\"\n\n[[headers]]\n  for = \"/watch\"\n  [headers.values]\n    Cache-Control = \"no-store\"\n    Content-Security-Policy = \"default-src 'none'; script-src 'self' https://www.youtube.com 'sha256-2B7IcJY8go43Gz1AwXRH3ZlkE0Wgin7RwSF4ib81JIk='; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src 'self' about: https://www.youtube.com https://www.facebook.com; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'\"\n\n[[headers]]\n  for = \"/worship/*\"\n  [headers.values]\n    Cache-Control = \"no-cache\"\n";
 const approvedBookletNetlifyExtension="\n[[headers]]\n  for = \"/booklets/*\"\n  [headers.values]\n    Content-Security-Policy = \"sandbox allow-scripts allow-modals; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; img-src data: blob: https://championlifefwb.com/assets/images/mobile-hero-crown-logo.png; font-src data: https://fonts.gstatic.com; frame-src about:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'\"\n    Referrer-Policy = \"no-referrer\"\n";
 for(const f of ['index.html','prayer.html','stlucia/index.html','assets/js/supabase-config.js','netlify.toml']){
  const {execFileSync}=await import('node:child_process');
  const before=execFileSync('git',['show',productionMain+':'+f],{encoding:'utf8'});
  const actual=readFileSync(new URL('../../'+f,import.meta.url),'utf8');
  if(Object.hasOwn(guestFlowCandidateBlobs,f)){
   assert.equal(execFileSync('git',['show',guestFlowBase+':'+f],{encoding:'utf8'}),before);
   const intakeHash=guestIntakeCandidateBlobs[f];
   const guestFlow=intakeHash?execFileSync('git',['show',guestIntakeBase+':'+f],{encoding:'utf8'}):actual;
   const hash=contents=>execFileSync('git',['hash-object','--stdin'],{input:contents,encoding:'utf8'}).trim();
   assert.equal(hash(guestFlow),guestFlowCandidateBlobs[f]);
   if(intakeHash)assert.equal(hash(actual),intakeHash);
   ok(true,'historic production source and reviewed guest flow revision preserved '+f);
  }else{
   assert.equal(actual,f==='netlify.toml'?before+approvedWatchNetlifyExtension+approvedBookletNetlifyExtension:before);
   ok(true,'production source preserved '+f+(f==='netlify.toml'?' plus exact Watch and booklet headers':''));
  }
 }
 // Limit Bessemer changes to the reviewed reader links and relationship-only registration.
 {const {execFileSync}=await import('node:child_process');const original=execFileSync('git',['show',productionMain+':bessemer/index.html'],{encoding:'utf8'});
  const url='/king-kind-reader.html?source=bessemer';
  const expected=original
   .replace('Digital gift • Coming soon',`<a href="${url}" class="bes-status gold">Read the Free Book</a>`)
   .replace('<span class="bes-resource-disabled">Coming Soon</span>',`<a href="${url}" class="bes-resource-link">Read Book</a>`)
   .replace('<div class="bes-next-item"><b>King Kind Digital Book</b><span>Digital gift • Coming soon</span></div>',`<a class="bes-next-item" href="${url}"><b>King Kind Digital Book</b><span>Read Free Book →</span></a>`)
   .replace('The email address you enter will also become the email used for your free Champion Life discipleship account.', 'Registration records your connection with the ministry. It does not create an account.')
   .replace('class="bes-account-note" id="bessemerAccountNote">We’re also sending a secure Champion Life sign-in email so your discipleship progress can follow you across devices.', 'class="bes-account-note">Your registration is complete. You can open the resources below. Account access is a separate step.')
   .replace('Start Lesson 1 now. Sign in from the email we send you to save progress across devices.', 'Start Lesson 1 now.')
   .replace("  const accountNote=document.getElementById('bessemerAccountNote');\n", '')
   .replace(`      let signInSent=true;
      try{
        const {error:authError}=await auth.client.auth.signInWithOtp({
          email,
          options:{
            shouldCreateUser:true,
            emailRedirectTo:location.origin+'/discipleship-login.html'
          }
        });
        if(authError) signInSent=false;
      }catch(_e){signInSent=false}

      localStorage.setItem('championlife-bessemer-registered','yes');
      localStorage.setItem('championlife-bessemer-email',email);
      if(accountNote){
        accountNote.textContent=signInSent
          ? 'We also sent a secure Champion Life sign-in email to '+email+'. Use it to activate cloud progress so your discipleship follows you across devices.'
          : 'Your registration is complete. You can start the course now. If you do not receive a sign-in email, use the My Discipleship button to request one.';
      }
`, '');
  assert.equal(readFileSync(new URL('../../bessemer/index.html',import.meta.url),'utf8'),expected);
  ok(true,'Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration');
 }
 if(process.env.EVIDENCE_DIR){mkdirSync(process.env.EVIDENCE_DIR,{recursive:true});writeFileSync(process.env.EVIDENCE_DIR+'/schema-inventory.json',JSON.stringify({baseline:baselineOrder.map(file=>({file,sha256:createHash('sha256').update(read(file)).digest('hex')})),before,after:final,delta},null,2));}
 console.log(n+' minimal migration safety checks passed');
}finally{await db.close()}
