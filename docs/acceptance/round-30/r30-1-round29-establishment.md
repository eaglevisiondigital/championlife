# Round 30 establishment of the Round 29 record

The six committed Round 29 records are retrievable. Their 37-row comparison contains **19 PROVEN and 18 NOT PROVEN**, including one DT-only receipt. The owner task's unshared text and supporting receipts remain a record gap. The GitHub and Netlify reads below were made in Round 30. Prior hosted outcomes are attributed to their published Round 29 sources.

## Opening GitHub and Netlify reads

| Ref | SHA read from GitHub | Disposition |
| --- | --- | --- |
| `main` | `b77be3c225f3abd687abb73a84e48e574ee6f977` | Unchanged from the November 30 PR #181 merge. Each Round 29 handoff is based on this SHA. |
| `codex/sowgo-dashboard-verification-20261129` | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` | PR #181 final head. PR #181 merged into main at 15:41:10 CST November 30. |
| `codex/r2-7-sowgo-hosted-20261129` | `1349171af7593e781c00103c93e356b3014b5b1a` | PR #179 final head. PR #179 merged into the integration branch at `a5b87829`. |
| `codex/registration-relationship-only-20261128` | `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` | PR #178 is open, unmerged and reported mergeable. Its connected checks are detailed below. |
| `codex/r29-1-round28-establishment` | `5f57dc623e60b0ceb2a102494eba58898867d535` | [R29-1][r291] |
| `codex/r29-2-hosted-acceptance` | `78c6d34eee91ebbb7b11c42cdcf3f94b210847ab` | [R29-2][r292] |
| `codex/r29-3-pr178-scope-paths` | `2c0f4201f9790becbbd0ac1a6108c1a12949be11` | [R29-3][r293] |
| `codex/r29-4-minden-closeout` | `066cbd31cf0eec4ec757640e5764647520af46bb` | [R29-4][r294] |
| `codex/r29-5-named-access` | `4b73d2537fe9429fc6da0708e7a9399957368a08` | [R29-5][r295] |
| `codex/r29-6-closeout-consolidation` | `d59c651e239c221b8269692793c5030b3522172b` | [R29-6][r296] |

All six published branch prefixes match the supplied Round 29 record. The GitHub pull head inventory contains none of those six SHAs and ends at #181. The runtime's GitHub GraphQL pull query returned `Forbidden`. PR #178 is the open registration PR and #181 is the highest observed PR number. The current main history verifies that the PR #178 merge did not land. [Main][main] · [PR #178][pr178] · [PR #179][pr179] · [PR #181][pr181]

PR #178 head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` is “Remove the one-time hosted acceptance harness,” with parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. That single commit removes the temporary hosted harness and its package entry. The PR branch compare and the current-main Path B candidate both contain exactly `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`, and `tools/backend-tests/huntsville-minimal-safety.test.mjs`, with 36 insertions and 72 deletions on the current-main comparison. The PR head carries the earlier registration/acceptance work. R29-3 carried its unchanged open state and the separate current-main candidate. The current-main simulated merge of the PR head and the archived Path B commit have tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`. [PR head][pr178head] · [Path B][pathb] · [R29-3][r293]

The connected GitHub read for the open PR head reports `netlify/championlifechurch/deploy-preview: success` and pull-request workflow 46269897326, Isolated Outreach candidate, completed/success. R29 identified that historical job's checkout on an earlier base. Both combined statuses and PR workflow runs returned empty arrays on exact Path B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`; the two archived failed jobs below identify their exact checkout. The test-merge ref reported an empty combined-status array. The connector exposes commit status contexts and PR workflow runs. The direct GitHub check-runs endpoint returned `Forbidden` from the workspace, so this establishes the listed outcomes and leaves the unified PR check count unverified. [Historical job][oldci] · [Candidate matrix][matrix]

