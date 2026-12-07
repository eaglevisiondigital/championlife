# GP Giving settlement reconciliation

Use one UTC settlement window for the NMI sandbox export and the GP Giving ledger. The start is inclusive and the end is exclusive. Agree on the four reviewed processor ID, MID and fund ID mappings for Online, Youth, Kids and SowGo Outreach. The NMI processor ID and MID may be different identifiers.

## Collect the two sources after the genuine sandbox run

1. Collect NMI sandbox settlement activity independently of GP Giving for every reviewed processor. Use the authoritative sandbox settlement report or approved Query evidence for settled sales and settled refunds. Record each posted sale's transaction ID and each posted refund's own reference plus the original sale ID. Checkout approvals, authorizations, pending settlement, voids and cumulative refund lookups without individual posting evidence cannot fill a settlement row. Include any unexpected movement belonging to the sandbox run. Set gateway completeness only after all relevant batches, refunds and processors in the window are accounted for.
2. In the isolated staff workspace, open **Giving Rehearsal Reports**. In **Report**, select **Reconciliation CSV**. For each organization reporting year that intersects the UTC window, choose the **Year**, click **Run report**, then click **Download CSV**. Keep every matching settlement and refund for the selected sandbox organization, MIDs and window. Scope using the recorded run and isolated test activity, independently of the gateway result. A platform `occurred_at` is the ledger observation or posting time. If an observation lands across the window boundary, retain the difference for investigation and choose a reviewed window containing both records for a subsequent report.
3. Normalize the two exports into the JSON structure in [reconciliation-fixture.json](../tools/nmi-sandbox-readiness/reconciliation-fixture.json). For a consolidated sale, keep each platform fund allocation as its own movement with its unique ledger ID and the shared gateway transaction ID. Record any additional authorized fund IDs for the MID in its route's `additional_designation_ids`. The report compares the sum of those allocations with the single gateway sale. Use `nmi_sandbox` only with genuine NMI settlement evidence. Keep the raw source references privately with the corresponding run. Submit opaque transaction and giving record IDs, UTC timestamps, and exact amounts. Discard card fields, vault tokens, credentials and donor data.

| Normalized event field | Gateway settlement data | GP Giving Reconciliation CSV |
| --- | --- | --- |
| `event_reference` | Original transaction ID for a sale, own posting reference for a refund | `transaction_reference` for settlement, `refund_reference` for refund |
| `transaction_reference` | Original sale transaction ID for either movement | `transaction_reference` |
| `processor_id` or `mid` | Source `processor_id` | Source `mid` |
| `designation_id` | Resolve from reviewed processor map in report | `fund_id` |
| `record_reference` | Leave out of gateway events | `leg_id` |
| `kind` | Settled sale becomes `sale`, settled refund becomes `refund` | `settlement` becomes `sale`, `refund` stays `refund` |
| `settled_at` | Posting time of the sale or refund | `occurred_at` |
| `currency` | Source currency, required USD | `currency`, required USD |
| `amount_minor` | Convert the posted USD amount to positive cents without rounding | Positive magnitude of `amount_minor`. Confirm sales are positive and refunds are negative in the CSV |

Use strings for amounts, such as `"522"` for $5.22. Use ISO UTC timestamps ending in `Z` with seconds or milliseconds. Both sources must declare the same window. The report uses each source timestamp to select that window and matches the records by MID, movement and provider reference. Both sources must explicitly cover all four configured routes, including any with zero movements.

## Render and review

Run from the repository root. Evidence and reports from the actual run belong in the private sandbox evidence folder outside the checkout.

```sh
node tools/nmi-sandbox-readiness/reconcile.mjs /path/to/private/sandbox/settlement-evidence.json > /path/to/private/sandbox/reconciliation.md
```

The report shows gateway and platform sale, refund and settled principal totals per designation and MID, followed by the numeric and item-level differences. The numeric differences are gateway minus platform. Review the item-level table even when subtotals agree because separate mismatches can cancel out. DT requires a **Zero** differences section from the genuine sandbox run before recommending the switch. Gateway fees, bank deposits and controlled first-live verification use separate evidence.

| Exit code | Meaning |
| --- | --- |
| 0 | All four MIDs and every settlement event match, with settled sale and refund evidence present |
| 1 | Differences or missing settled movements require review |
| 2 | Input or coverage is invalid or incomplete |

The offline harness can emit its four-MID settlement data directly to the renderer. The output identifies the synthetic fixture and shows the settled Youth refund.

```sh
node tools/nmi-sandbox-readiness/check.mjs fixture-settlement | node tools/nmi-sandbox-readiness/reconcile.mjs /dev/stdin
node --test tools/nmi-sandbox-readiness/reconcile.test.mjs
```
