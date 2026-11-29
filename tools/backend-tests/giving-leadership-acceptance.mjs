// Run with node after npm ci in tools/backend-tests. Synthetic local database and DOM only.
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID as uid } from "node:crypto";
import { migrationOrder } from "./migration-order.mjs";
import { f, fixtureSQL, manualPayload } from "./giving-fixture.mjs";
const db = new PGlite(),
  q = (s, p = []) => db.query(s, p);
const owner = () => db.exec("reset role");
const as = async (u = f.admin, role = "authenticated") => {
  await owner();
  await q("select set_config('request.jwt.claim.sub',$1,false)", [u || ""]);
  await db.exec("set role " + role);
};
const api = (a, p = {}, o = f.org) =>
    q("select giving_reports($1,$2,$3)v", [a, o, p]).then((r) => r.rows[0].v),
  core = (a, p = {}) =>
    q("select giving_workspace($1,$2,$3)v", [a, f.org, p]).then(
      (r) => r.rows[0].v,
    );
try {
  await db.exec(
    readFileSync(
      new URL("fixtures/supabase-test-bootstrap.sql", import.meta.url),
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      new URL("../../supabase/bootstrap/automatic-rls.sql", import.meta.url),
      "utf8",
    ),
  );
  for (const m of migrationOrder)
    await db.exec(
      readFileSync(
        new URL("../../supabase/migrations/" + m, import.meta.url),
        "utf8",
      ),
    );
  await db.exec(fixtureSQL);
  const entries = [
    [f.mainFund, "Main", 10000],
    [f.youthFund, "Youth", 5000],
    [f.anFund, "Kids", 3500],
    [f.parent, "Outreach", 2000],
  ];
  for (const [fund, name] of entries)
    await q("update giving_funds set name=$2, parent_id=null where id=$1", [
      fund,
      name,
    ]);
  await q(
    "insert into organization_staff_permissions (organization_id,user_id,permission) values ($1,$2,'finance.reports.export')",
    [f.org, f.reporter],
  );
  await as();
  for (const [fund, , amount] of entries)
    await core(
      "manual",
      manualPayload(uid(), {
        fund_id: fund,
        amount_minor: amount,
        gift_at: "2026-11-20T15:00:00Z",
      }),
    );
  await core(
    "manual",
    manualPayload(uid(), {
      fund_id: f.mainFund,
      amount_minor: 10000,
      gift_at: "2026-10-20T15:00:00Z",
    }),
  );
  await as(f.reporter);
  const asOf = "2026-11-29T17:00:00Z";
  const data = await api("dashboard", { period: "month", as_of: asOf });
  assert.deepEqual(
    Object.fromEntries(
      data.funds.map((fund) => [fund.name, fund.direct_minor]),
    ),
    Object.fromEntries(
      entries.map(([, name, amount]) => [name, String(amount)]),
    ),
  );
  assert.equal(data.summary.net_minor, "20500");
  assert.equal(data.comparisons.month.prior_minor, "10000");
  assert.equal(data.comparisons.month.difference_minor, "10500");
  console.log(
    "PASS database totals/comparison",
    JSON.stringify(data.funds.map((f) => [f.name, f.direct_minor])),
    JSON.stringify(data.comparisons.month),
  );
  const read = (p) =>
    readFileSync(new URL("../../" + p, import.meta.url), "utf8");
  const h = new JSDOM(read("staff-giving-pastor.html"), {
    url: "http://localhost/staff-giving-pastor.html?period=month&report=donor",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const w = h.window,
    d = w.document;
  w.matchMedia = () => ({ matches: false });
  w.setInterval = () => 1;
  w.eval(read("tools/backend-tests/fixtures/giving-browser-fixture.js"));
  w.givingFixture.user.id = f.reporter;
  let tail = Promise.resolve();
  const errors = [];
  w.ChampionLifeAuth.client.rpc = (name, args = {}) => {
    if (name === "staff_workspace_context")
      return Promise.resolve({ data: { organizations: [], grants: [] } });
    const run = tail.then(async () => {
      try {
        const fn = {
          giving_reports: "giving_reports",
          giving_workspace: "giving_workspace",
        }[name];
        if (!fn) return { error: { code: "42501" } };
        const payload = { ...args.p_payload, as_of: asOf };
        return {
          data: (
            await q("select " + fn + "($1,$2,$3)v", [
              args.p_action,
              args.p_organization_id || f.org,
              payload,
            ])
          ).rows[0].v,
        };
      } catch (e) {
        errors.push([args.p_action, e.message]);
        return { error: { code: e.code, message: e.message } };
      }
    });
    tail = run;
    return run;
  };
  let csv;
  w.Blob = class {
    constructor(parts) {
      csv = parts.join("");
    }
  };
  w.URL.createObjectURL = () => "blob:synthetic";
  w.HTMLAnchorElement.prototype.click = function () {};
  for (const file of [
    "outreach-staff-common",
    "staff-workspace",
    "giving-utils",
    "giving-management-utils",
    "giving-reports",
  ])
    w.eval(read("assets/js/" + file + ".js"));
  for (let i = 0; i < 100 && !d.querySelector("#giving-reports-app table"); i++)
    await new Promise((r) => setTimeout(r, 50));
  const app = d.querySelector("#giving-reports-app");
  console.log("RENDERED", app.textContent.slice(0, 3000), errors);
  assert.match(app.textContent, /USD 205\.00/);
  assert.match(
    app.textContent,
    /Month-to-Month.*USD 205\.00Previous USD 100\.00Difference USD 105\.00 · 105(?:\.00)?%/s,
  );
  assert.equal(
    [...d.querySelectorAll("a")].filter((a) =>
      /staff-(giving-(donors?|merchants?|gifts?)|people|admin)|report=(donor|refund)/.test(
        a.getAttribute("href") || "",
      ),
    ).length,
    0,
  );
  const button = [...d.querySelectorAll("button")].find(
    (b) => b.textContent === "Export summary CSV",
  );
  assert.ok(button);
  button.click();
  for (let i = 0; i < 100 && !csv; i++)
    await new Promise((r) => setTimeout(r, 50));
  console.log("CSV", csv);
  const csvRows = csv
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split(",").map((x) => x.replace(/^"|"$/g, "")));
  assert.deepEqual(csvRows[0], [
    "Report",
    "Currency",
    "Period From",
    "Period To (excluded)",
    "Timezone",
    "Fund",
    "Gross (Minor Units)",
    "Net (Minor Units)",
  ]);
  const expectedFundRows = entries
    .map(([, name, amount]) => [name, String(amount), String(amount)])
    .sort();
  for (const row of csvRows.slice(1)) {
    assert.equal(row.length, csvRows[0].length);
    assert.deepEqual(row.slice(0, 2), ["summary", "USD"]);
  }
  assert.deepEqual(
    csvRows.slice(1).map((row) => row.slice(5)).sort(),
    expectedFundRows,
  );
  assert.equal(
    csvRows.slice(1).reduce((sum, row) => sum + Number(row[7]), 0),
    20500,
  );
  console.log("PASS totals-only CSV");
  const {
    rows: [caller],
  } = await q("select current_user as role, auth.uid() as uid");
  assert.deepEqual(caller, { role: "authenticated", uid: f.reporter });
  const role = "Leadership reporter (authenticated)";
  for (const [label, check] of [
    ["donor detail", () => api("report", { report: "donor" })],
    ["refund detail", () => api("report", { report: "refund" })],
    ["refund mutation", () => core("refund_request", {})],
    ["merchant configuration", () => core("merchants")],
    [
      "staff administration",
      () =>
        q("select public.set_staff_access($1,$2,$3,$4,$5,$6)", [
          f.org,
          f.ordinary,
          "synthetic@example.test",
          "Synthetic",
          [],
          1,
        ]),
    ],
  ]) {
    await assert.rejects(check, (error) => {
      assert.equal(error.code, "42501", `${role}: ${label}`);
      console.log(
        "PASS",
        role,
        label,
        "expected and observed 42501",
        error.message,
      );
      return true;
    });
  }
  assert.doesNotMatch(
    csv,
    /Synthetic Donor|Synthetic Household|token|credential/i,
  );
  h.window.close();
} finally {
  await db.close();
}
