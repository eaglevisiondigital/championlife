# Round 36 named Outreach access

December 1, 2026 CST. Champion Life baseline `b77be3c225f3abd687abb73a84e48e574ee6f977`. Holder receipts completed `0/6`. Four holder logins and two grants remain **NOT PROVEN**. The visibility line remains **PROVEN**. The published positions below refer to the private access record for approved inputs and attributable receipts. [Main source][main] · [Round 35 handoff][r35]

## Round 35 establishment

The published R35-5 head is `608d9ac47f5baed356c68a5170cf227e4ed627ab`. It recorded “The six holder receipts are **NOT PROVEN (0/6)** and staged at positions 5.1–5.6.” Its execution summary reads “Round 35 accounts created, assignments written, notifications sent, and eligible holder sessions completed: `0/0/0/0`.” For the first two accounts, it adds “Positions 5.1 and 5.2 still need canonical identity linkage in the private record, which is an access administration step.” For the other four positions the same record says: [Round 35 handoff][r35]

> **Diagnosed-and-owned.** The Outreach access administrator reconciles the two installed organization scopes and the Huntsville attachment with the private approval, then obtains the attributable audit or records a separately authorized correction.

> **Diagnosed-and-owned.** Production Auth Admin resolves or provisions the verified subject via the approved no-notification procedure using the private approved email. An authenticated `staff.manage` operator verifies the active SowGo People link, applies the reviewed `outreach.view` and `outreach.manage` permissions and records the audit.

> **Diagnosed-and-owned.** Outreach engineering verifies acceptance of the source-preserving `bessemer_al_2026` mapping and live SowGo target. Production Auth Admin then resolves or provisions one verified subject using the approved private login input via the supported no-notification procedure. The authenticated SowGo operator applies the reviewed period and campaign-only `outreach_coordinator` role with `view`, `registration.view`, `registration.manage`, `registration.export`, and `checkin.manage`, then verifies the exact effective scope and attributable `registration.access_changed` audit.

> **Diagnosed-and-owned.** Production Auth Admin resolves or provisions one verified subject using the approved private login input via the supported no-notification procedure. The authorized SowGo operator binds the verified subject and attributable operator to the reviewed Minden manifest, applies `host_pastor` with `view` and `registration.view` through `2026-12-19T20:00:00Z`, then confirms the exact grant, attributable `registration.access_changed` audit and exclusive Minden scope.

Round 35 also quoted the visibility line issued by R32-5. Round 36 started with these same six staged receipts, the two approved but unexecuted grant paths, and the already-issued visibility line. [Round 35 handoff][r35] · [Issued line][r32]

## Fresh hosted boundary and production readback

Anonymous `curl` GET checks used `/outreach-login.html?next=%2Fstaff-outreach-registration.html` on each application origin. Only the immutable PR #181 callback answered. That deploy `6b0d6b934ca9d250a75ceb0c` contains the pre-merge source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. It proves callback transport on that origin. The three named public application origins and both Auth paths hit the same proxy boundary before the origin responded. [Immutable deploy][preview] · [Callback contract][callback]

| Origin or endpoint | Observed output |
| --- | --- |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | `HTTP 200 CONNECT 200`, exit `0` |
| `sowgo.org` | `HTTP 000 CONNECT 403`, `curl: (56) CONNECT tunnel failed, response 403`, exit `56` |
| `championlifechurch.netlify.app` | `HTTP 000 CONNECT 403`, `curl: (56) CONNECT tunnel failed, response 403`, exit `56` |
| `championlifefwb.com` | `HTTP 000 CONNECT 403`, `curl: (56) CONNECT tunnel failed, response 403`, exit `56` |
| `supabase.com/dashboard/project/exdocjbmylgxssanymjk/auth/users` | `HTTP 000 CONNECT 403`, `curl: (56) CONNECT tunnel failed, response 403`, exit `56` |
| `exdocjbmylgxssanymjk.supabase.co/auth/v1/health` | `HTTP 000 CONNECT 403`, `curl: (56) CONNECT tunnel failed, response 403`, exit `56` |

