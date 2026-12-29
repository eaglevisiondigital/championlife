# Four-processor TEST checkout for PR 237

This is the supervised one-time path for merchant 1370202 in Test Mode. It is **closed and uninstalled**. It does not share a route, authorization, payment record or deployment with the 1376550 form. The public staff routing display continues to simulate routes. No public build imports this directory.

## Held schedule planning

`intent.mjs` runs in the private checkout backend offline. It has no HTTP action.
Call `planIntent(routing, gift, anchor)` with the pinned map and a server-supplied
UTC date such as `2028-01-31`. A gift uses one currency and one to eight distinct funds.

```json
{
  "currency": "CAD",
  "lines": [
    {"code": "1211", "amount_minor": "500", "frequency": "monthly"},
    {"code": "1212", "amount_minor": "625", "frequency": "once"}
  ]
}
```

Each fund needs its own `once`, `weekly`, `biweekly` or `monthly` choice.
The existing checkout planner verifies the private routing map, fund codes and
amounts. The intent keeps each line separate even when two funds share a processor.
Only recurring lines get an inactive schedule. For the example, the next monthly
dates are February 29 and March 31. `intentDate(anchor, frequency, cycle)` always
uses the original date. Weekly and biweekly cycles add 7 and 14 days respectively.

`planBatch(routing, gifts, anchor)` groups integer cents by currency and frequency.
Each gift still uses one currency. There is no conversion or combined weekly and
monthly total. Both planners return held terms without a usable order or payment
reference. The existing one-time planner rejects frequency-bearing lines. Never
strip schedules to send a gift through that path. Actual enrollment would require
separate consent, approval bound to the terms, persistence and settlement proof.

Run the two checks below from this directory with Node 22.15+ and the offline
dependencies listed below. The second uses a new socket-only database with empty
controls and read-only comparisons after schema setup. The first optionally takes
the saved `held-forms.json` browser evidence as its second argument.

```sh
node intent.test.mjs "$PRIVATE_MAP"
node intent.pg.test.mjs "$PRIVATE_MAP"
```

## Recurring consent and cancellation rehearsal

Run `node recurring.test.mjs "$PRIVATE_MAP"` with the offline dependencies below
and an absolute `TEST_POSTGRES_BIN`. The test owns a temporary local PostgreSQL
cluster. It needs no PG connection settings. It refuses ambient PG variables.
The SQL in `recurring.offline.sql` is only for this offline test. Keep it out
of all deployment, installation and rollback packages.

`recurring.mjs` takes a trusted synthetic owner, a local test client and the
reviewed routing map. Each review fixes the UTC anchor, currency, full list
of fund terms and disclosure. Affirmative storage and recurring consent must
match that exact review. A single database statement records consent and
one held schedule per recurring fund. One-time lines stay in the review.
Repeated decisions reuse the same review ID. A changed gift needs fresh
review and consent. Cancellation names the owner, review, fund and schedule.
It appends one cancellation record and removes future calendar projections
for that line only. Replaying consent cannot revive the cancelled schedule.

The test verifies the records across four PostgreSQL restarts. Each
projection uses the synthetic anchor and remains separate from executable
payment dates. No payment method, checkout session or charge is created.
This does not establish donor identity, gateway enrollment, first settlement,
or cancellation at a provider. The hosted controls remain separate.

### Changes to a reviewed gift

Run `node replacement.test.mjs "$PRIVATE_MAP"` with the same local dependencies,
Playwright and Chromium. Set `TEST_CHROMIUM_BIN` if Chromium is outside
`/usr/bin/chromium`. The two tabs use offline test pages with network access
blocked. They make no checkout request.

Use `review` for a new gift. For an edit, call
`replace(previousId, newId, gift, anchor)` with the exact review being changed.
Every edit creates an immutable successor. Editing clears the browser's two
agreements. The backend rejects stale decisions even when an old tab still
shows both boxes checked. Only the latest reviewed terms can be accepted.
The last accepted schedule stays held until fresh consent supersedes it.

The local database serializes edits, decisions and cancellations on the
original review. It uses read committed isolation and records timestamps
after waiting for that lock. Cancellation follows the same fund code within
the same gift. If cancellation wins first, an outstanding review must be
replaced. If acceptance wins first, cancelling via the original schedule
also cancels the replacement for that fund. A cancelled recurring fund
cannot return through another edit of the same gift. Independent gifts and
other funds remain separate. The test checks actual blocking from a third
connection, restarts the database and replays the decisions.

### Replacing one recurring fund offline

Run `node multifund.test.mjs "$PRIVATE_MAP"` with the same local PostgreSQL
setup. The exercise uses the disposable rehearsal schema only. A donor may
have USD and CAD schedules side by side. Each gift has one currency and
its own consent. Keep the latest review ID per gift.

