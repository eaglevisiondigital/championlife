(() => {
  "use strict";
  const controls = document.getElementById("gp-report-controls");
  const results = document.getElementById("gp-report-results");
  if (!controls || !results) return;

  const config = window.CHAMPION_GP_GIVING;
  const backend = window.CHAMPION_LIFE_SUPABASE;
  const auth = window.ChampionLifeAuth;
  const { el } = window.OutreachUI;
  const utils = window.GivingUtils;
  if (!auth || !config?.organizationId || config.project !== backend?.url ||
      config.publishableKey !== backend?.publishableKey) {
    results.replaceChildren(el("p", "Giving rehearsal reports are unavailable.", { role: "status" }));
    return;
  }

  const reports = [
    ["fund_totals", "Fund totals"],
    ["household_totals", "Household totals"],
    ["giver_history", "Giver history"],
    ["giver_statement", "Giver year-end statement", "statement"],
    ["household_statement", "Household year-end statement", "statement"],
    ["reconciliation_export", "Reconciliation CSV"],
  ];
  const reconciliationColumns = [
    "mode", "day", "occurred_at", "fund_id", "fund_name", "mid", "currency", "movement",
    "amount_minor", "leg_id", "checkout_id", "designation_number", "transaction_reference",
    "refund_reference", "state", "source", "stream_tag",
  ];

  let activeUser;
  let activeScope;
  let scopeRequest = 0;
  let reportRequest = 0;

  async function read(action, year = null, subject = null) {
    const { data, error } = await auth.client.rpc("gp_giving_reports", {
      p_action: action,
      p_org: config.organizationId,
      p_year: year,
      p_subject: subject,
    });
    if (error) throw error;
    return data;
  }

  function clear(message) {
    reportRequest++;
    controls.replaceChildren();
    results.replaceChildren(el("p", message, { role: "status" }));
    activeScope = undefined;
  }

  function labeled(label, input) {
    const wrapper = el("label", label);
    wrapper.append(input);
    return wrapper;
  }

  function showTable(parent, columns, rows) {
    if (!rows.length) {
      parent.append(el("p", "No posted movements in this year."));
      return;
    }
    const wrap = el("div", null, { class: "giving-table-wrap" });
    const table = el("table");
    const head = el("thead");
    const labels = el("tr");
    labels.append(...columns.map((column) => el("th", column, { scope: "col" })));
    head.append(labels);
    const body = el("tbody");
    for (const row of rows) {
      const line = el("tr");
      line.append(...row.map((value) => el("td", value)));
      body.append(line);
    }
    table.append(head, body);
    wrap.append(table);
    parent.append(wrap);
  }

  function downloadCsv(rows, year) {
    const body = rows.map((row) => reconciliationColumns.map((column) =>
      column === "amount_minor"
        ? BigInt(row[column]).toString()
        : utils.csvCell(row[column])
    ).join(","));
    const csv = [reconciliationColumns.join(","), ...body].join("\r\n") + "\r\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = el("a", null, { href: url, download: "giving-rehearsal-reconciliation-" + year + ".csv" });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function showResult(report, data) {
    const [action, title, group] = report;
    const statement = group === "statement";
    const panel = el("section", null, { class: "giving-panel", "aria-labelledby": "gp-report-title" });
    const heading = statement ? "Rehearsal year-end giving statement" : title;
    panel.append(el("h2", heading, { id: "gp-report-title" }));
    panel.append(el("p", [data.organization, data.subject, data.year].filter(Boolean).join(" · ")));
    if (statement) {
      panel.append(el("p", "Test transactions only. For rehearsal use."));
    }
    const money = (row, key) => utils.money(row[key], row.currency, data.minor_unit_scale);

    if (action === "reconciliation_export") {
      panel.append(el("p", data.rows.length + " settlement and refund rows by day, fund, and MID."));
      const download = el("button", "Download CSV", { type: "button" });
      download.onclick = () => downloadCsv(data.rows, data.year);
      panel.append(download);
    } else if (action === "fund_totals" || action === "household_totals") {
      showTable(panel, [action === "fund_totals" ? "Fund" : "Household", "Settled", "Refunded", "Net"],
        data.rows.map((row) => [row.name, money(row, "gross_minor"), money(row, "refund_minor"), money(row, "net_minor")]));
    } else {
      showTable(panel, ["Date", "Fund", "Movement", "Amount"], data.rows.map((row) => [
        row.day, row.fund_name, row.movement === "refund" ? "Refund" : "Settlement", money(row, "amount_minor"),
      ]));
      for (const total of data.totals) {
        panel.append(el("p", "Net total " + money(total, "net_minor")));
      }
      if (statement) {
        const print = el("button", "Print statement", { class: "gp-no-print", type: "button" });
        print.onclick = () => window.print();
        panel.append(print);
      }
    }
    results.replaceChildren(panel);
  }

  function render(scope) {
    const permitted = reports.filter(([action, , group]) => scope[group || action]);
    const form = el("form", null, { class: "giving-panel giving-filters" });
    const report = el("select", null, { name: "report" });
    report.append(...permitted.map(([action, label]) => el("option", label, { value: action })));
    const year = el("input", null, { name: "year", type: "number", min: "1900", max: "9998", required: "" });
    year.value = new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: scope.timezone }).format(new Date());
    const subject = el("select", null, { name: "subject" });
    const subjectField = labeled("Recipient", subject);
    const submit = el("button", "Run report", { type: "submit", class: "giving-gold" });
    form.append(labeled("Report", report), labeled("Year", year), subjectField, submit);
    controls.replaceChildren(form);
    results.replaceChildren();

    const selectSubject = () => {
      const action = report.value;
      const givers = action === "giver_statement" || action === "giver_history";
      const households = action === "household_statement";
      const options = givers ? scope.givers : households ? scope.households : [];
      subjectField.hidden = !givers && !households;
      subject.required = !subjectField.hidden;
      subject.replaceChildren(el("option", options.length ? "Choose a recipient" : "No recipients", { value: "" }));
      subject.append(...options.map(({ id, name }) => el("option", name, { value: id })));
    };

    const invalidate = () => {
      reportRequest++;
      results.replaceChildren();
      submit.disabled = false;
    };
    report.onchange = () => {
      selectSubject();
      invalidate();
    };
    year.oninput = invalidate;
    subject.onchange = invalidate;
    selectSubject();

    form.onsubmit = async (event) => {
      event.preventDefault();
      const request = ++reportRequest;
      const selected = permitted.find(([action]) => action === report.value);
      submit.disabled = true;
      results.replaceChildren(el("p", "Loading report…", { role: "status" }));
      try {
        const data = await read(selected[0], year.valueAsNumber, subject.required ? subject.value : null);
        if (data?.mode !== "rehearsal") throw new Error("Unexpected report mode");
        if (request === reportRequest) showResult(selected, data);
      } catch {
        if (request === reportRequest) {
          results.replaceChildren(el("p", "The report is unavailable with your current access.", { role: "alert" }));
        }
      } finally {
        if (request === reportRequest) submit.disabled = false;
      }
    };
  }

  async function start() {
    const request = ++scopeRequest;
    try {
      const user = await auth.getUser();
      if (request !== scopeRequest) return;
      if (user?.id !== activeUser) {
        activeUser = user?.id;
        clear("Checking finance access…");
      }
      if (!user || user.is_anonymous) {
        clear("Sign in with authorized finance access.");
        results.append(el("a", "Sign in", {
          href: "/outreach-login.html?next=" + encodeURIComponent("/staff-gp-giving-reports.html"),
        }));
        return;
      }
      const scope = await read("scope");
      if (!scope) throw new Error("Reporting scope unavailable");
      if (request === scopeRequest && JSON.stringify(scope) !== JSON.stringify(activeScope)) {
        activeScope = scope;
        render(scope);
      }
    } catch {
      if (request === scopeRequest) clear("Your current permissions do not include giving rehearsal reports.");
    }
  }

  auth.client.auth.onAuthStateChange((_event, session) => {
    if (session?.user?.id !== activeUser) {
      scopeRequest++;
      activeUser = undefined;
      clear("Checking finance access…");
    }
    setTimeout(start, 0);
  });
  window.addEventListener("focus", start);
  window.setInterval(start, 20000);
  start();
})();