The pinned production management connector reported `Champion Life Platform`, `ACTIVE_HEALTHY`. A `SELECT` in that connector returned `sql_role=postgres`, `authenticated_actor=false`, `actor_claim=none`. The runtime capability read returned `campaign_manage=false`, `staff_manage=false`, `registration_view=false`. The standard read-only `outreach_registration_workspace('assignments', <canonical Minden>, '{}')` call returned `INVALID_ARGUMENT` with `SQLSTATE 42501: Registration access denied`. The available connector capabilities include management SQL SELECT and exclude the supported Auth Admin user-provisioning action. No authenticated application operator session was available. [Production project][project] · [Assignment service contract][editor] · [Supported Auth Admin action][auth-admin]

The scoped Auth, directory and campaign readback used only the approved exact input when supplied. Positions 5.1 and 5.2 used exact normalized staff directory or linked People names in the two approved organizations, leaving private canonical identity linkage to access administration. A historical sign-in indicates that a sign-in once occurred. A current receipt requires the authorized holder to sign in and evidence the controls. [Prior scoped readback][r26]

| Position | Auth matches / verified / historical sign-ins | Effective directory / campaign-admin scopes / campaign assignments |
| --- | --- | --- |
| 5.1 | `0/0/0` on scoped name link | `0/0/0` |
| 5.2 | `0/0/0` on scoped name link | `0/0/0` |
| 5.3 | `1/1/1` on approved exact input | `2/2/1` |
| 5.4 | `0/0/0` on approved exact input | `0/0/0` |

The production SELECT for the two approved grants returned the following. The Minden campaign target also read `registration_open`, revision `4`. The settled local coordinator designation is contact-only in the private record. A scoped read on the approved coordinator input returned `auth_candidates=0`, `exact_contact_rows=0` across SowGo and the host organization, and `target_assignments=0`. The designation is evidenced by the settled record, and there is no corresponding account, campaign assignment, or exact matching production People row. R36-4 received this outcome and the Minden readback for its track. [Round 26 Minden scope and manifest][r26] · [Production project][project]

| Position | Canonical SowGo target | Auth candidates / verified | Total / effective campaign assignments | Subject target assignments / attributable audits |
| --- | --- | --- | --- | --- |
| 5.5 | `bessemer_al_2026` absent | `0/0` | `0/0` | `0/0` |
| 5.6 | `minden_la_2026` matches `d26b8337-d215-42d3-ac3b-c771f7f07db7` | `0/0` | `0/0` | `0/0` |

Round 36 accounts created, assignments written, notifications sent and eligible holder sessions completed were `0/0/0/0`. The operator sequence stopped before provisioning. The Auth Users and Auth service probes hit the network boundary and the available connector lacked that action. The assignment preflight independently demonstrated the absence of an attributable actor. Bessemer also lacks the canonical mapped target. [Bessemer mapping candidate][bessemer]

## Closing verdicts and one-pass hosted pack

1. The preview operator supplies a Ready immutable origin whose source equals the reviewed main target. The Cloud network owner verifies CONNECT admission for that exact origin and the production Auth routes that the check requires. The Auth operator verifies the same-origin callback `/outreach-login.html?next=%2Fstaff-outreach-registration.html`. This round's dry run reached the pre-merge HTTP 200 callback and stopped at CONNECT 403 on the live origins and Auth endpoints.
2. The operators act in the order below, using the approved inputs at positions 5.1–5.6 in the private access record. Record a private reference for the verified Auth subject, the exact role and effective scope, and the authorized operator's audit. For position 5.5 require the accepted source-preserving campaign mapping first. For position 5.6 use the reviewed Minden manifest, selected host role and cutoff.
3. After the applicable grant preflight, the authorized holder exercises the ordinary login route in their own session. Capture the deploy, source, login landing, allowed controls and designated denial with zero protected rows or totals. R36-5 owns one receipt per holder. R36-2 uses the corresponding private receipt for post-login rendering and scope evidence on shared positions. [Round 35 pack][r35-pack]

