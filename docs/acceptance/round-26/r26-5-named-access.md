# Round 26 named Outreach access

December 1, 2026 CST. Source main `b77be3c225f3abd687abb73a84e48e574ee6f977`. Recipient labels follow the approved order in the private access record. No account, invitation, grant or assignment writes occurred.

## Round 25 establishment

GitHub resolved R25-5 at `0c263e5d4c9b9fd833a8a4e6133af36e402199dc`. The R25 production aggregate matched `0/1/1/0` Auth candidates in order and reported the four real sessions open at pack position 5. Its exact production and grant verdicts were as follows. [R25-5][r25-5] · [R23-5][r23-5]

| Recipient | R25 grant verdict | R25 session |
| --- | --- | --- |
| Confirmed Outreach staff member | “**NOT PROVEN**, named record gap. The Outreach access administrator identifies one verified subject and the exact approved tenant, campaign and role from the private access record, then applies or verifies the supported grant and audit.” | Staged, no current receipt |
| Huntsville lead | “**NOT PROVEN**, diagnosed and owned. The authorized SowGo operator applies the Huntsville-only `outreach_coordinator` shape below to campaign `338d0b6c-596e-43ea-9878-5b9baeb8aa24` for its reviewed effective period and records the resulting assignment and attributable audit. The management connector returned no operator actor.” | Staged, no current receipt |
| Existing Outreach manager | “**PROVEN** for installed authority. **NOT PROVEN** for approved scope and audit, diagnosed and owned. The Outreach access administrator reconciles both installed scopes and Huntsville attachment with the private approval and recovers the corresponding audit or records the reviewed reconciliation through the authorized operator.” | Staged, no current receipt |
| Requested Outreach manager | “**NOT PROVEN**, diagnosed and owned. Production Auth Admin provisions or resolves one verified subject privately via supported no-email provisioning where required. The authenticated `staff.manage` operator uses the reviewed active SowGo People/directory link, confers `outreach.view` and `outreach.manage`, checks separately approved campaign administration and records the audit.” | Staged, no current receipt |

R25-5 recorded `94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).`, `95 Phase C database/security checks passed`, `94 Phase C DOM checks passed` and three isolated assignment replays with exit 0. R23-5 already held the two Outreach manager login identifiers and staged all four real login proofs. R25-5 required a Bessemer lead login identifier. David supplied it on November 30, 2026 at 11:44 PM CST. No identity input is requested again for that lead. [R25-5][r25-5] · [R23-5][r23-5]

## Fresh production grant readback

The [callback configuration source][callback] names production project `exdocjbmylgxssanymjk`. Supabase management reported `Champion Life Platform`, `ACTIVE_HEALTHY`. The aggregate SELECT at 00:33:02 CST returned `sql_role=postgres`, `authenticated_actor=false` for `champion-life` and `sowgo`. Exact supplied identifiers and the confirmed staff member's exact normalized name were compared only against Auth and linked staff/People metadata. The output kept counts, effective scopes and capability keys. No identifier or per-record data was returned. It checked `active`, `revoked_at` and effective/expiration windows for grants and matched staff-action and `registration.access_changed` audit events for the subjects. Current authenticated recipient sessions require separate proof. [Production project][project] · [Staff editor][staff] · [Campaign editor][campaign-editor]

| Recipient | Auth match / confirmed / historical sign-in | Effective live grant and disposition |
| --- | --- | --- |
| Confirmed Outreach staff member | `0/0/0` on exact-name lookup | **NOT PROVEN**, named record gap. Directory, permissions, campaign admin, campaign assignment and matching audits were empty. The access administrator resolves one verified subject and the approved role/tenant/campaign set privately, then applies or verifies the supported grant and audit. |
| Huntsville lead | `1/1/1` | **NOT PROVEN**, diagnosed and owned. No effective directory, permission, campaign admin, campaign assignment or matching audit. The verified SowGo operator with current campaign `manage` and org-wide `staff.manage` applies and reads back the one-campaign `outreach_coordinator` grant below for its reviewed effective period. |
| Existing Outreach manager | `1/1/1` | **PROVEN** for installed grant. Effective directory revision `1` and campaign admin `manage` in each tenant, seven organization-wide keys in each and one effective Huntsville `internal_team` assignment. **NOT PROVEN** for approved scope/audit, diagnosed and owned. The access administrator reconciles both installed scopes and the Huntsville attachment against the private record and obtains the corresponding audit or records a reviewed correction. |
| Requested Outreach manager | `0/0/0` | **NOT PROVEN**, diagnosed and owned. Empty effective grant and audit. Production Auth Admin resolves or provisions one verified subject through the supported no-email setup. An authenticated operator with current `staff.manage` assigns the reviewed active SowGo People/directory link and `outreach.view` plus `outreach.manage`. Campaign `manage` requires its separate approved scope. Obtain the attributable audit. |
| Bessemer lead | `0/0/0` | **NOT PROVEN**, diagnosed and owned. Empty effective grant/audit and zero canonical SowGo `bessemer_al_2026` campaign matches. Close the target and Auth/operator dependencies below. |

