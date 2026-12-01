# Round 21 named Outreach access

November 30, 2026 · Champion Life main `b77be3c225f3abd687abb73a84e48e574ee6f977` at the start of this handoff. GitHub returned that SHA for `refs/heads/main`. The account labels match the published Round 20 record. Exact login identifiers and recipient receipts belong in the private access record.

## Prior record

GitHub returned `ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d` for R20-5. Its per-account closing text is reproduced below. R21-1 separately recorded the access boundary for the Round 20 owner transcript. The task route returned HTTP 403 and `Domain forbidden`. The Round 20 owner or an authorized reviewer can recover the final transcript from the owner task record. [R20-5][r20-5] · [R21-1][r21-1]

| Account label | R20-5 closing text |
| --- | --- |
| Confirmed Outreach staff member | “**NOT PROVEN.** The Outreach access administrator recovers the canonical verified subject and approved scopes from the private access record. The holder supplies the approved picker, registration and check-in surfaces and an outside-scope denial after hosted access is effective. R20-2 owns the separate exact-main dashboard acceptance item.” |
| Huntsville lead | “**NOT PROVEN.** The authorized SowGo operator applies the reviewed Huntsville-only city-lead grant for its approved effective period and reads the audit. The holder supplies Huntsville registration and check-in totals and the Minden denial. R20-5 owns this single named recipient-session proof for the round.” |
| Existing Outreach manager | “**NOT PROVEN** for approved scope, audit and real session. The access administrator reconciles installed dual-organization access with the approved scope in the private record and recovers the attributable audit or performs the reviewed reconciliation. The holder supplies the approved picker and Outreach management surfaces.” |
| Requested Outreach manager | “**NOT PROVEN** for Auth, grant and real session. Production Auth Admin resolves or provisions the identity through the supported no-email method and verifies ownership privately. The authenticated `staff.manage` operator applies the reviewed SowGo directory link and Outreach permissions. The holder supplies the approved picker and management surfaces.” |

R19-5 stated, “Reviewed the prior access evidence and prepared the scoped Outreach grant shapes. Current recipient-session verification remains open. The managed preview route returned `curl: (56) CONNECT tunnel failed, response 403` and `http_code=000`. No accounts, grants, or assignments were changed.” R20-5 quotes the four R19-6 account rows and the R18-5 evidence behind them. [R19-5][r19-5] · [R20-5][r20-5]

R20-5 published local output of “94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).” Its other two local suite totals were “95 Phase C database/security checks passed” and “94 Phase C DOM checks passed”. [R20-5][r20-5]

## Round 21 reads and recipient sessions

The Supabase management connector reported Champion Life Platform `exdocjbmylgxssanymjk` as `ACTIVE_HEALTHY`. A read-only SELECT returned `sql_role=postgres, authenticated_actor=false, campaign_assignments_present=true, legacy_source_bridge_exists=false`. The connector has no production Auth Admin create-user operation. The audited staff editor requires an authenticated actor with `staff.manage` and a reviewed, verified account link. The city assignment also requires an attributable authorized operator. The application login uses `signInWithOtp` with `shouldCreateUser:true`. All reads in this handoff returned counts or scope and capability labels. No Auth, grant, invitation or assignment writes occurred. [Staff editor][staff-editor] · [Sign-in source][login] · [Auth Admin documentation][auth-admin] · [Campaign assignments][assignment]

R21-2 read the environment's effective restricted network policy with `state=enforced`, `allowed_hosts=[]` and the package managers preset. On **BRANCH STILL EMPTY**, R21-5 made one anonymous HEAD request to PR #181's immutable preview on `/outreach-login.html?next=%2Fstaff-outreach-registration.html`. This is the dry-run boundary for all four recipients. [R21-2][r21-2] · [Preview request URL][preview]

```text
curl: (56) CONNECT tunnel failed, response 403
http_code=000 connect_code=403
curl_exit=56
```

