import assert from 'node:assert/strict';
import {
  createClassroomPreviewFixture, organization, otherOrganization, campuses, users, sessions, household
} from './classroom-checkin-preview.fixture.mjs';

const fixture = await createClassroomPreviewFixture({ championCampus: true });
const { db, rpc } = fixture;
const family = (p_action, p_payload = {}, profile = 'parent', p_organization = organization) =>
  rpc(profile, 'classroom_checkin_family', { p_organization, p_action, p_payload }, profile ? 'authenticated' : 'anon');
const claim = session_id => family('geofence_prompt', { session_id });
const available = () => family('geofence_sessions');
const denied = { code: '42501' };
try {
  const read = async id => (await db.query(`select geofence_address, latitude::float8, longitude::float8, radius_miles::float8, time_zone
    from private.classroom_campuses where id=$1`, [id])).rows[0];
  const stored = await read(campuses.main);
  assert.deepEqual(stored, {
    geofence_address: '650 Denton Boulevard NW, Fort Walton Beach, FL 32547',
    latitude: 30.439878, longitude: -86.624367, radius_miles: 1, time_zone: 'America/Chicago'
  });
  console.log('PASS Champion Life campus read-back', JSON.stringify(stored));
  assert.deepEqual(await read(campuses.foreign), { geofence_address: null, latitude: 30.4399, longitude: -97.7609,
    radius_miles: 0.5, time_zone: 'UTC' });
  assert.equal((await read(campuses.second)).latitude, 40);
  const { campus } = (await family('context')).sessions[0];
  for (const field of ['latitude', 'longitude', 'radius_miles', 'time_zone']) assert.equal(campus[field], stored[field]);
  console.log('PASS family context uses the corrected pin, preserving other campuses and a different tenant at the old pin');

  await assert.rejects(family('geofence_sessions', {}, null), denied);
  await assert.rejects(family('geofence_sessions', {}, 'ordinary'), denied);
  await assert.rejects(family('geofence_prompt', { session_id: sessions.service }, 'parent', otherOrganization), denied);
  await assert.rejects(family('geofence_prompt', { session_id: sessions.service, household_id: household }), { code: '22023' });
  await assert.rejects(family('geofence_sessions', { latitude: 0 }), { code: '22023' });
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const privileges = (await db.query(`select has_function_privilege($1,'private.classroom_family_actions(text,jsonb,uuid)','EXECUTE') as legacy,
      has_table_privilege($1,'private.classroom_geofence_prompts','SELECT,INSERT,UPDATE,DELETE') as claims`, [role])).rows[0];
    assert.deepEqual(privileges, { legacy: false, claims: false });
  }
  console.log('PASS verified adults only, tenant isolation, no client-supplied households or device coordinates, no legacy bypass');

  await db.query("update private.classroom_sessions set starts_at=now()+interval '5 minutes' where id=$1", [sessions.event]);
  assert.deepEqual(await claim(sessions.event), { prompt: false });
  assert.deepEqual((await available()).map(row => row.session_id), [sessions.service]);
  const at = async offset => (await db.query(`select count(*)::integer as count from private.classroom_sessions s
    cross join lateral private.classroom_nearby_services($1,s.starts_at + make_interval(secs=>$3::int)) eligible
    where s.id=$2 and eligible.session_id=s.id`, [organization, sessions.service, offset])).rows[0].count;
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [users.parent.id]);
  assert.equal(await at(-3601), 0);
  assert.equal(await at(-3600), 1);
  assert.equal(await at(0), 1);
  await db.query("update private.classroom_sessions set ends_at=starts_at+interval '1 hour' where id=$1", [sessions.service]);
  assert.equal(await at(3599), 1);
  assert.equal(await at(3600), 0);
  await db.query("update private.classroom_sessions set starts_at=now()+interval '61 minutes' where id=$1", [sessions.service]);
  assert.deepEqual(await claim(sessions.service), { prompt: false });
  await db.query("update private.classroom_sessions set starts_at=now()+interval '59 minutes' where id=$1", [sessions.service]);
  console.log('PASS arbitrary service schedule, event exclusion, one-hour inclusive opening, exclusive end and server time checks');

  // Adult room eligibility alone must not trigger a claim, even on a direct RPC call.
  await db.query('update private.classroom_rooms set active=false where campus_id=$1', [campuses.main]);
  await db.query(`insert into private.classroom_rooms (organization_id,campus_id,name,min_age) values ($1,$2,'Adults',25)`,
    [organization, campuses.main]);
  assert.deepEqual(await available(), []);
  assert.deepEqual(await claim(sessions.service), { prompt: false });
  await db.query("update private.classroom_rooms set active=true where name='Elementary' and campus_id=$1", [campuses.main]);
  assert.equal((await available()).length, 1);
  await db.query('update private.classroom_rooms set active=false where campus_id=$1', [campuses.main]);
  assert.deepEqual(await claim(sessions.service), { prompt: false });
  await db.query("update private.classroom_rooms set active=true where name='Elementary' and campus_id=$1", [campuses.main]);
  assert.deepEqual(await claim(sessions.service), { prompt: true, household_id: household });
  assert.deepEqual(await claim(sessions.service), { prompt: false });
  await db.query("update private.classroom_sessions set starts_at=now()+interval '20 minutes' where id=$1", [sessions.arrival]);
  assert.equal((await claim(sessions.arrival)).prompt, true);
  assert.equal((await db.query('select * from private.classroom_geofence_prompts')).rows.length, 2);
  console.log('PASS eligible children only, rechecked at claim time, one alert per household per service');
} finally {
  await fixture.close();
}