Use `replaceFund(previousId, newId, {code, currency, amount_minor, frequency})`
for an edit to one recurring line. The previous ID is the current review of
that gift. The service checks the currency and rebuilds untouched terms from
the most recent accepted review. The new disclosure identifies the edit and
lists any cancelled codes. Obtain both approvals again. The previous schedule
stays held until the new decision commits. A cancellation during review
invalidates the pending consent. Start a fresh review for a sibling edit.

Use `portfolio()` to inspect held lines with their original schedule and
review IDs for cancellation. It totals integer cents separately for each
currency and frequency. A targeted approval supersedes just the changed
schedule. The separate whole-gift `replace` operation still replaces every
recurring line. Neither path can run a payment.

### Changing two funds together offline

Run `node paired.test.mjs "$PRIVATE_MAP"` on the disposable local setup.
Use `replacePair(previousId, newId, edits)` for one fresh review of two
existing recurring lines. Each edit uses the same fields as `replaceFund`.
Both edits must change the amount or frequency, use distinct fund codes
and match the original gift currency. Review both changes together in the
original display order. Both approvals apply to the entire review.

One acceptance records two schedules with one consent timestamp. The
database rolls back the decision and both schedules if either insert fails
or a row is skipped. Other schedules retain their exact IDs and consent
times. One-time lines never gain a schedule.

If two tabs edit separate funds from the same version, only one review can
advance. Reload the current terms before starting the second review. A
cancellation during a pending review invalidates consent for the entire
pair, even if the cancelled line is a sibling. Review the remaining change
again. After consent commits, cancellation follows only its own fund.

### Recovering a lost paired-consent COMMIT reply offline

Run `node paired-recovery.test.mjs "$PRIVATE_MAP"` with the same disposable
PostgreSQL setup. The writer stages the exact review, acceptance, both
schedule records, database identity and transaction ID before COMMIT.
Retain this evidence separately until the outcome is known. Staged evidence
alone never confirms consent.

Use `recoverPair` on a fresh read-only connection. A positive answer
requires the committed transaction and both original schedule IDs, exact
terms, owner and consent timestamp. A missing reply, unresolved or aborted
transaction, mismatched record or unavailable history leaves recovery held.
Recovery never submits consent. A later cancellation or replacement makes a
confirmed result historical and stays in force.

For all fund pairs in both currencies, the test closes the writer either
before COMMIT or after a separate connection sees the commit but before the
writer receives its reply. Only independently confirmed pairs exercise the
duplicate guard. Two orderly database restarts and fresh reader processes
check the retained evidence. This covers client disconnects with intact local
storage. It assumes the retained evidence is available to the new process.

### Losing the retained evidence across restart

The lost-reply test above supplied intact evidence to every reader. Permanent
loss of that evidence was outside its proof. Run
`node paired-loss.test.mjs "$PRIVATE_MAP"` to exercise the separate hold path.

The disposable writer stages one file per review. After interrupting the
connection before COMMIT or suppressing the COMMIT reply, it removes or
damages the sole file and exits before PostgreSQL restarts. The reader
receives the original review request and file location. It gets no backup,
separate transaction ID, outcome label or independent history snapshot.
Some damaged files still contain a transaction ID, which alone is insufficient.
It has a local read-only identity with no checkout or consent write grants.
Missing or damaged files return HOLD. No new decision is requested or recorded.

An independent test observer compares the stored rows, schedule identities
and timestamps before and after each restart and read. This establishes that
neither fund was duplicated or partially replaced. The observer's known
fixture outcomes are unavailable to recovery. Without the retained record,
the reader cannot establish the original outcome or authorize another attempt.

### Restart with independent backups

Run `node paired-backup.test.mjs "$PRIVATE_MAP"` on disposable PostgreSQL 17.
The writer takes separate snapshots for two local archives. It keeps two
generations and stores each manifest digest outside the archives.
It deletes the primary copy after interrupting the connection, then exits.
These are separate directories on one machine. The test assumes that the
supervisor independently retains the required generation number and trusts
the current digest. A complete old set with its old digest fails. Remote
custody and loss of the entire machine remain untested.

Each fresh reader must match both archives, their assigned positions, the
review owner, currency and independently retained current digest. A pair
of old copies with its matching old manifest must fail. Recovery reads
the current generation into memory and checks the transaction against the
database in a read-only snapshot. A later cancellation or edit wins even
when both backups match. The result stays held for every outcome. A verified
commit describes the original schedules only. Recovery cannot issue consent,
start payments, replay an approval or write back to either archive.

The test covers all 28 fund pairs per currency before COMMIT and after a
lost reply. Six additional cases cover cancelling either leg and replacing
one leg later. Separate observers compare the full history, projections and
file inventories after each restart and each new reader.

## Executable path