The existing Outreach manager's seven organization-wide keys in each tenant were `followup.manage`, `followup.read`, `outreach.manage`, `outreach.view`, `people.create`, `people.read`, `people.update`. The Huntsville `internal_team` assignment has `view`, `registration.view`, `registration.manage`, `registration.export`, `checkin.manage`. The production SELECT accessed grant records through the management SQL context. Its `authenticated_actor=false` leaves the recorded application editor and attributable grant action gated. The connector has no Auth Admin user-provisioning action. [Assignment contract][assignment] · [Campaign editor][campaign-editor]

## Bessemer lead grant preparation

**PROVEN** for the role and scope package. The live SowGo Huntsville campaign `338d0b6c-596e-43ea-9878-5b9baeb8aa24` returned two effective verified `outreach_coordinator` assignments, with exactly `view`, `registration.view`, `registration.manage`, `registration.export`, `checkin.manage`. Use that grant shape with the approved effective-period discipline for canonical SowGo `bessemer_al_2026` only. The source-mapping candidate names the canonical Bessemer boundary and preserves the source records. [Assignment contract][assignment] · [Bessemer mapping][bessemer]

**NOT PROVEN** for the attachment, grant action and real session. Outreach engineering owns acceptance of the canonical, source-preserving Bessemer mapping. The Production Auth Admin resolves or provisions one verified subject privately via a supported no-email flow. The authorized SowGo operator applies the approved role and period on the canonical successful mapping, then reads back the single campaign grant and attributable `registration.access_changed` audit. The recipient login remains at pack position 5.5. [Campaign editor][campaign-editor] · [Login path][login]

## One-pass hosted pack position 5

**Partially effective.** A fresh anonymous HEAD to the staged login route returned `http_code=200 connect_code=200`, `curl_exit=0` on immutable preview `6b0d6b934ca9d250a75ceb0c`. R26-2 identified that deploy as the PR #181 transport preview, with a source SHA distinct from current main. The same path on `sowgo.org` returned `http_code=000 connect_code=403`, `curl: (56) CONNECT tunnel failed, response 403`, `curl_exit=56`. The probe used no account input. The exact-main deploy and callback remain prerequisites. [R25-5 pack][r25-5] · [Transport route][transport]

1. Netlify owner supplies a ready immutable origin/deploy ID with source readback equal to current main. R26-2 verifies HTTPS access to the exact origin. Auth operator confirms the effective provider callback for `/outreach-login.html?next=%2Fstaff-outreach-registration.html` at that origin. The callback policy source's older production-origin fixture is scoped to that origin. [Callback config][callback]
2. The appropriate owner in the table confirms the private grant/audit prerequisite. Each verified account holder uses their own ordinary session at `/outreach-login.html?next=%2Fstaff-outreach-registration.html`, with the verified same-origin return to `/staff-outreach-registration.html`. Record a sanitized receipt ID with source/deploy, allowed picker and controls, and the denied control response with zero visible records or totals. [Login page][login] · [Staff workspace][workspace]
3. Apply the six rows in order. All six hosted results are **NOT PROVEN**, diagnosed and owned pending the exact-main/callback boundary and the corresponding prerequisite. R26-2 owns 5.1 and 5.2. The Huntsville lead receipt has one owner. R26-5 owns 5.3–5.6. No account holder session ran this round. [R25-5 pack][r25-5]

