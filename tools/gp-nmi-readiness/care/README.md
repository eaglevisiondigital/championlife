# Recurring gift care for PR 237

This is a TEST candidate. Only the held donor and staff screens go into the preview. The schema, API and worker have no hosted installation, cron trigger, authorization or mail transport. Do not install this package as part of the Query adapter change.

## Design

* One settled and consented recurring line owns one schedule. The server reads the original vault binding, fund, amount, route, person and cadence from the TEST records. An owner needs a verified financial link. Staff need current payments.recurring.manage permission. A donor cannot choose a different person, brand, amount or route over HTTP.
* The application uses one scheduler. Automatic collection must remain held until exclusive schedule authority and absence of any competing checkout, manual runner or gateway subscription are verified. The original monthly run table remains immutable. The new service has no method for initiating checkout, authorizing itself or enabling a route.
* D0 is the original failure date in UTC. Two automatic retries fall on D0 + 3 and D0 + 7. A staff retry cannot duplicate a same-day attempt. A lapsed gift has no automatic retry date. Staff can contact the giver through a sign-in link, retry manually and close the task. A changed method never causes a charge by itself. Success resumes on the first future anniversary of the original UTC start date. Missed cycles do not accumulate.
* A committed reservation precedes each external action. An ambiguous answer holds the schedule, including after restart. The internal settlement hook requires matching independent Query and posting evidence and never submits a sale. Claim, outcome, notice key and staff action are recorded separately. There is no browser-supplied payment outcome.
* The outbox queues failure messages in the same transaction as the verified result. It warns once per method starting in the calendar month before expiry. A new card invalidates stale reminders. A verified settlement earns one receipt. Transport acceptance and inbox observation are separate records.
* The original Champion Life artwork and approved legal lines stay intact. Global Propel and SowGo Outreach use the same secure sign-in destination. No link includes an identity, payment credential or authority.

## Integration boundaries

1. The private server takes a PostgreSQL transaction adapter and Supabase Auth client for acceptance only. The draft SQL is outside the migration directory. The service schema must remain private. No direct browser grants.
2. A trusted enrollment hook supplies an instruction ID, its originating ministry and independently verified masked card metadata. Existing guest gifts without a reviewed account link cannot be claimed by typing an address. A trusted vault projection is required for replacements and expiry.
3. The donor and staff pages call the same-origin POST handler at /api/giving-care. Preview 237 deliberately serves the held version. No API route or sign-in activation is in this commit.
4. The server boundary supplies the TEST field configuration, current consent and route authority, a one-use dispatch claim, the sandbox adapter, vault read-back, authoritative Query and posted ledger projection. No defaults. An updated card requires confirmed mandate continuity. The schedule-scoped vault reference replaces the active pointer without rewriting the original or revoking sibling cards.
5. The worker can register a one-minute tick. Worker claims and transport must be separately authorized before any host starts that timer. No valid settlement means no receipt. A later verified payment is reconciled through the internal operation ID. The sender accepts only the pinned TEST inbox. Independent inbox evidence must match the message.
6. Online and SowGo are distinct TEST routes. Kids and Youth retain their own designations and cannot fall back to Online. Holds stay in place for unbound routes and unassigned codes. No 1370202 gateway work is included.

## Settlement and receipt delivery

Before checking for due gifts, the worker looks for operations awaiting a result. It can also process one operation by ID. It reads the existing signed event, independently verified Query result and gift posting. All three must match the payment, donor, instruction and route. Under a schedule lock, a matching result closes the task, advances the original schedule and reserves the receipt once. An early event remains available for a later pass. This observer has no gateway transport.

The host must construct createCareDelivery with a confirmed TEST owner lookup, an exclusive claim shared with the original receipt sender, and an approved mail client. It must deny the claim if another sender owns the payment or its outcome is unknown. The delivery code checks the stored envelope, approved sender, pinned recipient and operation before handing off the message. The independent inbox reader supplies a separate observation. A send acknowledgment alone never proves delivery. These host dependencies and the timer remain disconnected.

## Checks

From this directory run each of browser.test.mjs, notices.test.mjs, outbox.test.mjs, rail.test.mjs, source.test.mjs, service.test.mjs, settlement.test.mjs and delivery.test.mjs with Node 24 and the existing tools/backend-tests dependencies. Local browsers intercept requests. The SQL tests run on disposable PGlite. Synthetic card and mail results prove local handling only. The partner workflow separately checks the held hosted screens with public GETs.

No operator should infer a working merchant credential, vault entitlement, settled gift, signed webhook or inbox delivery from these tests.
