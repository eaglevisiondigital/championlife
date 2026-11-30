# Round 17 named Outreach access

Champion Life baseline `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. This record contains scoped readbacks and test results. Account identifiers and recipient-session evidence belong in the private access record.

## Grant and recipient-session evidence

Round 16 recorded, “Two Auth identities matched, each with prior sign-in and confirmed email. One lookup requires the canonical identity from the private access record, one verified identity requires an audited campaign grant, one installed grant requires reconciliation with its approval and attributable audit, and one exact login matched no Auth identity and requires authorized Auth provisioning and a reviewed grant.” The published [Round 16 record][r16] carries those results and points to the [Round 15 per-account record][r15]. The original Round 16 owner-task transcript remains a separate record gap. The task owner can supply its private account-level record to the authorized access administrator.

The Round 17 production SQL readback returned `sql_role=postgres, authenticated_actor=false`. For the named staff and coordinator rows, the query reported the following scoped results. Prior sign-in metadata shows a recorded sign-in event. Verification of the role-specific surfaces requires an attributable recipient session receipt.

| Account from access record | Scoped readback | Recipient session and closing action |
| --- | --- | --- |
| Confirmed Outreach staff member | `auth_candidates=0` under the supplied display name across the limited Auth profile, Staff directory and linked People lookup. | **NOT PROVEN.** The Outreach access administrator recovers the canonical verified Auth identity and approved scopes. The account holder verifies the intended campaign picker, registration and check-in surfaces and denial on an unassigned campaign in their own session. |
| Huntsville lead | `auth_candidates=1, confirmed=1, prior_sign_in=1`, with no effective directory, organization permission, campaign admin or campaign assignment rows attributable to this match. | **NOT PROVEN.** The authorized SowGo access operator records the reviewed Huntsville-only role and an attributable audit. The account holder verifies Huntsville registration and check-in totals and Minden isolation in their own session. R17-5 owns this proof and coordinated it with R17-2. |
| Existing Outreach manager | `auth_candidates=1, confirmed=1, prior_sign_in=1`. Effective directory, Outreach permissions and campaign management were observed in two organizations, with a Huntsville operational assignment. The two directory rows had no reviewed Person link and the checked attribution keys matched zero staff or campaign-access audit rows. | **NOT PROVEN.** The Outreach access administrator compares installed scope to the approval, reconciles the broader observed scope and recovers or records its reviewed audit. The account holder verifies the approved organization picker and Outreach management surfaces in their own session. |
| Requested Outreach manager | `auth_candidates=0` for the exact supplied login, with no attributable effective grant rows under that lookup. | **NOT PROVEN.** The authorized production Auth administrator resolves or provisions a verified identity through the approved private process. The `staff.manage` operator then records the reviewed People link, `outreach.view` and `outreach.manage` in the approved tenant, and any separately approved campaign-management capability. The account holder verifies the resulting scope in their own session. |

The anonymous read of the live outreach login and staff registration routes each stopped at the managed environment proxy. The environment operator owns routing to the staff origin and the approved production Auth path. The access administrator owns the separate grant and audit gaps. The recipient owns evidence from their authorized session. The sign-in form calls `signInWithOtp` with `shouldCreateUser: true`, so this run ended before initiating sign-in, sending a message or creating an account. [Sign-in code][login] · [Scoped grant editor][editor]

```text
curl: (56) CONNECT tunnel failed, response 403
HTTP=000 CONNECT=403
curl_exit=56
```

## Bessemer city-lead package

The private decision queue requests the Bessemer city lead's login/Auth email from David. [Round 16 queue entry][r16]

The two existing verified Huntsville coordinators corroborate the `outreach_coordinator` capability pattern. Apply that pattern exclusively to the canonical Bessemer campaign once the verified subject and approved target are available. The assignment includes `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`, with the reviewed effective period and audit. The production read returned `canonical_bessemer_campaigns=0`, `legacy_source_bridge_exists=false`, `verified_huntsville_pattern_assignments=2`. Outreach engineering owns the reviewed canonical campaign and legacy-source mapping for `bessemer_al_2026`. After that work and the identity input, the authorized operator reviews the one campaign assignment and audit. The account holder verifies Bessemer access and denial on Huntsville and Minden in their own session. [Assignment contract][assignment]

## Minden host package

The private decision queue requests the host account email for Living Word Minden and one role choice from David. [Round 16 queue entry][r16]

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

Both options attach to SowGo campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, code `minden_la_2026`, slug `minden-2026`. Both expire at the verified campaign end, Saturday, December 19, 2026 at 2 p.m. CST, and omit `registration.export`. R17-4 independently returned `registration_open`, `active_assignments=0`, and `shapes=[]`. The production metadata read identified one eligible operator with SowGo campaign `manage` and organization-wide `staff.manage`. The authorized identity and approval are resolved in the private workspace. [Assignment contract][assignment] · [Pinned SowGo manifest][manifest]

1. Record the supplied email and scope choice privately. Resolve one verified Auth subject and confirm the exact tenant, campaign, host and event end.
2. Have the authorized independent approver verify their `staff.manage` and campaign `manage` while using their own session. Record the approval in the private access record.
3. Review the existing assignment generator and use the reviewed replay correction in the isolated operator copy. Set `approvedActorId` and one assignment's `userId`, `role`, `capabilities`, `expiresAt` and approval `reason` in a private manifest. Generate the proposed transaction with `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>`. Review its exact scope against live metadata before the authorized operator applies it. The pinned SowGo `main` still resolves to `e778cf0a999be530a1648a45c8cb8217e719fdb7`. The existing patch returned `Checking patch tools/city-lifecycle/assign.sql...` with exit 0 under `git apply --check --verbose`. Outreach engineering owns adoption in the operator copy for the Round 15 replay defect `42702 column reference "capabilities" is ambiguous`. [Replay correction][replay]
4. Read back exactly one approved Minden assignment, keys, event expiry and attributable access audit. Verify the permitted controls in the account holder's session and verify that direct Huntsville navigation exposes no records or totals.

## Local regression results

The following existing tests used synthetic identities and a disposable database on the pinned Champion Life main. Their scope is local campaign authorization and session handling.

```text
$ node tools/backend-tests/outreach-staff-session.dom.mjs
94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).
$ node tools/backend-tests/outreach-registration.test.mjs
PASS campaign A cannot access B 2
PASS view does not imply export
PASS same-session revocation immediate
PASS expired campaign registration assignment denied
95 Phase C database/security checks passed
```

## Repository visibility

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [Round 16 line][r16] · [GitHub repository metadata](https://api.github.com/repos/eaglevisiondigital/championlife)

[r16]: https://github.com/eaglevisiondigital/championlife/blob/f73016fef12dad9a97030b697d808d5cb5d11f66/docs/acceptance/round-16/r16-5-named-access.md
[r15]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-named-access.md
[login]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/outreach-login.html#L169
[editor]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20260928172557_people_staff_v1.sql#L319
[assignment]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[manifest]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/config/outreach/minden-2026.json
[replay]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch
