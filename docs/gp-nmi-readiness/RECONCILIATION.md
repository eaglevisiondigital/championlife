# GP Giving · TEST transaction reconciliation

**Local rehearsal passed. Hosted proof is pending DT’s confirmation of David’s key pass.** The offline comparator checks a plan, independent gateway events and the platform export. A separately frozen checkout matrix enables USD, CAD and authorization voids. The ledger export is a single read-only query for `champion-life-nmi-giving-acceptance` (`rypmibgtfdynbxcrdtvc`), TEST merchant **1376550** and platform gateway `7fd20a07-1839-40fb-a852-3a99dd2cbb1f`.

## Approved TEST routes

The [route file](../../tools/gp-nmi-readiness/owner-routes.template.json) contains four designations. Each has exactly `processor_id` and `proof_reference`. Keep the two TEST processor records separate. No MID, descriptor or settlement account is inferred.

| Designation | TEST processor | Proof reference |
| --- | --- | --- |
| Online, including Online B and C | `ccprocessora` | `DT-20261217-NMI-1376550-8548094` |
| Youth | `ccprocessora` | `DT-20261217-NMI-1376550-8548094` |
| Kids | `ccprocessora` | `DT-20261217-NMI-1376550-8548094` |
| SowGo Outreach | `ccprocessorb` | `DT-20261217-NMI-1376550-8548095` |

The original four-checkout USD rehearsal uses one-time `nmi-giving` gifts. Every line gets its own order ID and sale attempt, including the three equal Online gifts. Every successful sale needs its own NMI transaction ID and one matching immutable gift in `public.giving_ledger`. The original matrix contains no authorization or void. An unexpected authorization or void in this interval blocks a match.

## Original USD rehearsal

| Checkout | Lines | Sales | Refunds | Voids | Principal |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | Online $7.31 | $7.31 | $0.00 | $0.00 | $7.31 |
| 2 | Online $11.01, Youth $12.02, Kids $13.03, SowGo Outreach $14.04. Reverse Youth alone after settlement and separate approval. | $50.10 | $12.02 | $0.00 | $38.08 |
| 3 | Online $21.04 and SowGo Outreach $23.06 settle. Kids $0.75 declines and posts nothing. | $44.10 | $0.00 | $0.00 | $44.10 |
| 4 | Online, Online B and Online C at $50.00 each | $150.00 | $0.00 | $0.00 | $150.00 |
| **Total** | **11 legs, 10 gifts, one decline** | **$251.51** | **$12.02** | **$0.00** | **$239.49** |

The synthetic gateway and local ledger matched with **$0.00 variance**. The two groupings below describe the same activity. Do not add them together.

| Group | Sales | Refunds | Voids | Principal |
| --- | ---: | ---: | ---: | ---: |
| Online including B and C | $189.36 | $0.00 | $0.00 | $189.36 |
| Youth | $12.02 | $12.02 | $0.00 | $0.00 |
| Kids | $13.03 | $0.00 | $0.00 | $13.03 |
| SowGo Outreach | $37.10 | $0.00 | $0.00 | $37.10 |
| Processor A | $214.41 | $12.02 | $0.00 | $202.39 |
| Processor B | $37.10 | $0.00 | $0.00 | $37.10 |

The disposable PGlite test loads the 39 acceptance migrations, held installer, late-webhook guard, local-only bindings fixture, shared-processor migration and TEST currency patch. It opens only the local simulated window and closes new charges before the independently approved refund. It checks 21 discrepancy cases, 17 invalid inputs, route drift and separate approval. No hosted system or provider receives these transactions.

Run locally from the repository root with locked `tools/backend-tests` dependencies and a new private directory outside the checkout. The optional `--fixtures` argument writes synthetic examples only.

```sh
umask 077
R=tools/gp-nmi-readiness
D=../gp-reconciliation-fixture
node "$R/reconcile.test.mjs" --fixtures "$D"
node "$R/reconcile.mjs" "$D/plan.json" "$D/gateway.json" "$D/ledger.json"
M="$D/mixed"
node "$R/reconcile.mjs" "$M/plan.json" "$M/gateway.json" "$M/ledger.json" "$M/matrix.json"
```

## USD, CAD and void evidence

The mixed PGlite fixture uses equal amounts across currencies on purpose. Each currency has three settled sales, one refund, one decline and one authorization followed by a full void with no ledger posting. The fixture models approvals separately in each currency. The current Finance policy supports one adjustment currency per organization at a time. A hosted adjustment requires the applicable policy and separate approval. No hosted policy change is part of the comparator.

| Synthetic only | Gross sales | Refunds | Voids | Settled principal | Difference |
|---|---:|---:|---:|---:|---:|
| USD | 24.84 | 12.02 | 8.27 | 12.82 | 0.00 |
| CAD | 25.94 | 12.02 | 8.27 | 13.92 | 0.00 |

### Freeze an independent run matrix

Each outer element describes one checkout with a single currency. Each distinct fund gets one line. The approved codes are `online`, `online-b`, `online-c`, `youth`, `kids` and `sowgo-outreach`. Use integer-cent strings. A sale may have a refund up to principal. Declines and voids require `refund_minor="0"`. Use a separate single-line checkout for an authorization void. This illustrative schema does not authorize any transactions.

```json
[
  {"currency":"USD","lines":[{"fund":"online","amount_minor":"731","result":"sale","refund_minor":"0"}]},
  {"currency":"CAD","lines":[{"fund":"kids","amount_minor":"827","result":"void","refund_minor":"0"}]}
]
```

Before a separately authorized TEST run freeze the reviewed `matrix.json`, its digest, run identifier, commit, gateway, route proofs and UTC interval. Include all expected orders, including any failed submission and later approved retry, both currencies and all adjustments. Retain the original independently of the plan and exports. Never generate it by reading back actual outcomes. The default three-file comparison remains pinned to the original USD rehearsal.

### Generate and compare

Use a private directory outside Git. Supply `D`, `START` and `END` for the agreed run. Use ISO UTC timestamps with milliseconds and Z, start inclusive and end exclusive. Include every settlement and adjustment. Re-export both sources for the same scope if the boundary changes. A plan alone never opens checkout.

```sh
umask 077
R=tools/gp-nmi-readiness
node "$R/reconcile.mjs" --plan "$R/owner-routes.template.json" "$START" "$END" "$D/matrix.json" > "$D/plan.json"
node "$R/reconcile.mjs" --sql "$D/plan.json" > "$D/export.sql"
```

1. Keep checkout held. Require the full Step Zero verdict and authorization before any supervised TEST activity. Use Eagle Vision partner access to TEST 1376550 only. No public switch, charge or adjustment is performed by these commands.
2. After an authorized window has closed, require [independent closure verification](OWNER-STAGING.md#verify-staging-or-closure). In the verified acceptance project use the generated read-only SQL, preserving the one-row result or just its `ledger` object as `ledger.json`. Zero rows, disabled recovery, incomplete scope or drift require HOLD. The export checks each session, frozen route, line, result and ledger currency. The underlying route retains its USD default for both presentment currencies.
3. Independently collect both processors’ complete transaction and batch history through the partner portal. Keep IDs as strings. Use `gateway.json` with `mode="nmi_test"`, `merchant_id="1376550"`, `test_mode=true`, the same `start_at` and `end_at`, `complete=true` only after review, and an `events` array. Every event includes exactly `kind`, `event_id`, `transaction_id`, `order_id`, `processor_id`, `currency`, positive `amount_minor` and UTC `posted_at`. Use the approved processor alias. No GP fund IDs, credentials, donor details or raw event bodies belong in the gateway projection.

| Kind | Event and transaction IDs | Order ID |
|---|---|---|
| `settled_sale` | Both equal the settled sale reference | Original sale attempt UUID |
| `decline` | Both equal the assigned reference or both null if none was issued | Original declined attempt UUID |
| `settled_refund` | Refund posting reference and original sale reference respectively | null |
| `authorized` | Both equal the authorization reference | Original authorization attempt UUID |
| `voided` | Recorded void reference and original authorization reference respectively. These may be identical. | null |

A void needs one matched authorization and one approved recorded outcome in time order. The SQL projection uses `refund_reference` for the outcome of either adjustment. A voided single leg can leave its parent session pending because no gift was posted. Only that verified pair with zero ledger postings qualifies. Never substitute a captured sale, cumulative refund balance or unconfirmed authorization.

```sh
node "$R/reconcile.mjs" "$D/plan.json" "$D/gateway.json" "$D/ledger.json" "$D/matrix.json" > "$D/report.json"
```

Exit 0 means all supplied records match. Exit 1 means a discrepancy. Exit 2 means invalid or incomplete evidence. Treat either nonzero result as HOLD. Inspect `by_currency.USD` and `by_currency.CAD` separately. Each contains totals, processors, designations and funds. A single-currency comparison retains the top-level view. There is no combined monetary total for mixed currencies.

Differences are platform minus gateway in cents. Inspect the sales, refunds and voids as separate positive magnitudes and counts. Principal is settled sales less posted refunds. A void is checked against the operations record and never subtracted from principal. Zero net variance alone is insufficient. Resolve missing rows, duplicate references, routing conflicts, and unconfirmed activity before independent Finance review. A match does not verify the origin of the supplied files, bank deposits, fees, schedule execution or receipt delivery.
