# Automatic volunteer application notifications

## Scope and status

This additive candidate forwards each newly accepted volunteer application to an explicitly approved coordinator for its organization. The message contains the applicant's submitted name, email, phone, outreach-attendance answer, RV/Big Rig answer, travel choice, passenger names, additional information, application reference, submission time, and event context. An organization route covers current and future campaigns that use the canonical volunteer application table.

Implementation and isolated synthetic tests are complete in source. This document does not assert a production installation, activated route, genuine provider delivery, or inbox acceptance. Those require separate deployment/readback evidence. Existing applicant confirmations, their frozen v1 template, SQL functions, and public Edge gateway are unchanged. No historical application is enqueued by installation or activation. No staff, financial or permission-management access is granted by the notification feature.

## Behavior

The application INSERT and its notification outbox row commit together. The trigger operates only when the runtime is enabled and an enabled organization route exists. Duplicate requests, application review, applicant confirmation retries and later activation do not produce another notification. Pre-activation records remain available in the staff workspace but are not bulk emailed.

The private route records the exact verified Auth user/email and a truthful approval reference supplied by the authorized operator. It is separate from application-access onboarding. The database records its actual database session identity; it does not fabricate an authenticated church administrator. Recipient identity and approval evidence cannot be rewritten. No public request can choose a coordinator address.

The frozen provider request is plain text, contains no executable applicant HTML, uses the existing `SOWGO Outreach <outreach@auth.championlifefwb.com>` sender and `MINDEN_RESEND_API_KEY`, and has a stable unique provider key and SHA256 digest. The private outbox retains the complete normalized submission snapshot. This is one notification per application and approved Auth recipient.

An independent worker checks due items every minute and processes a small batch. Initial notification normally begins on the following minute; backlog, provider throttling or an outage can delay it. The public application response does not wait for coordinator email. This avoids changing the existing form's acceptance and timeout behavior.

Before every send, the worker obtains an exclusive lease and the database rechecks runtime state, current verified recipient email, account deletion/ban state, route activation, lease expiry and retry window. The committed attempt precedes the provider request. Provider acceptance is recorded as **accepted**, not delivered. This implementation does not infer inbox delivery from API acceptance.

Network ambiguity, 408, 429, provider 5xx and concurrent idempotent requests retry automatically using exactly the same bytes/key. Delays grow from one minute up to 30 minutes, respecting a bounded Retry-After value. Automatic attempts stop at 12 or 23 hours after the first attempt. A lost database result after provider acceptance is recovered with the original key while it is within that window. An expired or exhausted uncertain item is visibly **held**; a permanent provider rejection is **failed**. Neither is silently requeued or assigned a new key.

## Installation and activation

1. Verify the target Supabase project and preserve current deployed applicant function v3. The forward SQL guards the independently verified source hashes of the existing volunteer intake and applicant delivery functions.
2. Apply `supabase/release/outreach-volunteer-coordinator-v1-forward-candidate.sql`. It creates no recipient routes and starts disabled. This is an additive forward candidate, not a replay of old migrations.
3. Deploy `supabase/functions/outreach-volunteer-coordinator-worker/index.ts` with `verify_jwt=false`. The worker enforces its dedicated authorization contract and uses the server's existing Supabase service and Resend credentials. It needs no additional Edge environment secret or mode flag. Do not redeploy the unchanged public volunteer-submit function for this change.
4. Through the authorized administrative database connection, provision the route for the exact verified Auth user/email and correct organization, recording the actual user instruction as `approval_reference`. Do not seed a generic public-source recipient. Set `private.outreach_volunteer_coordinator_runtime.project_url` to the independently verified canonical project URL and create one Vault entry named `outreach_volunteer_coordinator_project_url` with the same URL.
5. Apply `supabase/release/outreach-volunteer-coordinator-v1-scheduler.sql`. It enables `pg_net` if required, revokes application-role access to its queue/response tables, checks the exact URL and approved route, generates a dedicated random token inside Vault, stores only its SHA256 in the private runtime, creates the one-minute job, and enables the runtime in the same transaction. No raw token is returned. Existing unrelated cron jobs are untouched.
6. Read back the route identity, runtime/project binding, cron name/schedule, extension/queue privileges and worker deployment. Verify an authenticated empty-queue invocation through the scheduler. Confirm that application, applicant-mail and historical coordinator-outbox counts did not change during activation. Genuine provider/inbox acceptance can be verified against the next legitimately submitted application without generating fake production applications or replaying old ones.

The invocation token is a dedicated 64-character hexadecimal credential, not a Supabase service key. The worker hashes it and calls a service-only authorization RPC, which checks both digest and actual server project URL. The raw token stays in Vault and the short-lived private HTTP queue. Cron SQL contains a Vault lookup, not a literal secret. Only the server-to-database RPC uses the existing service-role credential.

## Monitoring and stop

Monitor state counts, oldest due `next_attempt_at`, attempt counts and `last_code` in `private.outreach_volunteer_coordinator_outbox` through the privileged operational connection. Retain provider IDs and attempt history for provider-side reconciliation. Check the specific cron job and its HTTP response status/counts. Do not call a provider-accepted row delivered without separate provider evidence. A held, failed or cancelled item needs a concrete cause review; no automatic reset/backfill endpoint is supplied.

`supabase/release/outreach-volunteer-coordinator-v1-stop.sql` disables the runtime and unschedules only this worker. It preserves notification evidence and all applicant confirmation behavior. Applications submitted while disabled are not queued for a later historical replay. A provider request already started cannot be recalled.

## Verification commands

```bash
node tools/backend-tests/outreach-volunteer-coordinator.test.mjs
node tools/backend-tests/outreach-volunteer-coordinator-http.test.mjs
node tools/backend-tests/outreach-volunteer-gateway.test.mjs
TEST_NATIVE_PG=1 node tools/backend-tests/outreach-volunteer-coordinator.test.mjs
node tools/backend-tests/outreach-volunteer-coordinator.concurrent.mjs
```

The first database test uses PGlite unless `TEST_NATIVE_PG=1`. Native tests use only the disposable Unix-socket PostgreSQL helper; configure `TEST_POSTGRES_BIN` for that environment. The native concurrency test requires real independent PostgreSQL connections and is not represented as passed by PGlite.

Tests cover full frozen application data, no historical replay, unchanged applicant contracts, exact recipient/project binding, role isolation, body and token rejection, public/worker response redaction, provider classifications, stable idempotent recovery after a lost result, retry bounds, route and account revocation, current/future organization scope, and native duplicate/lease/start/expiry races. All provider operations in these tests are synthetic mocks; none sends email.

## Primary references checked

- [Supabase scheduled Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)
- [Supabase pg_net extension and queue permissions](https://supabase.com/docs/guides/database/extensions/pg_net)
- [Resend idempotency keys and retention window](https://resend.com/docs/dashboard/emails/idempotency-keys)

