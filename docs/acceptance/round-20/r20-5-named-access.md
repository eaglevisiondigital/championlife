# Round 20 named Outreach access

Reviewed Champion Life main `b77be3c225f3abd687abb73a84e48e574ee6f977` on November 30, 2026. The public record retains the account labels from Round 18. The private access record carries exact login identifiers and recipient evidence.

## Round 19 record

R19-5 stated, “Reviewed the prior access evidence and prepared the scoped Outreach grant shapes. Current recipient-session verification remains open. The managed preview route returned `curl: (56) CONNECT tunnel failed, response 403` and `http_code=000`. No accounts, grants, or assignments were changed.” Its published branch supplies an aggregate outcome. R19-6 supplies the per-account verdicts and R18-5 supplies the underlying per-account readback. [R19-5][r19-5] · [R19-6][r19-6] · [R18-5][r18-5]

| Account label | R19-6 item's outcome and owner, verbatim |
| --- | --- |
| Confirmed Outreach staff member | “Outreach staff recipient verification \| NOT PROVEN \| Access administrator and authorized holder need canonical subject, approved scope and recipient session evidence.” |
| Huntsville lead | “Huntsville city lead grant and recipient \| NOT PROVEN \| Authorized Outreach operator and holder need grant/audit and recipient verification. R19-5 owns the verification track.” |
| Existing Outreach manager | “Existing Outreach manager recipient verification \| NOT PROVEN \| Access administrator and authorized holder need resolved approved scope and recipient evidence.” |
| Requested Outreach manager | “Pending Outreach manager grant and recipient \| NOT PROVEN \| Auth administrator, authorized grant operator and account holder need verified identity, approved scope and recipient evidence.” |

R18-5 reported `auth_candidates=0, confirmed=0, prior_sign_in=0` for the confirmed staff member and the requested manager. The verified Huntsville lead had `directories=[], permissions={}, campaign_administrators=[], campaign_assignments=[], matching_campaign_audits=0`. The existing manager had “Two effective revision-1 directory rows and organization-wide permissions span `champion-life` and `sowgo`. Both organizations have campaign `manage`. One SowGo Huntsville `internal_team` assignment carries the five operations capabilities. `active_account_links=0, matching_staff_audits=0, matching_campaign_audits=0`.” [R18-5][r18-5]

## Production readback and recipient sessions

The connected Supabase project reported Champion Life Platform `exdocjbmylgxssanymjk`, `ACTIVE_HEALTHY`. Aggregate SELECTs returned `sql_role=postgres`, `authenticated_actor=false`, `workspace_context={"grants":[],"organizations":[]}` and `campaign_assignments_present=true`. The audited grant path requires an attributable `staff.manage` operator and a reviewed account link for staff organization grants. The available connector provides SQL reads and lacks the production Auth Admin create-user operation and authenticated staff operator context. The application login uses `signInWithOtp` with `shouldCreateUser:true`. The managed request stopped before login, with zero accounts, grants, invitations or assignment changes. [Audited staff editor][staff-editor] · [Sign-in source][login] · [Auth Admin no-email method][auth-admin]

R20-2 established **BRANCH STILL EMPTY** with enforced network policy `allowed_hosts: []`. At 6:45:53 p.m. CST, the R20-5 HEAD request to the immutable PR #181 host, path `/outreach-login.html?next=%2Fstaff-outreach-registration.html`, returned the following transport evidence. This first credential-free request is the dry-run boundary for all four recipients. [R20-2][r20-2] · [PR #181 preview][preview]

```text
HTTP/1.1 403 Forbidden
server: envoy
http_code=000 connect_code=403
curl_exit=56
curl: (56) CONNECT tunnel failed, response 403
```