The official PR #181 preview is `deploy-preview-181--championlifechurch.netlify.app`. The GitHub Netlify comment and the connected Netlify deployment agree on deploy `6b0d6b934ca9d250a75ceb0c`, `ready`, context `deploy-preview`, and source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Its immutable host uses that deploy ID. The connected Champion Life site identifies current production deploy `6b0c4de11dd24fb07cc5c9ef`. The scoped deploy read returned `ready`, `production`, `branch: main`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked: true` and `published_at: 2026-11-29T16:08:16.452Z`. The authenticated “Build status: Active” and “Auto Publishing Locked” dashboard labels are carried from the operator receipt recorded by R29-3. The fresh connector deployment read corroborates the lock and published source. [PR preview][pr181preview] · [Published deploy][production] · [R29-3][r293]

**Round 29 task composer.** The bundle reports the unsent Drive-approval draft. The original draft and owner-task receipts are unavailable through the connected engineering tools, and their independent confirmation remains with the original owner or authorized task-history reader.

## R29-2 effective state and one-pass hosted pack

> PARTIALLY EFFECTIVE. The managed proxy admits the immutable PR #181 preview. That deployment serves the pre-merge commit. Apply the staged branch to the exact-main dashboard and remaining hosted proofs. Zero qualifying exact-main hosted acceptance cases ran.

R29-2 reported current observations on desired and observed spec revision 1 and a restricted enforced policy with one custom host. Its fourth original control was `sowgo.org`. The opening probes read as follows. [R29-2][r292]