| Position and item | Verdict | Closing owner and action | Hosted evidence required |
| --- | --- | --- | --- |
| 5.1 Confirmed Outreach staff login | NOT PROVEN | **Named record gap.** The Outreach access administrator recovers the verified subject and approved role, tenant and campaign link in the private access record. The authorized application operator verifies the effective grant and audit before the holder runs the callback. | Approved campaign picker, registration and check-in. Unrelated campaign denied. |
| 5.2 Huntsville lead login | NOT PROVEN | **Diagnosed-and-owned.** The Outreach access administrator binds the approved private input to the canonical verified subject. The authorized SowGo operator verifies or applies the reviewed Huntsville-only `outreach_coordinator` grant with audit. The holder then runs the callback. | Huntsville picker, registration and separate check-in. Minden denied. |
| 5.3 Existing Outreach manager login | NOT PROVEN | **Diagnosed-and-owned.** The Outreach access administrator reconciles two installed organization scopes and the Huntsville attachment against the approved private scope and obtains the audit or records a separately authorized correction. The holder then runs the callback. | Approved picker and Outreach management workspace. Unrelated scope denied. |
| 5.4 Requested Outreach manager login | NOT PROVEN | **Diagnosed-and-owned.** Production Auth Admin resolves or provisions the verified subject on the approved exact input using a supported no-notification procedure. An authenticated `staff.manage` operator verifies the active SowGo People link, applies the reviewed `outreach.view` and `outreach.manage` permissions and records the audit. The holder then runs the callback. | SowGo picker and Outreach management workspace. Unrelated tenant denied. |
| 5.5 Bessemer city-lead grant and login | NOT PROVEN | **Diagnosed-and-owned.** Outreach engineering verifies acceptance of the source-preserving `bessemer_al_2026` mapping and production SowGo target. Production Auth Admin then provisions the exact verified subject through the supported no-notification procedure. The authenticated SowGo operator applies and verifies the reviewed period and campaign-only `outreach_coordinator` with `view`, `registration.view`, `registration.manage`, `registration.export`, `checkin.manage` and attributable `registration.access_changed` audit. | Bessemer picker, registration and check-in. Huntsville and Minden denied. |
| 5.6 Minden host grant and login | NOT PROVEN | **Diagnosed-and-owned.** Production Auth Admin provisions the exact verified subject through the supported no-notification procedure. The authenticated SowGo operator applies and verifies the reviewed campaign-only `host_pastor` grant on `d26b8337-d215-42d3-ac3b-c771f7f07db7`, `view` and `registration.view` through `2026-12-19T20:00:00Z`, with an attributable `registration.access_changed` audit. | Minden-only roster and summary. Export, correction, writes and check-in unavailable. Huntsville denied. |
| Repository visibility | PROVEN | R32-5 issued “GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.” The current GitHub repository metadata returned `visibility=public`. | [Issued line][r32] · [GitHub metadata][github] |

## Local verification

Node `v24.22.3`, pinned main source, four commands each exited `0` on local synthetic fixtures. [Main source][main]

| Command | Observed output |
| --- | --- |
| `node tools/backend-tests/outreach-staff-session.dom.mjs` | `94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).` |
| `node tools/backend-tests/outreach-registration.test.mjs` | `95 Phase C database/security checks passed` |
| `node tools/backend-tests/outreach-registration.dom.mjs` | `94 Phase C DOM checks passed` |
| `node tools/backend-tests/outreach-callback-config.test.mjs` | `159 callback configuration/provider-policy assertions passed across 30 generated-page scenarios; no provider/account/message action` |

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[r35]: https://github.com/eaglevisiondigital/championlife/blob/608d9ac47f5baed356c68a5170cf227e4ed627ab/docs/acceptance/round-35/r35-5-named-access.md
[r35-pack]: https://github.com/eaglevisiondigital/championlife/blob/e8277f6fada7a682b6b5849af88d10e0b64cc901/docs/acceptance/round-35/r35-2-hosted-acceptance.md
[r32]: https://github.com/eaglevisiondigital/championlife/blob/91a298405f1557d4008f038e347e5984406380bb/docs/acceptance/round-32/r32-5-named-access.md
[r26]: https://github.com/eaglevisiondigital/championlife/blob/5106490da8be2224993ef05612cec13a8d9ccfcb/docs/acceptance/round-26/r26-5-named-access.md
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[callback]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/OUTREACH-AUTH-CALLBACK-CONFIG.md
[project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261022201357_operations_admin_security.sql#L329
[auth-admin]: https://supabase.com/docs/reference/javascript/auth-admin-createuser
[bessemer]: https://github.com/eaglevisiondigital/championlife/blob/7e408d78b88d983d3558aa5ade8f5787de5e4009/docs/BESSEMER-PRODUCTION-RELEASE-CANDIDATE.md#bessemer-mapping-and-preservation-proof
[github]: https://api.github.com/repos/eaglevisiondigital/championlife