| Account label | Round 20 attempt and readback | Real-session verdict and closing action |
| --- | --- | --- |
| Confirmed Outreach staff member | normalized name lookup across Auth profile, staff directory and active linked People returned `auth_candidates=0, confirmed=0, prior_sign_in=0` and zero attributable effective directory, permission or campaign rows. Login HEAD returned the shared CONNECT 403. | **NOT PROVEN.** The Outreach access administrator recovers the canonical verified subject and approved scopes from the private access record. The holder supplies the approved picker, registration and check-in surfaces and an outside-scope denial after hosted access is effective. R20-2 owns the separate exact-main dashboard acceptance item. |
| Huntsville lead | Exact supplied login returned `auth_candidates=1, confirmed=1, prior_sign_in=1, directories=[], permissions=[], campaign_administrators=[], campaign_assignments=[], matching_campaign_audits=0`. Login HEAD returned the shared CONNECT 403. | **NOT PROVEN.** The authorized SowGo operator applies the reviewed Huntsville-only city-lead grant for its approved effective period and reads the audit. The holder supplies Huntsville registration and check-in totals and the Minden denial. R20-5 owns this single named recipient-session proof for the round. |
| Existing Outreach manager | Exact supplied login returned `auth_candidates=1, confirmed=1, prior_sign_in=1`. Each of `champion-life` and `sowgo` has a revision-1 directory row, seven effective organization keys and campaign `manage`. SowGo Huntsville has one `internal_team` assignment with the five city operations keys. Readback returned `active_account_links=0, matching_staff_audits=0, matching_campaign_audits=0`. Login HEAD returned the shared CONNECT 403. | **NOT PROVEN** for approved scope, audit and real session. The access administrator reconciles installed dual-organization access with the approved scope in the private record and recovers the attributable audit or performs the reviewed reconciliation. The holder supplies the approved picker and Outreach management surfaces. |
| Requested Outreach manager | Exact supplied login returned `auth_candidates=0, confirmed=0, prior_sign_in=0` and zero attributable effective grant rows. Login HEAD returned the shared CONNECT 403. | **NOT PROVEN** for Auth, grant and real session. Production Auth Admin resolves or provisions the identity through the supported no-email method and verifies ownership privately. The authenticated `staff.manage` operator applies the reviewed SowGo directory link and Outreach permissions. The holder supplies the approved picker and management surfaces. |

The existing manager's seven effective organization keys in each tenant were `followup.manage`, `followup.read`, `outreach.manage`, `outreach.view`, `people.create`, `people.read` and `people.update`, with `scoped_key_count=0`. The requested-manager plan uses the reviewed active SowGo directory link, `outreach.view` and `outreach.manage`. The operator checks approval for the separate campaign `manage` row. The Huntsville lead plan uses `outreach_coordinator` on SowGo campaign `338d0b6c-596e-43ea-9878-5b9baeb8aa24`. Production returned two active verified assignments with that role and the five campaign keys `view`, `registration.view`, `registration.manage`, `registration.export`, and `checkin.manage`. The aggregate confirms the existing shape and the intended account's separate absence of a grant. [R15-5 grant pattern][r15-5] · [Campaign assignment contract][assignment]

### One-pass hosted verification

