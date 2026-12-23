import assert from 'node:assert/strict';
import test from 'node:test';
import { invitation, deliverNext, templateSender } from './sowgo-invitations.mjs';
const inbox = 'inbox@example.test';
const item = {
  id: 'ec0daeea-8ebf-4d09-b870-d673e1779f09', code: 'test_sowgo_event', inbox,
  first: 'Alex <Test>', host: 'TEST Church', address: '500 Hope Street, Test City',
  zone: 'America/Chicago', service: '2099-12-27T16:00:00Z'
};
test('uses the approved HTML envelope with the host time, location and Watch button', () => {
  const message = invitation(item, inbox);
  assert.deepEqual(message.to, [inbox]);
  assert.equal('text' in message, false);
  assert.match(message.html, /<img src="https:\/\/championlifefwb.com\/assets\/images\/sowgo-logo.png"/);
  assert.match(message.html, /Alex &lt;Test&gt;/);
  assert.match(message.html, /next service at TEST Church/);
  assert.match(message.html, /10:00 AM CST/);
  assert.match(message.html, /500 Hope Street, Test City/);
  assert.match(message.html, /6 AM prayer/);
  assert.match(message.html, /href="https:\/\/championlifefwb.com\/watch"/);
  assert.equal(invitation(item, inbox).idempotencyKey, message.idempotencyKey);
});
test('blocks another address, a stale time, missing details and a non-test campaign', () => {
  for (const patch of [{inbox:'other@example.test'}, {service:'2020-01-01'}, {host:''}, {address:''},
    {code:'public'}, {zone:'UTC'}, {host:'Test\nhttps://bad.example'}]) {
    assert.throws(() => invitation({...item,...patch}, inbox));
  }
});
test('an empty queue sends nothing and ambiguous results are held', async () => {
  const calls = [];
  const driver = { allowedInbox: inbox, claim: async () => null,
    send: async () => { calls.push('provider'); return {}; },
    finish: async (id, state) => calls.push(state) };
  assert.equal(await deliverNext(driver), null);
  await assert.rejects(deliverNext({...driver,claim:async () => item}));
  assert.deepEqual(calls,['provider','held']);
});

test('the connector receives only a matching HTML template and its original delivery key', async () => {
  const message = invitation(item, inbox);
  const template = { id:'template-id',from:message.from,subject:message.subject,html:message.html };
  const calls = [];
  const send = async data => calls.push(data);
  for (const patch of [{html:''},{html:'Other template'},{text:'Text fallback'},{subject:'Other subject'}]) {
    await assert.rejects(templateSender({...template,...patch},send)(message));
  }
  await templateSender(template,send)(message);
  assert.deepEqual(calls, [{from:message.from, to:[inbox], template:{id:template.id},
    idempotencyKey:message.idempotencyKey}]);
});
