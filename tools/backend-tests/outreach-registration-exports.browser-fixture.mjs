import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';

// Family numbers and age counts mirror reviewed aggregate read-back. All
// household members, contacts, statuses and course records are synthetic.
const cityShapes = {
  huntsville: {
    slug: 'huntsville-2026', city: 'Huntsville', families: 345, adults: 317, matchedPrimary: 187, notAttending: 12, legacy: 14,
    youth: [15, 32, 49, 65, 54, 67, 62, 61, 60, 75, 50, 43, 35, 40, 9, 17, 14, 8],
  },
  minden: {
    slug: 'minden-2026', city: 'Minden', families: 23, adults: 24, matchedPrimary: 16, notAttending: 0, legacy: 0,
    youth: [1, 2, 4, 3, 4, 6, 4, 5, 3, 4, 2, 4, 2, 4, 1, 1, 0, 0],
  },
};
const fullName = ({ first_name, last_name }) => `${first_name} ${last_name}`;

async function seedVerifiedCourse(query, city, accountEmail, attendeeId) {
  const { rows: [account] } = await query(`insert into auth.users(id,email,email_confirmed_at)
    values(gen_random_uuid(),$1,now()) returning id`, [accountEmail]);
  const { rows: [person] } = await query(`insert into public.organization_people
    (organization_id,first_name,last_name,email)
    select organization_id,$2,'Household',$3 from public.outreach_campaigns where id=$1 returning id,organization_id`,
  [city.id, city.marker, accountEmail]);
  await query(`insert into public.portal_account_links(organization_id,person_id,user_id,verification_note)
    values($1,$2,$3,'Verified disposable export fixture')`, [person.organization_id, person.id, account.id]);
  const { rows: [registrant] } = await query(`insert into public.outreach_campaign_registrants(campaign_id,organization_id,person_id)
    values($1,$2,$3) returning id`, [city.id, person.organization_id, person.id]);
  await query('update public.outreach_event_attendees set registrant_id=$2 where id=$1', [attendeeId, registrant.id]);
  const title = `${city.city} Fixture Course`;
  const { rows: [course] } = await query(`insert into public.courses(organization_id,slug,title,total_lessons)
    values($1,$2,$3,2) returning id`, [person.organization_id, `${city.slug}-fixture-course`, title]);
  await query('insert into public.course_enrollments(user_id,course_id) values($1,$2)', [account.id, course.id]);
  await query(`insert into public.lesson_progress(user_id,course_id,lesson_number,status)
    values($1,$2,1,'completed')`, [account.id, course.id]);
  return `${title} — 1 of 2 lessons completed`;
}

