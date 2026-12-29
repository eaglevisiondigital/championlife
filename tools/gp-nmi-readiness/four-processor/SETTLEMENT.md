# Four-processor TEST reconciliation

The public [route display](https://deploy-preview-237--championlifechurch.netlify.app/staff-test-routing) is a simulation. Its sample order IDs never enter payment evidence. DT must independently confirm the gateway, Test Mode, active processors, Query access, Vault creation and directed reuse. A supervised capture needs separate clearance. Do not issue a financial request from these tools.

## Rehearsal

Use Node 22 or later in `tools/gp-nmi-readiness/four-processor`. Supply the previously reviewed private map of processor IDs and MIDs. Do not store that file or receipt information in Git or CI.

```sh
node verify.mjs "$PRIVATE_MAP"
node settlement.test.mjs "$PRIVATE_MAP"
TEST_POSTGRES_BIN="$(pg_config --bindir)" node claims.test.mjs "$PRIVATE_MAP"
```

The local fixture engine records an empty, exclusively created file for the order before the first simulated token request. Retain the same private scratch directory across all restarts of a rehearsal. The tests dispose of their own synthetic store at the end. Changing computers or replacing this store loses replay protection. A real checkout requires transactionally enforced database claims before dispatch and a recovery path for unknown results.

The PostgreSQL test runs on a disposable local cluster with TCP disabled. It checks competing clients, committed order and leg reservations, interrupted work and conflicting settlement IDs. It uses synthetic routes in CI. The optional private map adds a local comparison against the approved planner. No credential, token, Vault ID, actual payment, delivery or Supabase operation is involved. Never install the fixture SQL on a hosted database.

## Collect the database claim independently

Before tokenization, the server must reserve the checkout and order exactly once and record the SHA-256 of the UTF-8 compact `JSON.stringify` of the validated plan, preserving key order. Save the reservation timestamp in UTC milliseconds. Require one database claim per leg before dispatch. An unknown result holds all subsequent work until independent recovery and review. A fresh order ID cannot renew an already claimed checkout.

After settlement, export the original database claim through a separate read. Save it **outside** the evidence directory. Keep the original database observation with the reviewer. The export has exactly these fields.

| Field | Required value |
|---|---|
| `merchant`, `mode`, `order` | Strings `1370202`, `independent_test` and the original order UUID |
| `claimedAt`, `orderSha256` | Time of reservation and original lowercase digest stored before tokenization |
| `legs` | One object per original leg with `reference`, `transaction` and `posting` from the independently observed reservation, settlement and ledger joins |

A newly calculated digest from the evidence folder cannot substitute for that stored observation. A separate file alone cannot establish provenance. If the database does not have a durable, independently verifiable claim, keep the result on HOLD. The fixture cannot supply this proof.

## Reconcile one future supervised order

Use a private, access-controlled directory. Keep the original reviewed exports separately. Work from a complete, closed interval covering one order on the four USD processors of 1370202. Include all pages. Any other action, even on the same fund, requires investigation. Never filter down to matching IDs first. Do not use this one-order tool for a mixed batch or for 1376550.

Collect the six redacted sources below independently. Field names describe a normalized input contract. The partner portal can use different column labels. Preserve the provider IDs and time values exactly. Never derive transaction rows or amounts from the plan. Do not include a token, Vault ID, API key, account number, payment details, email or donor name.

1. Save the immutable platform plan as `order.json` with merchant, mode, order and legs from the approved planner. Each leg keeps its unique frozen gateway reference and its original code, route, currency and amount. Never generate fresh references to resolve a mismatch.
2. Save the independently observed browser data as `browser.json` with merchant, testMode, order, checkoutCount, tokenizationCount, consent, currency and amount_minor. Count every attempt on that order across restarts. Require one checkout, one tokenization and explicit consent.
3. Save all durable dispatch records as `sales.json`. Each row has merchant, testMode, order, reference, transaction, processor, currency, amount_minor, code, approved, method and initial. The first method is token with null initial. Each later method is vault with initial equal to the first transaction ID. Check the actual Vault reuse in the private provider evidence.
4. Save the independent Query results as `query.json`. Each row has merchant, testMode, reference, transaction, processor, currency, amount_minor and status. Require settled for each transaction.
5. Save the unfiltered postings as `ledger.json`. Each row has merchant, testMode, order, reference, transaction, processor, currency, amount_minor, code, posting and status. Use the immutable posting UUID. Require one posted entry per fund.
6. Save the independent partner report as `partner.csv`. Use the header below. Use unquoted scalar values, TEST, sale, settled, USD, exact decimal amounts with two places, UTC timestamps with milliseconds and the actual batch ID. Order ID is the per-leg gateway reference. If any source field is missing, stop.

```text
merchant_id,test_mode,processor_id,transaction_id,order_id,action_type,status,currency,amount,posted_at,batch_id
```

Record the separately reviewed `review.json` with mode `independent_test`, merchant `1370202`, testMode true, order, complete true, four-digit UTC years, start inclusive and end exclusive, including the claim and all subsequent settlement times, processorRows keyed by the four actual processor IDs and digests keyed by the six filenames. Use SHA-256 of each exact byte sequence. Retain independent source evidence so that a reviewer can check provenance. Use strings for amounts and identifiers, numbers for counts and booleans for flags. Save compact JSON or two-space indentation without duplicate keys.

```sh
node settlement.mjs "$PRIVATE_MAP" "$PRIVATE_CASE" "$PRIVATE_DATABASE_CLAIM"
```

Exit 2 means HOLD. Resolve discrepancies by independent read-back. Never dispatch another sale to repair a missing record. Exit 0 means the normalized records agree offline. It cannot establish merchant permission, bank-level settlement, signed webhook delivery, source authenticity or authorization to make a payment. A reviewer must separately check the original records and the current TEST permissions. The gate for charges and the production switch remain in force.
