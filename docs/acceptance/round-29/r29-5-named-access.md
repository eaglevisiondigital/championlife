# Round 29 named Outreach access

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [GitHub metadata][github] · [Round 28 record][r28]

## Record and execution boundary

Round 28 staged all six holder sessions at hosted pack position 5. The published Round 28 Bessemer line names Outreach engineering for the canonical mapping, the Production Auth Admin for the verified subject, and an authorized Outreach operator for the reviewed campaign-only coordinator assignment and audit. The Minden line names the Production Auth Admin for the approved no-notification flow and the authorized Outreach operator for the reviewed campaign-only host assignment and audit. Individual Auth lookup and approval evidence belongs in the private access record. [Round 28 record][r28] · [Round 26 assignment package][r26]

Fresh production management readback on December 1, 2026 returned `sql_role=postgres` and `authenticated_actor=false`. The protected assignment read returned `42501: Registration access denied`. The Auth administration dashboard and the production project's Auth host returned `CONNECT tunnel failed, response 403` from the Cloud environment. The Supabase connector exposes management SQL and has no Auth Admin user creation operation. The supported server-only no-notification creation flow and the audited application assignment remain the owners' clearing actions. [Supabase Auth Admin reference][auth-admin] · [Campaign workspace access control][campaign-editor]

The Huntsville role pattern is `outreach_coordinator` with `view`, `registration.view`, `registration.manage`, `registration.export`, and `checkin.manage` on the reviewed campaign only. Outreach engineering owns the canonical Bessemer mapping before the operator can use that shape there. The selected Minden shape is `host_pastor` with `view` and `registration.view` on Minden only through 2 PM CST on December 19, 2026. Keep the ruled local coordinator designation in the private campaign package as a contact. The production campaign record exposes no verified coordinator contact destination. [Round 26 assignment package][r26] · [Pinned Minden manifest][minden] · [Assignment contract][assignment]

## One-pass hosted pack position 5

The Round 29 probe admitted the pre-merge PR #181 preview. The hosted checks need a reachable deploy of exact current main, the corresponding same-origin Auth redirect allowlist, and a live holder session after the reviewed grant and audit. The deploy owner verifies the ready artifact source and deploy ID, and the Auth operator verifies the callback. Use `/outreach-login.html?next=%2Fstaff-outreach-registration.html` at the verified origin and confirm the same-origin return to `/staff-outreach-registration.html`. Record the deploy ID, source SHA, scoped picker and controls, and a sanitized denial with zero out-of-scope records or totals. Keep holder-session receipts private. [Login route][login] · [Callback configuration][callback]

| Position | Role and receipt owner | Prerequisite and clearing owner | Expected holder-session receipt |
| --- | --- | --- | --- |
| 5.1 | Confirmed Outreach staff, R29-5 | Access administrator resolves one verified subject and the approved tenant, campaign and role. Authorized operator confirms or applies the reviewed grant and obtains the audit. | Approved picker, registration and check-in. Unrelated campaign denied. |
| 5.2 | Huntsville lead, R29-2 | Authorized SowGo operator applies and reads back the audited Huntsville-only coordinator scope for the reviewed effective period. | Huntsville picker, registration and check-in. Minden denied. R29-2 owns this receipt once. |
| 5.3 | Existing Outreach manager, R29-5 | Access administrator reconciles installed authority with the approved scope and recovers the audit or records an audited correction. | Approved organization picker and Outreach management. Unrelated scope denied. |
| 5.4 | Requested Outreach manager, R29-5 | Production Auth Admin resolves the subject through the approved no-notification flow. Authorized staff operator reviews the active People link, applies the approved SowGo permissions and captures the audit. | SowGo picker and Outreach management. Unrelated tenant denied. |
| 5.5 | Bessemer lead, R29-5 | Outreach engineering accepts the canonical Bessemer mapping. Production Auth Admin and authorized Outreach operator then resolve the verified subject and apply the reviewed campaign-only coordinator scope with audit. | Bessemer picker, registration and check-in. Huntsville and Minden denied. |
| 5.6 | Minden host, R29-5 | Production Auth Admin provisions a verified subject through the approved no-notification flow. Authorized Outreach operator applies and reads back the reviewed read-only Minden host assignment with the cutoff above and the attributable audit. | Minden picker, roster and summary. Export, corrections and check-in unavailable. Huntsville denied. |

All six holder sessions remain **NOT PROVEN**, staged at their positions. The Bessemer and Minden grant executions remain **NOT PROVEN**, diagnosed and owned at the provider and application operator boundaries above. The stored authority and the real login path are distinct proofs. [Round 28 pack baseline][r28]

## Local verification

All four commands exited 0 with Node `v24.22.3` using synthetic fixtures on `b77be3c225f3abd687abb73a84e48e574ee6f977`.

| Command | Observed result |
| --- | --- |
| `node tools/backend-tests/outreach-staff-session.dom.mjs` | `94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).` |
| `node tools/backend-tests/outreach-registration.test.mjs` | `95 Phase C database/security checks passed` |
| `node tools/backend-tests/outreach-registration.dom.mjs` | `94 Phase C DOM checks passed` |
| `node tools/backend-tests/outreach-callback-config.test.mjs` | `159 callback configuration/provider-policy assertions passed across 30 generated-page scenarios; no provider/account/message action` |

[github]: https://api.github.com/repos/eaglevisiondigital/championlife
[r28]: https://github.com/eaglevisiondigital/championlife/blob/bf591b771d77b7063a74db89b8987b4cfa5f31a7/docs/acceptance/round-28/r28-5-named-access.md
[r26]: https://github.com/eaglevisiondigital/championlife/blob/5106490da8be2224993ef05612cec13a8d9ccfcb/docs/acceptance/round-26/r26-5-named-access.md
[auth-admin]: https://supabase.com/docs/reference/javascript/auth-admin-createuser
[assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[campaign-editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261022201357_operations_admin_security.sql#L329
[callback]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/OUTREACH-AUTH-CALLBACK-CONFIG.md
[login]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/outreach-login.html
[minden]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/config/outreach/minden-2026.json