| Host | Custom rule | CONNECT / origin HTTP |
| --- | --- | --- |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | Present | 200 / 200 |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | Absent | 403 / 000 |
| `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` | Absent | 403 / 000 |
| `sowgo.org` | Absent | 403 / 000 |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` | Absent | 403 / 000 on the three registration routes |
| `main--championlifechurch.netlify.app` | Absent | 403 / 000 on the dashboard route |
| `championlifefwb.com` | Absent | 403 / 000 on the dashboard route |

The denial was `curl: (56) CONNECT tunnel failed, response 403`. The admitted host returned HTTP 200 on the staff dashboard and login paths. R29-2 recorded `PASS pre-merge read-only Chromium render: "Sign In to Continue", 0 pickers, 0 attendance totals, 10 TLS-verified same-origin assets`; direct Chromium returned `net::ERR_CERT_AUTHORITY_INVALID`. The closing read at 03:13 CST reconfirmed the same applied policy and four host results. The separate archived PR #181 harness receipt covered the anonymous gate, two disconnected synthetic scoped renders at 8/11/4/15 and 2/2/1/3, reciprocal fixture denials, cross-city picker, and a separate check-in. The source was the pre-merge preview. The Cloud Environment owner owns rule enforcement on the distinct eligible origins. The browser runtime owner owns proxy CA trust. The app and Auth owners bind an immutable exact-main deploy and approved backend and callback. [R29-2][r292]

R29-2 recorded 94 Phase C DOM checks, 95 Phase C database/security checks, 129 routing/interaction checks, the partner-only SowGo policy pass, Chromium 156.0.8078.79 launching, both browser harnesses passing syntax checks, and the pinned installation of 56 dependencies. The committed pack is [R29-2][r292] on `codex/r29-2-hosted-acceptance`. It contains **39 obligations in seven positions**, including one controlled holder receipt shared by R29-2 and R29-5. Each input, expected receipt, owning role, and dry-run boundary is in the source's Prerequisites, One-pass execution order and Obligation register sections. [R29-2][r292]

| Position | Proofs and dry-run boundary |
| --- | --- |
| 1 | Transport and source. Local tools passed. The immutable main dashboard source and enforceable host bindings remained open. |
| 2 | Exact-main signed-out and scoped dashboard renders, reciprocal controls, cross-city access, separate event-day check-in. Stopped after finding the admitted deploy source mismatch. |
| 3 | Canonical Bessemer and both Huntsville route and content proofs. All three deployed form blobs match the candidate. The canonical host returned CONNECT 403. |
| 4 | Minden public ingress, accepted synthetic visitor, Parent waiver, covered-minor Self error, matching received confirmation and separate volunteer receipt. Seven app, challenge and backend requests stopped at CONNECT 403. |
| 5 | Six ordered holder sessions. Source qualification stopped at the pre-merge login HTML. R29-2 owns the Huntsville holder receipt once. R29-5 owns the five remaining sessions and supplies assignment evidence. |
| 6 | Partner environment binding and PP08–PP18. Stopped before the first eligible app or Auth request. |
| 7 | Corrected finance app and canonical fixture binding, five scope and five denied controls. Stopped before the first eligible app or Auth request. |

The prerequisite table marks exact-main local tools satisfied, managed transport and browser trust partial, Path B archived source qualified with live transport denied, and exact-main deploy/callback, synthetic dashboard fixtures, Minden release and challenge, Minden mail delivery, six scoped sessions, Partner binding and leadership fixture binding open. The staged case record follows. [R29-2][r292]

| Obligation | Position | Proof and dry-run boundary |
| --- | --- | --- |
| `R23-2.04` | 2 | Signed-out gate and render. Exact-main deploy and callback open. |
| `R23-2.05` | 2 | Reciprocal scoped controls, cross-city positive and separate check-in. Exact-main deploy, approved backend and synthetic scope binding open. |
| `R23-2.06` | 5 | Confirmed Outreach holder, using the same receipt as 5.1 under R29-5. Verified subject, effective grant and exact-main callback open. |
| `R23-2.07` | 5 | Minden host, using the same receipt as 5.6 under R29-5. Verified Auth, audited grant and exact-main callback open. |
| `R23-3.10` | 3 | All three canonical form GETs ended at CONNECT 403; three Path B Git blobs match the preview source. |
| `R27-4.SIGNER-ERROR` | 4 | Covered-minor Self case, field highlight and message, scroll and focus, zero submit POST. SowGo CONNECT 403; corrected intake and release receipt open. |
| `R23-4.04` | 4 | Anonymous visitor route, accepted attendee and campaign-only query. SowGo CONNECT 403; approved intake binding and challenge open. |
| `R23-4.05` | 4 | Fresh synthetic Parent receipt with two covered attendees. Shares the production route and challenge boundary. Historical Parent acceptance stands separately. |
| `R27-4.CONFIRMATION` | 4 | Received confirmation for the same fresh Parent reference with sender, adult, attendee and event details. Approved intake, production delivery dependencies and controlled inbox open. |
| `R23-4.08` | 4 | Separate volunteer accept, campaign-only query and controlled inbox receipt. SowGo CONNECT 403; approved intake and challenge open. |
| `R23-5.02` | 5.1 | Confirmed Outreach picker, registration and check-in; outside campaign denied. Verified subject, grant and callback open, R29-5. |
| `R23-5.03` | 5.2 | Huntsville-only registration and check-in, Minden denied. Historical sign-in observed; effective grant, exact-main and callback open. R29-2 owns this holder receipt once. |
| `R23-5.04` | 5.3 | Existing manager authorized organization picker and outreach workspace, unrelated scope denied. Verified Auth and installed authority observed; effective scope, audit and callback open, R29-5. |
| `R23-5.05` | 5.4 | Requested manager SowGo picker and management, unrelated tenant denied. Verified Auth subject, grant and callback open, R29-5. |
| `R23-5.07` | 5.5 | Bessemer-only registration and check-in, Huntsville and Minden denied. Canonical Bessemer attachment, Auth subject, authorized grant and callback open, R29-5. |
| `R23-5.09` | 5.6 | Minden read-only roster and summary; deny unrelated, write, export and check-in access. Exact campaign attachment known; Auth subject, assignment and callback open, R29-5. |
| `R23-6.02` | 6 | Exact isolated app, backend, migration and A/B fixtures to bind before PP08, with Partner preview and fixture owners. |
| `R23-6.03` | 6 | PP08 private storage denial and authorized digest parity. Await Partner binding. |
| `R23-6.04` | 6 | PP09 designated areas for authorized test tenants. Await Partner binding. |
| `R23-6.05` | 6 | PP10 required tags, tagged positive and untagged denial. Await Partner binding. |
| `R23-6.06` | 6 | PP11 reciprocal foreign-scope denial. Await Partner binding. |
| `R23-6.07` | 6 | PP12 scoped staff and participant views. Await Partner binding. |
| `R23-6.08` | 6 | PP13 scoped content and authorized fixture digests. Await Partner binding. |
| `R23-6.09` | 6 | PP14 tag removal with before, after and restored access. Await Partner binding. |
| `R23-6.10` | 6 | PP15 session scope after link removal and restoration. Await Partner binding. |
| `R23-6.11` | 6 | PP16 scoped drafts and publishing, followed by fixture restoration. Await Partner binding. |
| `R23-6.12` | 6 | PP17 one durable synthetic event registration and unchanged Auth count. Await Partner binding. |
| `R23-6.13` | 6 | PP18 area designation and disabled financial workflows, with unchanged counts. Await Partner binding. |
| `R23-6.16` | 7 | Corrected leadership app, isolated backend and canonical fixture to bind, with preview and finance fixture owners. |
| `R23-6.17` | 7 | Leadership dashboard render. Await Roddy binding. |
| `R23-6.18` | 7 | Canonical giving by fund. Await Roddy binding. |
| `R23-6.19` | 7 | Period comparisons against approved baseline. Await Roddy binding. |
| `R23-6.20` | 7 | Fund totals reconcile to $205. Await Roddy binding. |
| `R23-6.21` | 7 | Both summary exports contain only the approved columns and aggregate values. Await Roddy binding. |
| `R23-6.22` | 7 | Donor-detail scope denial `42501`. Await Roddy binding. |
| `R23-6.23` | 7 | Refund-detail scope denial `42501`. Await Roddy binding. |
| `R23-6.24` | 7 | Refund mutation scope denial `42501`, with fixture unchanged. Await Roddy binding. |
| `R23-6.25` | 7 | Merchant configuration scope denial `42501`. Await Roddy binding. |
| `R23-6.26` | 7 | Staff administration scope denial `42501`, with fixture unchanged. Await Roddy binding. |

## R29-3 protected files and exact Path B

> Diagnosed-and-owned. The repository integration and CI owner owns a separately reviewed base transition that accepts only approved exact source trees while enforcing all 449 protected paths.

The pin was introduced in `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The intended registration edits originated at `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and were replayed at `a006d81b6843c9b9d677b463683350b768858fc1`. Main had 449/449 protected paths matching. Path B and its equivalent PR test-merge tree had 447/449. Round 28 identified the same mismatches. [R29-3][r293]

| Protected path | Expected blob | Candidate blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

Path B registration job 142204882552 and isolation job 142204883057 checked out exact `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. Their “Check registration browser DOM and site output” and “Run the existing isolated Outreach test entry point” steps each emitted `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html` and `Process completed with exit code 1.` The same matrix records the two Path A jobs, 142204883005 and 142204883020, failing the Bessemer pin. The pinned targets and exact candidate must be reconciled under review. The protected inventory fixture sits outside the selected four-file delta. [R29-3][r293] · [Archived candidate matrix][matrix]

