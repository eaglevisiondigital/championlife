# GP Giving · TEST transaction reconciliation

**Local rehearsal passed. Hosted proof is pending DT’s confirmation of David’s key pass.** The offline comparator reads three private JSON files. The ledger export is a single read-only query for `champion-life-nmi-giving-acceptance` (`rypmibgtfdynbxcrdtvc`), TEST merchant **1376550** and platform gateway `7fd20a07-1839-40fb-a852-3a99dd2cbb1f`.

## Approved TEST routes

The [route file](../../tools/gp-nmi-readiness/owner-routes.template.json) contains four designations. Each has exactly `processor_id` and `proof_reference`. Keep the two TEST processor records separate. No MID, descriptor or settlement account is inferred.

| Designation | TEST processor | Proof reference |
| --- | --- | --- |
| Online, including Online B and C | `ccprocessora` | `DT-20261217-NMI-1376550-8548094` |
| Youth | `ccprocessora` | `DT-20261217-NMI-1376550-8548094` |
| Kids | `ccprocessora` | `DT-20261217-NMI-1376550-8548094` |
| SowGo Outreach | `ccprocessorb` | `DT-20261217-NMI-1376550-8548095` |

Use the one-time `nmi-giving` checkout. Every line gets its own order ID and sale attempt, including the three equal Online gifts. Every successful sale needs its own NMI transaction ID and one matching immutable gift in `public.giving_ledger`. Keep any separate authorization/void exercise outside this four-checkout interval and reconcile that exercise separately. An unexpected authorization or void in this interval blocks a match.

## Rehearsed plan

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

The disposable PGlite test loads the 39 acceptance migrations, held installer, late-webhook guard, local-only bindings fixture and shared-processor migration. It opens only the local simulated window and closes new charges before the independently approved refund. It checks 21 discrepancy cases, 17 invalid inputs, route drift and separate approval. No hosted system or provider receives these transactions.

Run locally from the repository root with locked `tools/backend-tests` dependencies and a new private directory outside the checkout. The optional `--fixtures` argument writes synthetic examples only.

```sh
umask 077
R=tools/gp-nmi-readiness
D=../gp-reconciliation-fixture
node "$R/reconcile.test.mjs" --fixtures "$D"
node "$R/reconcile.mjs" "$D/plan.json" "$D/gateway.json" "$D/ledger.json"
```

## Hosted procedure after DT confirms the owner pass

1. **Freeze the run before charging.** Verify the candidate SHA, preview origin, acceptance project and both processor records. Use Eagle Vision partner access to confirm permanent TEST mode in merchant 1376550 before each transaction. Use synthetic donor identities and NMI-hosted TEST details. Confirm separate finance actors for the Youth adjustment and an approved Kids decline scenario. The amount alone does not force a decline. Hold the affected case if these prerequisites are missing.

   Reserve an otherwise idle UTC interval, start inclusive and end exclusive, covering all postings and settlement including the refund. Keep the run reference, interval, candidate SHA and source evidence private. Review any activity crossing the boundary and re-export both sources together.

2. **Generate the plan and SQL.** Use the exact nonsecret `owner-routes.template.json` from the [owner staging procedure](OWNER-STAGING.md). Exclude every key, card field, donor detail, raw report and webhook payload. Replace the example dates with the agreed interval.

   ```sh
   umask 077
   R=tools/gp-nmi-readiness
   D=../gp-test-run
   START=2026-12-17T00:00:00.000Z
   END=2026-12-21T00:00:00.000Z
   node "$R/reconcile.mjs" --plan "$R/owner-routes.template.json" "$START" "$END" > "$D/plan.json" &&
   node "$R/reconcile.mjs" --sql "$D/plan.json" > "$D/export.sql"
   ```

3. **Execute the agreed matrix once.** Verify tokenization, actual receipt delivery and sending logs, authenticated webhook deliveries and authoritative lookups independently. Close new charges and verify the form is unavailable before the refund. Resolve any ambiguous order by read-only lookup. Never repeat a payment to fill an evidence gap. Execute only the separately approved refund on the original Youth transaction.

4. **Collect NMI evidence independently after the interval closes.** Through Eagle Vision partner access, review all TEST outcomes and settlement batches across both processors, including any unexpected activity. Normalize only the fields below into `gateway.json`. Preserve IDs as strings. Use the actual processor, posting time, NMI order ID and provider transaction references. GP fund IDs and DT proof references belong to the GP side only. Pending captures, unmatched authorizations, voids, unresolved items or incomplete coverage mean HOLD. A cumulative refund amount cannot establish the individual posting.

   | Item | Required representation |
   | --- | --- |
   | Header | `mode` = `nmi_test`, `merchant_id` = `"1376550"`, `test_mode` = true, `start_at` and `end_at` identical to the plan, `complete` = true only after reviewing all activity, `events` = array |
   | Every event | `kind`, `event_id`, `transaction_id`, `order_id`, `processor_id`, `currency` = `USD`, `amount_minor` = positive integer-cent string, `posted_at` = UTC timestamp with three fractional digits and Z |
   | `settled_sale` | `event_id` and `transaction_id` equal the provider sale ID. `order_id` equals the original sale attempt UUID. |
   | `decline` | Use the original order ID and decline time. Preserve any assigned transaction ID in both ID fields. Use JSON null for both only when NMI assigned none. |
   | `settled_refund` | `event_id` is the refund posting ID. `transaction_id` is the original sale ID. Set `order_id` to JSON null. |

5. **Collect GP independently.** Run `export.sql` in the [acceptance SQL editor](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/sql/new) after verifying the project and closed TEST window. Save the single `ledger` JSON object or the full one-row JSON array to `ledger.json`. Zero rows, truncation or an incomplete flag mean HOLD.

6. **Compare privately.** Reuse the shell variables above.

   ```sh
   node "$R/reconcile.mjs" "$D/plan.json" "$D/gateway.json" "$D/ledger.json" > "$D/report.json"
   result=$?
   printf 'Reconciliation exit %s\n' "$result"
   ```

   Exit **0** means the supplied evidence matches. Exit **1** means a discrepancy. Exit **2** means invalid scope, evidence or completeness. Investigate both nonzero results. Row numbers are one-based. Keep the report and supporting evidence private.

The comparator matches each order and refund individually before assigning gateway activity to funds. It checks the frozen route, the approved processor and proof, the original transaction identity, USD cents, approval and outcome, gift and reversal links, and zero posting on decline. The report groups the matched transactions by six funds, four designations and two processors. A match covers the supplied transaction evidence only. Provider authenticity, fees, deposits, delivery and the production decision require separate review.
