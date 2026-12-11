import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

// Disposable database and synthetic Auth claims. No project credentials or hosted endpoints.
const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const query = (sql, values = []) => db.query(sql, values);
const value = async (sql, values) => (await query(sql, values)).rows[0]?.value;
const denied = operation => assert.rejects(operation, { code: '42501' });

async function as(role, user = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

async function createUser(name, { verified = true, anonymous = false } = {}) {
  const user = randomUUID();
  await query(`insert into auth.users (id, email, email_confirmed_at, is_anonymous)
    values ($1, $2, case when $3::boolean then now() end, $4)`,
  [user, `${name}@example.test`, verified, anonymous]);
  return user;
}

async function createTenant({ slug, name, accent, givingPath = null }, admin) {
  const id = await value(`insert into public.organizations (slug, name, kind)
    values ($1, $2, 'church') on conflict (slug) do update set name = excluded.name returning id as value`,
  [slug, name]);
  const watch = { schedule: [{ name: `${name} service`, days: [0], hour: 10, minute: 0 }] };
  await query(`insert into private.tenant_configurations (organization_id, brand_color, giving_label)
    values ($1, $2, $3)`, [id, accent, `${name} Giving`]);
  await query(`insert into private.partner_platform_settings (organization_id, watch, giving_path)
    values ($1, $2, $3) on conflict (organization_id) do update set watch = excluded.watch, giving_path = excluded.giving_path`,
  [id, watch, givingPath]);
  await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
    values ($1, $2, 'Fictional Portal Administrator')`, [id, admin]);
  await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
    select $1, $2, unnest(array['people.read', 'people.create', 'tags.read', 'tags.manage', 'portal.manage', 'staff.manage'])`,
  [id, admin]);

  const area = await value(`select id as value from public.portal_areas
    where organization_id = $1 and area_key = 'partner_platform'`, [id]);
  assert.ok(area, 'tenant provisioning creates a Partner Platform area');
  await as('authenticated', admin);
  const department = await value(`insert into public.organization_departments (organization_id, name)
    values ($1, 'Participant Access') returning id as value`, [id]);
  const tag = await value(`insert into public.organization_tags (organization_id, department_id, name)
    values ($1, $2, 'Partner') returning id as value`, [id, department]);
  const plainTag = await value(`insert into public.organization_tags (organization_id, department_id, name)
    values ($1, $2, 'Newsletter Member') returning id as value`, [id, department]);
  await query('select public.set_portal_tag_rule($1, $2, $3, true, 0)', [id, area, tag]);
  await as('postgres');
  return { id, area, tag, plainTag, slug, name, accent, watch, givingPath };
}

async function createParticipant(tenant, admin, name, user, { linked = true, tag = tenant.tag } = {}) {
  await as('authenticated', admin);
  const person = await value(`insert into public.organization_people (organization_id, first_name, last_name)
    values ($1, $2, 'Fixture') returning id as value`, [tenant.id, name]);
  await query(`insert into public.organization_person_tags (organization_id, person_id, tag_id)
    values ($1, $2, $3)`, [tenant.id, person, tag]);
  await as('postgres');
  if (linked) {
    // Seed even the malformed Auth cases so the admission check has to reject them.
    await query(`insert into public.portal_account_links (organization_id, person_id, user_id, verification_note)
      values ($1, $2, $3, 'Synthetic reviewed account for database test')`, [tenant.id, person, user]);
  }
  return person;
}

const context = () => value('select public.partner_platform_context() as value');
const catalog = organization => value('select public.partner_course_catalog($1) as value', [organization]);
const lesson = (organization, course, actor, number = 1, submission = null) =>
  value('select public.partner_grip_lesson($1, $2, $3, $4, $5) as value', [organization, course, number, actor, submission]);
const book = (organization, id) => value('select public.partner_book($1, $2) as value', [organization, id]);
const shelfBook = (organization, id) => value('select public.partner_shelf_book($1, $2) as value', [organization, id]);
const study = (organization, id, actor, chapter = null, submission = null) =>
  value('select public.partner_study_state($1, $2, $3, $4, $5) as value', [organization, id, chapter, actor, submission]);
const share = (organization, id, chapter, actor, action) =>
  value('select public.partner_study_share($1, $2, $3, $4, $5) as value', [organization, id, chapter, actor, action]);
const reviewBook = (organization, id) => value('select public.partner_book_review($1, $2) as value', [organization, id]);
const reviewStudy = (organization, id, actor, chapter = null, submission = null) =>
  value('select public.partner_study_review_state($1, $2, $3, $4, $5) as value', [organization, id, chapter, actor, submission]);
const reviewShare = (organization, id, chapter, actor, action) =>
  value('select public.partner_study_review_share($1, $2, $3, $4, $5) as value', [organization, id, chapter, actor, action]);

async function verifyOwnContext(user, tenant) {
  await as('authenticated', user);
  assert.deepEqual(await context(), [{
    id: tenant.id, name: tenant.name, slug: tenant.slug, accent: tenant.accent, watch: tenant.watch,
    giving: tenant.givingPath ? { href: tenant.givingPath, label: `${tenant.name} Giving` } : null,
  }]);
  const { rows } = await query("select id from public.portal_areas where area_key = 'partner_platform'");
  assert.deepEqual(rows, [{ id: tenant.area }]);
  await denied(() => query('select * from private.partner_platform_settings'));
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(read(`supabase/migrations/${file}`));

  const admin = await createUser('portal-staff');
  const firstPartner = await createUser('first-partner');
  const secondPartner = await createUser('second-partner');
  const unrelated = await createUser('unrelated');
  const ordinary = await createUser('ordinary');
  const unverified = await createUser('unverified', { verified: false });
  const anonymous = await createUser('anonymous', { anonymous: true });
  const first = await createTenant({
    slug: 'champion-life', name: 'Champion Life Church', accent: '#a91528', givingPath: '/giving-portal.html',
  }, admin);
  const second = await createTenant({ slug: 'harborlight-fellowship', name: 'Harborlight', accent: '#164f55' }, admin);
  const firstPerson = await createParticipant(first, admin, 'First', firstPartner);
  await createParticipant(second, admin, 'Second', secondPartner);
  await createParticipant(second, admin, 'First in another tenant', firstPartner, { tag: second.plainTag });
  await createParticipant(first, admin, 'Unrelated tag', unrelated, { linked: false });
  await createParticipant(first, admin, 'Ordinary', ordinary, { tag: first.plainTag });
  await createParticipant(first, admin, 'Unverified', unverified);
  await createParticipant(second, admin, 'Anonymous', anonymous);

  await assert.rejects(() => query(`insert into public.portal_tag_rules (organization_id, area_id, tag_id, enabled)
    values ($1, $2, $3, true)`, [first.id, first.area, second.tag]), { code: '23503' });
  const grip = await value(`select id::text as value from public.courses
    where slug = 'getting-a-grip-on-the-basics' and organization_id = $1`, [first.id]);
  assert.ok(grip, 'baseline course retains its owning tenant');
  const otherCourse = await value(`insert into public.courses (organization_id,slug,title,total_lessons)
    values ($1,'harborlight-welcome','Harborlight Welcome',1) returning id::text as value`, [second.id]);

  await verifyOwnContext(firstPartner, first);
  await verifyOwnContext(secondPartner, second);
  console.log('PASS both partners receive only their own tenant identity, and raw settings remain private');

  assert.deepEqual((await catalog(second.id)).map(({ id, player }) => ({ id, player })), [{ id: otherCourse, player: null }]);
  assert.deepEqual(await catalog(first.id), []);
  await denied(() => lesson(first.id, grip, secondPartner));
  await denied(() => lesson(second.id, grip, secondPartner));
  await denied(() => lesson(second.id, otherCourse, secondPartner));
  await verifyOwnContext(firstPartner, first);
  assert.deepEqual((await catalog(first.id)).map(({ id, player }) => ({ id, player })), [{ id: grip, player: 'grip' }]);
  assert.deepEqual(await catalog(second.id), []);
  await denied(() => lesson(first.id, grip, secondPartner));
  await denied(() => lesson(first.id, grip, firstPartner, 12));
  assert.deepEqual(await lesson(first.id, grip, firstPartner), { answers: [], progress: null, profile: null });
  const submission = { completed: true, answers: { 1: 'Fixture response' }, profile: { firstName: 'First', lastName: 'Fixture' } };
  assert.deepEqual(await lesson(first.id, grip, firstPartner, 1, submission), { saved: true });
  assert.deepEqual(await lesson(first.id, grip, firstPartner, 1, submission), { saved: true });
  assert.deepEqual(await lesson(first.id, grip, firstPartner), {
    answers: [{ question_number: 1, answer: 'Fixture response' }],
    progress: { status: 'completed' }, profile: { first_name: 'First', last_name: 'Fixture', phone: null },
  });
  assert.equal(await value('select count(*)::int as value from public.course_enrollments where course_id = $1', [grip]), 1);
  console.log('PASS catalogs isolate both tenants and learner records load/save through the existing course tables');

  const bookId = 'fictional-study';
  const shelfId = 'fictional-shelf-book';
  const pendingId = 'fictional-pending-book';
  const setup = () => query('select public.configure_partner_preview_content($1, $2, $3)', [
    second.id, 'getting-a-grip-on-the-basics',
    JSON.stringify([{ id: bookId, study: true }, { id: shelfId, study: false }, { id: pendingId, study: true }])
  ]);
  await denied(setup);
  await as('service_role');
  await setup();
  await setup();
  await as('postgres');
  const workbook = {
    questions: ['Fictional question'], blanks: ['Fictional blank'],
    declaration: 'Fictional declaration', keyPoint: 'Fictional key point', sharePoint: 'declaration'
  };
  const fixtureBook = {
    title: 'Fictional Study',
    chapters: [
      { id: 'first', title: 'First', pages: [{ paragraphs: ['Fictional paragraph'] }, { paragraphs: ['Second page'] }], workbook },
      { id: 'second', title: 'Second', pages: [{ paragraphs: ['Third page'] }], workbook },
      { id: 'review', title: 'Review', pages: [{ approval: 'review', paragraphs: ['Review-only paragraph'] }], workbook }
    ]
  };
  await query(`update private.partner_books set approved_content = $3, approved_at = now()
    where organization_id = $1 and book_id = any($2::text[])`, [second.id, [bookId, shelfId], fixtureBook]);
  await query(`update private.partner_books set study_only = true, approved_content = $3
    where organization_id = $1 and book_id = $2`, [second.id, bookId, { ...fixtureBook, format: 'manuscript' }]);
  await query(`update private.partner_books set approved_content = $3
    where organization_id = $1 and book_id = $2`, [second.id, shelfId, { ...fixtureBook, format: 'unknown' }]);
  const secondLearner = await createUser('second-learner');
  await createParticipant(second, admin, 'Second Learner', secondLearner);
  await query("insert into public.profiles(user_id, first_name) values ($1, 'Unrelated legacy profile')", [secondPartner]);

  await as('authenticated', secondPartner);
  const secondGrip = (await catalog(second.id)).find(course => course.player === 'grip');
  assert.equal(secondGrip.slug, 'harborlight-fellowship-getting-a-grip-on-the-basics');
  assert.notEqual(secondGrip.id, grip);
  assert.deepEqual(await lesson(second.id, secondGrip.id, secondPartner), { answers: [], progress: null, profile: null });
  assert.deepEqual(await lesson(second.id, secondGrip.id, secondPartner, 1, submission), { saved: true });
  assert.equal((await lesson(second.id, secondGrip.id, secondPartner)).profile.first_name, 'First');
  assert.equal(await value('select first_name as value from public.profiles where user_id = $1', [secondPartner]), 'Unrelated legacy profile');
  await denied(() => lesson(second.id, secondGrip.id, secondPartner, 12));
  await denied(() => lesson(second.id, grip, secondPartner));

  const reviewedBook = await book(second.id, bookId);
  assert.equal(reviewedBook.format, 'manuscript');
  assert.equal(reviewedBook.chapters[0].pages[0].paragraphs[0], 'Fictional paragraph');
  assert.deepEqual(reviewedBook.chapters[2].pages, [{ approval: 'pending', paragraphs: [] }]);
  assert.equal(reviewedBook.chapters[2].workbook, null);
  assert.equal((await book(second.id, shelfId)).chapters[0].workbook, null);
  assert.equal(await shelfBook(second.id, bookId), null);
  const approvedShelfBook = await shelfBook(second.id, shelfId);
  assert.deepEqual(approvedShelfBook, await book(second.id, shelfId));
  assert.equal(Object.hasOwn(approvedShelfBook, 'format'), false);
  assert.equal(await shelfBook(second.id, pendingId), null);
  assert.equal(await book(second.id, pendingId), null);
  await denied(() => study(second.id, pendingId, secondPartner));
  await denied(() => study(second.id, shelfId, secondPartner, 'first'));
  await denied(() => share(second.id, bookId, 'review', secondPartner, 'shared'));
  await denied(() => study(second.id, bookId, secondLearner, 'first'));
  await denied(() => query('select * from private.partner_study_workbooks'));

  const position = { chapterId: 'second', page: 0 };
  assert.deepEqual(await study(second.id, shelfId, secondPartner, null, position), { saved: true });
  assert.deepEqual(await study(second.id, bookId, secondPartner, null, position), { saved: true });
  const personal = { answers: { 'question-1': 'Saved answer', 'blank-1': '' }, notes: 'Saved note' };
  assert.deepEqual(await study(second.id, bookId, secondPartner, 'first', personal), { saved: true });
  assert.deepEqual(await study(second.id, bookId, secondPartner, 'first'), { position, ...personal });
  assert.deepEqual(await study(second.id, bookId, secondPartner, 'second'), { position, answers: {}, notes: '' });
  await assert.rejects(() => study(second.id, bookId, secondPartner, null, { ...position, page: 1 }), { code: '22023' });
  await assert.rejects(() => study(second.id, bookId, secondPartner, 'first', { answers: { 'blank-2': 'Invalid' }, notes: '' }), { code: '22023' });
  assert.equal(await share(second.id, bookId, 'first', secondPartner, 'shared'), true);
  assert.equal(await share(second.id, bookId, 'first', secondPartner, 'opened'), true);
  assert.equal(await share(second.id, bookId, 'first', secondPartner, 'opened'), true);

  await as('authenticated', secondLearner);
  assert.equal((await book(second.id, bookId)).format, 'manuscript');
  assert.equal(await shelfBook(second.id, bookId), null);
  assert.deepEqual(await study(second.id, bookId, secondLearner, 'first'), { position: null, answers: {}, notes: '' });
  assert.deepEqual(await lesson(second.id, secondGrip.id, secondLearner), { answers: [], progress: null, profile: null });
  await as('authenticated', firstPartner);
  assert.equal(await book(second.id, bookId), null);
  assert.equal(await shelfBook(second.id, shelfId), null);
  assert.deepEqual(await catalog(second.id), []);
  assert.equal(await value('select id::text as value from public.courses where id = $1', [secondGrip.id]), undefined);
  await denied(() => study(second.id, bookId, firstPartner, 'first'));
  await denied(() => share(second.id, bookId, 'first', firstPartner, 'opened'));
  await as('postgres');
  assert.deepEqual((await query(`select action, event_count::int from private.partner_study_share_counts
    where organization_id = $1 and book_id = $2 order by action`, [second.id, bookId])).rows, [
    { action: 'opened', event_count: 2 }, { action: 'shared', event_count: 1 }
  ]);
  console.log('PASS partner books redact pending text and persist per-reader state, with isolated video records and share counts');

  const reviewApproval = 'Pending David’s approval';
  const reviewFixture = {
    title: 'Fictional private review', approval: reviewApproval,
    chapters: [{ id: 'first', title: 'First', pages: [
      { paragraphs: ['First pending page'] }, { approval: 'approved', paragraphs: ['Second pending page'] }
    ], workbook }]
  };
  const insertReview = (id, content) => query(`insert into private.partner_book_reviews (organization_id, book_id, content)
    values ($1, $2, $3) on conflict (organization_id, book_id) do update set content = excluded.content`, [second.id, id, content]);
  const grantReview = (id, user) => query(`insert into private.partner_book_reviewers (organization_id, book_id, user_id)
    values ($1, $2, $3) on conflict do nothing`, [second.id, id, user]);
  await assert.rejects(() => insertReview(pendingId, { ...reviewFixture, approval: 'Unknown' }), { code: '23514' });
  await insertReview(bookId, reviewFixture);
  await insertReview(pendingId, { ...reviewFixture, approval: 'COMPILED / PENDING David’s approval' });
  await insertReview(shelfId, reviewFixture);
  await grantReview(bookId, secondPartner);
  await grantReview(bookId, secondLearner);
  await grantReview(bookId, firstPartner);
  await grantReview(pendingId, secondPartner);
  await grantReview(shelfId, secondPartner);

  await as('authenticated', secondPartner);
  const review = await reviewBook(second.id, bookId);
  assert.equal(review.review, true);
  assert.equal(review.approval, reviewApproval);
  assert.deepEqual(review.chapters[0].pages, reviewFixture.chapters[0].pages.map(page => ({ ...page, approval: reviewApproval })));
  assert.deepEqual(review.chapters[0].workbook, workbook);
  assert.equal((await reviewBook(second.id, pendingId)).approval, 'COMPILED / PENDING David’s approval');
  assert.equal(await reviewBook(second.id, shelfId), null);
  assert.equal(await book(second.id, pendingId), null);
  assert.deepEqual(await book(second.id, bookId), reviewedBook);
  await denied(() => grantReview(bookId, secondPartner));
  await denied(() => query('select * from private.partner_book_reviews'));
  await denied(() => reviewStudy(second.id, bookId, secondLearner, 'first'));
  await denied(() => reviewShare(second.id, bookId, 'first', secondLearner, 'shared'));
  await denied(() => reviewShare(second.id, bookId, 'unknown', secondPartner, 'shared'));
  await denied(() => reviewShare(second.id, bookId, 'first', secondPartner, 'unknown'));

  const reviewPosition = { chapterId: 'first', page: 1 };
  const reviewAnswers = { answers: { 'question-1': 'Private review answer', 'blank-1': 'Private blank' }, notes: 'Review note' };
  assert.deepEqual(await reviewStudy(second.id, bookId, secondPartner, null, reviewPosition), { saved: true });
  assert.deepEqual(await reviewStudy(second.id, bookId, secondPartner, 'first', reviewAnswers), { saved: true });
  assert.deepEqual(await study(second.id, bookId, secondPartner, 'first'), { position, ...personal });
  assert.deepEqual(await reviewStudy(second.id, bookId, secondPartner, 'first'), { position: reviewPosition, ...reviewAnswers });
  assert.equal(await reviewShare(second.id, bookId, 'first', secondPartner, 'shared'), true);

  await as('authenticated', secondLearner);
  assert.deepEqual(await reviewStudy(second.id, bookId, secondLearner, 'first'), { position: null, answers: {}, notes: '' });
  assert.equal(await reviewShare(second.id, bookId, 'first', secondLearner, 'opened'), true);
  assert.equal(await reviewBook(second.id, pendingId), null);
  await denied(() => reviewStudy(second.id, pendingId, secondLearner));
  await denied(() => reviewShare(second.id, pendingId, 'first', secondLearner, 'opened'));

  await as('authenticated', firstPartner);
  assert.equal(await reviewBook(second.id, bookId), null);
  assert.equal(await reviewBook(first.id, bookId), null);
  await denied(() => reviewStudy(second.id, bookId, firstPartner, 'first'));
  await denied(() => reviewShare(second.id, bookId, 'first', firstPartner, 'opened'));

  await as('postgres');
  assert.deepEqual((await query(`select review_mode, action, event_count::int from private.partner_study_share_counts
    where organization_id = $1 and book_id = $2 order by review_mode, action`, [second.id, bookId])).rows, [
    { review_mode: false, action: 'opened', event_count: 2 }, { review_mode: false, action: 'shared', event_count: 1 },
    { review_mode: true, action: 'opened', event_count: 1 }, { review_mode: true, action: 'shared', event_count: 1 }
  ]);
  await query('delete from private.partner_book_reviewers where organization_id = $1 and book_id = $2 and user_id = $3',
    [second.id, bookId, secondPartner]);
  await as('authenticated', secondPartner);
  assert.equal(await reviewBook(second.id, bookId), null);
  await denied(() => reviewStudy(second.id, bookId, secondPartner, 'first'));
  await denied(() => reviewShare(second.id, bookId, 'first', secondPartner, 'opened'));
  assert.deepEqual(await study(second.id, bookId, secondPartner, 'first'), { position, ...personal });

  await as('authenticated', admin);
  await query('select public.set_portal_tag_rule($1, $2, $3, false, 1)', [second.id, second.area, second.tag]);
  await as('authenticated', secondLearner);
  assert.equal(await reviewBook(second.id, bookId), null);
  await denied(() => reviewStudy(second.id, bookId, secondLearner, 'first'));
  await denied(() => reviewShare(second.id, bookId, 'first', secondLearner, 'opened'));
  await as('authenticated', admin);
  await query('select public.set_portal_tag_rule($1, $2, $3, true, 2)', [second.id, second.area, second.tag]);
  console.log('PASS explicit reviewers see pending pages, with separate per-user state and share counts and immediate revocation');

  for (const user of [admin, ordinary, unrelated, unverified, anonymous]) {
    await as('authenticated', user);
    assert.deepEqual(await context(), []);
    assert.deepEqual(await catalog(first.id), []);
    assert.deepEqual(await catalog(second.id), []);
    await denied(() => lesson(first.id, grip, user));
    assert.equal(await book(second.id, bookId), null);
    await denied(() => study(second.id, bookId, user, 'first'));
  }
  await as('anon');
  await denied(context);
  await denied(() => catalog(first.id));
  await denied(() => lesson(first.id, grip, firstPartner));
  await denied(() => shelfBook(second.id, shelfId));
  await denied(() => reviewBook(second.id, bookId));
  await denied(() => reviewStudy(second.id, bookId, secondLearner));
  await denied(() => reviewShare(second.id, bookId, 'first', secondLearner, 'opened'));
  console.log('PASS portal-management staff, ordinary tagged accounts, unrelated tags, unverified and anonymous identities receive no partner data');

  await as('authenticated', admin);
  await query('select public.set_portal_tag_rule($1, $2, $3, false, 1)', [first.id, first.area, first.tag]);
  await as('authenticated', firstPartner);
  assert.deepEqual(await context(), []);
  assert.deepEqual(await catalog(first.id), []);
  await denied(() => lesson(first.id, grip, firstPartner, 1, submission));
  await verifyOwnContext(secondPartner, second);

  await as('authenticated', admin);
  await query('select public.set_portal_tag_rule($1, $2, $3, true, 2)', [first.id, first.area, first.tag]);
  await verifyOwnContext(firstPartner, first);
  await as('authenticated', admin);
  await query('update public.organization_person_tags set active = false where organization_id = $1 and person_id = $2 and tag_id = $3',
    [first.id, firstPerson, first.tag]);
  await as('authenticated', firstPartner);
  assert.deepEqual(await context(), []);
  assert.deepEqual(await catalog(first.id), []);
  await denied(() => lesson(first.id, grip, firstPartner));
  await verifyOwnContext(secondPartner, second);

  await as('authenticated', admin);
  await query('update public.organization_person_tags set active = true where organization_id = $1 and person_id = $2 and tag_id = $3',
    [first.id, firstPerson, first.tag]);
  await verifyOwnContext(firstPartner, first);
  await as('postgres');
  await query('update public.portal_account_links set active = false where organization_id = $1 and user_id = $2', [first.id, firstPartner]);
  await as('authenticated', firstPartner);
  assert.deepEqual(await context(), []);
  assert.deepEqual(await catalog(first.id), []);
  await denied(() => lesson(first.id, grip, firstPartner));
  console.log('PASS disabling a rule, revoking a tag or revoking an account link removes data on the next request');
} finally {
  await db.close();
}
