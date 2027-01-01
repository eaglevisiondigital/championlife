import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { handleGuestIntake } from '../../supabase/functions/_shared/guest-intake.mjs';

const db = new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
async function row(sql, params) {
  return (await db.query(sql, params)).rows[0];
}
async function intake(fields) {
  return (await row('select public.record_guest_intake($1) as receipt', [fields])).receipt;
}
const counts = () => row(`select
  (select count(*) from public.organization_people) as people,
  (select count(*) from private.guest_registrations) as registrations,
  (select count(*) from private.guest_delivery_targets) as targets,
  (select count(*) from private.guest_prayer_routes) as prayer_routes`);

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of readdirSync(new URL('supabase/migrations/', root)).sort()) {
    if (file.endsWith('.sql')) await db.exec(read('supabase/migrations/' + file));
  }
  const first = {
    requestId: randomUUID(), visitNumber: 1, firstName: 'Alex', lastName: 'Sample',
    email: 'alex@example.test', phone: '(850) 555-0110', wantsPrayer: true,
    interests: ['Prayer Request'], newReturnTokenHash: 'a'.repeat(64)
  };
  const original = await intake(first);
  const before = await counts();
  await db.exec(read('supabase/release/guest-first-visit-contact-forward-candidate.sql'));
  await db.exec('set role service_role');
  assert.deepEqual(await intake(first), { ...original, replayed: true });
  await assert.rejects(() => intake({ ...first, phone: '850-555-0111' }), { code: '23505' });
  const edits = [
    { firstName: 'ALEX', email: 'ALEX@example.test', phone: '850-555-0111' },
    { phone: '8505550110', email: 'new@example.test' }
  ];
  for (const change of edits) {
    const card = { ...first, ...change, requestId: randomUUID(), newReturnTokenHash: null };
    await assert.rejects(() => intake(card), { code: '42501', message: 'Guest match required' });
  }

  const response = await handleGuestIntake(new Request('https://guest.example.test/card', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://guest.example.test' },
    body: JSON.stringify({ ...first, ...edits[0], requestId: randomUUID() })
  }), {
    url: 'https://db.example.test', key: 'fixture',
    async fetcher(_url, { body }) {
      try {
        return Response.json(await intake(JSON.parse(body).p_payload));
      } catch ({ code, message }) {
        return Response.json({ code, message }, { status: 403 });
      }
    }
  });
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error.code, 'guest_not_matched');
  assert.equal(response.headers.has('set-cookie'), false);
  await db.exec('reset role');
  assert.deepEqual(await counts(), before);
  const saved = await row('select email, phone from public.organization_people where id = $1', [original.personId]);
  assert.deepEqual(saved, { email: first.email, phone: first.phone });

  const repeat = await intake({ ...first, requestId: randomUUID(), newReturnTokenHash: null });
  assert.equal(repeat.personId, original.personId);
  const relative = await intake({ ...first, firstName: 'Sam', email: 'sam@example.test',
    requestId: randomUUID(), newReturnTokenHash: null });
  assert.notEqual(relative.personId, original.personId);
  const returning = await intake({ requestId: randomUUID(), visitNumber: 2,
    returnTokenHash: first.newReturnTokenHash, phone: '8505550111', wantsPrayer: false, interests: [] });
  assert.equal(returning.personId, original.personId);
  assert.equal((await row('select phone from public.organization_people where id = $1', [original.personId])).phone, '8505550111');
  console.log('PASS first-visit contact conflicts, rollback, shared household phone, replay and return edit');
} finally {
  await db.close();
}
