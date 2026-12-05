import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const source = readFileSync(new URL('../../assets/js/family-workspace.js', import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

async function setup({ eligible = false, path = 'my-discipleship.html', anonymous = false } = {}) {
  const dom = new JSDOM('<nav data-family-workspace hidden></nav>', {
    url: `https://preview.example/${path}`, runScripts: 'outside-only'
  });
  const { window } = dom;
  let onChange;
  let session = { user: { id: 'member', is_anonymous: anonymous } };
  let check = async () => ({ data: eligible });
  let rpcCalls = 0;
  window.ChampionLifeAuth = {
    getSession: async () => session,
    client: {
      auth: { onAuthStateChange(fn) { onChange = fn; } },
      async rpc(name, args) {
        assert.equal(name, 'family_hub_access');
        assert.equal(args.p_organization, 'champion-life');
        rpcCalls += 1;
        return check();
      }
    }
  };
  window.eval(source);
  await tick();
  return {
    nav: window.document.querySelector('nav'),
    get rpcCalls() { return rpcCalls; },
    setCheck(fn) { check = fn; },
    change(event, newSession) { session = newSession; onChange(event); },
    close: () => window.close()
  };
}

const individual = await setup();
assert.equal(individual.rpcCalls, 1);
assert(individual.nav.hidden);
assert.equal(individual.nav.children.length, 0);
individual.close();

const guest = await setup({ eligible: true, anonymous: true });
assert.equal(guest.rpcCalls, 0);
assert(guest.nav.hidden);
guest.close();

for (const [path, label] of [['my-discipleship.html', 'Individual account'], ['family-hub.html', 'Family Hub']]) {
  const family = await setup({ eligible: true, path });
  assert(!family.nav.hidden);
  assert.equal(family.nav.querySelector('[aria-current="page"]').textContent, label);
  assert.deepEqual(Array.from(family.nav.querySelectorAll('a'), a => a.pathname), ['/my-discipleship.html', '/family-hub.html']);
  let resolveCheck;
  family.setCheck(() => new Promise(resolve => { resolveCheck = resolve; }));
  family.change('TOKEN_REFRESHED', { user: { id: 'member' } });
  await tick();
  family.change('SIGNED_OUT', null);
  resolveCheck({ data: true });
  await tick();
  assert(family.nav.hidden);
  assert.equal(family.nav.children.length, 0);
  family.close();
}
console.log('Family workspace switcher checks passed');
