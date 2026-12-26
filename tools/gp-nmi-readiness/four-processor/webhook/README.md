# 1370202 Test Mode webhook receiver

This is an offline candidate on draft PR 237. No listener, route registration, public bundle, credentials or automatic migration is included. The existing 1376550 receiver and checkout window are separate. Do not register this path in a portal.

## Request contract

`createWebhook({project, enabled, routing, readSecret, query})` returns a Fetch request handler. It requires the exact acceptance project origin from `../plan.mjs`, explicit receiver enablement and the independently pinned private map. Its proposed path is `/functions/v1/gp-test-1370202-webhook`, POST without query parameters. The associated signing secret name is **proposed** as `GP_GIVING_1370202_TEST_MODE_WEBHOOK_SIGNING_KEY`. Read only that merchant's dedicated TEST webhook signing key. Neither API key nor the 1376550 webhook secret can substitute. A trusted ingress must preserve original URL and bytes, prohibit request logging and enforce request timeouts. Do not trust forwarded headers for routing.

The gateway signature is `Webhook-Signature: t=<nonce>,s=<hex HMAC-SHA256>` over the nonce, a period and the original UTF-8 body. The existing gateway verifier supplies this operation. The nonce is opaque. Replay protection relies on durable unique records. Require JSON, a single uncompressed body of at most 262144 bytes and no duplicate field names. No signature header, raw body, email, payment data or signing key is retained.

Only `transaction.sale.success`, `transaction.refund.success` and `transaction.void.success` are in scope. The signed object must have an event ID and event_body with merchant.id 1370202, features.is_test_mode true, transaction_id and a pinned processor_id. The receiver checks optional amount, currency, routing and leg reference echoes against the committed leg. An order_id must identify the per-leg reference. Optional parent_transaction_id and original_transaction_id must agree. Same-ID voids and separately identified full adjustments are covered. A different adjustment ID with no verifiable parent stays unmatched. Partial adjustments, subscriptions and other event types remain outside this profile. Verify actual signed event shapes, adjustment amount conventions, headers and redelivery policy before hosting. Test Mode in a signed delivery does not authorize outbound activity.

## Persistence and review

The injected query function must run the one parameterized statement against the isolated private TEST database and return the result rows only after commit. A storage error yields 503. Invalid deliveries receive 400, a conflict 409, other paths 404 and unsupported methods 405. A 200 acknowledges a durable observation only. Repeated IDs with changed bytes fail. Repeated actions with a new ID and identical safe projection retain their delivery ID without creating a second action. The two unique constraints enforce the boundary across restarts.

The new `inbox.sql` is a **separate review candidate** requiring both the checkout store and authority objects. It defines two restricted tables, two private views and one function, with no grants. It changes none of the checkout objects. Only a separately approved dedicated receiver role could receive schema usage and EXECUTE on `gp_split_test.receive_webhook(text,text,text,text,jsonb)`. No direct table, role-management, checkout, recovery or finance privileges. The review identity must be separate. Confirm default privileges and API isolation before use.

The internal reviewer reads `gp_split_test.webhook_evidence`. Early arrivals stay unmatched until there is a recorded transaction on a committed dispatch. Never match by amount alone. Conflicting references require investigation. A linked sale without a posting shows query_required. The receiver never calls Query or submits a payment. Only independent checkout or recovery evidence can create an existing-store posting. posting_matched describes that join. It does not establish a bank deposit, external ledger reconciliation or receipt delivery. Refund and void observations hold the affected sale for adjustment_review regardless of arrival order. They do not issue adjustments or edit ledger records. Preserve any outstanding unmatched or conflicting deliveries for review.

## Mandatory installation order for a disposable offline database