| Account label | Fresh attempt and readback | Recipient verdict and closing owner |
| --- | --- | --- |
| Confirmed Outreach staff member | Normalized name against Auth profile metadata, staff directory and active linked People returned `auth_candidates=0, confirmed=0, prior_sign_in=0`; zero attributable effective directory, permission, campaign grant or audit rows in Champion Life or SowGo. Exact login HEAD stopped at CONNECT 403. | **NOT PROVEN**, named access record gap and hosted boundary. The access administrator recovers the canonical verified subject and approved tenant and campaign scopes from the private access record. The holder supplies the approved picker, registration and check-in controls, and an outside-scope denial after hosted access is effective. |
| Huntsville lead | Exact supplied login returned `auth_candidates=1, confirmed=1, prior_sign_in=1, directory_revisions=[], dated_permission_rows=[], campaign_administrators=[], campaign_assignments=[], matching_campaign_audits=0`. Exact login HEAD stopped at CONNECT 403. | **NOT PROVEN**, diagnosed and owned. The authorized SowGo operator applies the reviewed Huntsville-only grant for its approved period and records its attributable audit. The holder supplies Huntsville registration and check-in totals and Minden denial. R21-5 owns this round's single named recipient proof. R21-2 owns exact-main dashboard acceptance. |
| Existing Outreach manager | Exact supplied login returned `auth_candidates=1, confirmed=1, prior_sign_in=1`. The read returned revision-1 directories, seven dated organization permission keys and campaign `manage` rows in each of `champion-life` and `sowgo`; one SowGo Huntsville `internal_team` assignment with five operations keys; `department_scoped_rows=0, active_account_links=0, matching_staff_audits=0, matching_campaign_audits=0`. Exact login HEAD stopped at CONNECT 403. | **NOT PROVEN** for approved scope, audit and recipient session, diagnosed and owned. The access administrator matches the installed access to the reviewed scope and recovers its audit or performs the reviewed reconciliation through an authorized operator. The holder supplies the approved picker and Outreach management controls. |
| Requested Outreach manager | Exact supplied login returned `auth_candidates=0, confirmed=0, prior_sign_in=0`; zero attributable effective directory, permission, campaign grant or audit rows in Champion Life or SowGo. Exact login HEAD stopped at CONNECT 403. | **NOT PROVEN**, diagnosed and owned. The Auth administrator resolves one verified subject or uses the supported no-email provisioning method and verifies ownership privately. The authorized `staff.manage` operator applies the reviewed staff link and permissions. The holder supplies the approved picker and management controls. |

The manager's seven dated keys in both organizations were `followup.manage`, `followup.read`, `outreach.manage`, `outreach.view`, `people.create`, `people.read` and `people.update`. The requested-manager pattern uses an active SowGo directory link, `outreach.view` and `outreach.manage`; the operator confirms whether the separately granted campaign `manage` row belongs to the approved scope. See the individual closing actions above. [R20-5 pattern][r20-5] · [Staff editor][staff-editor]

### One-pass recipient verification

1. David publishes the corrected Cloud allowlist as packaged by R21-2. Repeat the anonymous HEAD probe once and record upstream HTTP. The hosted owner supplies the approved exact-main deploy ID and URL and verifies that its login and callback targets are approved for that origin. The pinned immutable PR #181 host is the transport probe. R21-2 owns the exact-main dashboard acceptance. [R21-2][r21-2]
2. The named owner for each row closes the private identity, grant or audit remainder using the identifiers in the access record. For the Huntsville lead, use SowGo campaign `338d0b6c-596e-43ea-9878-5b9baeb8aa24`, role `outreach_coordinator`, and the five reviewed campaign keys under Bessemer below. Capture one confirmed identity match, the approved scope and effective period, and the attributable audit. [Campaign assignments][assignment] · [R20-5][r20-5]
3. In their own authorized session, each holder opens `/staff-outreach-registration.html` and the approved Outreach management workspace. Record the deploy ID, successful Auth return, picker options and rendered controls privately. The Huntsville lead supplies separate Huntsville registration and check-in totals and denial for direct Minden navigation to `d26b8337-d215-42d3-ac3b-c771f7f07db7`, with zero disclosed rows or totals. The staff member uses the approved picker set and an unassigned campaign. The managers confirm the approved organization picker and management controls and use a campaign outside the approved scope to verify denial. [Staff workspace][staff-ui]

## Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

**PROVEN** for role shape. Two active verified Huntsville assignments match the SowGo `outreach_coordinator` pattern. Apply that role only to the canonical SowGo Bessemer campaign `bessemer_al_2026` for its reviewed effective period with `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`. [Campaign assignments][assignment]