The Round 24 detached Path B rehearsal emitted “66 minimal migration safety checks passed” after two exact pin substitutions. Round 25's substituted rehearsal passed its local backend workflow and built the 511-file artifact. R29's unmodified Path B passed 25 Huntsville DOM/calendar checks, 94 Phase C DOM checks and the local site-build checks. The CI outcomes on the exact archived source remained failed. The archived frontend job rendered all three routes at HTTP 200 with expected locales, intercepted relationship insert and retry, emitted confirmation and resource links, and reported zero OTP/storage/external writes. The canonical live replay remained staged at pack position 3. [R29-3][r293]

R29's conditions standing on exact Path B: **UNPROVEN** for green exact-candidate CI; **PROVEN** for the authenticated production build hold, reading “Auto Publishing Locked” and “Build status: Active.” David selected the three registration pages plus the Huntsville test. The scope decision is recorded in R29-3. Path A at `a006d81b6843c9b9d677b463683350b768858fc1` remains unchosen and unmerged. Its two CI jobs failed and the Round 24 detached rehearsal failed the legacy whole-file Bessemer assertion. The repository integration and CI owner owns the remaining merge condition. [R29-3][r293]

## R29-4 Minden

R29 adopted the receipt and signer fixes from R26 `8b34ce47e232d00f7dad50bba0de0d6d79a96c79`, carried unchanged in R27 and refined in R28 `6e1d88b8e070317c129d4fd461f01ca9c89daaad`. R29's adopting commit is `066cbd31cf0eec4ec757640e5764647520af46bb`. It recorded zero releases, live submissions, sends or grant changes. Its six JavaScript and eight in-process PostgreSQL cases passed. The 107 Phase C DOM checks passed. The intercepted mobile Chromium Self case scrolled the field into view, focused it, rendered a solid 2 px outline, retained the summary and linked the inline Section 7 error with zero POSTs. Correcting to Parent produced one intercepted POST, two covered attendees and a check-in reference. The gateway, Huntsville, volunteer, routing and build checks passed at the counts stated in the source. The protected inventory was 445/449; the integration and DB suites stopped at `Protected production file: assets/css/outreach-registration.css`. [R29-4][r294]