1. Keep all traffic and workers off. Use a fresh, isolated database with no `gp_split_test` schema. Exclude concurrent DDL for the entire procedure. Record the target and owner, grants, memberships, default privileges and initial catalog.
2. Commit Phase A from [store.sql](../checkout/store.sql). Reconnect and verify nine empty tables, nine functions and two invoker views.
3. Commit Phase B from [authority.sql](../checkout/authority.sql). **Stop before C until a fresh owner read verifies all of AB.** Compare the archived definitions, object IDs, owner and access. Require 13 empty tables with row security, 13 functions with the reviewed signatures, two invoker views, both enabled immutability triggers, ten foreign keys, no policies or service grants, and no receiver objects. Treat an unverified count as a refusal.
4. Use [inbox.sql](inbox.sql) as one complete Phase C transaction. Its first block takes exclusive locks on all 13 tables without waiting, checks access and the reviewed definitions, and checks each table for rows with filtering disallowed. The guard runs before any receiver DDL. On `P0AB1` or any other error, roll back the attempt, reconnect and verify the prior inventory, grants and data. Stop for review. Never resume below the guard or remove evidence to make a check pass.
5. After a successful commit, reconnect and compare all AB definitions and access. Require exactly the five new receiver objects, 15 empty tables, 14 functions, four invoker views, two application triggers and eleven foreign keys. The guard adds no persistent object.

The eight catalog fingerprints in `inbox.sql` are taken from a clean install of the reviewed A and B files. They cover relations, columns, functions, views, triggers, constraints, indexes and dependencies. To review a changed baseline, use a new disposable database built from the reviewed sources. Run the `relations` through `observed` CTEs with the guard's search path and `to_regnamespace('gp_split_test')` for `v_schema`, ending in `select * from observed order by category`. Compare the underlying catalog entries and source diff before approving any new fingerprints. Never derive the expected values from a target that failed the check. Local OIDs and the owner's name are verified separately. A PostgreSQL change that alters rendered definitions requires review.

## Receiver rollback

If enabled in a future authorized environment, stop ingress before isolating its role. Preserve any records, role or object drift and unresolved deliveries for investigation. Only for a separately approved, verified empty and unchanged installation, reverse the receiver function, webhook_evidence, webhook_matches, webhook_deliveries and webhook_actions in that order with RESTRICT before reverting its checkout dependencies. Verify the exact AB baseline before continuing. Do not run the older empty checkout rollback over this candidate.

## Offline tests

Run from this directory with Node 22+ and the existing backend test dependencies. Supply only the private noncredential route map already used by checkout tests. No payment or signature credentials are needed.

```sh
node install.test.mjs
node envelope.test.mjs
node receiver.test.mjs "$PRIVATE_MAP"
```

The receiver tests construct signed requests with random synthetic material and use PGlite in memory. The recovery case calls a local response fixture. Those overlapping deliveries share a serialized connection.

### Concurrent delivery on disposable PostgreSQL

Set `TEST_POSTGRES_BIN` to a local PostgreSQL 17 binary directory. Run the
following command with no ambient PostgreSQL settings.

```sh
node delivery.pg.test.mjs "$PRIVATE_MAP"
```

The test creates a private Unix socket and a disposable cluster. It generates
the signing material in memory and passes each request directly to the local
handler. Two restricted connections can only call the receiver function.
A separate observer verifies that the second connection waits for the first,
checks the committed rows and confirms that a restart preserves them.

Each of the four processors receives synthetic USD and CAD sale, refund and
void notifications. The fixture deliberately has no checkout. A valid event
produces one unmatched observation. Identical copies and new signatures
preserve the original delivery. Another event ID with the same action adds
one audit row. A conflict must roll back. Unsigned and invalid signatures
must fail before the storage callback. The other 13 tables stay empty.

No gateway delivery, merchant subscription, hosted signing configuration,
settlement or ledger posting can be verified by this local test.

### Late signed notifications after adjustments

From this directory, use the same offline dependencies and synthetic map.

```sh
node late.pg.test.mjs "$PRIVATE_MAP"
node ../../late-signed.test.mjs
```

Both tests generate signing material in memory. Neither needs merchant keys,
a gateway, a checkout session from a donor, or an email service.

