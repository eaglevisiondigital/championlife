# Round 32 named Outreach access

December 1, 2026 CST. Tested source `b77be3c225f3abd687abb73a84e48e574ee6f977`, verified as GitHub `main`. The six holder checks retain positions 5.1–5.6. This record uses role labels and aggregate evidence. The private access record holds identity inputs, scope approvals and attributable receipts. [Round 31 named access][r31-access] · [Round 31 hosted pack][r31-pack]

## Opening record and operator order

R31-5 recorded the Huntsville lead’s historical exact-input match and the absence of a fresh exact-name linked match as separate findings. It recorded installed authority and an audit gap for the existing manager, and subject and scoped-grant gaps for the confirmed staff and requested manager. The supplied login decisions stay settled. An exact-name result and a historical sign-in each provide narrower evidence than a current holder session. [Round 31 named access][r31-access]

R31-5 quoted the Bessemer operator sequence:

> Outreach engineering owns acceptance of the canonical Bessemer campaign mapping. Production Auth Admin resolves the approved verified subject through the supported no-notification path. The authorized SowGo operator applies the reviewed effective period and `outreach_coordinator` assignment on that campaign only, and captures an attributable audit.

R31-5 quoted the Minden operator sequence:

> Production Auth Admin owns verification and provisioning of the approved subject through the supported no-notification path. The authorized SowGo operator owns applying and reading back the campaign-only `host_pastor` grant with `view` and `registration.view` through 2 PM CST on December 19, 2026, and recording the attributable audit. The approved local coordinator designation carries as a contact in the private package.

The current record supports those same sequences. The two grants and all six real holder sessions remain **NOT PROVEN**. [Round 30 operator order][r30-access] · [Round 26 reviewed scope][r26-access]

## Production and hosted checks

- Supabase management reported `ACTIVE_HEALTHY`. Read-only production checks returned `sql_role=postgres`, `authenticated_actor=false`, `visible_campaigns=0` and `42501: Registration access denied` on the scoped assignment read. The Bessemer canonical campaign lookup returned zero rows under SowGo, and the Huntsville lookup returned one. The production Auth Users console and the Auth health origin each returned `HTTP 000 CONNECT 403` with curl exit 56. An authenticated Production Auth Admin and attributable SowGo operator session are required for the next steps. The checked paths stopped before any account, assignment, or message operation. [Production project][project] · [Campaign permission check][editor] · [Provider Auth Admin method][auth-admin]
- The canonical Minden intake read `registration_open`, attendee intake enabled, waiver required, effective waiver v1, and zero total, effective host or effective coordinator assignments. R32-4 independently found the same state. The coordinator contact designation is recorded privately and currently has no effective campaign assignment. [R32-4 branch][r32-minden]
- The login route on `main--championlifechurch.netlify.app` returned `HTTP 000 CONNECT 403`, curl exit 56. The immutable PR #181 preview login route returned `HTTP 200 CONNECT 200`. That deploy serves pre-merge source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. R32-2 owns the sole position 5.2 hosted receipt. This handoff owns the identity and grant/audit checks for that position. [Immutable preview deploy][preview] · [R32-2 branch][r32-hosted]

## Item verdicts