| Position and owner | Input or clearing prerequisite | Evidence expected from the holder's genuine session |
| --- | --- | --- |
| 5.1 · R26-2 · Confirmed Outreach staff member | Access administrator resolves the approved verified subject, role, tenant and campaign set and records that grant/audit. | Approved picker with registration and check-in; designated out-of-scope campaign denied, showing zero rows or totals. |
| 5.2 · R26-2 · Huntsville lead | Authorized operator reads back audited `outreach_coordinator` and exact five keys on `338d0b6c-596e-43ea-9878-5b9baeb8aa24`. | Huntsville picker, registration and check-in; Minden `d26b8337-d215-42d3-ac3b-c771f7f07db7` denied, showing zero rows or totals. |
| 5.3 · R26-5 · Existing Outreach manager | Access administrator reconciles the installed Champion Life/SowGo grants and Huntsville scope against the private approval and audit. | Approved organization picker and Outreach management; separately designated unrelated scope denied, showing zero rows or totals. |
| 5.4 · R26-5 · Requested Outreach manager | Production Auth Admin resolves or provisions the verified subject; staff operator applies the approved SowGo People/directory link and Outreach keys with audit. | SowGo picker and Outreach management; unrelated tenant denied, showing zero rows or totals. |
| 5.5 · R26-5 · Bessemer lead | Canonical SowGo `bessemer_al_2026` mapping accepted, verified subject privately resolved, and audited `outreach_coordinator` grant in that campaign only. | Bessemer picker, registration and check-in; Huntsville and Minden both denied, showing zero rows or totals. |
| 5.6 · R26-5 · Selected Minden host | Production Auth Admin provisions the verified subject through the supported no-email setup. The authorized SowGo operator reads back an audited `host_pastor` grant on `d26b8337-d215-42d3-ac3b-c771f7f07db7` with `view`, `registration.view` and the December 19 cutoff. | Minden picker, read-only roster and summary. Export, correction and check-in unavailable. Huntsville denied, showing zero rows or totals. |

## Minden host assignment package

R26-4's fresh read-only SELECT at 00:32:14 CST identified SowGo tenant `d8c16880-d116-40d2-b851-522a0e510726`, campaign `minden_la_2026` / `minden-2026` (`d26b8337-d215-42d3-ac3b-c771f7f07db7`), host Living Word Church of Minden (`e34d3d76-fdca-48fb-947a-962f133d9567`), `registration_open`, campaign revision `4`, `total_assignments=0`, `active_effective_assignments=0`, `active_assignment_shapes=[]`. The assignment target is `public.outreach_campaign_assignments`, keyed by `(campaign_id,user_id)` and constrained to explicit role and capability keys. [Assignment contract][assignment] · [Pinned Minden manifest][manifest]

David list item (e) is **CLOSED**. David supplied the Minden host account email at 00:30 CST on December 1, 2026 and selected `host_pastor` on that date, recorded in his handoff input. The named local coordinator contact is recorded in the private access record in their contact role. The selected host grant is the platform-side action pending below. The fresh 00:37:09 CST management SELECT matched `auth_candidates=0`, `verified=0`, `prior_sign_in=0`, `target_assignments=0`, `effective_target_assignments=0`, `target_assignment_audits=0`, `authenticated_actor=false`. No message was sent. [Production project][project]

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

Both shapes scope to Minden exclusively, exclude export and expire at 2 PM CST on December 19, 2026 (`2026-12-19T20:00:00Z`). Both are **PROVEN** as locally rehearsed shapes for the confirmed attachment, and `host_pastor` is selected. The host assignment remains **NOT PROVEN**, diagnosed and owned. The Production Auth Admin provisions one verified subject in a supported non-email setup, and the authorized SowGo operator applies the prepared `host_pastor` assignment under their real operator identity. This environment has management SELECT capability and lacks both the Auth Admin action and an authenticated operator context. [R25-5 package][r25-5] · [Pinned runbook][runbook]

