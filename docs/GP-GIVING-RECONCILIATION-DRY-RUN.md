# GP Giving readiness reconciliation dry run

**Item 6 — BLOCKED for the current preview data set.** PR #188 at `16a7c518361e72e02c5b4741a532ded04cbb8fd2` includes Giving Rehearsal Reports in an opt-in, non-Netlify local development build with loopback Supabase. The available Netlify preview returned HTTP `200` at the root and `404` at both `/staff-gp-giving-reports.html` and `/assets/js/gp-giving-config.js`. No running isolated GP preview or matched settlement and platform exports for its current data set were available. The current-preview differences are unmeasured. [Draft PR #188](https://github.com/eaglevisiondigital/championlife/pull/188) · [Netlify preview](https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/) · [Report route](https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-gp-giving-reports.html) · [Configuration route](https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/assets/js/gp-giving-config.js)

To clear the block, supply the isolated current GP preview with scoped finance export access and its matching preview settlement evidence, or supply the two independently collected, sanitized exports for the same half-open UTC window. Supply the four reviewed processor-to-MID-to-fund mappings and complete movement coverage, including a settled sale and refund. [Reconciliation procedure](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/docs/GP-GIVING-SANDBOX-RECONCILIATION.md)

## Fresh local synthetic rehearsal

A disposable PGlite database ran the PR migrations, GP checkout ledger and scoped finance RPC. One synthetic checkout produced four settled fund legs using one fake vault enrollment. The Youth leg then received a full refund. The report page ran in JSDOM, called the actual SQL finance RPC and generated a five-row CSV through **Download CSV**. Its normalized rows matched the five independently captured fake processor movements. The production-format renderer exited `0`. This run used newly generated synthetic records in a disposable database and made no provider calls.

SYNTHETIC FIXTURE — format verification only

Run reference `local-preview-synthetic-d121124d-c1f8-403f-b2d4-3b0ec619d5b1`
Settlement window `2026-12-07T00:00:00.000Z` to `2026-12-08T00:00:00.000Z` (end exclusive)

Amounts in USD. Settled principal is sales less refunds. Processor fees and bank deposits require separate statement evidence.

| Designation | MID | Gateway sales | Platform sales | Gateway refunds | Platform refunds | Gateway principal | Platform principal |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Online | synthetic-mid-main | $11.11 | $11.11 | $0.00 | $0.00 | $11.11 | $11.11 |
| Youth | synthetic-mid-youth | $22.22 | $22.22 | $22.22 | $22.22 | $0.00 | $0.00 |
| Kids | synthetic-mid-kids | $33.33 | $33.33 | $0.00 | $0.00 | $33.33 | $33.33 |
| SowGo Outreach | synthetic-mid-outreach | $44.44 | $44.44 | $0.00 | $0.00 | $44.44 | $44.44 |

### Differences

**Zero. All four MIDs and all settlement events match.**

| Designation | MID | Sales difference | Refund difference | Principal difference |
| --- | --- | ---: | ---: | ---: |
| Online | synthetic-mid-main | $0.00 | $0.00 | $0.00 |
| Youth | synthetic-mid-youth | $0.00 | $0.00 | $0.00 |
| Kids | synthetic-mid-kids | $0.00 | $0.00 | $0.00 |
| SowGo Outreach | synthetic-mid-outreach | $0.00 | $0.00 | $0.00 |

## Checked-in fixture rerun

The prescribed fixture-to-renderer pipeline also exited `0`. Its verified net principal totals were Online $39.36, Youth $0.00 after a $12.02 refund, Kids $13.03, and SowGo Outreach $23.06. The reconciliation unit tests passed `7/7` and the finance SQL and reporting interface tests passed `18/18`.

```sh
set -o pipefail
node tools/nmi-sandbox-readiness/check.mjs fixture-settlement | node tools/nmi-sandbox-readiness/reconcile.mjs /dev/stdin
node --test tools/nmi-sandbox-readiness/reconcile.test.mjs
node --test tools/backend-tests/gp-giving-reports.test.mjs tools/backend-tests/gp-giving-reports.dom.mjs
```

## Genuine NMI sandbox run under DT GO

