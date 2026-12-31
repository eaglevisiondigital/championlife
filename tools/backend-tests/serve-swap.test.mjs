import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openServeFixture } from './serve-teams.fixture.mjs';

test('verified members exchange shifts', async t => {
  const { db, org, otherOrg, members, positions, teams, plans, as, scalar, serving, query } = await openServeFixture();
  t.after(() => db.close());
  const { admin, worshipLeader: a, secondMember: b, usherMember: c } = members;
  const swap = (actor, action, payload = {}, tenant = org) => as(actor.user, 'authenticated', () =>
    scalar('select public.serve_swap($1,$2) as result', [tenant, { action, ...payload }]));
  const assign = async (person, index) => (await serving(admin, 'assign', {
    position_id: positions.vocals, plan_id: plans[index].id, person_id: person.person, confirmed: true
  })).id;
  const assignment_id = await assign(a, 0);
  await assign(b, 1);
  const roster = () => query("select person_id,plan_id from private.serve_assignments where state='confirmed' order by plan_id");
  await t.test('only an owner can offer or cancel and only qualified members see coverage', async () => {
    await assert.rejects(swap(b, 'offer', { assignment_id }), { code: '42501' });
    await assert.rejects(swap(a, 'list', {}, otherOrg), { code: '42501' });
    const offer = await swap(a, 'offer', { assignment_id });
    assert.deepEqual(await swap(b, 'list'), []);
    await serving(admin, 'set_requirement', { team_id: teams.worship, person_id: b.person, requirement_met: true });
    const [visible] = await swap(b, 'list');
    assert.equal(visible.id, offer.id);
    assert.equal(visible.own_assignment, null);
    assert.deepEqual(await swap(c, 'list'), []);
    await assert.rejects(swap(b, 'cancel', offer), { code: '42501' });
    await swap(a, 'cancel', offer);
    await assert.rejects(swap(b, 'accept', offer), { code: '42501' });
  });
  await t.test('conflicts roll back both legs and notices, then mutual consent exchanges dates', async () => {
    const offer = await swap(a, 'offer', { assignment_id, wanted_date: plans[1].plan_date });
    const before = await roster();
    const block = await serving(a, 'add_blockout', { start_date: plans[1].plan_date });
    await assert.rejects(swap(b, 'accept', offer), { code: '23514' });
    assert.deepEqual(await roster(), before);
    assert.deepEqual(await query("select id from private.serve_notices where kind='swap'"), []);
    await serving(a, 'remove_blockout', block);
    await swap(b, 'accept', offer);
    assert.deepEqual(await roster(), before.map(x => ({ ...x, person_id: x.person_id === a.person ? b.person : a.person })));
    await assert.rejects(swap(b, 'accept', offer), { code: '42501' });
    assert.equal((await query("select id from private.serve_notices where kind='swap'")).length, 2);
  });
  await t.test('one-way coverage rechecks membership and preserves headcount', async () => {
    const offer = await swap(a, 'offer', { assignment_id: await assign(a, 2) });
    await assert.rejects(swap(c, 'accept', offer), { code: '42501' });
    const membership = active => serving(admin, 'set_membership', { position_id: positions.vocals, person_id: b.person, active });
    await membership(false);
    await assert.rejects(swap(b, 'accept', offer), { code: '42501' });
    await membership(true);
    await swap(b, 'accept', offer);
    assert.equal((await roster()).length, 3);
    assert.equal((await roster()).find(x => x.plan_id === plans[2].id).person_id, b.person);
  });
});
