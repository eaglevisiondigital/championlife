# Round 23 named Outreach access

November 30, 2026 · Champion Life main b77be3c225f3abd687abb73a84e48e574ee6f977

## Round 22 establishment

GitHub returned 6b7e2cb7ae26bf931338a83d4a153b5cfb3dd0d9 for R22-5 and 4a0e2acbbb4f7d44d6e2b10c41b6e1b0e87f39b2 for R21-5. The four public role labels follow the bundle's recipient order. The private access record holds the corresponding identity and approval inputs. R23-1's owner-task request to 6b0e38cb-48d4-83ea-8842-34939cf1c02f returned HTTP 403 with “Domain forbidden.” The Round 22 task owner or an authorized reviewer can supply the inaccessible final transcript to reconcile supplemental proof. The per-account outcomes below quote the available published source. [R22-5][r22-5] · [R21-5][r21-5] · [R22-1][r22-1]

| R22-5 recipient label | Grant verdict and closing owner, quoted | Real login verdict and closing owner, quoted |
| --- | --- | --- |
| Confirmed Outreach staff member | “**NOT PROVEN**, named record gap. The Outreach access administrator recovers the canonical verified Auth subject and approved tenant and campaign scope from the private access record and reconciles the grant against that subject.” | “**NOT PROVEN**, exact route stopped at CONNECT 403. After the network Publish and access reconciliation, the holder can show the approved picker, registration and check-in controls and one outside-scope denial in their own session.” |
| Huntsville lead | “**NOT PROVEN**, diagnosed and owned. The authorized SowGo operator applies the reviewed Huntsville-only `outreach_coordinator` grant for its approved effective period and reads its audit.” | “**NOT PROVEN**, exact route stopped at CONNECT 403. After the Publish and audited grant, the holder can show the Huntsville picker, registration and check-in totals and a Minden denial with zero disclosed rows or totals. R22-5 owns the round's single named Huntsville lead recipient-session proof, including rendering on a verified main build.” |
| Existing Outreach manager | “**PROVEN** for the installation read. **NOT PROVEN** for reconciliation with reviewed scope and audit, diagnosed and owned. The Outreach access administrator matches both installed scopes to the approval and recovers the attributable audit or performs the reviewed reconciliation through an authorized operator.” | “**NOT PROVEN**, exact route stopped at CONNECT 403. After the Publish and reconciliation, the holder can show the approved organization picker, Outreach management surfaces and an outside-scope denial.” |
| Requested Outreach manager | “**NOT PROVEN**, diagnosed and owned. The production Auth administrator resolves one verified account or uses supported no-email provisioning and verifies ownership privately. The authenticated `staff.manage` operator applies a reviewed SowGo directory link and Outreach permissions.” | “**NOT PROVEN**, exact route stopped at CONNECT 403. After the Publish and grant, the holder can show the approved picker, Outreach management surfaces and an outside-scope denial.” |

R22-5 carried the same four recipient closures from R21-5 and reported the same shared login boundary: `http_code=000 connect_code=403`, `curl_exit=56`. Both rounds recorded local suites at 94/95/94. [R22-5][r22-5] · [R21-5][r21-5]

## Round 23 production read and grant closures

The management connector reported Champion Life Platform project `exdocjbmylgxssanymjk` as `ACTIVE_HEALTHY`. The identity/scope read used exact supplied login identifiers where available and an exact normalized name match across Auth profile metadata, linked People and staff directory for the confirmed staff member. This name search finds candidate subjects. The canonical identity comes from the private access record. The audit projection counted `staff_access` and `registration.access_changed`. The management SQL context returned `sql_role=postgres, authenticated_actor=false`; the supported staff editor requires an authenticated `staff.manage` operator with a reviewed account link. The connector has no Auth Admin create-user operation. The public sign-in form issues an email OTP with `shouldCreateUser:true`; the anonymous transport read stopped before form interaction. [Supabase project][project] · [Staff editor][staff-editor] · [Sign-in implementation][login] · [Campaign assignment contract][assignment]

