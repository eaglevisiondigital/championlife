import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { JSDOM } from "jsdom";

const read = (name) => readFileSync(new URL("../../" + name, import.meta.url), "utf8");
const project = "http://localhost:54321";
const publishableKey = "synthetic-local-key";
const organizationId = "74000000-0000-4000-8000-000000000001";
const baseScope = {
  timezone: "America/Chicago",
  fund_totals: true,
  giver_history: false,
  household_totals: false,
  statement: false,
  reconciliation_export: false,
  givers: [],
  households: [],
};
const statement = {
  mode: "rehearsal",
  organization: "Synthetic Giving",
  subject: "Giver One",
  year: 2026,
  minor_unit_scale: 2,
  rows: [{ day: "2026-10-10", movement: "settlement", fund_name: "Missions", currency: "USD", amount_minor: "2580" }],
  totals: [{ currency: "USD", net_minor: "2580" }],
};
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

async function page(t, { enabled = true, matched = true, signedIn = true, scope = baseScope, reply = () => statement } = {}) {
  const dom = new JSDOM(read("staff-gp-giving-reports.html"), {
    url: "http://localhost:8888/staff-gp-giving-reports.html?organization=foreign",
    runScripts: "outside-only",
  });
  t.after(() => dom.window.close());
  const w = dom.window;
  const d = w.document;
  let identity = signedIn ? { id: "fixture-staff" } : null;
  let onAuthStateChange;
  let access = scope;
  const calls = [];
  w.setInterval = () => 0;
  w.CHAMPION_LIFE_SUPABASE = { url: project, publishableKey };
  if (enabled) w.CHAMPION_GP_GIVING = {
    project, publishableKey: matched ? publishableKey : "different-key", organizationId,
  };
  w.ChampionLifeAuth = {
    getUser: async () => identity,
    client: {
      auth: { onAuthStateChange: (handler) => { onAuthStateChange = handler; } },
      rpc: async (name, args) => {
        calls.push({ name, ...args });
        if (args.p_action === "scope") return access ? { data: access } : { error: { code: "42501" } };
        return { data: await reply(args) };
      },
    },
  };
  for (const name of ["outreach-staff-common.js", "giving-utils.js", "gp-giving-reports.js"]) {
    w.eval(read("assets/js/" + name));
  }
  await tick();

  return {
    w, d, calls,
    setScope: (value) => { access = value; },
    signOut: () => {
      identity = null;
      onAuthStateChange("SIGNED_OUT", null);
    },
    async submit(action, subject) {
      const report = d.querySelector("select[name=report]");
      report.value = action;
      report.dispatchEvent(new w.Event("change"));
      d.querySelector("input[name=year]").value = "2026";
      if (subject) d.querySelector("select[name=subject]").value = subject;
      d.querySelector("form").requestSubmit();
      await tick();
    },
  };
}

test("no finance request runs when rehearsal configuration is missing or mismatched", async (t) => {
  for (const options of [{ enabled: false }, { matched: false }]) {
    const { d, calls } = await page(t, options);
    assert.equal(calls.length, 0);
    assert.match(d.body.textContent, /rehearsal reports are unavailable/);
  }
});

test("signed-out staff can use the existing sign-in route and return to GP reports", async (t) => {
  const { d, calls } = await page(t, { signedIn: false });
  assert.equal(calls.length, 0);
  const link = new URL(d.querySelector("#gp-report-results a").href);
  assert.equal(link.pathname, "/outreach-login.html");
  assert.equal(link.searchParams.get("next"), "/staff-gp-giving-reports.html");
});

test("report menu omits capabilities absent from scope, with a locally pinned organization", async (t) => {
  const { d, calls } = await page(t);
  const options = Array.from(d.querySelector("select[name=report]").options, (option) => option.value);
  assert.deepEqual(options, ["fund_totals"]);
  assert.equal(calls[0].p_org, organizationId);
  assert.equal(calls[0].name, "gp_giving_reports");
  assert.ok(d.querySelector("input[name=year]").closest("label"));
  assert.equal(d.querySelector("select[name=subject]").closest("label").hidden, true);
});