export async function seedExportCities(query, ids, markers, actor) {
  await query('alter table public.courses add column organization_id uuid references public.organizations(id)');
  await query(`insert into public.organization_staff_directory(organization_id,user_id,display_name)
    select id,$1,'Synthetic export coordinator' from public.organizations where slug='sowgo'`, [actor]);
  await query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    select id,$1,permission from public.organizations cross join unnest(array['people.read','people.create','discipleship.read']) permission
    where slug='sowgo'`, [actor]);
  await query("select set_config('request.jwt.claim.sub',$1,false)", [actor]);
  const fixtures = [];
  for (const [key, shape] of Object.entries(cityShapes)) {
    const id = ids[key];
    const marker = markers.get(id);
    const address = `${shape.city} Fixture Street`;
    const { rows: [flagship] } = await query(`update public.outreach_event_registrations
      set address=$3,status='checked_in' where campaign_id=$1 and first_name=$2
      returning id,first_name,last_name,email,phone`, [id, marker, address]);
    const { rows: otherFamilies } = await query(`insert into public.outreach_event_registrations
      (campaign_id,organization_id,request_key,request_snapshot,first_name,last_name,email,phone,source,status)
      select c.id,c.organization_id,gen_random_uuid(),'{}',$2||'Family'||i,'Fixture',
        'export-family'||i||'@example.test','+15555550100','public',case when i=1 then 'no_show' else 'submitted' end
      from public.outreach_campaigns c cross join generate_series(1,$3::int) i where c.id=$1
      returning id,first_name,last_name,status`, [id, marker, shape.families - 1]);
    otherFamilies.sort((a, b) => a.first_name.localeCompare(b.first_name, 'en', { numeric: true }));

    const representative = [
      { first_name: flagship.first_name, last_name: flagship.last_name, age: 42, relationship: 'self', guardian: '', checked: true },
      { first_name: `${marker}Teen`, last_name: 'Fixture', age: 13, relationship: 'child', guardian: 'Parent', checked: true },
      { first_name: `${marker}Kid`, last_name: 'Fixture', age: 0, relationship: 'child', guardian: 'Parent', checked: true },
    ].map(person => ({ ...person, registration_id: flagship.id }));
    const selfAdults = otherFamilies.slice(0, shape.matchedPrimary - 1).map(family => ({
      registration_id: family.id, first_name: family.first_name, last_name: family.last_name,
      age: 18, relationship: 'self', guardian: '', checked: false,
    }));
    const additionalAdults = Array.from({ length: shape.adults - selfAdults.length - 1 }, (_, index) => ({
      registration_id: otherFamilies[(shape.matchedPrimary - 1 + index) % otherFamilies.length].id,
      first_name: `${marker}Adult${index + 1}`, last_name: 'Fixture',
      age: 18, relationship: 'spouse', guardian: '', checked: false,
    }));
    const youth = shape.youth.flatMap((count, age) => Array.from({ length: count - Number(age === 0 || age === 13) }, () => age));
    const additionalYouth = youth.map((age, index) => ({
      registration_id: otherFamilies[index % otherFamilies.length].id,
      first_name: `${marker}Youth${index + 1}`, last_name: 'Fixture', age,
      relationship: 'child', guardian: 'Parent', checked: false,
    }));
    const attending = [...representative, ...selfAdults, ...additionalAdults, ...additionalYouth];
    const notAttendingMarker = `${marker}NotAttending`;
    const attendees = [...attending, ...Array.from({ length: shape.notAttending }, (_, index) => ({
      registration_id: otherFamilies[index].id, first_name: `${notAttendingMarker}${index + 1}`,
      last_name: 'Fixture', age: 18, relationship: 'other', guardian: '', checked: false, attending: false,
    }))];
    const { rows: persistedAttendees } = await query(`insert into public.outreach_event_attendees
      (campaign_id,registration_id,client_key,first_name,last_name,age,relationship,guardian_relationship,attending,checked_in_at,checked_in_by)
      select $1,a.registration_id,gen_random_uuid(),a.first_name,a.last_name,a.age,a.relationship,a.guardian,coalesce(a.attending,true),
        case when a.checked then now() end,case when a.checked then $3::uuid end
      from jsonb_to_recordset($2::jsonb) as a(registration_id uuid,first_name text,last_name text,age integer,
        relationship text,guardian text,checked boolean,attending boolean) returning id,first_name,last_name`, [id, JSON.stringify(attendees), actor]);
    const { rows: [waiver] } = await query(`insert into public.outreach_waiver_versions
      (campaign_id,template_key,version,effective_at,text_snapshot,created_by)
      values($1,'export-fixture',1,now(),'This is a disposable fixture waiver.',$2) returning id,text_snapshot`, [id, actor]);
    await query(`insert into public.outreach_waiver_signatures
      (campaign_id,registration_id,request_key,version_id,version,text_snapshot,signer_name,signer_relationship,
       authority_acknowledged,acknowledged,coverage_snapshot)
      select $1,r.id,gen_random_uuid(),$2,1,$3,concat_ws(' ',r.first_name,r.last_name),'parent',true,true,
        jsonb_agg(jsonb_build_object('id',a.id,'first_name',a.first_name,'last_name',a.last_name,'age',a.age,
          'relationship',a.relationship,'guardian_relationship',a.guardian_relationship))
      from public.outreach_event_registrations r join public.outreach_event_attendees a on a.registration_id=r.id
      where r.campaign_id=$1 and r.status <> 'no_show' group by r.id`, [id, waiver.id, waiver.text_snapshot]);

    const legacyMarker = `${marker}Decision`;
    const cancelledMarker = `${marker}Cancelled`;
    if (shape.legacy) {
      await query(`insert into public.outreach_registrations(first_name,last_name,email,phone,decision,consent,source)
        select $1||i,'Fixture','legacy'||i||'@example.test','+15555550103','salvation',true,'huntsville_al_2026'
        from generate_series(1,$2::int) i`, [legacyMarker, shape.legacy]);
    }
    await query(`insert into public.outreach_event_registrations
      (campaign_id,organization_id,request_key,request_snapshot,first_name,last_name,email,phone,source,status)
      select id,organization_id,gen_random_uuid(),'{}',$2,'Fixture','cancelled@example.test','+15555550104','public','cancelled'
      from public.outreach_campaigns where id=$1`, [id, cancelledMarker]);

    const primaryAttendee = persistedAttendees.find(person => person.first_name === flagship.first_name);
    const courseProgress = await seedVerifiedCourse(query, { ...shape, id, marker }, `course-${key}@example.test`, primaryAttendee.id);
    const knownAges = new Map(attending.map(person => [fullName(person), person.age]));
    const people = attendees.length + shape.families - shape.matchedPrimary + shape.legacy;
    const contactOnly = fullName(otherFamilies[selfAdults.length]);

    fixtures.push({ ...shape, id, marker, flagship, address, representative, people, knownAges,
      courseProgress, legacyMarker, notAttendingMarker, cancelledMarker, contactOnly });
  }
  return fixtures;
}

function xmlPart(filename, member) {
  const xml = execFileSync('unzip', ['-p', filename, member], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  return new JSDOM(xml, { contentType: 'application/xml' });
}

function workbookRows(filename, title) {
  const workbook = xmlPart(filename, 'xl/workbook.xml');
  const worksheet = xmlPart(filename, 'xl/worksheets/sheet1.xml');
  try {
    const names = Array.from(workbook.window.document.getElementsByTagName('sheet'), node => node.getAttribute('name'));
    assert.deepEqual(names, [title], 'the downloaded file is the intended Excel workbook');
    assert.equal(worksheet.window.document.getElementsByTagName('f').length, 0, 'the sheet contains data, not formulas');
    if (title === 'Pre-Registration List') {
      const totals = worksheet.window.document.querySelector('row[r="3"]');
      assert.equal(totals.querySelectorAll('c > v').length, 4, 'the dashboard totals are numeric Excel cells');
    }
    return Array.from(worksheet.window.document.getElementsByTagName('row'), row => Array.from(row.children, cell => ({
      column: cell.getAttribute('r').replace(/\d+$/, ''),
      value: cell.querySelector('is t, v')?.textContent ?? '',
    })).reduce((columns, cell) => ({ ...columns, [cell.column]: cell.value }), {}));
  } finally {
    workbook.window.close();
    worksheet.window.close();
  }
}

async function downloadWorkbook(page, city, title, suffix) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: `Export ${title}`, exact: true }).click(),
  ]);
  assert.equal(download.suggestedFilename(), `${city.slug}-${suffix}.xlsx`);
  assert.equal(await download.failure(), null);
  return workbookRows(await download.path(), title);
}

export async function verifyCityWorkbooks(page, city, foreign) {
  const pre = await downloadWorkbook(page, city, 'Pre-Registration List', 'pre-registration-list');
  const follow = await downloadWorkbook(page, city, 'Follow-Up List', 'follow-up-list');
  const all = JSON.stringify([pre, follow]);
  assert(!all.includes(foreign.marker), 'other city data is absent from both downloaded files');
  assert(!all.includes(city.cancelledMarker), 'a cancelled family is excluded from both lists');
  assert(!JSON.stringify(pre).includes(city.legacyMarker), 'decision-only records are excluded from preregistration');
  assert(!JSON.stringify(pre).includes(city.notAttendingMarker), 'nonattending people are excluded from preregistration');

  const header = pre.findIndex(row => row.A === 'Families' && row.B === 'Adults' && row.C === 'Teens' && row.D === 'Kids');
  assert(header >= 0, 'family, adult, teen and kid dashboard labels exist');
  const familyBlocks = pre.filter(row => ['Adults', 'Primary contact'].includes(row.A) && row.C === 'Teens & kids');
  const individualBlocks = follow.filter(row => row.A === 'Name' && row.C === 'Age');
  assert.equal(familyBlocks.length, city.families);
  assert.equal(individualBlocks.length, city.people);
  const adults = familyBlocks.flatMap(row => row.A === 'Adults' ? row.B.split('\n').filter(name => !name.startsWith('Primary contact: ')) : []);
  const young = familyBlocks.flatMap(row => row.D ? row.D.split('\n') : []);
  assert.equal(new Set([...adults, ...young]).size, city.knownAges.size, 'every known attendee is listed once');
  assert.equal(adults.length, city.adults);
  assert(adults.every(name => city.knownAges.get(name) >= 18));
  const actualAges = city.youth.map(() => 0);
  for (const name of young) {
    const age = city.knownAges.get(name);
    assert(Number.isInteger(age) && age >= 0 && age < 18);
    actualAges[age]++;
  }
  const sum = ages => ages.reduce((total, count) => total + count, 0);
  assert.deepEqual(actualAges, city.youth);
  assert.deepEqual(pre[header + 1], {
    A: String(familyBlocks.length), B: String(adults.length),
    C: String(sum(actualAges.slice(13))), D: String(sum(actualAges.slice(0, 13))),
  });
  const bands = (start, stop) => actualAges.flatMap((count, age) => count && age >= start && age < stop ? [`${age}: ${count}`] : []).join('\n');
  assert.deepEqual(pre[header + 2], { A: 'Teens by age', B: bands(13, 18), C: 'Kids by age', D: bands(0, 13) });
  const family = pre.findIndex(row => row.A === 'Adults' && row.B?.includes(city.flagship.first_name));
  assert(family > header);
  for (const person of city.representative.slice(1)) assert(pre[family].D.includes(`${person.first_name} ${person.last_name}`));
  assert.deepEqual(pre[family + 1], { A: 'Email', B: city.flagship.email, C: 'Phone', D: city.flagship.phone });
  assert.equal(pre[family + 2].A, 'Address');
  assert.equal(pre[family + 2].B, city.address);
  assert.deepEqual(pre[family + 3], { A: 'Waiver signed', B: 'Yes', C: 'Attended', D: 'Yes' });
  assert(pre.some(row => row.A === 'Waiver signed' && row.B === 'No' && row.D === 'No'), 'explicit no-show and unsigned waiver remain false');
  assert(pre.some(row => row.A === 'Waiver signed' && row.D === 'Not Known'), 'missing attendance remains unknown');

  const primary = follow.findIndex(row => row.A === 'Name' && row.B === `${city.flagship.first_name} ${city.flagship.last_name}`);
  assert(primary >= 0);
  assert.deepEqual(follow[primary], {
    A: 'Name', B: `${city.flagship.first_name} ${city.flagship.last_name}`, C: 'Age', D: '42',
    E: 'Email', F: city.flagship.email, G: 'Phone', H: city.flagship.phone,
  });
  assert.equal(follow[primary + 1].A, 'Address');
  assert.equal(follow[primary + 1].B, city.address);
  assert.deepEqual(follow[primary + 2], { A: 'Course progress', B: city.courseProgress });
  assert.deepEqual(follow[primary + 3] ?? {}, {}, 'unavailable follow-up notes stay blank');
  const teen = follow.findIndex(row => row.A === 'Name' && row.B === fullName(city.representative[1]));
  assert(teen >= 0);
  assert.equal(follow[teen].D, '13');
  assert.equal(follow[teen].F ?? '', '', 'parent email is not attributed to the teenager');
  assert.equal(follow[teen].H ?? '', '', 'parent phone is not attributed to the teenager');
  assert.equal(follow[teen + 1].B ?? '', '', 'unavailable personal address stays blank');
  assert.deepEqual(follow[teen + 2] ?? {}, {}, 'unavailable course progress and notes leave the block blank');
  const infant = individualBlocks.find(row => row.B === fullName(city.representative[2]));
  assert.equal(infant?.D, '0', 'age zero is retained as an age');
  const legacy = individualBlocks.filter(row => row.B.startsWith(city.legacyMarker));
  assert.equal(legacy.length, city.legacy);
  assert(legacy.every(row => row.D === '' && row.F.endsWith('@example.test')));
  assert.equal(individualBlocks.filter(row => row.B.startsWith(city.notAttendingMarker)).length, city.notAttending);
  const contactOnly = individualBlocks.find(row => row.B === city.contactOnly);
  assert.equal(contactOnly?.D, '', 'an unattributed primary contact has no invented age');
  const labels = new Set(follow.map(row => row.A).filter(Boolean));
  labels.delete(follow[0].A);
  assert.deepEqual(labels, new Set(['Name', 'Address', 'Course progress']), 'only requested recorded fields appear');
  console.log(`PASS ${city.city} downloads both Excel exports. ${city.families} families, ${adults.length} adults, ${sum(actualAges.slice(13))} teens and ${sum(actualAges.slice(0, 13))} kids reconcile with the workbook. ${city.people} follow-up blocks stay city-scoped.`);
}