**BLOCKED on item 2.** DT authorized the genuine sandbox run once the gateway block clears. Its reconciliation and transaction IDs are pending. The current-preview check above and the local synthetic rehearsals have their own data scopes. The account follow-ups tracked by the NMI account team do not gate this sandbox run.

Paul's confirmed flow starts with one $0.00 `validate` and `customer_vault=add_customer`. Under David's 12:19 p.m. CST ruling, send one `Sale` per distinct MID using the returned `customer_vault_id`, that MID's total and its `processor_id`. Retain the unique transaction ID for each sale and link it to every matching fund allocation. Capture one held sandbox receipt per gift with the fund name, amount, transaction ID, and exact provider statement descriptor per charged fund. The harness verifies the shared vault, grouped sale, itemized receipt, refund isolation, partial decline, and signed events. Keep the raw vault ID out of the report and retain only matching run-scoped digests computed from independently returned or retrieved evidence. [Sandbox harness](../tools/nmi-sandbox-readiness/README.md)

| Designation | Expected settled sales from the staged cases | Expected settled refunds | Expected principal | Genuine sandbox MID and transaction IDs |
| --- | ---: | ---: | ---: | --- |
| Online | $39.36 across $7.31, $11.01 and $21.04 | $0.00 | $39.36 | Pending item 2 and provider results |
| Youth | $12.02 | $12.02 | $0.00 | Pending item 2 and provider results |
| Kids | $13.03 | $0.00 | $13.03 | Pending item 2 and provider results |
| SowGo Outreach | $23.06 | $0.00 | $23.06 | Pending item 2 and provider results |

The staged partial case also requires a $0.75 Kids decline and matching failed ledger leg. Keep that evidence in the sandbox case report. The original cases expect six settled sales and one settled Youth refund. The added grouping case contributes one $150 sale on Online, which raises expected Online principal to $189.36. Its three $50 fund allocations must remain separate in the platform export under the same transaction ID. Actual figures and IDs must come from the independently complete sources. The grouped synthetic fixture reconciled to zero on all four MIDs.

For David’s requested four-designation proof, capture one checkout sharing one provider-verified vault identity across Online, Youth, Kids, and SowGo Outreach. Record the four amounts and unique transaction IDs, then confirm all four platform legs and all four receipt lines. If this checkout supplements the checked-in cases, account for its movements in the reviewed settlement window. The table above covers the pre-existing fixture plan.

1. Engineering records the dedicated sandbox account, exact candidate SHA, approval and run reference. Resolve each sandbox processor ID, actual MID, and GP fund ID before collecting evidence. Use one reviewed half-open UTC window across all four routes and both sources. Keep a private source manifest tied to the run reference.
2. The sandbox gateway operator collects the sandbox settlement report or equivalent approved Query projection, including each transaction's processor ID, individual posted sale ID, each posted refund's own ID and original transaction ID, posting time, USD amount, and evidence of all relevant batches and processors. The existing Classic Query projection preserves aggregate refund cents and batch gross amounts. Separate settlement evidence is needed for individual refund IDs and exact posting timestamps. The v5 settlement retrieval is a configuration-error stub. [Classic Query projection](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/supabase/functions/_shared/payments/nmi-query.mjs#L5-L15) · [v5 settlement stub](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/supabase/functions/_shared/payments/nmi.mjs#L492-L495)
3. Finance obtains the authorized GP Giving Reconciliation CSV independently for the exact sandbox organization and reporting year or years. Include unmatched rows. Normalize the signed cents, platform observation timestamp, fund ID, MID, provider IDs and giving leg ID. Where event timing puts either side outside the original window, retain the discrepancy and document the reason for any subsequent reviewed window. [Reconciliation procedure](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/docs/GP-GIVING-SANDBOX-RECONCILIATION.md)
4. Engineering verifies the six harness cases, confirms the held receipt and cross-checks their transaction references and run ID with the two independent settlement exports. After both scopes are complete, run the checked-in renderer with `evidence_mode: nmi_sandbox`. File its exit status, actual per-MID totals, and transaction IDs with the exact differences if present. Keep credentials, card data and donor identifiers outside the evidence. Finance reviews any event-level difference regardless of the numerical subtotal.