The current-source-matched archived public routes and original Self guidance were GREEN. Round 29's scoped record established the accepted historical Parent case and waiver v1 coverage for both attendees. The consolidated record reports zero confirmation audits/events for it and the production metadata showed a missing confirmation outbox, enqueue trigger, claim/result RPC, Edge Function and scheduled worker. The sending domain was verified. The campaign contact keys, authorized delivery release and matched controlled inbox receipt remained open. No actual received confirmation was observed. The operator's registration and message evidence are maintained in the authorized records. [R29-4][r294] · [R29-6][r296]

The seven domain requests for the SowGo ingress paths, Champion Life intake and volunteer forms, challenge script and hosted backend stopped at CONNECT 403 before origin HTTP. Pack position 4 itemizes the three route families, corrected release binding, Self negative, fresh Parent submit, received email, volunteer submit, and intermittent-closure capture. The live highlight, anonymous attendee and volunteer remain staged. The historical earlier intake-closed cause was disabled registration. The later intermittent report remains with the original operator or future acceptance capture. The published scoped campaign reads record intake open, active waiver v1 and the grant attachment point. R29-6 records zero effective host assignment. The clearance target is December 18 CST for the Saturday, December 19 event. [R29-4][r294] · [R29-6][r296]

## R29-5 named access

> GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.

R29-5 reports `sql_role=postgres`, `authenticated_actor=false`, scoped assignment denial `42501: Registration access denied` and Auth dashboard and project host CONNECT 403. The connected management surface lacks a supported Auth Admin creation operation. R29-6 confirms the role-by-role states below. Individual Auth and approval receipts live in the private access record. [R29-5][r295] · [R29-6][r296]

| Position | Round 29 remainder |
| --- | --- |
| 5.1 Confirmed Outreach holder | Canonical subject attribution, reviewed grant and exact-main callback. |
| 5.2 Huntsville city lead | Identity confirmed. Effective scoped assignment and audit pending. R29-2 owns the one genuine holder-session receipt. |
| 5.3 Existing Outreach manager | Installed scope observed. The authorized operator reconciles intended scope and attribution to the audit. |
| 5.4 Requested Outreach manager | Canonical subject attribution missing. Auth operator resolves the subject and the authorized Outreach operator confirms active People link, reviewed scope and audit. |
| 5.5 Bessemer city lead | Zero canonical campaign and matching Auth subject in the reported aggregate. Outreach engineering binds the accepted canonical campaign. Auth Admin provisions or verifies the subject and the authorized Outreach operator applies and audits the campaign-only coordinator scope. |
| 5.6 Minden host | Campaign identified, matching Auth subject, effective assignment and audit each zero in the reported aggregate. Auth Admin provisions a verified subject via the supported approved flow and the Outreach operator applies and audits the reviewed `host_pastor` read-only campaign scope through December 19 at 2 p.m. CST. |

All six ordinary real sessions remained **NOT PROVEN**. The linked pack specifies corresponding sign-in path, same-origin callback, expected approved picker and controls, denied unrelated scopes, and the exact owner per step. The supplied and decided login inputs for the existing manager, requested manager and Bessemer lead are carried forward. The stale “emails still needed” note does not resolve the separate Auth subject and scope evidence. R29-5 recorded exit zero for 94 staff session/account switching assertions, 95 Phase C database/security checks, 94 Phase C DOM checks and 159 callback/provider assertions across 30 scenarios. Those checks used synthetic fixtures. [R29-5][r295] · [R29-6][r296]