test("statement uses the selected recipient and prints the rehearsal-labeled statement", async (t) => {
  const scope = { ...baseScope, statement: true, givers: [{ id: "giver-one", name: "Giver One" }] };
  const h = await page(t, { scope });
  let printed = false;
  h.w.print = () => { printed = true; };
  await h.submit("giver_statement", "giver-one");
  assert.deepEqual(h.calls.at(-1), {
    name: "gp_giving_reports",
    p_action: "giver_statement",
    p_org: organizationId,
    p_year: 2026,
    p_subject: "giver-one",
  });
  const panel = h.d.getElementById("gp-report-results");
  assert.match(panel.textContent, /Rehearsal year-end giving statement/);
  assert.match(panel.textContent, /Test transactions only/);
  assert.match(panel.textContent, /USD 25\.80/);
  panel.querySelector("button").click();
  assert.equal(printed, true);
});

test("reconciliation CSV protects external labels and preserves signed numeric minor units", async (t) => {
  const scope = { ...baseScope, reconciliation_export: true };
  const h = await page(t, {
    scope,
    reply: () => ({
      mode: "rehearsal", organization: "Synthetic Giving", year: 2026,
      rows: [{ mode: "rehearsal", day: "2026-10-10", fund_name: "=2+3", mid: "synthetic", currency: "USD", movement: "refund", amount_minor: "-2580" }],
    }),
  });
  let blob;
  let filename;
  h.w.URL.createObjectURL = (data) => { blob = data; return "blob:synthetic"; };
  h.w.URL.revokeObjectURL = () => {};
  h.w.HTMLAnchorElement.prototype.click = function () { filename = this.download; };
  await h.submit("reconciliation_export");
  h.d.querySelector("#gp-report-results button").click();
  const csv = await new Promise((resolve, reject) => {
    const reader = new h.w.FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsText(blob);
  });
  assert.equal(filename, "giving-rehearsal-reconciliation-2026.csv");
  assert.match(csv, /^mode,day,occurred_at,fund_id,fund_name,mid,currency,movement,amount_minor/);
  assert.match(csv, /"'=2\+3","synthetic","USD","refund",-2580,/);
});

test("sign-out clears a printed report and invalidates work still in flight", async (t) => {
  let finish;
  const h = await page(t, { reply: () => new Promise((resolve) => { finish = resolve; }) });
  await h.submit("fund_totals");
  h.signOut();
  finish({ ...statement, rows: [{ name: "Confidential" }] });
  await tick();
  assert.equal(h.d.querySelector("form"), null);
  assert.doesNotMatch(h.d.body.textContent, /Confidential/);
  assert.match(h.d.body.textContent, /Sign in with authorized finance access/);
});

test("a finance revocation clears the open report at the next scope refresh", async (t) => {
  const h = await page(t);
  await h.submit("fund_totals");
  h.setScope(null);
  h.w.dispatchEvent(new h.w.Event("focus"));
  await tick();
  assert.equal(h.d.querySelector("form"), null);
  assert.match(h.d.body.textContent, /current permissions do not include giving rehearsal reports/);
});

test("staff workspace only links to the published rehearsal report with scoped finance access", async (t) => {
  for (const [published, permission, expected] of [
    [true, "finance.reports.read", true],
    [true, "finance.statements.generate", true],
    [true, "finance.read", false],
    [false, "finance.reports.read", false],
  ]) {
    const dom = new JSDOM("<body data-staff-workspace><main></main></body>", {
      url: "http://localhost:8888/staff-people.html",
      runScripts: "outside-only",
    });
    t.after(() => dom.window.close());
    const w = dom.window;
    w.matchMedia = () => ({ matches: false });
    w.setInterval = () => 0;
    w.ChampionLifeAuth = {
      getUser: async () => ({ id: "fixture-staff" }),
      client: {
        auth: { onAuthStateChange() {} },
        rpc: async () => ({
          data: { giving: { organizations: [{ id: organizationId, permissions: [permission] }] } },
        }),
      },
    };
    w.eval(read("assets/js/outreach-staff-common.js"));
    w.eval(read("assets/js/staff-workspace.js").replace("/* GATE0_ROUTES */ []",
      JSON.stringify(published ? ["staff-gp-giving-reports.html"] : [])));
    await tick();
    assert.equal(Boolean(w.document.querySelector('a[href="staff-gp-giving-reports.html"]')), expected);
  }
});