1. The private same-origin application in `app.mjs` serves the page, the original site logo, the pinned NMI component and a POST handler. There is no automatic listener. A trusted host would supply the verified private map, an autocommit PostgreSQL query function, the scoped secret reader and an HTTPS transport. No ambient network or credential fallback exists on the server.
2. The browser must have an opaque, server-issued `__Host-gp-split` session cookie with 32 random bytes encoded as lowercase hex, Secure, HttpOnly, Path=/, SameSite=Strict. The server holds only its digest. The application accepts the pinned PR origin only. No request parameter can enable checkout. No session issuer or operator console is published here.
3. An independently controlled approval binds one immutable checkout ID, ordered fund codes and exact amounts, currency, two key fingerprints, an approval ID and validity window. The operator must confirm Test Mode, active processors, permitted currencies, Query, signatures, Vault creation and direction-specific reuse. The controls expire after 60 seconds without fresh evidence. A stale local label cannot establish current gateway mode. No permissions are seeded. No current deployment is authorized.
4. One to eight distinct lines are supported, in USD or CAD, each 1.00 to 9,999.99. General Offering is visibly preselected on each line. Duplicate funds, unknown codes and route overrides fail. The server derives the destination and MID from the privately pinned inventory in `../plan.mjs`. The approved order, leg references and affirmative consent commit before tokenization.
5. The pinned browser component creates one provider token. Its Test Mode, merchant and currency response is checked before accepting the secure frames. The component's internal second initialization receives the checked response without a second token request. Only a completed token reaches the application. The SDK version and create/lookup shapes are pinned assumptions to verify before any upgrade.
6. The server consumes a unique token digest once and reserves each dispatch before the wire call. The first Classic sale sends the token and requests Vault creation. Each later sale uses the returned Vault ID and initial transaction ID. Every leg uses its own gateway order reference and processor, including two funds on the same processor. The single platform order joins those references. Only the first sale can use a token. No card data, reusable method or raw response is persisted.
7. Every sale and Query rechecks current authority and the identity of the private binding. The observation must match the leg, transaction, merchant, Test Mode, processor, currency and amount. Capture alone creates no settlement posting. On a decline, timeout, mismatch or partial outcome, stop. Do not replay the token, retry a sale, finish remaining legs automatically or automatically reverse other gifts.
8. Donor refresh and status requests read the existing order. The separate internal `createRecovery` worker can verify an outstanding transaction by ID or by the original leg reference if the ID is missing. It cannot initiate or resume sales. The private `ledger` and `completed` views are TEST evidence only. Neither posts to the shared finance ledger. Never classify an offline packet as independent provider evidence.

## Installation boundaries

`store.sql` and `authority.sql` are review artifacts for a separate private TEST database context. They are outside automatic migrations. Do not apply them to the 1376550 acceptance instance. The package has no production profile. No customer Vault or callback service can be inferred from a key, an empty report, a database flag or a successful fixture.

A future approved host must use a dedicated database role with only schema usage and execute on permission, prepare, start_checkout, claim, observe, snapshot and snapshot_by_checkout. Keep direct table writes, the inner reserve primitive, permission issuance and recovery out of that role. A separate recovery identity needs snapshot, review_permission, settle and recover. Each query must commit independently. Never wrap external operations in a database transaction. No HTTP route exposes recovery. A trusted session issuer and independently refreshed owner controls are required before installation. Use only the 1370202 Test Mode API and Tokenization bindings. Do not log headers, cookies, request bodies, tokens, provider replies or key fingerprints.

The account is live-capable. Before any real TEST action, independently establish the active mode, positive filtering and contract for the Classic endpoints, response fields (including order echo, Vault ID, merchant and test flags), duplicate protection for equal amounts, currency support, Vault rights on each route and signed event subscriptions. Missing evidence holds the checkout. A positive Query alone does not prove signed delivery, a matching deposit, provider receipt delivery or the shared finance integration. Those require separate hosted evidence. No gateway contact is required for the checks below.

## Offline checks

Use the repository's Node 22+ dependencies, Chromium and a disposable PostgreSQL 17 installation. Set `TEST_POSTGRES_BIN` to the PostgreSQL binary directory. Point `PRIVATE_MAP` to the approved nonsecret route inventory outside Git. The browser walks use the actual SDK with offline Chromium, blocked DNS, local interception of all requests and synthetic secure frames. The server calls a synthetic transport. No gateway key is needed.

```sh
node transport.test.mjs
node client.test.mjs
node store.test.mjs
node server.test.mjs "$PRIVATE_MAP"
node journey.test.mjs "$PRIVATE_MAP"
```

An optional second argument to `journey.test.mjs` names an existing private output directory. Keep its synthetic leg evidence and route inventory out of Git. The full walks use four USD funds at desktop width and eight CAD funds at mobile width. Both verify the durable reservation before the token, exactly one initial sale, every later Vault use, the per-fund joins and the absence of additional payment requests on refresh.