## R29-6 crosswalk, Partner, leadership and package

R29 retained all 37 R28 comparison rows. R28 scored 20/17. R29 scored 19/18 after its current-round private transport row moved from PROVEN to NOT PROVEN. The DT-only isolated draft Ready receipt remains inside the 18. All 17 R28 open comparison rows stayed open. The original Round 25 103-row register had 40 proven, 57 not proven and six owner-only. R26 updated the same IDs to 44/59 and separately scored a new 34-criterion instrument at 16/18. The R27 37-row comparison consolidated two private record rows, added four local/hosted Minden correction criteria, and replaced one named-access preflight criterion with live scoped session proof. R28 and R29 continued that 37-row instrument. Their case lists and package-entry checks have their own denominators. [R29-1][r291] · [R29-6][r296]

> Partner final statement. PP08–PP18 passed their local controls and each hosted receipt remains staged at position 6, with the exact app, backend, migration, fixture and network binding required before the first eligible GET.

> Roddy final statement. The five hosted scope receipts and five hosted denial receipts remain staged at position 7. The listed denials come from the prior disconnected canonical fixture replay. Local correction and branch integration are proven. Integration into main and receipt of the corrected hosted render remain with repository integration, preview and finance fixture owners.

The local Partner run reported 17 tests, 17 passed, zero failed or skipped, including both Chromium controls. The backend connection reported `NotFoundException: Project not found` on the prior approved project check. All 11 hosted case rows remained open at their listed receipt and owner. The leadership fixture totals $205, including Main $140, Youth $30, Kids $20 and Outreach $15. The prior main export regression failed and the reviewed correction passed 129 database/security and 294 DOM/accessibility checks on the review branch. [Partner and leadership statements][r296statements]

The package's recorded name is `gp-r26-acceptance-draft-d0881861.zip`, size 1,637,959 bytes, SHA-256 `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`. The source lists all 18 ZIP entries and 13 main-source matches. The historical source manifest was the one differing entry and the refreshed manifest agrees byte-for-byte with the current-main manifest. Six images were verified by filename and count. The archive test reported 18 OK entries and “No errors detected in compressed data.” Mounted storage lacked the old ZIP, exact Drive filename search returned `{results:[]}`, the pinned rebuild reproduced the expected digest, and designated-task output returned `Read-only file system`. The R29 automatic Drive upload review rejected ownership, privacy and exact authorization as unestablished. The source records no upload by that attempt. The exact Round 30 approval is held. [Package audit][r296package]

Preview `3a7b9ec6` remained a named record gap. Provider literal and site-scoped lookups returned `INVALID_ARGUMENT`. The target acceptance project had no published current deploy. The verified site receipts available to R29 described other material. DT or an authorized Netlify/task-history operator owns recovery of the full deploy ID, URL, project, served files, and Ready receipt. DT owns the signed-in draft upload and Ready receipt after independently receiving and hashing the package. [Package audit][r296package]

| David/DT position | Round 29 disposition |
| --- | --- |
| D(a) PR #178 Path B | Scope decided. Merge gated by the exact CI condition, with the repository integration and CI owner. |
| D(b) Build hold | Closed. Prior authenticated Active build and published deploy read, followed by delegated publishing lock and verified readback. |
| D(c) Isolated draft | DT owns hash verification, signed-in upload and Ready receipt after authorized private transport. |
| D(d) Bessemer login input | Supplied and closed. Mapping, Auth provisioning and scoped grant remain engineering and operator responsibilities. |
| D(e) Minden inputs | Scope, coordinator, host login input and historical Parent test are closed. Grant execution and two intake corrections have named engineering owners. |
| D(f) Effective preview access | Both publishes are recorded. Current runtime was partial. Applied network policy and exact deploy binding remain with their named operators. |

