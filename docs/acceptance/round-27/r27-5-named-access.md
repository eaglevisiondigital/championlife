# Round 27 named Outreach access

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [GitHub metadata][github] [Round 19 verdict][r19] [Round 26 verdict][r26]

## Prior evidence and current prerequisites

Round 26 recorded a historical sign-in for the Huntsville and existing Outreach leads. The installed authority was proven for the existing manager. Its approved scope and audit were open. The confirmed Outreach staff member, requested manager, and Bessemer lead had no matching subject in the recorded Auth lookup. All six recipient-session proofs were staged. The existing manager's installed permissions do not establish a current real-session result. [Round 26 evidence][r26]

The connector exposes a management query context. Grant provisioning needs the production Auth Admin and an independently authorized application operator. The Minden assignment contract and Bessemer mapping prerequisite remain documented in the Round 26 record. [Assignment contract][assignment] [Campaign editor][editor]

The Minden host grant remains **NOT PROVEN**, diagnosed and owned. The attachment is available and the prepared `host_pastor` shape remains campaign-only with `view` and `registration.view` through the reviewed event cutoff. The Production Auth Admin needs to provision the approved verified identity via the supported no-email flow. The authorized SowGo operator then applies and reads back the assignment and its attributable audit. The local coordinator designation is a separate contact role. [Round 26 assignment package][r26]

The Bessemer city-lead grant remains **NOT PROVEN**, diagnosed and owned. The recorded Huntsville template is `outreach_coordinator` with `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`. Outreach engineering owns acceptance of the canonical Bessemer mapping. The Production Auth Admin needs to resolve or provision the approved verified subject. The authorized SowGo operator then applies the reviewed effective period and five capabilities to the canonical campaign, and reads back the attributable audit. [Round 26 grant evidence][r26]

## Hosted proof staging

An anonymous HEAD on the pre-merge PR #181 preview login path returned HTTP 200, exit 0. The same request on the SowGo origin returned `http_code=000 connect_code=403`, exit 56, with `CONNECT tunnel failed, response 403`. The preview read establishes transport to the login page. Hosted proof first needs an accessible current-main deploy and the verified same-origin Auth callback to the staff registration workspace. The holder completes their own login after the corresponding grant and audit prerequisite. Capture the source and deploy ID, allowed picker and controls, and a sanitized out-of-scope denial. [Login page][login] [Callback configuration][callback]

| Pack | Recipient | Prerequisite and owner | Expected holder-session evidence |
| --- | --- | --- | --- |
| 5.1 | Confirmed Outreach staff member | Access administrator resolves one verified Auth subject and the approved tenant, campaign and role, then applies or verifies the grant and audit. | Approved picker, registration and check-in. Unrelated campaign denied. |
| 5.2 | Huntsville lead | Authorized SowGo operator reads back the audited Huntsville-only coordinator role and five exact capabilities. R27-5 owns the session receipt. | Huntsville picker, registration and check-in. Minden denied. |
| 5.3 | Existing Outreach manager | Access administrator reconciles the standing permissions and Huntsville attachment with the reviewed scope and attributable audit. | Approved organization picker and Outreach management. Unrelated scope denied. |
| 5.4 | Requested Outreach manager | Auth Admin resolves the verified subject. Operator with `staff.manage` applies the reviewed SowGo directory link and Outreach permissions with audit. | SowGo picker and Outreach management. Unrelated tenant denied. |
| 5.5 | Bessemer lead | Outreach engineering clears canonical mapping. Auth Admin and authorized operator complete and verify the campaign-only grant. | Bessemer picker, registration and check-in. Huntsville and Minden denied. |
| 5.6 | Minden host | Auth Admin and authorized operator complete the verified subject, read-only assignment and audit. | Minden picker, roster and summary. Export, corrections and check-in unavailable. Huntsville denied. |

All six hosted session results remain **NOT PROVEN**. [Round 26 pack evidence][r26]

## Local verification

Pinned source `b77be3c225f3abd687abb73a84e48e574ee6f977`, Node `v24.22.3`. Four existing suites exited 0 with synthetic data and fixtures.

| Command | Observed result |
| --- | --- |
| `node tools/backend-tests/outreach-staff-session.dom.mjs` | 94 Outreach staff session and account-switch assertions passed. |
| `node tools/backend-tests/outreach-registration.test.mjs` | 95 Phase C database and security checks passed, including scoped view, no export, and expired assignment denial. |
| `node tools/backend-tests/outreach-registration.dom.mjs` | 94 Phase C DOM checks passed, including clearing protected content on denial or session expiry. |
| `node tools/backend-tests/outreach-callback-config.test.mjs` | 159 callback configuration and provider-policy assertions passed across 30 generated-page scenarios. |

Round 26 also recorded three isolated assignment replays for the host, local coordinator, and Outreach coordinator shapes. [Round 26 local replay evidence][r26]

[assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[callback]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/OUTREACH-AUTH-CALLBACK-CONFIG.md
[editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261022201357_operations_admin_security.sql#L329
[github]: https://api.github.com/repos/eaglevisiondigital/championlife
[login]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/outreach-login.html
[r19]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md
[r26]: https://github.com/eaglevisiondigital/championlife/blob/5106490da8be2224993ef05612cec13a8d9ccfcb/docs/acceptance/round-26/r26-5-named-access.md
