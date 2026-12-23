// Run from championlife with SUPABASE_SDK_PATH, EVIDENCE_DIR and CHROMIUM_PATH.
// SOURCE_REV indicates the pre-fix run. PREVIEW_ORIGIN optionally supplies the
// after page. No browser request to an auth server or real database is allowed.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join, resolve, extname} from 'node:path';
const {chromium}=createRequire(resolve('tools/backend-tests/package.json'))('playwright');
const {openServeFixture}=await import(resolve('tools/backend-tests/serve-teams.fixture.mjs'));
const {SOURCE_REV:rev,PREVIEW_ORIGIN:preview,EVIDENCE_DIR:dir,SUPABASE_SDK_PATH:sdkPath,CHROMIUM_PATH:executablePath}=process.env;
assert.ok(dir&&sdkPath,'Set EVIDENCE_DIR and SUPABASE_SDK_PATH');
assert.ok(!rev||!preview,'Choose a source revision for before or a preview for after');
if(rev)assert.equal(rev,'da9d46a18a078ca7eddf20774f3431be972ef322');
if(preview)assert.match(preview,/^https:\/\/(?:deploy-preview-\d+|[a-f0-9]{24})--championlifechurch\.netlify\.app$/);
const origin=preview||'https://intake-review.invalid',api='https://synthetic-auth.supabase.co';
const includeDuplicates=!rev&&process.env.SPOUSE_ONLY!=='1';
const sha=b=>createHash('sha256').update(b).digest('hex');
const sdk=await readFile(sdkPath);
assert.equal(sha(sdk),'7e292638db9d08dad58ec85c3f00f7162bf6457f5c31ff3cbbedabf80721bc8d');
await mkdir(dir,{recursive:true});
const source=path=>rev ? execFileSync('git',['show',rev+':'+path],{maxBuffer:32*1024*1024}):readFile(path);
const viewport={width:1440,height:1024};
const report={source:preview||rev||'local working tree',phase:rev?'before':'after',viewport,assets:{},calls:[],captures:[],errors:[],database:'Private in-memory PGlite using the repository migrations and synthetic authenticated identity. No live API calls.'};
const {db,query,scalar,members,as}=await openServeFixture({setupSchedule:false});
const actor=members.admin;
const user={id:actor.user,email:actor.email,role:'authenticated',aud:'authenticated',email_confirmed_at:'2026-12-01T00:00:00Z'};
const exp=Math.floor(Date.now()/1000)+3600;
const part=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const sessionFor=person=>({user:person,expires_at:exp,token_type:'bearer',refresh_token:'fixture',access_token:part({alg:'HS256',typ:'JWT'})+'.'+part({sub:person.id,exp})+'.fixture'});
let session=sessionFor(user),calls=report.calls;
const org=await scalar("select id as result from public.organizations where slug='champion-life'");
const candidate='supabase/release/member-intake-self-save-forward-candidate.sql';
const intake='/assets/js/member-intake.js';
const browser=await chromium.launch({executablePath});
report.browser=browser.version();
try{
  const baseline='supabase/migrations/20261203000300_member_household_intake.sql';
  assert.equal(sha(await readFile(baseline)),sha(await source(baseline)));
  report.baseline={file:baseline,sha256:sha(await readFile(baseline))};
  report.collisions=includeDuplicates?['existing spouse email','additional primary email','additional primary phone']:['existing spouse email'];
  if(!rev){
    const sql=await readFile(candidate,'utf8');
    await db.exec(sql);
    report.candidate={file:candidate,sha256:sha(sql)};
  }
  // Two existing fixture users have reviewed, independent Champion Life links.
  // No household exists for either user. Seed the isolated test DB only.
  const other=members.pendingMember;
  const spouse={first_name:'Sam',last_name:'Quinn',email:other.email};
  const child={first_name:'Taylor',last_name:'Quinn',birth_date:'2019-01-12',grade:'2'};
  await query("insert into public.organization_staff_directory (organization_id,user_id,display_name) values ($1,$2,'Jamie Quinn')",[org,user.id]);
  for(const permission of ['staff.manage','people.read','people.create','people.update']){
    await query('insert into public.organization_staff_permissions(organization_id,user_id,permission) values($1,$2,$3)',[org,user.id,permission]);
  }
  const person=await as(user.id,'postgres',async()=>{
    const id=await scalar("insert into public.organization_people(organization_id,user_id,first_name,last_name,email,phone) values ($1,$2,'Jamie','Quinn',$3,'(555) 321-7890') returning id as result",[org,user.id,user.email]);
    await query("insert into public.portal_account_links(organization_id,person_id,user_id,verification_note) values ($1,$2,$3,'Synthetic reviewed member')",[org,id,user.id]);
    await query("update public.organization_staff_directory set person_id=$3 where organization_id=$1 and user_id=$2",[org,user.id,id]);
    const partner=await scalar("insert into public.organization_people(organization_id,user_id,first_name,last_name,email,phone) values ($1,$2,'Samuel','Private',$3,'555-867-0001') returning id as result",[org,other.user,other.email]);
    await query("insert into public.portal_account_links(organization_id,person_id,user_id,verification_note) values ($1,$2,$3,'Synthetic prospective spouse')",[org,partner,other.user]);
    if(includeDuplicates)await query("insert into public.organization_people(organization_id,first_name,last_name,email,phone) values ($1,'Email','Match',upper($2),null), ($1,'Phone','Match','phone.match@example.invalid','555-321-7890')",[org,user.email]);
    return id;
  });
  const check=async()=>{
    const same=await scalar("select private.verified_member_person($1,$2) as result",[org,user.id]);
    assert.equal(same,person);
    const duplicates=await query("select * from public.organization_people where organization_id=$1 and last_name='Match' order by first_name",[org]);
    const privateSpouse=await query("select * from public.organization_people where organization_id=$1 and user_id=$2",[org,other.user]);
    assert.equal(privateSpouse.length,1);
    assert.equal(await scalar("select private.verified_member_person($1,$2) as result",[org,other.user]),privateSpouse[0].id);
    const others=await query("select * from public.organization_people where organization_id<>$1 order by id",[org]);
    const boundary=await query("select * from public.portal_account_links where organization_id=$1 order by person_id",[org]);
    const grants=await query("select * from public.organization_staff_permissions where organization_id=$1 order by permission",[org]);
    const people=await query("select p.id,p.first_name,p.last_name,p.email,p.phone,p.user_id,m.household_id,m.active,m.relationship,m.is_family_manager,d.birth_date::text as birth_date,d.grade from public.organization_people p left join public.household_members m on (m.organization_id,m.person_id)=(p.organization_id,p.id) left join private.member_intake_person_details d on (d.organization_id,d.person_id)=(p.organization_id,p.id) where p.organization_id=$1 order by p.first_name",[org]);
    const families=await query("select id,name,marital_status,status from public.households where organization_id=$1 order by id",[org]);
    const pairs=await query("select household_id,primary_person_id,spouse_person_id from private.member_intake_spouses where organization_id=$1",[org]);
    const invites=await query("select household_id,person_id,email,invited_by from private.member_intake_invitations where organization_id=$1",[org]);
    const requests=rev?[]:await query("select household_id,invited_by,contact,designate_manager,request_id from private.member_intake_spouse_requests where organization_id=$1",[org]);
    return {verifiedPerson:same,people,families,pairs,invites,requests,unchanged:{privateSpouse:sha(JSON.stringify(privateSpouse)),duplicateRows:sha(JSON.stringify(duplicates)),otherTenantPeople:sha(JSON.stringify(others)),portalLinks:sha(JSON.stringify(boundary)),staffGrants:sha(JSON.stringify(grants))}};
  };
  report.identity={email:user.email,uid:user.id,org,person,role:'authenticated'};
  report.initial=await check();
  assert.equal(report.initial.people.length,includeDuplicates?4:2);
  assert.equal(report.initial.families.length,0);
  assert.equal(report.initial.people.filter(p=>p.email.toLowerCase()===user.email).length,includeDuplicates?2:1);
  assert.equal(report.initial.people.filter(p=>p.phone?.replace(/\D/g,'')==='5553217890').length,includeDuplicates?2:1);
  assert.equal(report.initial.people.filter(p=>p.email===other.email).length,1);
  const context=await browser.newContext({viewport,locale:'en-US',timezoneId:'America/Chicago',serviceWorkers:'block',deviceScaleFactor:1});
  await context.addInitScript(({origin,session})=>{
    if(window===window.top&&location.origin===origin&&!sessionStorage.getItem('fixture')){
      localStorage.setItem('sb-synthetic-auth-auth-token',JSON.stringify(session));
      sessionStorage.setItem('fixture','yes');
    }
  },{origin,session});
  const mime={'.js':'text/javascript','.css':'text/css','.png':'image/png','.html':'text/html'};
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
    try{
      if(url.origin===api){
        assert.equal(req.headers().authorization,'Bearer '+session.access_token);
        if(method==='GET'&&path==='/auth/v1/user')return route.fulfill({json:session.user});
        assert.equal(method,'POST');
        assert.equal(path,'/rest/v1/rpc/member_household_intake');
        const {p_action:action,p_org:tenant,p_payload:payload}=req.postDataJSON();
        assert.ok(['self_context','self_save'].includes(action));
        assert.ok(tenant===null||tenant===org);
        const call={action,tenant,payload};
        calls.push(call);
        try{
          call.result=await as(session.user.id,'authenticated',()=>scalar('select public.member_household_intake($1,$2,$3) as result',[tenant,action,payload]));
          return route.fulfill({json:call.result});
        }catch(error){
          call.error={code:error.code,message:error.message,where:error.where};
          console.log('SQL',call.error);
          return route.fulfill({status:error.code==='23505'?409:400,json:{code:error.code,message:error.message,details:error.detail||null,hint:error.hint||null}});
        }
      }
      assert.equal(method,'GET');
      if(url.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2')return route.fulfill({contentType:'text/javascript',body:sdk});
      assert.equal(url.origin,origin);
      if(path==='/.netlify/scripts/cdp')return route.fulfill({contentType:'text/javascript',body:''});
      if(path==='/assets/js/supabase-config.js')return route.fulfill({contentType:'text/javascript',body:'window.CHAMPION_LIFE_SUPABASE='+JSON.stringify({url:api,publishableKey:'fixture'})});
      assert.match(path,/^\/(?:member-intake(?:\.html)?\/?|assets\/(?:js\/(?:champion-life-auth|member-intake)\.js|css\/(?:staff-portal|outreach-campaigns|member-intake)\.css|images\/logo-gold\.png))$/);
      const file=path.startsWith('/member-intake')?'member-intake.html':path.slice(1);
      const expected=await source(file);
      if(preview){
        const response=await route.fetch({maxRedirects:0,timeout:25000,maxRetries:1});
        if(response.headers().location){
          const to=new URL(response.headers().location,url);
          assert.equal(to.origin,origin);
          assert.match(to.pathname,/^\/member-intake(?:\.html)?\/?$/);
          report.assets[path]={redirectTo:to.pathname};
          return route.fulfill({response});
        }
        assert.equal(response.status(),200);
        const payload=await response.body();
        const match=sha(payload)===sha(expected);
        report.assets[path]={sha256:sha(payload),matchesCheckout:match};
        if(file.endsWith('.html'))assert.ok(payload.toString().includes(expected.toString().match(/<main[\s\S]*?<\/main>/)[0]),'Page main differs from checkout');
        else assert.ok(match,'Asset differs from checkout');
        return route.fulfill({response});
      }
      report.assets[path]={sha256:sha(expected)};
      return route.fulfill({contentType:mime[extname(file)],body:expected});
    }catch(error){
      report.errors.push(method+' '+url.origin+path+' '+error.message);
      console.error(report.errors.at(-1));
      return route.abort();
    }
  });
  const page=await context.newPage();
  page.setDefaultTimeout(14000);
  page.on('pageerror',error=>{console.error(error.message);report.errors.push(error.message)});
  const button=name=>page.getByRole('button',{name,exact:true});
  const panel=name=>page.getByRole('group',{name,exact:true});
  const field=(group,name)=>panel(group).locator('[name="'+name+'"]');
  const fill=async(group,data)=>{for(const [key,value] of Object.entries(data))await field(group,key).fill(value)};
  const save=button('Save member information');
  async function snap(label){
    const file='intake-'+label+'.png';
    await page.evaluate(async()=>{window.scrollTo(0,0);await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode()))});
    const email=await page.evaluate(async()=> (await window.ChampionLifeAuth.getSession()).user.email);
    assert.equal(email,session.user.email);
    assert.equal(await button('Sign out').isVisible(),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),viewport.width);
    const bytes=await page.screenshot({path:join(dir,file),fullPage:true,animations:'disabled'});
    assert.equal(bytes.readUInt32BE(16),viewport.width);
    report.captures.push({file,url:page.url(),identity:email,width:viewport.width,height:bytes.readUInt32BE(20),sha256:sha(bytes),status:await page.locator('.intake-status').innerText({timeout:500}).catch(()=>'')});
    console.log(file,viewport.width,bytes.readUInt32BE(20));
  }
  const response=await page.goto(origin+'/member-intake.html',{waitUntil:'load',timeout:45000});
  assert.equal(response.status(),200);
  await save.waitFor();
  assert.equal(report.assets[intake].sha256,sha(await source(intake.slice(1))));
  assert.equal(await field('Your contact details','email').inputValue(),user.email);
  assert.equal(await page.locator('[name=separate_profile]').count(),0);
  assert.equal(report.calls.at(-1).result.has_household,false);
  await field('Household','marital_status').selectOption('married');
  await field('Household','manager_choice').selectOption('primary');
  await button('Add spouse').click();
  await fill('Spouse',spouse);
  await button('Add child').click();
  await fill('Child',child);
  await save.click();
  if(rev){
    await page.getByText('A record changed or matches more than one entry. Review it with the church office before trying again.',{exact:true}).waitFor();
    assert.equal(report.calls.at(-1).error.code,'23505');
    assert.match(report.calls.at(-1).error.where,/member_household_intake.*line 156 at RAISE/);
    await snap('error');
    report.final=await check();
    assert.deepEqual(report.final,report.initial);
  }else{
    await page.getByText('Member information saved.',{exact:true}).waitFor();
    assert.equal(report.calls.find(call=>call.action==='self_save').result.saved,true);
    await snap('saved');
    const saved=report.calls.at(-1).result;
    const reloaded=await page.reload({waitUntil:'load',timeout:45000});
    assert.equal(reloaded.status(),200);
    await save.waitFor();
    await button('Sign out').waitFor();
    assert.deepEqual(report.calls.map(c=>c.action),['self_context','self_save','self_context','self_context']);
    const reread=report.calls.at(-1).result;
    assert.deepEqual(reread,saved);
    assert.equal(reread.spouse_active,false);
    assert.equal(reread.spouse_editable,true);
    assert.ok(reread.spouse_request_id);
    assert.ok(!reread.spouse.phone);
    assert.equal(await field('Spouse','phone').inputValue(),'');
    for(const call of report.calls)assert.doesNotMatch(JSON.stringify(call.result),/Samuel|Private|555-867-0001/);
    assert.equal(reread.children.length,1);
    assert.equal(reread.manager_choice,'primary');
    for(const [group,data,row] of [['Spouse',spouse,reread.spouse],['Child',child,reread.children[0]]]){
      for(const [key,value] of Object.entries(data)){
        assert.equal(await field(group,key).inputValue(),value);
        assert.equal(row[key],value);
      }
    }
    await snap('reload');
    report.final=await check();
    const {people,families,pairs,invites,unchanged,requests}=report.final;
    assert.deepEqual(unchanged,report.initial.unchanged);
    assert.equal(people.length,includeDuplicates?5:3);
    assert.equal(families.length,1);
    assert.equal(pairs.length,0);
    assert.equal(invites.length,0);
    assert.equal(requests.length,1);
    const owner=people.find(row=>row.id===person);
    const partner=people.find(row=>row.email===spouse.email);
    const small=people.find(row=>row.id===reread.children[0].person_id);
    assert.ok(owner.active&&owner.is_family_manager&&owner.user_id===user.id);
    assert.equal(partner.household_id,null);
    assert.equal(partner.active,null);
    assert.equal(partner.user_id,other.user);
    assert.ok(small.active&&small.relationship==='child'&&small.grade===child.grade&&small.birth_date===child.birth_date);
    for(const row of [owner,small,requests[0]])assert.equal(row.household_id,families[0].id);
    assert.equal(requests[0].request_id,reread.spouse_request_id);
    assert.equal(requests[0].invited_by,user.id);
    assert.equal(requests[0].designate_manager,false);
    for(const [key,value] of Object.entries(spouse))assert.equal(requests[0].contact[key],value);
    assert.ok(!requests[0].contact.phone);
    assert.deepEqual(people.filter(p=>p.last_name==='Match'),report.initial.people.filter(p=>p.last_name==='Match'));
    for(const row of people.filter(p=>p.last_name==='Match'))assert.equal(row.household_id,null);
    // Save again using the browser's reloaded values. No extra household, spouse,
    // child, permission or link may be created when the form is resubmitted.
    await save.click();
    await page.getByText('Member information saved.',{exact:true}).waitFor();
    assert.deepEqual(await check(),report.final);
    report.repeatSave='Same household, people, pending spouse request, child, permissions and links.';
    // Read-only invitation check as the second existing synthetic identity.
    // Keep consent unchecked so the same private pending request remains intact.
    calls=[];
    session=sessionFor({...user,id:other.user,email:other.email});
    report.recipient={identity:session.user.email,calls};
    await page.evaluate(value=>localStorage.setItem('sb-synthetic-auth-auth-token',JSON.stringify(value)),session);
    await page.reload({waitUntil:'load',timeout:45000});
    await button('Join household').waitFor();
    assert.equal(calls.at(-1).result.request_id,requests[0].request_id);
    assert.equal(calls.at(-1).result.inviter,'Jamie Quinn');
    assert.equal(await page.getByRole('checkbox').isChecked(),false);
    assert.doesNotMatch(JSON.stringify(calls.at(-1).result),/Taylor|2019-01-12|555-321|321-7890/);
    assert.deepEqual(await check(),report.final);
    await snap('invitation');
    // Independent synthetic member: no account link in this tenant and two
    // unowned matches. Confirm the separate-profile route is initially hidden.
    const unlinked=members.secondMember;
    const duplicateRows=()=>query("select * from public.organization_people where organization_id=$1 and lower(email)=$2 and user_id is null order by id",[org,unlinked.email]);
    await as(user.id,'postgres',()=>query("insert into public.organization_people(organization_id,first_name,last_name,email) values ($1,'First','Import',upper($2)),($1,'Second','Import',$2)",[org,unlinked.email]));
    const rows=await duplicateRows();
    assert.equal(rows.length,2);
    calls=[];
    session=sessionFor({...user,id:unlinked.user,email:unlinked.email});
    report.unlinked={identity:session.user.email,calls};
    await page.evaluate(value=>localStorage.setItem('sb-synthetic-auth-auth-token',JSON.stringify(value)),session);
    await page.reload({waitUntil:'load',timeout:45000});
    await save.waitFor();
    const choice=page.locator('input[name=separate_profile]');
    assert.equal(await field('Your contact details','email').inputValue(),unlinked.email);
    const layout=await choice.evaluate(e=>({display:getComputedStyle(e.parentElement).display,height:e.parentElement.offsetHeight,required:e.required}));
    assert.deepEqual(layout,{display:'none',height:0,required:false});
    report.unlinked.initialLayout=layout;
    await fill('Your contact details',{first_name:unlinked.firstName,last_name:unlinked.lastName});
    await save.click();
    await choice.waitFor();
    assert.equal(calls.at(-1).error.code,'PM001');
    assert.equal(await choice.evaluate(e=>e.required&&document.activeElement===e),true);
    assert.equal(await field('Your contact details','first_name').inputValue(),unlinked.firstName);
    await snap('separate-profile');
    await choice.check();
    await save.click();
    await page.getByText('Member information saved.',{exact:true}).waitFor();
    assert.equal(calls.at(-1).result.person.email,unlinked.email);
    assert.equal(calls.at(-1).result.has_household,true);
    assert.equal(await choice.count(),0);
    assert.deepEqual(await duplicateRows(),rows);
    const created=await scalar("select private.verified_member_person($1,$2) as result",[org,unlinked.user]);
    assert.ok(created&&!rows.some(row=>row.id===created));
    report.unlinked.separateVerifiedPerson=created;
    report.unlinked.existingProfilesUnchanged=true;
  }
  assert.deepEqual(report.errors,[]);
  report.passed=true;
}finally{
  await browser.close();
  await db.close();
  await writeFile(join(dir,'intake-report.json'),JSON.stringify(report,null,2)+'\n');
}