R29-1 preserved the six published positions by substance across R24, R27 and R28. The private mapping to R18-18, R18-24, R18-25, R18-29, R18-31 and R18-38 remains with the original task owner or authorized task-history reader. R29-6 separately issued the two hosted-position statements, reported the package audit, and recorded no #178 squash merge with exact CI unproven. Production lock was corroborated. [R29-1][r291] · [R29-6][r296]

## Round 22 and Round 29 record gaps

R29-1 traced the published R22 chain through R25-1, R26-1, R27-1 and R28-1. It recovered six GitHub refs, PR scope and preview, releases, five handoff bodies, both closeout statements, archive and upload procedures, 90 verdict rows, 50 inherited crosswalk rows and six owner positions. Public custody closed at R25-1.12. The original Round 22 private final, exact finish details, receipt material and composer observation remain R25-1.09, owned by the original Round 22 task owner or a scope-authorized history reader. [R29-1][r291] · [Published Round 22 custody][r231]

The Round 29 owner task's original verbatim finish, individual addenda, private retrieval link, and unsent composer observation remain with the original owner or authorized history reader. The public handoff records give each accessible outcome. The scoped access and Minden confirmation record details require their original authorized operator records. The archived CI failure is closed as diagnosed-and-owned with an open green CI condition. The preview's full deployment identity remains with DT or the authenticated project/history operator.

## Source comparison register

The verdicts below reproduce the 37 comparisons from the immutable R29-6 record. The DT-only row is included in the 18 NOT PROVEN rows. The evidence and owner in each open row are carried forward for the Round 30 report. [Issued register][r296]

