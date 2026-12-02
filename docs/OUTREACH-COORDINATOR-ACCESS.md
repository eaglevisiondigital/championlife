# Outreach coordinator access candidate

## Status and scope

This is an unapplied forward candidate. Local SQL and DOM tests use synthetic
accounts and records. They do not establish hosted sign-in, real staff activation,
or production acceptance. The candidate creates no account, Person, staff grant,
portal link, opt-in subject, campaign, or notification route.

The live volunteer review gate previously required `staff.manage`. Team/Travel
accepted the existing owner or explicit event assignments. Merely extending those
gates to every holder of `outreach.view` and `outreach.manage` would expand access
for existing accounts beyond the named activation request. This candidate requires
an additional, explicitly reviewed opt-in for each organization and subject.

The new authority applies to current and future campaigns in that exact
organization. Separate organization assignments, reviewed links, capabilities and
opt-ins are required for separate organizations. Existing owner, campaign-assigned
and explicit campaign-administrator paths retain their previous behavior.

## New opt-in contract

`private.outreach_coordinator_grants` has an organization/user primary key, a
reviewed canonical Person reference, active state, effective/expiration dates,
revision, review reason and actual updating actor. It has RLS and no direct
`PUBLIC`, `anon`, `authenticated` or `service_role` table access.

`private.outreach_coordinator_now` requires all of the following at evaluation:

- An active current staff assignment in the exact organization.
- The same non-null canonical Person on the staff assignment and opt-in.
- An active reviewed portal link connecting that Person and Auth account.
- A confirmed, nonanonymous, nondeleted account with no current ban.
- A current active opt-in and current staff effective/expiration dates.

The helper uses the current database clock. The existing outreach permission
helper additionally checks current global grants and their dates. Department
grants cannot become organization-wide coordinator authority.

### Capabilities through the new path

| Operation | Required existing global grants in addition to effective opt-in |
| --- | --- |
| Volunteer applications, review and intake settings | `outreach.view` + `outreach.manage` |
| Team and Travel viewing | `outreach.view` |
| Team and Travel management | `outreach.view` + `outreach.manage` |
| Team and Travel export | `outreach.view` + `outreach.manage` + `people.export` |
| Campaign registration viewing | `outreach.view` |
| Campaign configuration, waivers, registration management and check-in | `outreach.view` + `outreach.manage` |
| Campaign registration export | `outreach.view` + `outreach.manage` + `people.export` |

The volunteer workspace is one combined read/write gate. `outreach.view` alone
does not enable it. Canonical Person/Household operations retain their separate
existing permissions and reviewed linking requirements. The Team application
adapter retains its existing Minden/SowGo restriction.

Campaign permission administration still requires independent `staff.manage`.
Financial outreach intake still requires `finance.read`. This candidate grants
neither capability and changes no giving, payment, NMI or provider flow.

## Authenticated administration API

The invoker wrapper is:

```text
public.outreach_coordinator_access(p_org uuid, p_action text, p_payload jsonb)
```

`context` accepts only `{}` and returns the current actor's
`{organization_id, coordinator_active, can_volunteer_review}`. It cannot inspect a
supplied target. People navigation uses this result with the current organization
and current capability pair; stale organization/account responses cannot restore
the link after scope loss.

`get` accepts `{user_id}` and requires current organization-wide `staff.manage`.
It returns `{user_id, revision, grant, account}`. An absent opt-in returns revision
zero and `grant: null`. `account` is null unless exactly one active reviewed portal
link already connects that target to the organization. Where present it contains
only the linked email, Person ID, verified flag and available flag. There is no
arbitrary Auth email search.

`set` accepts:

```json
{
  "user_id": "reviewed-target-uuid",
  "active": true,
  "revision": 0,
  "reason": "The administrator's explicit review reason",
  "effective_at": null,
  "expires_at": null
}
```

Null `effective_at` means the current database time. An explicit start must be in
the future. Null `expires_at` means no separate opt-in expiration and is accepted
only where the authorizer/subject assignment permits that duration. The actual
staff and capability dates remain authoritative at every use.

The RPC requires the real authenticated administrator, rejects self changes, takes
the existing organization advisory lock, rechecks the actor after waiting, and
checks the expected revision. Activation requires the current reviewed target
link, current staff assignment, and explicit global outreach capability pair.
The authorizer must own the projected capabilities; exportable targets additionally
require the authorizer's current `people.export`. Dates cannot exceed the
authorizer's grants or the current staff assignments.

Successful changes append before/after evidence to the existing
`organization_admin_events` staff-access audit with `auth.uid()` as actor and
`outreach_coordinator_access` as operation. No supplied actor field is accepted.
Revocation remains possible after the target's ban, link loss or permission expiry
and preserves the existing identity/dates. It requires the current revision and a
new review reason.

Existing contact creation, `set_portal_account_link`, and People assignment/grant
RPCs remain the provisioning path. The candidate does not synthesize a JWT actor,
manually verify an Auth account, or bypass any existing contact/link/audit guard.

## Forward application and containment

The SQL is held at
`supabase/release/outreach-staff-access-v1-forward-candidate.sql`. Its empty file
was generated by `supabase migration new outreach_staff_access_v1` with timestamp
`20261202023643`, then kept outside the historical migration inventory pending
review. Do not replay historical migrations or weaken unrelated financial-source
inventory checks to apply this candidate.

The atomic guard pins eleven current function definitions, owners and ACLs,
including the registration workspace's independent staff-administration gate and
the financial-intake gate. It refuses missing/drifted dependencies, partial
installation, or replay. Existing function ACLs/owners are retained. Only the
volunteer, Team, campaign-admin and registration capability predicates and the
existing Team application-review boolean change.

Removing a subject's opt-in through the authenticated RPC contains the new access
path while retaining history and operational records. Staff/link/capability
revocation also removes the new path immediately. There is no destructive rollback
or account deletion step in this package.

## Validation commands and limits

Install the pinned test dependencies with the repository's existing lockfile:

```sh
npm ci --ignore-scripts --no-audit --no-fund --prefix tools/backend-tests
node tools/backend-tests/outreach-staff-access.test.mjs
node tools/backend-tests/outreach-staff-access.dom.mjs
node tools/backend-tests/outreach-people.dom.mjs
```

The first local checkpoint passed 93 SQL checks in PGlite, 24 focused navigation
DOM checks, and all six existing People/follow-up DOM scenarios. These cover actual
RPC authorization, explicit opt-in isolation, canonical actor/link checks, dates,
ban/deletion/verification, finance and administration denial, exports, audit,
future campaigns, legacy path preservation, source/ACL guards, and navigation
revocation/stale-response handling.

The same SQL suite includes additional independent-session native PostgreSQL tests:

```sh
TEST_NATIVE_PG=1 TEST_POSTGRES_BIN="$(pg_config --bindir)" \
  node tools/backend-tests/outreach-staff-access.test.mjs
```

Those cases hold real row/advisory locks while revoking coordinator opt-in,
reviewed links, outreach grants or the authorizer, or while the opt-in expires.
They also race two first activations. They must pass in a permitted native runner;
the local preparation environment blocked PostgreSQL's Unix socket creation, so
the local PGlite result does not count as native concurrency acceptance. Genuine
hosted sign-in and real subject activation remain separate verification steps.
