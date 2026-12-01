# Round 35 named Outreach access

December 1, 2026 CST. This handoff verified against Champion Life main `b77be3c225f3abd687abb73a84e48e574ee6f977`. The six holder receipts are **NOT PROVEN (0/6)** and staged at positions 5.1–5.6. The repository visibility item is **PROVEN**. The report uses public proof positions and aggregate evidence. The approved login inputs and subject-level authority and audit records belong in the private access record. [Main source][main] · [Round 34 evidence][r34] · [Round 34 hosted pack][r34-pack]

## Standing record

Round 34 reported “Eligible holder sessions completed: `0/6`. Account creations, assignment writes and notifications: `0`” when establishing Round 33. Its own execution closed with “Accounts created, assignments written, notifications sent, and genuine current-main holder sessions completed this round: `0/0/0/0`.” Its positions 5.1–5.6, named closure forms and required holder evidence are preserved by reference. The earlier input request was superseded by the settled owner inputs. Positions 5.1 and 5.2 still need canonical identity linkage in the private record, which is an access administration step. [Round 34 verdicts and operator sequences][r34]

Round 34 specified these grant paths:

> Outreach engineering owns acceptance of the canonical Bessemer campaign mapping. Production Auth Admin resolves the approved verified subject through the supported no-notification path. The authorized SowGo operator applies the reviewed effective period and `outreach_coordinator` assignment on that campaign only, and captures an attributable audit.

> Production Auth Admin owns verification and provisioning of the approved subject through the supported no-notification path. The authorized SowGo operator owns applying and reading back the campaign-only `host_pastor` grant with `view` and `registration.view` through 2 PM CST on December 19, 2026, and recording the attributable audit. The approved local coordinator designation carries as a contact in the private package. [Round 34 named-access handoff][r34]

## Round 35 hosted and production boundary

- An anonymous GET of the staged Outreach login callback on the current-main alias returned `curl: (56) CONNECT tunnel failed, response 403`, `HTTP 000 CONNECT 403`, exit 56. The Production Auth Users console and its Auth service health endpoint each returned the same result. The immutable PR #181 callback returned `HTTP 200 CONNECT 200`, exit 0, at deploy `6b0d6b934ca9d250a75ceb0c` serving pre-merge source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. R35-2 independently determined partial reachability with the required current-main and production Auth surfaces unavailable. [Round 35 hosted handoff][r35-hosted] · [Immutable deploy][preview]
- The pinned production management connector reported `Champion Life Platform`, `ACTIVE_HEALTHY`. A management SELECT returned `sql_role=postgres`, `authenticated_actor=false`, with no authenticated claim. The production capability read returned `campaign_manage=false`, `staff_manage=false`, and `registration_view=false`. The standard read-only assignment RPC returned connector `INVALID_ARGUMENT` with database `SQLSTATE 42501: Registration access denied`. The available Supabase toolset offers management reads and lacks the Production Auth Admin user-provisioning operation. Both requested subjects are still unresolved and no grant action could be attributed to an authorized application operator from this session. [Assignment service contract][editor] · [Supported Auth Admin method][auth-admin]
- Production aggregate read for the approved SowGo campaign codes returned Bessemer `0`, Huntsville `1`, Minden `1`. For the canonical Minden target, it returned `registration_open`, revision `4`, attendee and volunteer intake enabled, waiver required with effective version `1`, and `0` total and effective assignments, effective host assignments and effective coordinator assignments. R35-4 independently confirmed the shared campaign state. The approved local coordinator contact is distinct from an assigned campaign role. [Bessemer candidate][bessemer] · [Round 35 Minden handoff][r35-minden]
- Management readback reviewed the six scoped inputs against the exact available approved email or the normalized directory/People name link. It confirmed one verified historical sign-in on an approved email and no current holder session. It left the grant audits open. The earlier 5.2 evidence came from a different approved exact input, so the access administrator still needs to bind it privately to the canonical subject before a grant or login can count. Identifiers and subject records are omitted. [Prior exact-input record][r26] · [Round 34 named-access handoff][r34]

## Verdicts and one-pass pack inputs

The Champion Life preview operator supplies a Ready immutable deploy with source equal to current main. The Cloud network owner verifies HTTPS admission for that origin and the production Auth routes. The Auth operator verifies the same-origin callback at `/outreach-login.html?next=%2Fstaff-outreach-registration.html`. Each listed operator binds the privately approved subject and grant before the authorized holder uses their normal session. Record the deploy and source, evidenced allow and deny controls with zero protected rows or totals out of scope, and the private receipt reference. The observed hosted boundary was the callback GET; no holder session was initiated. [Hosted staging positions][r34-pack] · [Round 35 hosted handoff][r35-hosted]