1. David publishes the corrected Cloud allowlist under the R20-2 package. Repeat the anonymous HEAD on the pinned diagnostic preview and record upstream HTTP status. For post-merge verification, the preview owner binds the intended hosted staff surface to exact main `b77be3c225f3abd687abb73a84e48e574ee6f977` and provides its deploy ID and URL, or identifies the approved production origin and records that build separately. Verify the login page and callback are on the approved Auth path for that origin. The pinned PR #181 preview identifies the transport probe.
2. Using the scoped readbacks above, the access operator resolves the missing identity, grant or audit for each row. Use the private access record and the reviewed operator role. Record one verified identity match, exactly the approved tenant and campaign permissions, the effective period where applicable, and the attributable audit. Keep identity references private.
3. Each authorized holder signs in through the approved origin in their own session and captures the Auth return, deploy ID, approved picker and rendered controls. Use `/staff-outreach-registration.html` and the authorized Outreach management workspace. Record separate registration and check-in totals where the role permits. For the Huntsville lead, use campaign `338d0b6c-596e-43ea-9878-5b9baeb8aa24` and record denial on direct Minden campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` navigation, with zero disclosed rows or totals. For the confirmed staff member, use their exact approved picker set and an unassigned campaign. For both managers, check the reviewed organization picker and Outreach management and use a campaign outside their approved scope to establish denial. Store receipts privately without credentials or personal record contents. [Registration workspace source][staff-ui] · [Access pattern][r18-5]

## Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

**PROVEN** for grant shape. Carry the reviewed Huntsville `outreach_coordinator` pattern onto the canonical SowGo Bessemer campaign `bessemer_al_2026` for its reviewed effective period. Exact campaign-only keys are `view`, `registration.view`, `registration.manage`, `registration.export`, and `checkin.manage`. Use the audited city-assignment path with one verified subject and campaign. Verify one assignment and its audit, then confirm the holder's own session renders Bessemer registration and check-in controls and denies Huntsville and Minden rows and totals. [Campaign capabilities][assignment] · [R18-5][r18-5]

**NOT PROVEN** for target readiness. Fresh production SELECT returned `canonical_bessemer_campaigns=0, legacy_source_bridge_exists=false` for `public.outreach_campaign_sources`. Outreach engineering owns release and acceptance of a compatible campaign mapping that preserves the legacy source. After that and the supplied email, the authorized operator reads back the target, resolves the verified subject and applies the reviewed one-campaign grant. [Historical Bessemer candidate][bessemer]

## Minden host grant package

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

**PROVEN** for shape and attachment. Both roles attach only to SowGo campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, `minden_la_2026`, slug `minden-2026`. Both use the campaign end of Saturday, December 19, 2026 at 2 p.m. CST as expiry and omit `registration.export`. R20-4 independently read `status=registration_open, effectively_open=true, revision=4, total_assignments=0, active_effective_assignments=0, active_assignment_shapes=[]`. The R20-5 readback agrees and recorded `eligible_sowgo_approvers=1` for the effective campaign `manage` plus organization `staff.manage` checks. David's two inputs remain prerequisites to the host account. [R20-4][r20-4] · [Minden manifest][manifest] · [Campaign assignment contract][assignment]

1. Record the supplied Waller email and chosen role privately. Recheck the exact SowGo campaign, host and event end. The production Auth administrator resolves one verified subject or uses the approved no-email creation path and private ownership verification if needed.
2. The independent authorized SowGo approver verifies their own effective campaign `manage` and organization `staff.manage` and records the approval privately.
3. Pin SowGo at `e778cf0a999be530a1648a45c8cb8217e719fdb7` and apply the reviewed replay correction to the isolated operator copy. Set the private manifest's `approvedActorId` and exactly one assignment's `userId`, `role`, `capabilities`, `expiresAt` and `reason`. Generate the transaction using `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>`, and verify the exact tenant, campaign, subject, role, capabilities and expiry before the authorized operator applies it. [Replay correction][replay] · [Generator][generator]
4. Read back one active effective Minden assignment, the exact keys and expiry, the attributable `registration.access_changed` audit and zero cross-campaign or tenant-wide additions. In the authorized holder's own session, capture the Minden picker, role-specific controls, and direct Huntsville denial with zero disclosed records or totals.

The replay correction is the archived two-variable rename for the original `42702 column reference "capabilities" is ambiguous` on identical assignment replay. R20-5 applied it cleanly to the pinned isolated SowGo source. Fresh local execution used synthetic users and a disposable PGlite database with the Champion Life migrations. Outreach engineering owns production operator-copy adoption. [Archived replay finding][r15-5] · [Patch][replay]

```text
Applied patch tools/city-lifecycle/assign.sql cleanly.
PASS host_pastor ["view","registration.view"] one assignment, one audit, identical replay, differing replay refused, outside-campaign context denied (42501)
PASS local_coordinator ["view","registration.view","registration.manage","checkin.manage"] one assignment, one audit, identical replay, differing replay refused, outside-campaign context denied (42501)
PASS outreach_coordinator ["view","registration.view","registration.manage","registration.export","checkin.manage"] one assignment, one audit, identical replay, differing replay refused, outside-campaign context denied (42501)
```

Local app preflight at the start main exited 0 on each suite. [Session suite][session-suite] · [Registration DB suite][db-suite] · [Registration DOM suite][dom-suite]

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

## Repository visibility

> GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [GitHub repository metadata](https://api.github.com/repos/eaglevisiondigital/championlife)

**PROVEN** by the published R19-5 line above. The current GitHub repository metadata also returned `visibility=public`. [R19-5][r19-5]

[r15-5]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-named-access.md
[r18-5]: https://github.com/eaglevisiondigital/championlife/blob/72976136439568adac9bd8a61fd4a5d4f87f5ae5/docs/acceptance/round-18/r18-5-named-access.md
[r19-5]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md
[r19-6]: https://github.com/eaglevisiondigital/championlife/blob/7d3ad114d10129b8c054d7d1be4b6844e1bccd68/docs/acceptance/round-19/r19-6-closeout-consolidation.md
[r20-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r20-2-hosted-acceptance
[r20-4]: https://github.com/eaglevisiondigital/championlife/tree/codex/r20-4-minden-closeout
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
[session-suite]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/outreach-staff-session.dom.mjs
[db-suite]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/outreach-registration.test.mjs
[dom-suite]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/outreach-registration.dom.mjs
