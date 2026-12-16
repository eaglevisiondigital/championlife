# GP Giving • TEST transaction reconciliation

**Local rehearsal passed. Hosted evidence is still pending.** The comparator reads three private JSON files. It has no network client, credentials or payment actions. The SQL export is a single read-only query for `champion-life-nmi-giving-acceptance` (`rypmibgtfdynbxcrdtvc`), TEST merchant **1376550** and platform gateway `7fd20a07-1839-40fb-a852-3a99dd2cbb1f`.

Use the one-time `nmi-giving` checkout with `public.giving_ledger` and one sale per designation. This rehearsal was built against main `5a2bdd4`. The prior readiness commit was unavailable for comparison. The older grouped-sale GP draft uses a different ledger and is incompatible with these checks.

## Rehearsed plan

| Checkout | Designations and expected result | Gross gifts |
| --- | --- | ---: |
| 1 | Online $7.31 | $7.31 |
| 2 | Online $11.01, Youth $12.02, Kids $13.03, SowGo Outreach $14.04. After settlement, reverse only Youth in full under separate approval. | $50.10 |
| 3 | Online $21.04 and SowGo Outreach $23.06 settle. Kids $0.75 declines and posts nothing. | $44.10 |
| 4 | Online, Online B and Online C, $50.00 each on the Online MID. Three distinct sale IDs. | $150.00 |

**Local result** · Four checkouts, 11 legs, 10 gifts, one decline, one refund. The synthetic gateway and the SQL ledger each showed $251.51 in sales, $12.02 refunded and $239.49 in principal. Both sides matched at $189.36 Online, $0.00 Youth, $13.03 Kids and $37.10 SowGo Outreach. Variance was **$0.00**.

The disposable PGlite run loads the 39 acceptance migrations and the exact held installer. It stages mock routes, opens the test window, submits synthetic results through the NMI service RPC, then closes new charges before the independently approved refund. The same read-only export and comparison run after shutdown. Sixteen mismatch cases returned HOLD. Twelve invalid inputs were rejected. The CLI also returned 1 on a one-cent mismatch and 2 on a foreign merchant. No provider, hosted settlement or bank deposit was verified.

From the repository root, with the locked `tools/backend-tests` dependencies installed, use a new private directory outside the checkout for examples. This prints the report and writes three synthetic files only.

```sh
umask 077
R=tools/gp-nmi-readiness
D=../gp-reconciliation-fixture
node "$R/reconcile.test.mjs" --fixtures "$D"
node "$R/reconcile.mjs" "$D/plan.json" "$D/gateway.json" "$D/ledger.json"
```

## Run after the owner pass

1. **Freeze the run before charging.** Verify the candidate SHA, preview origin, dedicated project ref and TEST mode in merchant 1376550. Check the four distinct processor and MID proofs against the staged routes. Use only synthetic donor identities, NMI-hosted TEST details and a reviewed scenario for the Kids decline. The amount alone does not force a decline. Confirm separate synthetic finance access for the Youth request, approval and execution. If this access or the decline scenario is missing, keep the affected case pending.

   Reserve an otherwise idle UTC interval, start inclusive and end exclusive, wide enough for both postings and settlement including the refund. Keep new payments enabled only for the supervised test window. Preserve the run reference, interval, candidate SHA and source evidence privately. A settlement crossing the boundary requires documented review and fresh exports from **both** sources.

2. **Generate the expected plan and SQL.** From the repository root, use a separate private directory for this run. Save the nonsecret route object from parameter 2 of `private.gp_stage_test_merchant` as `routes.json`. Alternatively supply only `processor_id` and `mid_reference` on each of `online`, `youth`, `kids` and `sowgo-outreach`. Never supply the other function arguments, any key, card fields, donor data, a raw report or a webhook payload. Replace the example dates with the agreed interval.

   ```sh
   umask 077
   R=tools/gp-nmi-readiness
   D=../gp-test-run
   START=2026-12-17T00:00:00.000Z
   END=2026-12-21T00:00:00.000Z
   node "$R/reconcile.mjs" --plan "$D/routes.json" "$START" "$END" > "$D/plan.json" &&
   node "$R/reconcile.mjs" --sql "$D/plan.json" > "$D/export.sql"
   ```

3. **Execute the agreed matrix once.** Check held receipts, authenticated webhook deliveries and authoritative transaction lookups independently. Close new charges after the sales and verify the form is unavailable before processing the adjustment. For an ambiguous attempt, stop and resolve its order ID by read-only lookup. Never repeat a payment to fill an evidence gap. Execute the refund only with the approved finance workflow against the original Youth transaction. Preserve recovery access for unresolved items.

4. **Collect NMI independently once the UTC interval has closed.** The TEST merchant operator reviews all transaction outcomes and all settlement batches for the interval, across every processor, including unexpected transactions. Normalize only the fields below into `gateway.json`. Preserve IDs as strings. Verify exact posting times, order IDs, processor-to-MID mappings and individual refund postings from the provider. Keep pending captures, voids, unmatched authorizations, unresolved outcomes or incomplete coverage on HOLD. Never infer settlement from an app response or use a cumulative refund amount as posting evidence.

   | Item | Required representation |
   | --- | --- |
   | Header | `mode` = `nmi_test`, `merchant_id` = `"1376550"`, `test_mode` = true, `start_at` and `end_at` identical to the plan, `complete` = true only after reviewing all activity, `events` = array |
   | Every event | `kind`, `event_id`, `transaction_id`, `order_id`, `processor_id`, `mid`, `currency` = `USD`, `amount_minor` = positive integer-cent string, `posted_at` = UTC timestamp with three fractional digits and Z |
   | `settled_sale` | `event_id` and `transaction_id` both equal the provider sale ID. `order_id` is the NMI order ID, which the checkout set to the sale attempt UUID. |
   | `decline` | Use the original order ID and decline time. Preserve a provider-assigned transaction ID in both ID fields. Use JSON null for both only if no ID was assigned. |
   | `settled_refund` | `event_id` is the refund’s own posting ID. `transaction_id` is the original sale ID. Set `order_id` to JSON null. |

5. **Collect GP independently.** An authorized acceptance operator runs `export.sql` in the [acceptance SQL editor](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/sql/new) after checking the project header. Save the single `ledger` JSON object or the full one-row JSON array to `ledger.json`. Zero rows, truncation or an incomplete flag mean HOLD. No service credential or direct table grant is needed by the comparator.

6. **Compare and retain the result privately.** Reuse the shell variables above.

   ```sh
   node "$R/reconcile.mjs" "$D/plan.json" "$D/gateway.json" "$D/ledger.json" > "$D/report.json"
   result=$?
   printf 'Reconciliation exit %s\n' "$result"
   ```

   **0** means every supplied event, allocation, checkout and per-MID principal matched. **1** means a discrepancy. **2** means wrong scope, invalid evidence or an incomplete input. Both nonzero results require investigation. Report row numbers are one-based in the input arrays. File the outcome with the private run record. Never print processor IDs, transaction references, donor information or credential values in a public report.

The comparator checks the NMI order against the original platform sale attempt, transaction identity, route, exact currency and cents, authoritative outcome and one immutable gift per successful designation. It checks no posting on decline, negative refund entries against their original gift, and each approved refund outcome against its own NMI posting and original sale. Per-MID subtotals and the planned checkout groups catch offsetting errors and omissions. A matched principal report leaves processor fees, deposits, provider evidence authenticity and any eventual production decision to separate reviews.