| Recipient label | Recorded readback | Grant verdict and closing action |
| --- | --- | --- |
| Confirmed Outreach staff member | `auth_candidates=0, confirmed=0, prior_sign_in=0`. Both organization scopes returned zero active directories, effective keys, campaign admin rows or assignments, active portal links and attributable audit rows. | **NOT PROVEN**, named record gap. The Outreach access administrator supplies the canonical verified subject and exact approved tenant and campaign scope from the private access record and checks the supported grant path for that subject. |
| Huntsville lead | `auth_candidates=1, confirmed=1, prior_sign_in=1`. The two organization scopes returned zero active directories, effective keys, campaign admin rows or assignments, active portal links and attributable audit rows. | **NOT PROVEN**, diagnosed and owned. The authorized SowGo operator applies the reviewed campaign-only `outreach_coordinator` role and period to Huntsville `338d0b6c-596e-43ea-9878-5b9baeb8aa24`, reads back the five keys under Bessemer below, and records the approval and audit. The management read lacks that operator context. |
| Existing Outreach manager | `auth_candidates=1, confirmed=1, prior_sign_in=1`. Champion Life and SowGo each returned revision-1 active directory, seven organization-wide keys and campaign admin `manage`. SowGo Huntsville returned one `internal_team` assignment with five campaign keys. `effective_department_scope_rows=0, active_portal_links=0, staff_access_audits=0, campaign_access_audits=0`. | **PROVEN** for the installed scopes. **NOT PROVEN** for approved scope and audit, diagnosed and owned. The Outreach access administrator reconciles both organization scopes and the Huntsville attachment against the private approval and recovers the audit or performs the supported review as the authorized operator. |
| Requested Outreach manager | `auth_candidates=0, confirmed=0, prior_sign_in=0`. The two organization scopes returned zero active directories, effective keys, campaign admin rows or assignments, active portal links and attributable audit rows. | **NOT PROVEN**, diagnosed and owned. Production Auth Admin resolves one verified subject for the supplied email or provisions with the supported no-email method and verifies ownership privately. The authenticated `staff.manage` operator uses a reviewed SowGo directory link and `outreach.view` plus `outreach.manage`. The operator confirms any approved campaign `manage` grant from the private access record. |

The existing manager's organization keys in both tenants were `followup.manage`, `followup.read`, `outreach.manage`, `outreach.view`, `people.create`, `people.read` and `people.update`. Its Huntsville `internal_team` row held `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`. A historical sign-in establishes the timestamp of an earlier Auth event. Current recipient proof requires the hosted checks below. [R22-5][r22-5] · [Reviewed R20-5 pattern][r20-5]

## One-pass hosted pack contribution

R23-2 established **BRANCH STILL EMPTY**. The R23-5 dry-run reached the anonymous HEAD boundary on the immutable PR #181 deploy `6b0d6b934ca9d250a75ceb0c`. Each real login verdict remains **NOT PROVEN**, owned as listed below. [Exact login probe][probe]

~~~text
curl: (56) CONNECT tunnel failed, response 403
http_code=000 connect_code=403
curl_exit=56
~~~

1. David Publishes the corrected environment allowlist. The pack operator re-runs the exact anonymous HEAD transport step and records upstream HTTP. The hosted owner provides the ready deploy ID and URL serving exact main `b77be3c225f3abd687abb73a84e48e574ee6f977` and confirms the registered Auth return origin. The PR #181 immutable deploy is the pinned transport probe. [Exact login probe][probe]
2. In the table's recorded order, the grant owner supplies the matched identity, approved scope and grant/audit evidence in the private access record, or records that row's unmet prerequisite. Each ready recipient uses their own authorized session on the exact-main site's `/outreach-login.html?next=%2Fstaff-outreach-registration.html`. Record the Auth return and deploy ID, then check the relevant picker and approved controls in the staff registration workspace and applicable Outreach management route. Use only the holder's already approved scope and one designated campaign outside it. Record denials and zero rows and totals. [Staff workspace][staff-ui]
3. Apply these pass conditions on the exact-main deploy. Record a private proof ID per row and share its safe summary. R23-5 owns the sole Huntsville lead login proof, and the confirmed staff member login proof. R23-2 consumes those receipts for dashboard acceptance.

| Recipient label | Owners and evidence after Publish |
| --- | --- |
| Confirmed Outreach staff member | Outreach access administrator supplies one verified subject and the reviewed tenant and campaign set. The holder shows the approved picker, registration and check-in controls, and denial against the designated outside-scope campaign. |
| Huntsville lead | The authorized SowGo operator supplies one effective Huntsville assignment and attributable audit. The holder shows Huntsville `338d0b6c-596e-43ea-9878-5b9baeb8aa24` in the picker, registration and check-in totals, and denial for Minden `d26b8337-d215-42d3-ac3b-c771f7f07db7`. |
| Existing Outreach manager | The Outreach access administrator supplies the reviewed two-org scope and audit. The holder shows the approved organizations in the picker, Outreach management controls and denial outside that reviewed set. |
| Requested Outreach manager | Production Auth Admin supplies one verified subject and the authenticated staff operator supplies the reviewed SowGo directory access and Outreach grant. The holder shows the SowGo picker, approved Outreach management controls and denial outside the confirmed scope. |

## Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

**PROVEN** for the role shape. The production read returned `canonical_huntsville_campaigns=1, verified_huntsville_shape_count=2, canonical_bessemer_campaigns=0, legacy_source_bridge_exists=false`. The supported pattern is the campaign-only `outreach_coordinator` role with `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage` for the reviewed effective period. The rollout owner supplies the accepted canonical SowGo campaign ID for `bessemer_al_2026`, with the legacy source preserved. The SowGo operator resolves one verified subject by the supplied email, confirms the exact campaign and period, applies the audited single-campaign assignment and records one effective grant plus `registration.access_changed`. After Publish, the approved holder shows Bessemer controls and denial in Huntsville and Minden with no disclosed rows or totals. [Campaign assignment contract][assignment] · [Bessemer release candidate][bessemer]