* For 1370202, the disposable PostgreSQL test follows a refund or void
  observation with a sale and the opposite adjustment. The inbox must keep
  adjustment review in place. Replays after restart add no effects. A second
  event ID for an existing action adds only a delivery record. This schema
  has no final reversal or receipt writer.
* For TEST 1376550, PGlite starts with refunded and voided histories in
  USD and CAD on both card processors. The assembled handler uses local RPC
  calls. Provider lookups are replaced with explicit synthetic completions.
  A distinct ID may open another lookup. The same ID must never open two.
  The test compares the original ledger rows, terminal states, receipt
  versions and held outbox snapshots throughout. No receipt is sent.

These tests leave genuine delivery, merchant subscription settings,
settlement and inbox receipt verification outside the offline proof.

### Simultaneous delivery

Use the same offline environment. Both commands below need TEST_POSTGRES_BIN
and start a disposable PostgreSQL server listening only on a private socket.

```sh
node late.pg.test.mjs "$PRIVATE_MAP"
node ../../late-signed.test.mjs --concurrent
```

Two handlers process the same event ID. Half the pairs reuse the original
request and half sign the same body with a fresh nonce. A third connection
checks pg_blocking_pids and confirms the uncommitted effect is still hidden.
It checks the committed result, restarts PostgreSQL and checks every replay.

For 1376550 the expected effect is one event with one verification lookup
linked by its digest. The lookup completion is synthetic. For 1370202 the
effect is one linked action in adjustment review. A distinct event ID can
create an audit row on 1370202 or a separate lookup on 1376550. Neither path
may change financial records on these fixtures.

### First delivery rolls back

Run these two cases in the same offline environment to force a rollback
after the first insert and before any handler acknowledges the event.

```sh
node late.pg.test.mjs "$PRIVATE_MAP" --rollback
node ../../late-signed.test.mjs --concurrent --rollback
```

An observer confirms the second transaction is blocked on the first. The
first writer rolls back. The observer checks the transaction states with
pg_xact_status while the survivor is paused before commit. All visible
records must still match the prior history.

Once the survivor commits, the tests match the event and its related rows
to the survivor's transaction ID using xmin. The split test checks both the
action and delivery. The 1376550 test checks the event, operation and attempt
before the synthetic lookup completes. Completion changes the operation
and attempt, so after restart the test checks the immutable event owner,
the surviving lookup ID and the absence of the aborted lookup. Replaying
each delivery after restart must leave the stored records unchanged.

### First delivery commits and loses its reply

Run against disposable local fixtures only.

```sh
node late.pg.test.mjs "$PRIVATE_MAP" --lost-ack
node ../../late-signed.test.mjs --concurrent --lost-ack
```

The first writer stops reading before COMMIT. An observer confirms the
transaction committed while the client has received no command completion.
The socket closes before the client can read the reply. The observer checks
ownership before the waiting duplicate commits, after it commits and after
restart and replay. The first writer must own the sole effect throughout.

For 1376550, [the TEST-only candidate](../../recover-late-lookups.sql)
checks the duplicate under the service's organization lock. The original
event keeps its writer and digest. A matching, unleased lookup can finish
locally only when the parent and the full refund or void are already
recorded, and the ledger agrees. The lookup and operation keep their IDs.
The resolving transaction writes one `nmi.operation.late_resolved` audit
with `authoritative:false`. It cannot write a gateway result, book a gift,
send a receipt or dispatch a payment. Mismatched or ambiguous evidence
leaves the task for review.

Run the upgrade case to recover a pre-existing backlog after restart.

```sh
node ../../late-signed.test.mjs --lost-ack --upgrade
```

This begins with the old handler, restarts PostgreSQL with 48 prepared
lookups and tests the candidate's one-time drain, including rollback of
the entire installation. The normal lost-reply case instead resolves each
task on the waiting duplicate. Both cases check the same event, lookup,
audit and financial history through two restart replays. There is no
background scheduler. A future loss without a second delivery after
installation would need the private owner drain. Neither case establishes
gateway delivery or settlement. The candidate stays offline until reviewed.