| Position and item | Verdict | Closing owner and action | Required holder evidence |
| --- | --- | --- | --- |
| 5.1 Confirmed Outreach staff login | NOT PROVEN | **Named record gap.** The Outreach access administrator recovers the verified subject and approved role, tenant and campaign binding in the private record. The authorized application operator verifies the effective grant and audit. | Approved campaign picker, registration and check-in. Unrelated campaign denied. |
| 5.2 Huntsville lead login | NOT PROVEN | **Diagnosed-and-owned.** The Outreach access administrator binds the approved private input to the canonical verified subject. The authorized SowGo operator verifies or applies the reviewed Huntsville-only `outreach_coordinator` grant with its attributable audit. R35-5 owns the single holder-login receipt. R35-2 owns the post-login scope and rendering check and cross-references this receipt. | Huntsville picker, registration and separate check-in. Minden denied. |
| 5.3 Existing Outreach manager login | NOT PROVEN | **Diagnosed-and-owned.** The Outreach access administrator reconciles the two installed organization scopes and the Huntsville attachment with the private approval, then obtains the attributable audit or records a separately authorized correction. | Approved picker and management workspace. Unrelated scope denied. |
| 5.4 Requested Outreach manager login | NOT PROVEN | **Diagnosed-and-owned.** Production Auth Admin resolves or provisions the verified subject via the approved no-notification procedure using the private approved email. An authenticated `staff.manage` operator verifies the active SowGo People link, applies the reviewed `outreach.view` and `outreach.manage` permissions and records the audit. | SowGo picker and management workspace. Unrelated tenant denied. |
| 5.5 Bessemer city-lead grant and login | NOT PROVEN | **Diagnosed-and-owned.** Outreach engineering verifies acceptance of the source-preserving `bessemer_al_2026` mapping and live SowGo target. Production Auth Admin then resolves or provisions one verified subject using the approved private login input via the supported no-notification procedure. The authenticated SowGo operator applies the reviewed period and campaign-only `outreach_coordinator` role with `view`, `registration.view`, `registration.manage`, `registration.export`, and `checkin.manage`, then verifies the exact effective scope and attributable `registration.access_changed` audit. | Bessemer picker, registration and check-in. Huntsville and Minden denied. |
| 5.6 Minden host grant and login | NOT PROVEN | **Diagnosed-and-owned.** Production Auth Admin resolves or provisions one verified subject using the approved private login input via the supported no-notification procedure. The authorized SowGo operator binds the verified subject and attributable operator to the reviewed Minden manifest, applies `host_pastor` with `view` and `registration.view` through `2026-12-19T20:00:00Z`, then confirms the exact grant, attributable `registration.access_changed` audit and exclusive Minden scope. | Minden-only roster and summary. Export, correction, writes and check-in unavailable. Huntsville denied. |
| Repository visibility | PROVEN | R32-5 issued “GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.” Fresh GitHub metadata returned `visibility=public`. | [Issued line][r32-vis] · [GitHub metadata][github] |

Round 35 accounts created, assignments written, notifications sent, and eligible holder sessions completed: `0/0/0/0`. Approved input and scope decisions for the Bessemer and Minden grants remain settled. [Prior scoped grant and manifest][r26]

## Local checks

All four commands exited 0 on Node `v24.22.3` at the pinned main source using synthetic identities and local fixtures.

| Command | Observed output |
| --- | --- |
| `node tools/backend-tests/outreach-staff-session.dom.mjs` | `94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).` |
| `node tools/backend-tests/outreach-registration.test.mjs` | `95 Phase C database/security checks passed` |
| `node tools/backend-tests/outreach-registration.dom.mjs` | `94 Phase C DOM checks passed` |
| `node tools/backend-tests/outreach-callback-config.test.mjs` | `159 callback configuration/provider-policy assertions passed across 30 generated-page scenarios; no provider/account/message action` |

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[r34]: https://github.com/eaglevisiondigital/championlife/blob/88f6dc9f7d76795a4450409938434dab76b78c82/docs/acceptance/round-34/r34-5-named-access.md
[r34-pack]: https://github.com/eaglevisiondigital/championlife/blob/2dc524b8b3c5259bbbcd5a6760ca4177d5a6b919/docs/acceptance/round-34/r34-2-hosted-acceptance.md#one-pass-hosted-pack
[r35-hosted]: https://github.com/eaglevisiondigital/championlife/tree/codex/r35-2-hosted-acceptance
[r35-minden]: https://github.com/eaglevisiondigital/championlife/tree/codex/r35-4-minden-closeout
[r32-vis]: https://github.com/eaglevisiondigital/championlife/blob/91a298405f1557d4008f038e347e5984406380bb/docs/acceptance/round-32/r32-5-named-access.md
[r26]: https://github.com/eaglevisiondigital/championlife/blob/5106490da8be2224993ef05612cec13a8d9ccfcb/docs/acceptance/round-26/r26-5-named-access.md
[bessemer]: https://github.com/eaglevisiondigital/championlife/blob/7e408d78b88d983d3558aa5ade8f5787de5e4009/docs/BESSEMER-PRODUCTION-RELEASE-CANDIDATE.md#bessemer-mapping-and-preservation-proof
[editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261022201357_operations_admin_security.sql#L329
[auth-admin]: https://supabase.com/docs/reference/javascript/auth-admin-createuser
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[github]: https://api.github.com/repos/eaglevisiondigital/championlife