**NOT PROVEN** for attachment and grant. A fresh production read reported `canonical_bessemer_campaigns=0, legacy_source_bridge_exists=false`. Outreach engineering owns releasing and accepting a compatible campaign mapping that preserves its legacy source. After mapping acceptance and receipt of the supplied email, the authorized operator resolves the verified subject, applies the reviewed single-campaign grant, and reads its one active assignment and audit. The holder then records Bessemer controls and Huntsville and Minden denial with zero disclosed rows or totals. [Bessemer candidate and preservation proof][bessemer]

## Minden host grant

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

**PROVEN** for both grant shapes and their attachment. Both roles attach only to SowGo campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, `minden_la_2026`, slug `minden-2026`. Their expiry is the event end of December 19, 2026 at 2 p.m. CST, or `2026-12-19T20:00:00Z`. Each role omits `registration.export`. R21-5 confirmed the event cutoff and linked host organization through the Supabase connector, matching the pinned manifest. R21-4 independently read `tenant_id=d8c16880-d116-40d2-b851-522a0e510726, host_organization_id=e34d3d76-fdca-48fb-947a-962f133d9567, status=registration_open, campaign_revision=4, total_assignments=0, active_effective_assignments=0, active_assignment_shapes=[]`. **DAVID-STEP-ONLY** for supplying the account email and selecting one scope. [R21-4][r21-4] · [Pinned Minden manifest][manifest] · [Campaign assignments][assignment]

1. Record the supplied email and David's role choice privately. Re-read the exact SowGo campaign, linked host and event end. The production Auth administrator resolves one verified subject or uses the approved no-email creation path and verifies ownership privately.
2. The independent authorized SowGo approver confirms their own effective campaign `manage` and organization `staff.manage` and records the approval privately.
3. Use SowGo commit `e778cf0a999be530a1648a45c8cb8217e719fdb7` and the already reviewed replay correction in the isolated operator copy. Set the private manifest's `approvedActorId` and exactly one assignment's `userId`, `role`, `capabilities`, `expiresAt` and `reason`. Generate the transaction with `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>`. The authorized operator reviews the exact tenant, campaign, subject, role, capabilities and expiry, then applies it. Outreach engineering owns adoption of the replay correction in the operator copy. The archived cause is the original `42702 column reference "capabilities" is ambiguous` on identical replay. [Generator][generator] · [Replay correction][replay] · [Prior synthetic replay evidence][r20-5]
4. Read back one active Minden assignment with the exact keys and expiry, one attributable `registration.access_changed` audit, and zero cross-campaign or tenant-wide additions. The holder's authorized session supplies the Minden picker and role-specific controls and confirms direct Huntsville denial with zero disclosed rows or totals.

## Repository visibility

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [GitHub repository metadata](https://api.github.com/repos/eaglevisiondigital/championlife)

R19-5 issued that line, R20-5 quoted it, and the current GitHub repository metadata returned `visibility=public`. [R19-5][r19-5] · [R20-5][r20-5]

## Round 21 local preflight

Ran all three existing suites at the verified starting main with Node 22.23.5. All exited 0. The database and browser-DOM fixtures were local.

```text
$ node tools/backend-tests/outreach-staff-session.dom.mjs
94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).
$ node tools/backend-tests/outreach-registration.test.mjs
PASS campaign A cannot access B 2
PASS view does not imply export
95 Phase C database/security checks passed
$ node tools/backend-tests/outreach-registration.dom.mjs
PASS 403 clears protected content
PASS session expiry clears household
94 Phase C DOM checks passed
```

[r19-5]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md
[r20-5]: https://github.com/eaglevisiondigital/championlife/blob/ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d/docs/acceptance/round-20/r20-5-named-access.md
[r21-1]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-1-round20-establishment
[r21-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-2-hosted-acceptance
[r21-4]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-4-minden-closeout
[staff-editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20260928172557_people_staff_v1.sql#L319
[login]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/outreach-login.html#L169
[staff-ui]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/assets/js/outreach-registration-staff.js
[auth-admin]: https://supabase.com/docs/reference/javascript/auth-admin-createuser
[preview]: https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/outreach-login.html?next=%2Fstaff-outreach-registration.html
[assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[bessemer]: https://github.com/eaglevisiondigital/championlife/blob/7e408d78b88d983d3558aa5ade8f5787de5e4009/docs/BESSEMER-PRODUCTION-RELEASE-CANDIDATE.md#bessemer-mapping-and-preservation-proof
[manifest]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/config/outreach/minden-2026.json
[generator]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/manage.mjs
[replay]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch
