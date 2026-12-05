# Reviewed outreach coordinator setup and application delivery

This is a narrow forward candidate based on the deployed outreach contract. A tested source package, a database installation, an active staff assignment, provider delivery and a staff member’s actual signed-in acceptance are separate statuses.

## Access contract

The coordinator assignment is explicit for one reviewed account in one organization. Installing the schema seeds no assignments and does not expand access for existing holders of `outreach.view` or `outreach.manage`. Existing owner and per-campaign authority stays supported. New coordinator authority requires the current verified account, an active reviewed organization/person link, an active staff assignment, effective organization permissions and the explicit coordinator assignment. Revocation and expiry are checked on current operations, including after waits on protected writes.

The setup page at `staff-outreach-access.html` uses the existing protected contact, portal-link and People Staff APIs under the real signed-in administrator. It does not create Auth users, verify their emails on their behalf, fabricate a user token, disable an audit trigger, or set raw staff tables. It re-reads contact identity and preserves separately managed scopes, templates and dates. Identity search is read-only. Activation requires a reviewed identity and recorded reason, then verifies the saved result.

The focused operations role uses these existing permissions:

`people.read`, `people.create`, `people.update`, `people.export`, `households.read`, `households.manage`, `followup.read`, `followup.manage`, `registrations.view`, `registrations.manage`, `outreach.view`, `outreach.manage`.

The role covers the selected organization’s current and future outreach campaigns. It confers no finance, giving, permission-administration, pastoral-note or unrestricted communication authority. Export retains its explicit `people.export` requirement. Actual subject identity and permission acceptance evidence belong in private operational records, not public source.

## Application email contract

A separate private outbox captures the complete submitted application for each enabled, approved organization route. Only newly inserted applications after activation are queued. Existing applications, duplicate submissions, review changes and applicant-confirmation retries are not re-sent to the coordinator. The existing public signup function and applicant confirmation are unchanged.

The coordinator message includes the event, reference, submitted contact information, outreach attendance choice, driving experience, travel choice, passenger text and additional information. Submitted text remains plain text. It does not assert team selection or a vehicle assignment.

The currently published volunteer form and review workspace are Minden-specific. The routing trigger can cover future applications stored in the same canonical organization table, but this change does not publish new city forms or a generic all-campaign volunteer-review interface. The message’s current review link opens the existing Minden workspace.

The scheduled worker processes a small batch each minute. The immutable message bytes and idempotency key survive transient errors, concurrent requests and lost provider receipts. Automatic attempts are bounded to the provider’s deduplication period; permanent errors and ambiguous old items stop for review. Provider acceptance is not an inbox receipt or delivery confirmation.

Routing is an independently approved operational configuration. It requires the exact email of a current verified, nonanonymous, nonbanned, nondeleted Auth account and records the actual database operator with the approval reference. It grants no application access. Recipient data is not caller-controlled, and raw routing, messages and attempts are unavailable to browser roles.

The worker’s dedicated invocation token is generated inside Vault. Only its digest is stored in runtime configuration. The worker validates the digest through a service-only RPC, checks the actual project URL and accepts an empty body. The cron command references Vault entries; it contains no token literal or service-role credential. No new mail-provider key is required: the worker uses the existing restricted volunteer email key in server environment.

## Installation and activation sequence

1. Validate the exact candidate commit, including the native PostgreSQL blocked-write and worker-concurrency tests in `outreach-coordinator.yml`. Local DOM tests and PGlite tests do not substitute for those native checks or real-user acceptance.
2. Re-read the target’s function fingerprints and current grants. Apply only the two new forward candidate SQL files. Do not replay historical migrations, merge unrelated giving packages into a release, or seed a coordinator during installation.
3. Verify zero coordinator assignments, disabled mail runtime, no routes and no outbox rows. Deploy only `outreach-volunteer-coordinator-worker` with its explicit dedicated-token authentication. The four existing Edge Functions remain unchanged.
4. Through the authorized database operator, bind the private runtime to the verified project URL, save the matching dedicated project-URL Vault entry, and add the exact approved recipient route. Never print an invocation token or private applicant payload.
5. Apply `outreach-volunteer-coordinator-v1-scheduler.sql` after verifying the route and worker. It installs `pg_net` if needed, restricts its request/response tables, generates the dedicated Vault token, schedules only this worker and enables future application routing. Record the actual migration/function/job identifiers and verify the fixed endpoint, active schedule, runtime and recipient match without exposing secrets.
6. Publish the setup/navigation changes from an isolated outreach release based on the current deployed site, preserving unrelated release gates. Preview builds retain their existing isolated backend configuration and never fall back to production.
7. A genuine signed-in authorized administrator reviews the exact account and uses Outreach Staff Setup for each explicitly approved organization. This completes the contact link, enumerated grants and explicit coordinator opt-in with the real actor’s audit. A verified account does not need to register again.
8. Verify actual coordinator sign-in and allowed/denied workspace operations. Verify an authorized application notification through the worker and provider delivery, and distinguish that result from the recipient’s own inbox confirmation. Do not describe a mocked-provider test as delivered mail or a local fixture as production acceptance.

## Pause and recovery

Use `outreach-volunteer-coordinator-v1-stop.sql` to disable runtime and unschedule only the coordinator job. Retain applications, frozen notifications, attempts and approval evidence. Accepted messages are never automatically re-sent; held or failed records require explicit review. Disabling a route stops its pending sends. Re-enabling does not backfill applications received while routing was off.

Revoke the explicit coordinator assignment through its authenticated API to stop its projected outreach authority; revoke ordinary staff grants/assignment separately when the whole staff role must end. Keep the reviewed identity and audit history. Do not delete accounts or rewrite old audit records as a substitute for revocation.

## Validation references

- Native access and revocation: `tools/backend-tests/outreach-staff-access.test.mjs`
- Setup and navigation: `tools/backend-tests/outreach-access-setup.dom.mjs`, `outreach-staff-access.dom.mjs`
- Durable email integration: `tools/backend-tests/outreach-volunteer-coordinator.test.mjs`
- HTTP authentication boundaries: `tools/backend-tests/outreach-volunteer-coordinator-http.test.mjs`
- Independent database worker races: `tools/backend-tests/outreach-volunteer-coordinator.concurrent.mjs`
- Existing applicant contract: the existing volunteer gateway, public form and staff DOM tests

Primary provider guidance: [Resend idempotency keys](https://resend.com/changelog/idempotency-keys), [Supabase scheduling](https://supabase.com/docs/guides/functions/schedule-functions), [Supabase Vault](https://supabase.com/docs/guides/database/vault).

## Campaign-scoped volunteer review

The Advance Round candidate adds a campaign chooser to Volunteer Applications.
Registration & Check-In and Team & Travel can link directly to the same campaign.
These paths use the existing reviewed volunteer access predicate for every
request. The chooser lists only authorized campaigns with volunteer settings.
The existing two-argument RPC still uses Minden for callers that omit the
campaign ID.

The separate `supabase/release/outreach-volunteer-campaign-scope-forward-candidate.sql`
expects the corrected volunteer workspace and the reviewed coordinator release
described above. It uses their existing RPC privileges and creates no campaign,
settings, access grant or delivery route. Apply it only with the corresponding
frontend release. Public volunteer intake and the applicant confirmation sender
are still specific to Minden. Review for another campaign becomes available
when that campaign has its own approved volunteer settings.
