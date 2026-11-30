# Round 18 named Outreach access

Champion Life start baseline `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. R18-2 reported the PR #181 merge into main at `b77be3c225f3abd687abb73a84e48e574ee6f977`. The production SQL readbacks and local tests below identify their respective surfaces. The public evidence uses the account labels of R17-5. The owner handoff maps the four labels to named recipients through the private access record. Role, scope and recipient-session receipts have separate proof states.

## Round 17 record

GitHub returned R17-5 at `6c60aff6b2af03a53e154546bbd63f5f0133fd31` and R16-5 at `f73016fef12dad9a97030b697d808d5cb5d11f66`. R18-1 reported that the owner task `6b0dd9df-7c64-83e8-9c12-8d0ebad4501f` returned `403 Forbidden`, `body=Domain forbidden` to the supported task read. The task owner owns recovery of that private final text. The following outcomes are from the retrievable branch record. [R17-5][r17] · [R16-5][r16]

R17-5 quoted R16-5 as follows.

> Two Auth identities matched, each with prior sign-in and confirmed email. One lookup requires the canonical identity from the private access record, one verified identity requires an audited campaign grant, one installed grant requires reconciliation with its approval and attributable audit, and one exact login matched no Auth identity and requires authorized Auth provisioning and a reviewed grant.

| Account label from R17-5 | R17-5 scoped readback and recipient outcome, verbatim |
| --- | --- |
| Confirmed Outreach staff member | `auth_candidates=0` under the supplied display name across the limited Auth profile, Staff directory and linked People lookup. **NOT PROVEN.** The Outreach access administrator recovers the canonical verified Auth identity and approved scopes. The account holder verifies the intended campaign picker, registration and check-in surfaces and denial on an unassigned campaign in their own session. |
| Huntsville lead | `auth_candidates=1, confirmed=1, prior_sign_in=1`, with no effective directory, organization permission, campaign admin or campaign assignment rows attributable to this match. **NOT PROVEN.** The authorized SowGo access operator records the reviewed Huntsville-only role and an attributable audit. The account holder verifies Huntsville registration and check-in totals and Minden isolation in their own session. R17-5 owns this proof and coordinated it with R17-2. |
| Existing Outreach manager | `auth_candidates=1, confirmed=1, prior_sign_in=1`. Effective directory, Outreach permissions and campaign management were observed in two organizations, with a Huntsville operational assignment. The two directory rows had no reviewed Person link and the checked attribution keys matched zero staff or campaign-access audit rows. **NOT PROVEN.** The Outreach access administrator compares installed scope to the approval, reconciles the broader observed scope and recovers or records its reviewed audit. The account holder verifies the approved organization picker and Outreach management surfaces in their own session. |
| Requested Outreach manager | `auth_candidates=0` for the exact supplied login, with no attributable effective grant rows under that lookup. **NOT PROVEN.** The authorized production Auth administrator resolves or provisions a verified identity through the approved private process. The `staff.manage` operator then records the reviewed People link, `outreach.view` and `outreach.manage` in the approved tenant, and any separately approved campaign-management capability. The account holder verifies the resulting scope in their own session. |

## Production readback and real-session remainders

The Champion Life Platform Supabase connector returned the following from a read-only operator-context check on production project `exdocjbmylgxssanymjk`.

```text
sql_role=postgres
authenticated_actor=false
workspace_context={"grants":[],"organizations":[]}
```

The named-grant editor requires an authenticated `staff.manage` actor and an active reviewed portal account link for the verified subject. The available Supabase connection exposed SQL reads. It had no production Auth Admin account-provisioning endpoint or attributable staff operator session. The normal outreach login invokes `signInWithOtp` with `shouldCreateUser:true`. The handoff stopped before that action, so the no-contact gate was preserved. R17-5 recorded `curl: (56) CONNECT tunnel failed, response 403` on anonymous live routes. R18-2 recorded the current managed runner boundary `HTTP/1.1 403 Forbidden`, `server: envoy`, `curl: (56) CONNECT tunnel failed, response 403`, and `http_code=000 connect_code=403`. R18-2 found a GitHub-hosted synthetic application route, run [46519039670][ci], which has no authorized named recipient sessions or grant authority. R18-5 owns the single named Huntsville-lead session proof in coordination with R18-2 after merge. The production recipient proof is open. [Current runner diagnosis][diagnosis] · [Sign-in source][login] · [Audited staff editor][editor] · [Auth Admin no-email provisioning reference][auth-admin]

| Account label | Fresh readback and real-login result | Closing owner and action |
| --- | --- | --- |
| Confirmed Outreach staff member | Scoped normalized display-name search across Auth profile, active linked People and staff directory returned `auth_candidates=0, confirmed=0, prior_sign_in=0`, with no attributable scoped rows. **NOT PROVEN** for verified identity, exact grant and recipient session. | Outreach access administrator recovers the canonical verified subject and approved scopes in the private access record. The holder verifies the campaign picker, each approved registration and check-in workspace, and denial on an unassigned campaign in their own session. |
| Huntsville lead | Exact supplied login matched `auth_candidates=1, confirmed=1, prior_sign_in=1, directories=[], permissions={}, campaign_administrators=[], campaign_assignments=[], matching_campaign_audits=0`. **NOT PROVEN** for grant and recipient session. | Authorized SowGo access operator uses the reviewed `outreach_coordinator` pattern solely on Huntsville campaign `338d0b6c-596e-43ea-9878-5b9baeb8aa24` for the approved effective period and reads back its audit. The holder then verifies Huntsville registration and check-in totals and denial of Minden data and totals. R18-5 owns that proof and it remains open. |
| Existing Outreach manager | Exact supplied login matched `auth_candidates=1, confirmed=1, prior_sign_in=1`. Two effective revision-1 directory rows and organization-wide permissions span `champion-life` and `sowgo`. Both organizations have campaign `manage`. One SowGo Huntsville `internal_team` assignment carries the five operations capabilities. `active_account_links=0, matching_staff_audits=0, matching_campaign_audits=0`. **NOT PROVEN** for approved effective scope, attributable audit and recipient session. | Outreach access administrator reconciles the two installed scopes with the earlier SowGo-only proposal and the authority for the installed grant, then recovers or records the attributable audit. The holder verifies the approved organization picker and Outreach management surfaces. |
| Requested Outreach manager | Exact supplied login matched `auth_candidates=0, confirmed=0, prior_sign_in=0`, with no attributable grant rows. **NOT PROVEN** for Auth identity, grant and recipient session. | Authorized production Auth administrator resolves or creates the account through the no-email admin path and verifies ownership privately. The authenticated `staff.manage` operator applies the reviewed linked directory row, `outreach.view`, `outreach.manage` and any separately approved campaign-management capability in the approved tenant. The holder verifies the resulting picker and Outreach surfaces. |

The existing manager's installed organization-wide keys in each of the two observed organizations were `followup.manage`, `followup.read`, `outreach.manage`, `outreach.view`, `people.create`, `people.read` and `people.update`, with `scoped_key_count=0` per organization. R15-5 identifies an active, reviewed SowGo directory link and `outreach.view` / `outreach.manage` as the requested-manager pattern, with campaign `manage` carried separately. [Earlier approval and grant record][r15] · [Scoped staff model][editor]

The route closing pack is to confirm the approved staff origin and production Auth path, have the access operator complete any attributable audited action in their own session, and capture the holder's independent successful sign-in return, exact deployed page and rendered approved scope. Scope validation uses aggregate counts and the permitted controls. The Huntsville receipt must also confirm that Minden exposes neither records nor counts to that identity. Recipients retain control of their own sign-in and the approved access administrator retains the private evidence.

## Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

**PROVEN** for grant shape. Production returned two verified active Huntsville `outreach_coordinator` campaign assignments with `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`. The assigned Huntsville lead's identity currently has zero installed grant rows. The two existing verified city-coordinator scopes supply the proposed shape. Apply those exact capabilities to the canonical SowGo Bessemer campaign for the reviewed effective period, after the identity and target are verified. The operator records the one campaign grant and audit. The holder verifies Bessemer registration and check-in controls and denial of Huntsville and Minden records and counts. [Campaign assignment contract][assignment] · [R17-5][r17]

**NOT PROVEN** for grant-ready production campaign mapping. Production returned `canonical_bessemer_campaigns=0, legacy_source_bridge_exists=false`. The historical candidate targets an earlier baseline and describes preservation for `bessemer_al_2026`. Outreach engineering owns the compatible, reviewed release of the canonical campaign and accepted legacy-source mapping, then must verify the target before a scoped grant can execute. [Historical mapping candidate][bessemer]

## Minden host grant package

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

**PROVEN** for the two scoped grant shapes and attachment point. Each attaches only to SowGo campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, code `minden_la_2026`, slug `minden-2026`, host Living Word Church of Minden. Both expire at the verified campaign end, Saturday, December 19, 2026 at 2 p.m. CST, and omit `registration.export`. R18-4's independent readback confirmed `status=registration_open, campaign_revision=4, total_assignments=0, active_effective_assignments=0, active_assignment_shapes=[]`. R18-5 confirmed the target and event end and returned `eligible_sowgo_approvers=1` for a verified current operator meeting the campaign `manage` and organization `staff.manage` checks. [Campaign assignment contract][assignment] · [Pinned SowGo manifest][manifest]

1. Record the supplied email and one role choice privately. Resolve one verified Auth subject using the authorized production Auth path. Check the campaign UUID and local host against the live record and confirm the event-end expiry.
2. In the approved operator workspace, have the authorized independent approver verify their own effective SowGo campaign `manage` and organization `staff.manage`. Record the reviewed approval privately.
3. Pin SowGo at `e778cf0a999be530a1648a45c8cb8217e719fdb7`. Apply the archived replay correction to the isolated operator copy. Set the private manifest's `approvedActorId` and exactly one assignment's `userId`, `role`, `capabilities`, `expiresAt` and `reason`. Run `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>` and review the proposed transaction's scope. The authorized operator applies it in the approved access administration channel. [Replay correction][replay] · [Generator][generator]
4. Read back one effective Minden assignment, exact keys and expiry, and the attributable `registration.access_changed` audit. Confirm the transaction added zero unrelated campaign or tenant grants. The account holder verifies the allowed controls in their own session and direct Huntsville navigation denies records and totals.

The prior replay defect `42702 column reference "capabilities" is ambiguous` stems from names shared by the PL/pgSQL variables and table columns. The archived patch renames the variables. The R18-5 isolated SowGo checkout applied that patch cleanly and generated each scoped manifest with a synthetic approver and subject. Production use remains with the authorized operator using the exact reviewed manifest.

```text
Checking patch tools/city-lifecycle/assign.sql...
Applied patch tools/city-lifecycle/assign.sql cleanly.
PASS host_pastor one SowGo Minden assignment ["view","registration.view"] expires 2026-12-19T14:00:00-06:00
PASS local_coordinator one SowGo Minden assignment ["view","registration.view","registration.manage","checkin.manage"] expires 2026-12-19T14:00:00-06:00
```

The role and email inputs are David-step-only. No Minden host account or assignment was created.

## Local regression evidence

On the start baseline, the existing synthetic DOM session and disposable PostgreSQL-compatible registration suites passed.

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

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [R17-5][r17] · [R16-5][r16] · [Fresh GitHub metadata][repo]

[r17]: https://github.com/eaglevisiondigital/championlife/blob/6c60aff6b2af03a53e154546bbd63f5f0133fd31/docs/acceptance/round-17/r17-5-named-access.md
[r16]: https://github.com/eaglevisiondigital/championlife/blob/f73016fef12dad9a97030b697d808d5cb5d11f66/docs/acceptance/round-16/r16-5-named-access.md
[r15]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-named-access.md
[assignment]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[bessemer]: https://github.com/eaglevisiondigital/championlife/blob/7e408d78b88d983d3558aa5ade8f5787de5e4009/docs/BESSEMER-PRODUCTION-RELEASE-CANDIDATE.md#bessemer-mapping-and-preservation-proof
[ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670
[diagnosis]: https://github.com/eaglevisiondigital/championlife/commit/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1
[login]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/outreach-login.html#L169
[editor]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20260928172557_people_staff_v1.sql#L319
[auth-admin]: https://supabase.com/docs/reference/javascript/auth-admin-createuser
[manifest]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/config/outreach/minden-2026.json
[generator]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/manage.mjs
[replay]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch
[repo]: https://api.github.com/repos/eaglevisiondigital/championlife
