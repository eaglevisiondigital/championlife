import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

// The same verified learner can have two independent reviewed tenant links.
// Each staff projection must still return only the course owned by its tenant.
export async function verifyTenantLegacyLearning({
  query, as, championOrg, tenantOrg, championAdmin, tenantAdmin,
}) {
  const sharedLearner = randomUUID();
  const sharedEmail = `${sharedLearner}@example.test`;
  const unscopedLearner = randomUUID();
  const unscopedEmail = `${unscopedLearner}@example.test`;
  const firstName = 'Fictional Shared Learner';
  const lastName = randomUUID();
  const tenantCourseTitle = 'Harborlight Fictional Learning';
  const first = async (sql, values) => (await query(sql, values)).rows[0];
  const people = (org, action, payload) =>
    first('select public.people_workspace($1,$2,$3) result', [org, action, payload])
      .then(({ result }) => result);
  const memberIntake = (org, action) =>
    first("select public.member_household_intake($1,$2,'{}') result", [org, action])
      .then(({ result }) => result);
  const addPerson = (organization, firstName, lastName) =>
    first(`insert into public.organization_people (organization_id,first_name,last_name)
      values ($1,$2,$3) returning id`, [organization, firstName, lastName]);
  const linkAccount = (organization, person, email) =>
    first(`select public.set_portal_account_link($1,$2,$3,true,'Fictional reviewed link',0) result`,
      [organization, person, email]).then(({ result }) => result);

  await as(tenantAdmin);
  await assert.rejects(() => memberIntake(null, 'self_context'), { code: '42501' });
  await assert.rejects(() => memberIntake(championOrg, 'self_save'), { code: '42501' });
  await as(championAdmin);
  await assert.rejects(() => memberIntake(tenantOrg, 'self_context'), { code: '42501' });
  console.log('PASS member intake requires independent target access for managed identities');

  await as(null, 'postgres');
  await query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now()),($3,$4,now())',
    [sharedLearner, sharedEmail, unscopedLearner, unscopedEmail]);
  const championAdminEmail = (await first('select email from auth.users where id=$1', [championAdmin])).email;
  const tenantAdminEmail = (await first('select email from auth.users where id=$1', [tenantAdmin])).email;
  const championCourse = await first(
    "select id,title from public.courses where slug = 'getting-a-grip-on-the-basics'");
  const tenantCourse = await first(
    `insert into public.courses (slug,title,organization_id,total_lessons)
     values ('fictional-harborlight-learning',$1,$2,1) returning id,title`,
    [tenantCourseTitle, tenantOrg]);

  const scopes = [
    { organization: championOrg, admin: championAdmin, course: championCourse, foreignEmail: tenantAdminEmail },
    { organization: tenantOrg, admin: tenantAdmin, course: tenantCourse, foreignEmail: championAdminEmail },
  ];
  for (const scope of scopes) {
    await as(null, 'postgres');
    await query(`insert into public.organization_staff_permissions (organization_id,user_id,permission)
      values ($1,$2,'discipleship.read'),($1,$2,'portal.manage') on conflict do nothing`,
      [scope.organization, scope.admin]);
    await query(`insert into public.organization_affiliations (organization_id,user_id,affiliation)
      values ($1,$2,'participant')`, [scope.organization, sharedLearner]);
  }
  for (const scope of scopes) {
    await as(scope.admin);
    scope.person = (await addPerson(scope.organization, firstName, lastName)).id;
    const denied = (await addPerson(scope.organization, 'Fictional', 'Pending Link')).id;
    const unavailable = { code: '22023', message: 'Exactly one verified account is required' };
    await assert.rejects(() => linkAccount(scope.organization, denied, scope.foreignEmail), unavailable);
    await assert.rejects(() => linkAccount(scope.organization, denied, 'missing@example.test'), unavailable);
    await assert.rejects(() => query(
      `select public.set_staff_access($1,null,$2,'Fictional Pending',array['people.read'],0)`,
      [scope.organization, scope.foreignEmail]), { code: '42501' });
    assert.equal((await linkAccount(scope.organization, scope.person, sharedEmail)).active, true);
  }
  await as(championAdmin);
  const ordinaryContact = await addPerson(championOrg, 'Fictional', 'Ordinary Link');
  assert.equal((await linkAccount(championOrg, ordinaryContact.id, unscopedEmail)).active, true);
  console.log('PASS portal linking and compatibility staff grants require target-tenant authority');

  await as(sharedLearner);
  const courseTitles = () => query(
    'select title from public.courses where id in ($1,$2) order by title',
    [championCourse.id, tenantCourse.id]);
  assert.deepEqual((await courseTitles()).rows,
    [championCourse, tenantCourse].map(({ title }) => ({ title })));
  assert.equal((await memberIntake(championOrg, 'self_context')).organization_id, championOrg);
  await query('insert into public.course_enrollments (user_id,course_id) values ($1,$2)',
    [sharedLearner, championCourse.id]);

  await as(tenantAdmin);
  assert.deepEqual((await people(tenantOrg, 'detail', { person_id: scopes[1].person })).discipleship, []);
  assert.deepEqual(await people(tenantOrg, 'list', { search: lastName, course: 'enrolled' }), []);
  await as(championAdmin);
  assert.deepEqual((await people(championOrg, 'detail', { person_id: scopes[0].person }))
    .discipleship.map(course => course.title), [championCourse.title]);

  await as(sharedLearner);
  await query('insert into public.course_enrollments (user_id,course_id) values ($1,$2)',
    [sharedLearner, tenantCourse.id]);

  for (const { organization, admin, person, course } of scopes) {
    await as(admin);
    assert.deepEqual((await courseTitles()).rows,
      [{ title: course.title }]);
    assert.deepEqual((await people(organization, 'detail', { person_id: person }))
      .discipleship.map(item => item.title), [course.title]);
    assert.deepEqual((await people(organization, 'list', { search: lastName, course: 'enrolled' }))
      .map(item => item.id), [person]);
  }

  await as(null, 'postgres');
  console.log('PASS dual-tenant learner course catalog, enrollment list and People detail stay scoped');
}
