// Read-only campaign names from the prior chooser evidence in staff-review/README.md.
// IDs are local fixtures. No staff send, registration, or profile updates are supported.
const org = {id:'0922ef4d-aaad-45cf-821f-d109264e05e9', slug:'champion-life', name:'Champion Life'};
const names = ['Bessemer', 'Huntsville', 'Minden', 'St Thomas 2027'];
const campaigns = names.map((name, i) => ({
  name, organization_id:org.id, id:'99999999-9999-4999-8999-00000000000' + (i+1)
}));

export function staffReply(name, body = {}) {
  const a = body?.p_action;
  if (name === 'staff_workspace_context' && !a) return {
    organizations:[org], grants:['people.read','outreach.view'].map(permission => ({
      permission, organization_id:org.id, department_ids:null
    }))
  };
  if (['classroom_checkin_context','serve_teams_context','guest_team_context'].includes(name) && !a) return [];
  if (name === 'classroom_teacher_resources' && a === 'classes') return [];
  if (name === 'team_serving_workspace' && a === 'context') return {teams:[]};
  if (a === 'campaigns') {
    if (['outreach_registration_workspace','outreach_campaign_email_workspace','outreach_volunteer_workspace'].includes(name)) return campaigns;
    if (name === 'outreach_prechecklist_workspace') return {campaigns};
  }
  if (name === 'outreach-campaign-email' && body?.action === 'campaigns')
    return {mode:'test', test_recipient:'preview@example.invalid', campaigns};
  throw Error('Rejected unexpected staff request: ' + name + ' ' + (a || body?.action || ''));
}

export async function staffWalk({page,origin,snap,report}) {
  const result = report.staff = {source:'Four replayed campaign names from the earlier read-back, synthetic IDs. No live campaign query.'};
  const check = /\b(?:food|distribution|pick[ -]?up|logistics|dec(?:ember)?\.?\s*26)\b|12[/-]26/i;
  const wait = selector => page.locator(selector).first().waitFor({state:'visible', timeout:5000}).then(()=>true,()=>false);
  const emailLink = '.staff-campaign-tools a[href="/staff-outreach-campaign-email.html"]';
  const regLink = '#staff-tiles a[href="/staff-outreach-registration.html"]';
  async function visit(step, path, link, ready, choices) {
    const row = result[step] = {choices:[]};
    if (link && await wait(link)) {
      await page.locator(link).first().click({timeout:5000});
      row.navigation = 'clicked';
    } else {
      row.navigation = link ? 'missing link, checked direct route' : 'direct';
      await page.goto(new URL(path,origin).href, {waitUntil:'domcontentloaded'});
    }
    row.ready = await wait(ready);
    row.dockReady = await wait('#staff-dock');
    if (step === 'registration') row.emailLink = await wait(emailLink);
    Object.assign(row, await page.evaluate(selector => {
      const labels = query => Array.from(document.querySelectorAll(query), item => item.textContent.trim());
      const links = [...document.querySelectorAll('#staff-tiles a, .staff-campaign-tools a, #staff-dock a, main a, main button')]
        .filter(el=>el.getClientRects().length).map(el=>({label:el.innerText.trim(), href:el.getAttribute('href')}));
      return {
        url:location.href, identity:document.querySelector('#staff-session-email')?.textContent.trim(),
        heading:document.querySelector('#staff-main h1')?.innerText, brand:document.body.dataset.portalBrand,
        choices:labels(selector), drawer:labels('#staff-links a'), dock:labels('#staff-dock a, #staff-dock button'),
        tools:links, message:document.querySelector('#staff-main')?.innerText,
        overflow:Math.max(0,document.documentElement.scrollWidth - innerWidth)
      };
    }, choices));
    if (step==='registration') {
      row.renderedLinks=await page.locator('.staff-campaign-tools a').evaluateAll(links=>links.map(a=>({label:a.innerText||a.textContent,href:a.getAttribute('href'),hidden:a.hidden})));
    }
    if (step==='email' && row.ready) row.accessibility=await page.locator('#campaign-email-campaign').ariaSnapshot();
    row.pickupChoices = row.choices.filter(label=>check.test(label));
    row.pickupLinks = row.tools.filter(({label,href})=>check.test(label+' '+href));
    row.pickupFound = Boolean(row.pickupChoices.length || row.pickupLinks.length);
    if (step !== 'home') row.matchesReplay = JSON.stringify(row.choices) === JSON.stringify(names);
    await snap('staff-' + step);
  }
  await visit('home','/staff-home.html?section=outreach',null,'.staff-tile','#staff-tiles .staff-tile strong');
  await visit('registration','/staff-outreach-registration.html',regLink,'#outreach-registration-staff nav a','#outreach-registration-staff nav a');
  const checklistLink = '.staff-campaign-tools a[href="/staff-outreach-prechecklist.html"]';
  await visit('checklist','/staff-outreach-prechecklist.html',checklistLink,'.prechecklist-campaigns a','.prechecklist-campaigns a');
  await page.goBack({waitUntil:'domcontentloaded'});
  await visit('email','/staff-outreach-campaign-email.html',emailLink,'#campaign-email-campaign','#campaign-email-campaign option:not([value=""])');
}