| Item | Verdict | Evidence and closing action |
| --- | --- | --- |
| 5.1 Confirmed Outreach staff login | NOT PROVEN | **Named record gap.** Exact-name linked lookup returned zero candidates. The Outreach access administrator recovers the canonical login identifier, verified subject, and approved scope from the private access record. The authorized application operator verifies the effective grant and audit. The holder then demonstrates the authorized picker, registration and check-in, plus denial on the unrelated campaign. |
| 5.2 Huntsville lead login | NOT PROVEN | **Diagnosed and owned.** The fresh exact-name linked lookup returned zero, while R26-5’s narrower historical exact-input lookup recorded a confirmed subject and sign-in. The Outreach access administrator rebinds the historical private identifier to that subject. The authorized SowGo operator verifies or applies the audited Huntsville-only coordinator grant. R32-2 owns the single hosted receipt covering the Huntsville picker, registration, check-in and Minden denial. |
| 5.3 Existing Outreach manager login | NOT PROVEN | **Diagnosed and owned.** The approved identifier matched a verified subject with a historical sign-in. Read-only checks found the previously reported installed authority and no matching attributable staff-access or campaign grant receipt. The Outreach access administrator reconciles the two tenant scopes and Huntsville scope to the approval and records the audit or authorized correction. The holder then proves the permitted picker and workspace plus unrelated-scope denial. |
| 5.4 Requested Outreach manager login | NOT PROVEN | **Diagnosed and owned.** The approved identifier has no matching subject. Production Auth Admin resolves or provisions one verified subject through the supported no-notification workflow. An authenticated `staff.manage` operator verifies the active SowGo People link, assigns the reviewed `outreach.view` and `outreach.manage` permissions and captures the audit. The holder then proves the SowGo picker and management workflow plus unrelated-tenant denial. |
| 5.5 Bessemer city-lead grant and login | NOT PROVEN | **Diagnosed and owned.** No canonical SowGo Bessemer campaign or matching approved Auth subject was present. Outreach engineering owns verified acceptance of the canonical source-preserving `bessemer_al_2026` mapping. Production Auth Admin then uses the approved private login input in the supported no-notification workflow. The authorized SowGo operator applies the reviewed effective period and Bessemer-only `outreach_coordinator` assignment with `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`, and reads back the attributable `registration.access_changed` audit. The holder verifies the Bessemer picker, registration and check-in plus the Huntsville and Minden denials. |
| 5.6 Minden host grant and login | NOT PROVEN | **Diagnosed and owned.** No matching approved Auth subject or campaign assignment was present. Production Auth Admin uses the approved private login input in the supported no-notification workflow. The attributable SowGo operator with campaign `manage` and organization-wide `staff.manage` uses the reviewed private manifest to apply the campaign-only `host_pastor` grant. Read back the single grant with `view`, `registration.view`, expiry `2026-12-19T20:00:00Z`, an attributable `registration.access_changed` audit and no additional campaign or organization authority. The holder verifies the Minden read-only roster and summary, unavailable export, corrections and check-in, and Huntsville denial. |
| GitHub visibility | PROVEN | “GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.” GitHub repository metadata freshly read `visibility=public` and `private=false`. [GitHub repository metadata][github] |

Every holder position is staged at the shared hosted prerequisite. The preview owner supplies a reachable immutable deploy with deploy ID and source equal to GitHub `main`. The Auth operator confirms the same-origin callback at `/outreach-login.html?next=%2Fstaff-outreach-registration.html`. An approved holder returns to `/staff-outreach-registration.html` through the ordinary authorized login path. The private receipt records the deploy ID, source SHA, attributable grant and allowed and denied results. [Round 31 hosted pack positions][r31-pack] · [Round 32 hosted branch][r32-hosted]

## Local verification

All commands exited 0 on the pinned source with Node `v24.22.3` and synthetic fixtures.

| Command | Output |
| --- | --- |
| `node tools/backend-tests/outreach-staff-session.dom.mjs` | `94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).` |
| `node tools/backend-tests/outreach-registration.test.mjs` | `95 Phase C database/security checks passed` |
| `node tools/backend-tests/outreach-registration.dom.mjs` | `94 Phase C DOM checks passed` |
| `node tools/backend-tests/outreach-callback-config.test.mjs` | `159 callback configuration/provider-policy assertions passed across 30 generated-page scenarios; no provider/account/message action` |

[r31-access]: https://github.com/eaglevisiondigital/championlife/blob/497f2eb0f8ee960bafe212cdf9a931d7602d224a/docs/acceptance/round-31/r31-5-named-access.md
[r31-pack]: https://github.com/eaglevisiondigital/championlife/blob/189b8e8ce7ddfddc9487ddefa786dc7a817397ea/docs/acceptance/round-31/r31-2-hosted-acceptance.md
[r30-access]: https://github.com/eaglevisiondigital/championlife/blob/1424bb0128f78efbbf6a92160cda8da10fb3ccc9/docs/acceptance/round-30/r30-5-named-access.md
[r26-access]: https://github.com/eaglevisiondigital/championlife/blob/5106490da8be2224993ef05612cec13a8d9ccfcb/docs/acceptance/round-26/r26-5-named-access.md
[github]: https://api.github.com/repos/eaglevisiondigital/championlife
[project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261022201357_operations_admin_security.sql#L329
[auth-admin]: https://supabase.com/docs/reference/javascript/auth-admin-createuser
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[r32-minden]: https://github.com/eaglevisiondigital/championlife/tree/codex/r32-4-minden-closeout
[r32-hosted]: https://github.com/eaglevisiondigital/championlife/tree/codex/r32-2-hosted-acceptance
