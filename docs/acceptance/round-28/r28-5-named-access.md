# Round 28 named Outreach access

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [GitHub metadata][github] · [Round 27 record][r27]

## Source and boundary

Round 27's published record at `70bb589f77a1cce5aae5251f298724f64bf8f606` staged six holder-session checks. It recorded four successful synthetic test suites and identified the Production Auth Admin and authorized Outreach operator as the grant owners. The fresh managed SQL context has no application actor. Account, scope and attributable audit receipts belong in the private access record. [Round 27 record][r27] · [Round 26 preparation][r26] · [Reviewed grant controls][grant]

An anonymous HEAD request to the normal login route on the PR #181 immutable preview returned `http_code=200 connect_code=200` and `curl_exit=0`. The SowGo origin returned `http_code=000 connect_code=403` and `curl_exit=56` with `CONNECT tunnel failed, response 403`. The reachable preview is pre-merge. The hosted prerequisites are a ready accessible deploy of current main, an effective Auth callback for that origin, a verified holder following the normal login path, and the relevant audited grant. The deployment owner supplies the exact-source deployment receipt. The Auth operator verifies the callback. The access administrator confirms the grant prerequisites below. [Login route][login] · [Callback configuration][callback]

## Hosted pack position 5

Run in the staged order after the relevant prerequisites clear. The holder uses the normal same-origin `/outreach-login.html?next=%2Fstaff-outreach-registration.html` route with a return to `/staff-outreach-registration.html`. Capture the origin, deploy ID, source SHA, allowed picker and controls, and the sanitized denial with no returned data. All six real-session results are **NOT PROVEN**. R28-2 owns the Huntsville receipt once. R28-5 owns the other five. [Prior staging][r27] · [Workspace source][workspace]

| Position | Role | Clearing owner and prerequisite | Expected receipt |
| --- | --- | --- | --- |
| 5.1 | Confirmed Outreach staff | The access administrator resolves the verified subject and reviewed tenant, campaign and role scope. The authorized operator verifies or applies the grant and obtains the attributable audit. | Approved picker, registration and check-in. Unrelated campaign denied. |
| 5.2 | Huntsville lead | The authorized Outreach operator applies the reviewed Huntsville coordinator assignment and records the attributable audit. R28-2 owns the holder-session evidence. | Huntsville picker, registration and check-in. Minden denied. |
| 5.3 | Existing Outreach manager | The access administrator reconciles installed authority with the private scope approval and recovers the attributable audit. | Approved organization picker and Outreach management. Unrelated scope denied. |
| 5.4 | Requested Outreach manager | The Production Auth Admin resolves the verified subject through the approved no-notification flow. The authorized staff operator reviews the linked People record, applies the approved SowGo authority and records the attributable audit. | SowGo picker and Outreach management. Unrelated tenant denied. |
| 5.5 | Bessemer lead | Outreach engineering resolves the canonical Bessemer mapping. Production Auth Admin and the authorized Outreach operator resolve the verified subject and apply the reviewed campaign-only coordinator scope and audit. | Bessemer picker, registration and check-in. Huntsville and Minden denied. |
| 5.6 | Minden host | Production Auth Admin resolves the verified subject through the approved no-notification flow. The authorized Outreach operator applies the reviewed campaign-only host assignment and records the attributable audit. | Minden picker, read-only roster and summary. Export, corrections, check-in and Huntsville unavailable. |

## Local verification

All commands exited 0 under Node `v24.22.3` on `b77be3c225f3abd687abb73a84e48e574ee6f977` using synthetic fixtures.

| Command | Observed result |
| --- | --- |
| `node tools/backend-tests/outreach-staff-session.dom.mjs` | `94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).` |
| `node tools/backend-tests/outreach-registration.test.mjs` | `95 Phase C database/security checks passed` |
| `node tools/backend-tests/outreach-registration.dom.mjs` | `94 Phase C DOM checks passed` |
| `node tools/backend-tests/outreach-callback-config.test.mjs` | `159 callback configuration/provider-policy assertions passed across 30 generated-page scenarios; no provider/account/message action` |

[github]: https://api.github.com/repos/eaglevisiondigital/championlife
[r26]: https://github.com/eaglevisiondigital/championlife/blob/5106490da8be2224993ef05612cec13a8d9ccfcb/docs/acceptance/round-26/r26-5-named-access.md
[r27]: https://github.com/eaglevisiondigital/championlife/blob/70bb589f77a1cce5aae5251f298724f64bf8f606/docs/acceptance/round-27/r27-5-named-access.md
[grant]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261022201357_operations_admin_security.sql#L329
[login]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/outreach-login.html
[callback]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/OUTREACH-AUTH-CALLBACK-CONFIG.md
[workspace]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/assets/js/outreach-registration-staff.js