1. Use the supplied account identifier and `host_pastor` decision from the private access record. Re-read the exact tenant/campaign/host and cutoff, resolve one verified Auth subject through the platform-side no-email flow, and obtain the authority record for an active SowGo operator with campaign `manage` and organization-wide `staff.manage`.
2. In an isolated worktree at SowGo `e778cf0a999be530a1648a45c8cb8217e719fdb7`, apply the reviewed replay overlay. Copy the pinned Minden manifest privately, populate `approvedActorId` and exactly one assignment with `userId`, `role: host_pastor`, `capabilities: [view, registration.view]`, `expiresAt: 2026-12-19T20:00:00Z` and an attributable approval `reason`. Run `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>` and review the generated transaction. [Generator][generator] · [Reviewed replay overlay][patch]
3. The authorized operator applies the transaction with their authenticated actor bound for the audit. Read back one effective assignment with the selected keys and expiry, one attributable `registration.access_changed` audit, and zero new other-campaign or tenant-wide grants. Pack position 5.6 supplies the holder session's expected roster, controls and denial. [Campaign editor][campaign-editor] · [Pinned runbook][runbook]

## Repository visibility

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [R19-5][r19-5] · [GitHub metadata][github]

## Local evidence

Node `v24.22.3`, pinned main worktree, all these commands exited 0. The suites used synthetic data and local fixtures.

```text
$ node tools/backend-tests/outreach-staff-session.dom.mjs
94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).
$ node tools/backend-tests/outreach-registration.test.mjs
PASS view does not imply export
PASS same-session revocation immediate
PASS expired campaign registration assignment denied
95 Phase C database/security checks passed
$ node tools/backend-tests/outreach-registration.dom.mjs
PASS 403 clears protected content
PASS session expiry clears household
94 Phase C DOM checks passed
$ node tools/backend-tests/outreach-callback-config.test.mjs
159 callback configuration/provider-policy assertions passed across 30 generated-page scenarios; no provider/account/message action
```

The detached SowGo checkout and reviewed overlay matched the upstream source and known hash. `git apply --check` exited 0 against `e778cf0a999be530a1648a45c8cb8217e719fdb7`. Overlay SHA-256 `86794a1610e105b98553722340e37d93617cff75074ec72cf8f3188723f49fba`. [Reviewed replay overlay][patch]

The ephemeral replay applied the generated transactions against disposable PGlite with the Champion Life migration stack and synthetic approved users. Exact repeat and changed-repeat handling, attribution and isolation were checked for all three role shapes. Exit 0.

```text
PASS host_pastor: exact capabilities and cutoff, one attributable audit, idempotent replay, divergent replay refused, zero tenant-wide grant, other-tenant denial 42501
PASS local_coordinator: exact capabilities and cutoff, one attributable audit, idempotent replay, divergent replay refused, zero tenant-wide grant, other-tenant denial 42501
PASS outreach_coordinator: exact capabilities and cutoff, one attributable audit, idempotent replay, divergent replay refused, zero tenant-wide grant, other-tenant denial 42501
```

[assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[bessemer]: https://github.com/eaglevisiondigital/championlife/blob/7e408d78b88d983d3558aa5ade8f5787de5e4009/docs/BESSEMER-PRODUCTION-RELEASE-CANDIDATE.md#bessemer-mapping-and-preservation-proof
[callback]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/OUTREACH-AUTH-CALLBACK-CONFIG.md
[campaign-editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261022201357_operations_admin_security.sql#L329
[generator]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/manage.mjs
[github]: https://api.github.com/repos/eaglevisiondigital/championlife
[login]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/outreach-login.html#L169
[manifest]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/config/outreach/minden-2026.json
[patch]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch
[project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[r19-5]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md#L3
[r23-5]: https://github.com/eaglevisiondigital/championlife/blob/3b986b268a7696cf87721d7f8a51e6b91a184d39/docs/acceptance/round-23/r23-5-named-access.md
[r25-5]: https://github.com/eaglevisiondigital/championlife/blob/0c263e5d4c9b9fd833a8a4e6133af36e402199dc/docs/acceptance/round-25/r25-5-named-access.md
[runbook]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/OUTREACH-SETUP-RUNBOOK.md#L37
[staff]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261022201357_operations_admin_security.sql#L247
[transport]: https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/outreach-login.html?next=%2Fstaff-outreach-registration.html
[workspace]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/assets/js/outreach-registration-staff.js