| Retained position | R28 | R29 | Round 30 clearing owner |
| --- | --- | --- | --- |
| R27-1 published Round 26 outcomes and opening refs | PROVEN | PROVEN | Closed as recorded. |
| R27-1 Round 26 register basis and inherited dispositions | PROVEN | PROVEN | Closed as recorded. |
| R27-1 private finish, transcript and addendum delivery | NOT PROVEN | NOT PROVEN | Original task owners or authorized task-history reader |
| R27-1 Round 22 transcript gap disposition | PROVEN | PROVEN | Closed as recorded. |
| R27-2 fresh effective-state determination | PROVEN | PROVEN | Closed as recorded. |
| R27-2 exact-main post-merge hosted acceptance | NOT PROVEN | NOT PROVEN | R30-2 with preview owner, Auth operator and fixture owner |
| R27-2 one-pass pack | PROVEN | PROVEN | Closed as recorded. |
| R27-2 hosted backlog execution | NOT PROVEN | NOT PROVEN | R30-2 with Cloud configuration and each pack prerequisite owner |
| R27-3 Bessemer closing form | PROVEN | PROVEN | Closed as recorded. |
| R27-3 Path A record | PROVEN | PROVEN | Closed as recorded. |
| R27-3 Path B candidate and conditions | PROVEN | PROVEN | Closed as recorded. |
| R27-3 Path B exact-head CI | NOT PROVEN | NOT PROVEN | R30-3 with repository integration and CI owners |
| R27-3 Round 27 authenticated hold receipt | PROVEN | PROVEN | Closed as recorded. |
| R27-3 current scope-hosted frontend | NOT PROVEN | NOT PROVEN | R30-3 with Cloud policy, registration preview and acceptance owners |
| R27-4 Parent registration history | PROVEN | PROVEN | Closed as recorded. |
| R27-4 attachment and stored intake state | PROVEN | PROVEN | Closed as recorded. |
| R27-4 public route and signed-out visitor | NOT PROVEN | NOT PROVEN | R30-4 with Cloud, release, challenge and acceptance owners |
| R27-4 signed-out volunteer receipt | NOT PROVEN | NOT PROVEN | R30-4 with Cloud, release, mail and acceptance owners |
| R27-4 confirmation candidate locally verified | PROVEN | PROVEN | Closed as recorded. |
| R27-4 received confirmation | NOT PROVEN | NOT PROVEN | R30-4 with release, database, mail and acceptance owners |
| R27-4 Self signer field behavior locally verified | PROVEN | PROVEN | Closed as recorded. |
| R27-4 deployed Self signer field behavior | NOT PROVEN | NOT PROVEN | R30-4 with protected-baseline integration, intake release and acceptance owners |
| R27-5 visibility | PROVEN | PROVEN | Closed as recorded. |
| R27-5 four established or requested grants and sessions | NOT PROVEN | NOT PROVEN | R30-5 with Auth and scope operators. R30-2 owns the Huntsville holder receipt. |
| R27-5 Bessemer city-lead grant | NOT PROVEN | NOT PROVEN | R30-5 with Outreach mapping engineer, Auth Admin and authorized Outreach operator |
| R27-5 Minden host provisioning and assignment | NOT PROVEN | NOT PROVEN | R30-5 with Auth Admin and authorized Outreach operator |
| R27-5 six real-session proofs | NOT PROVEN | NOT PROVEN | R30-5 with holders, preview/Auth/scope operators and R30-2 for Huntsville |
| R27-6 Partner local statement and 11 staged cases | PROVEN | PROVEN | Closed as recorded. |
| R27-6 Partner PP08–PP18 hosted | NOT PROVEN | NOT PROVEN | R30-6 with Partner preview, Supabase organization and fixture owners |
| R27-6 leadership local statement and staged cases | PROVEN | PROVEN | Closed as recorded. |
| R27-6 leadership hosted and main integration | NOT PROVEN | NOT PROVEN | R30-6 with repository integration, preview, Auth and finance fixture owners |
| R27-6 full ZIP audit and manifest | PROVEN | PROVEN | Closed as recorded. |
| R27-6 verified private artifact transport | PROVEN | NOT PROVEN | R30-6. Exact private Drive transport approval is with David. |
| R27-6 DT authenticated isolated draft receipt | NOT PROVEN | NOT PROVEN | DT only. Receive and verify the package, then capture the signed-in Ready draft receipt. |
| R27-6 production readback | PROVEN | PROVEN | Closed as recorded. |
| R27-6 Path B squash merge | NOT PROVEN | NOT PROVEN | R30-3 clears CI with repository integration and CI. R30-6 owns gated execution. |
| R27-6 consolidated round register and owner positions | PROVEN | PROVEN | Closed as recorded. |

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr178head]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[pr181preview]: https://github.com/eaglevisiondigital/championlife/pull/181#issuecomment-7278454191
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[oldci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[pathb]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[r231]: https://github.com/eaglevisiondigital/championlife/blob/7e7a2f629373ef2177c5fd70b416ad01ed79db7c/docs/acceptance/round-23/r23-1-round22-establishment.md
[r291]: https://github.com/eaglevisiondigital/championlife/blob/5f57dc623e60b0ceb2a102494eba58898867d535/docs/acceptance/round-29/r29-1-round28-establishment.md
[r292]: https://github.com/eaglevisiondigital/championlife/blob/78c6d34eee91ebbb7b11c42cdcf3f94b210847ab/docs/acceptance/round-29/r29-2-hosted-acceptance.md
[r293]: https://github.com/eaglevisiondigital/championlife/blob/2c0f4201f9790becbbd0ac1a6108c1a12949be11/docs/acceptance/round-29/r29-3-pr178-scope-paths.md
[r294]: https://github.com/eaglevisiondigital/championlife/blob/066cbd31cf0eec4ec757640e5764647520af46bb/docs/acceptance/round-29/r29-4-minden-closeout.md
[r295]: https://github.com/eaglevisiondigital/championlife/blob/4b73d2537fe9429fc6da0708e7a9399957368a08/docs/acceptance/round-29/r29-5-named-access.md
[r296]: https://github.com/eaglevisiondigital/championlife/blob/d59c651e239c221b8269692793c5030b3522172b/docs/acceptance/round-29/r29-6-closeout-consolidation.md
[r296statements]: https://github.com/eaglevisiondigital/championlife/blob/d59c651e239c221b8269692793c5030b3522172b/docs/acceptance/round-29/r29-6-partner-roddy.md
[r296package]: https://github.com/eaglevisiondigital/championlife/blob/d59c651e239c221b8269692793c5030b3522172b/docs/acceptance/round-29/r29-6-netlify-package.md