**NOT PROVEN** for live attachment and grant. Outreach engineering owns release and acceptance of the source-preserving mapping. David supplies the email, the authorized SowGo operator applies the reviewed grant, and the account holder supplies the real session. [Bessemer release candidate][bessemer]

## Minden host grant package

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

**PROVEN** for both role shapes, local replay, and the live read-only attachment. R23-4 read SowGo tenant `d8c16880-d116-40d2-b851-522a0e510726`, campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` (`minden_la_2026`, slug `minden-2026`), and Living Word Church of Minden host `e34d3d76-fdca-48fb-947a-962f133d9567`, with `status=registration_open, total_assignments=0, active_effective_assignments=0, active_assignment_shapes=[]`. The prepared role expires December 19, 2026 at 2 p.m. CST (`2026-12-19T20:00:00Z`) and excludes export. The verified production attachment is campaign-only. [R23-4][r23-4] · [Campaign assignment contract][assignment]

1. Record the email and exact role decision privately. Re-read tenant, host, campaign and cutoff. Production Auth Admin verifies one subject using the approved process. The authorized SowGo approver supplies effective campaign `manage`, organization `staff.manage` and attributable approval.
2. Pin SowGo at `e778cf0a999be530a1648a45c8cb8217e719fdb7` and apply the reviewed replay correction in the isolated operator copy. Use the live campaign record for the city manifest. Set `organization=sowgo`, `code=minden_la_2026`, `slug=minden-2026`, the approved actor ID and one verified recipient's ID, chosen role, exact capability keys, expiry and reviewed reason. Generate with `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>`. The authorization audit identifies the actual operator and approval. Do not publish private manifest contents. [Generator][generator] · [Replay correction][replay]
3. The authorized operator reviews and applies the transaction. Read back exactly one effective assignment and attributable `registration.access_changed` event, with the approved keys and expiry and zero new tenant-wide or other campaign grants. After Publish, the holder opens the Minden picker with the selected role's controls, and verifies a Huntsville denial with zero disclosed rows and totals. [Campaign assignment contract][assignment] · [Staff workspace][staff-ui]

**DAVID-STEP-ONLY** for the Waller account email and the role selection. The live host account and grant remain pending both inputs. Outreach engineering owns adoption of the replay correction in the authorized operator copy. The original PL/pgSQL replay ambiguity is fixed in the isolated, tested copy by renaming both locals to distinguish them from assignment column names. [Replay correction][replay] · [R20-5 replay record][r20-5]

## Local execution evidence

Node v22.23.5 on starting main. Existing suites and assignment replay used disposable synthetic data.

~~~text
$ node tools/backend-tests/outreach-staff-session.dom.mjs
94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).
exit=0

$ node tools/backend-tests/outreach-registration.test.mjs
PASS same-session revocation immediate
PASS revoked check-in denied
PASS expired campaign registration assignment denied
95 Phase C database/security checks passed
exit=0

$ node tools/backend-tests/outreach-registration.dom.mjs
PASS unavailable guest campaign fails closed
94 Phase C DOM checks passed
exit=0

$ git apply --check <reviewed-r15-5-patch>
exit=0

$ node <disposable-PGlite-assignment-replay.mjs>
PASS host_pastor: one assignment, identical replay, one attributed audit, divergent replay refused, outside-campaign access denied (42501)
PASS local_coordinator: one assignment, identical replay, one attributed audit, divergent replay refused, outside-campaign access denied (42501)
PASS outreach_coordinator: one assignment, identical replay, one attributed audit, divergent replay refused, outside-campaign access denied (42501)
exit=0
~~~

## Repository visibility

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [R19-5 issued line][r19-5] · [GitHub repository metadata][github]

[r19-5]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md#L3
[r20-5]: https://github.com/eaglevisiondigital/championlife/blob/ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d/docs/acceptance/round-20/r20-5-named-access.md
[r21-5]: https://github.com/eaglevisiondigital/championlife/blob/4a0e2acbbb4f7d44d6e2b10c41b6e1b0e87f39b2/docs/acceptance/round-21/r21-5-named-access.md
[r22-1]: https://github.com/eaglevisiondigital/championlife/tree/codex/r22-1-round21-establishment
[r22-5]: https://github.com/eaglevisiondigital/championlife/blob/6b7e2cb7ae26bf931338a83d4a153b5cfb3dd0d9/docs/acceptance/round-22/r22-5-named-access.md
[r23-4]: https://github.com/eaglevisiondigital/championlife/tree/codex/r23-4-minden-closeout
[project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[staff-editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20260928172557_people_staff_v1.sql#L319
[login]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/outreach-login.html#L169
[staff-ui]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/assets/js/outreach-registration-staff.js
[probe]: https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/outreach-login.html?next=%2Fstaff-outreach-registration.html
[assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[bessemer]: https://github.com/eaglevisiondigital/championlife/blob/7e408d78b88d983d3558aa5ade8f5787de5e4009/docs/BESSEMER-PRODUCTION-RELEASE-CANDIDATE.md#bessemer-mapping-and-preservation-proof
[generator]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/manage.mjs
[replay]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch
[github]: https://api.github.com/repos/eaglevisiondigital/championlife
