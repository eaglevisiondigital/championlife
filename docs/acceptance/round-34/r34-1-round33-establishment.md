# Round 34 establishment of Round 33

Round 33 closed at **19 PROVEN and 18 NOT PROVEN across 37 criteria**. All six public handoff reports were recovered at their original GitHub heads. The owner transcript and the presence-only composer observation remain a named record gap. Round 33 publications and fresh Round 34 readbacks are attributed below. [R33 closeout][six]

## 1. Opening GitHub and production readbacks

| Reference | Round 34 observation |
| --- | --- |
| `main` | `b77be3c225f3abd687abb73a84e48e574ee6f977`, first parent `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. GitHub reports #181 merged there November 30 at 3:41 p.m. CST. The live ref remains at that squash commit, consistent with the Round 33 finish recording zero merges. [Main][main] · [PR #181][pr181] |
| `codex/sowgo-dashboard-verification-20261129` | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. This is also the #181 final head and the #179 merge into integration. [PR #179][pr179] · [PR #181][pr181] |
| `codex/r2-7-sowgo-hosted-20261129` | `1349171af7593e781c00103c93e356b3014b5b1a`. PR #179 reports `state=closed`, `merged=true` into integration. [PR #179][pr179] |
| `codex/registration-relationship-only-20261128` | `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. PR #178 reports `state=open`, `merged=false`, and synthetic test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7`. [PR #178][pr178] |
| `codex/r33-1-round32-establishment` | `51085cc896b1c01806a3d89bc5c56f12169c9568`. [R33-1][one] |
| `codex/r33-2-hosted-acceptance` | `dc2ed2b20fa1d32dfe984fd662bf918161b20423`. [R33-2][two] |
| `codex/r33-3-pr178-scope-paths` | `f4314607c63d1995292300cfe821ecfb681f3cd4`. [R33-3][three] |
| `codex/r33-4-minden-closeout` | `53dc09ddac8cd9660e257be0dd386e7dd9d81651`. [R33-4][four] |
| `codex/r33-5-named-access` | `acf0653cc321cfbced8d9413fa8cdd56159a4ba3`. [R33-5][five] |
| `codex/r33-6-closeout-consolidation` | `dcc31ca07c8b1764c91f13ea0538996deb9374dd`. [R33-6][six] |
| PR #181 deploy preview | The GitHub Netlify receipt and authenticated deploy record agree on ID `6b0d6b934ca9d250a75ceb0c`, `context=deploy-preview`, `state=ready`, `review_id=181`, and source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. The immutable hostname is `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. The PR alias is `deploy-preview-181--championlifechurch.netlify.app`. [PR bot receipt][pr181netlify] · [Deploy][preview] |
| Champion Life production | Project `championlifechurch` returned `state=current`, `currentDeploy.id=6b0c4de11dd24fb07cc5c9ef` and `state=ready`. The project-scoped deploy read returned `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `published_at=2026-11-29T16:08:16.452Z`, `locked=true`. This corroborates “Auto Publishing Locked”; “Build status: Active” comes from the standing authenticated receipt because the connector omits build settings. [Production][production] · [Standing receipt][package] |

No remote pull-head ref matched any R33 tip. The full Git ref inventory returned `Highest pull head ref: 181`. GitHub's recent PR inventory confirms #181 is the newest overall and #178 is the newest open PR. This reconciles the bundle's reference to #178 as the newest with the live PR states. [PR inventory][prs] · [R33-1 opening precedent][one]

PR #178's tip message is “Remove the one-time hosted acceptance harness,” parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. The November 29 tip deleted `tools/backend-tests/registration-preview-acceptance.mjs` and modified `tools/backend-tests/package.json` to remove its command. The full PR diff contains the pre-R33 registration work in `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`, and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. The GitHub combined status connector returned `netlify/championlifechurch/deploy-preview: success`. Actions returned run `46269897326`, `completed/success`, with job `141368225450 isolation: completed/success`. R33-3 additionally recorded passed Header rules and Redirect rules and neutral Pages changed. [Tip][tip] · [PR checks][pr178checks] · [Isolated Outreach candidate workflow][pr178run] · [R33-3][three]

The exact Path B head is `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. Its tree and the current GitHub synthetic merge tree both resolved to `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` and `git diff --exit-code` returned 0. Both heads returned `statuses: []` and `workflow_runs: []` in the fresh connector. The shell GitHub API route returned Forbidden. The verified PR-head success belongs to the earlier head in the preceding paragraph. [Path B][b] · [Exact candidate checks][bchecks] · [Test merge][merge]

**Round 33 private owner record and composer presence — named record gap.** The supplied task ID is `6b0eb9ec-76d8-83e9-911e-0c96af0ba02c`. The supplied finish note and six Git publications were accessible. The task inputs, workspace and connected capabilities provided no authorized read surface for the owner transcript or a presence-only composer observation. The original task owner or scope-authorized history reader owns supplying the private finish and the presence-only receipt. Composer state remains unverified.

## 2. R33-2 determination, hosted backlog and one-pass pack

> **PARTIALLY EFFECTIVE. BRANCH STILL EMPTY for acceptance on current main.** The enforced allowlist contains one origin, the immutable PR #181 deploy. It answers on pre-merge source. Three original origins and five additional origins returned CONNECT 403. All 39 obligations remain in their seven original positions. Zero qualifying hosted acceptance cases ran against current main.

R33-2 reports the first four origin reads in the table below. The canonical registration preview, main deploy alias, Champion Life public host, challenge host and public backend origin also returned `CONNECT 403 / HTTP 000`, exit `56`. The historical literal and canonical preview hostnames differ. On the admitted preview, R33 Chromium reached `net::ERR_CERT_AUTHORITY_INVALID`. [Exact nine-origin table][two-network]

| Original host | R33 readback |
| --- | --- |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | `CONNECT 200 / HTTP 200`, exit `0`. |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | `CONNECT 403 / HTTP 000`, exit `56`. |
| `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` | `CONNECT 403 / HTTP 000`, exit `56`. |
| `sowgo.org` | `CONNECT 403 / HTTP 000`, exit `56`. |

The prior Round 18 HTTP 200 and Chromium used the pre-merge source with substituted Auth. R34's Git diff count independently returned `254` changed paths between preview source and current main. The #179 post-merge, exact-main, reciprocal scoped dashboard and ordinary callback remain open. The published R33 pack stages the authenticated Robert, Kelsea and four other holder contexts in position 5. R33-5 owns the sole 5.2 verification receipt. [R33 pack and archived credit][two] · [R33 access][five]

The pack lives on `codex/r33-2-hosted-acceptance` as `docs/acceptance/round-33/r33-2-hosted-acceptance.md`. It preserves 39 individually named obligations in order and ten assigned prerequisites. Its seven positions are source and transport, exact-main SowGo, Path B frontend, Minden, named holders, Partner PP08–PP18 and Roddy leadership reports. The source records each staged input, expected receipt, first dry-run boundary and clearing operator. Prerequisites carry source binding, managed origin reachability and browser trust, ordinary Auth and authorized fixture scopes, and the exact release, challenge, mail, Partner and finance prerequisites by position. R33-2 records local output separately from hosted results. It reports `94 Phase C DOM checks passed`, `95 Phase C database/security checks passed`, 129 routing checks, the SowGo policy check, syntax checks and Chromium launch. [Ten prerequisites][two-pre] · [Seven-step order, local output and dry-run boundaries][two-order] · [All 39 named obligations][two-obligations] · [Exact closing statement][two-closing]

## 3. R33-3 protected-file disposition and Path B

> **DIAGNOSED-AND-OWNED.** The repository integration and CI owner owns a separately reviewed exact-source baseline transition that preserves the current-main checks and all 449 protected paths, followed by green CI on the resulting exact four-file candidate. The working guard cannot adopt these two new values through its existing single current-main overlay while still accepting current main. The transition requires review outside this PR's four-file scope. The merge gate remains closed.

> **NOT READY.** Condition 1 is **UNPROVEN**. Condition 2 is **PROVEN** from the current authenticated production deploy lock and the standing authenticated build-state receipt. The protected-file conflict remains **DIAGNOSED-AND-OWNED**. PR #178 remains open and unmerged with the previously decided Path B scope.

R30-3 attributed the change to source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and the earlier `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` overlay. R33-3 says “Both mismatches are the exact pair reported unmatched at 447/449.” The base inventory contains 449 entries and its current-main overlay contains 35 pinned paths. The Bessemer diagnosis closed **DIAGNOSED-AND-OWNED**. The migration selector calls `verifyIntegrationInventory`, which compares exact Git blob SHA-1 values. The Bessemer assertion fails first, and the full inventory also exposes Huntsville. The Spanish Huntsville page lies outside the inventory. [R30-3 disposition][r30three] · [Exact R33 disposition and mechanism][three]

| Protected path | Expected and current-main blob | Actual Path A, Path B and synthetic merge blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

R33-3's inventory matched 449/449 on main and the overlay base and 447/449 on both candidates and the synthetic merge. R33-3 recorded main guard exit 0, 19 checks, 449 protected paths and 42 exact SQL files. The unchanged candidate guard and Huntsville safety test each exited 1 at the Bessemer assertion. All four archived jobs in run `46519722186` returned `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html` and “Process completed with exit code 1.” Registration and Outreach jobs `142204883005` and `142204883020` checked Path A `a006d81b6843c9b9d677b463683350b768858fc1`. Jobs `142204882552` and `142204883057` checked Path B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. The report records a fresh reproduction locally and cites the archived jobs. [Archived matrix][matrix] · [R33 test record][three-checks]

The R33 rehearsal returned tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` from `git merge-tree --write-tree b77be3c 94f0ec3`, and `git diff --check b77be3c 6a6293a` exited 0. The candidate's site build and local suites passed 25 Huntsville DOM/calendar and 94 Phase C DOM checks. The canonical Ready preview's three form blobs matched. Its three hosted GETs returned CONNECT 403. Path A was unselected with archived failed CI. Path B remained selected with exact-head CI unproven, the hold proven and the pin conflict uncleared. “The Path B scope remains decided and there is no new David decision in this handoff.” [R33 rehearsal and gates][three] · [Canonical route remainder][three-hosted]

## 4. R33-4 Minden proofs and fix lineage

R33-4 adopted refined implementation `6a775965e82dfecc152af66fd2eb41429ed6b0a4` above `b77be3c225f3abd687abb73a84e48e574ee6f977`. Its tree comparison to R31 `54bb2577b0294479a9411ab57d5529bf4360db07` and R32 `376f1a6ea114b017ebd8af833c6296d25880b472` exited 0. R31's eleven-file refined tree superseded the first R26 fixes at `8b34ce47e232d00f7dad50bba0de0d6d79a96c79`. The prior chain records the Round 27 report, Round 28 renderer, SQL and form refinements, Round 29 adoption on main, Round 30 carry and the R31 adoption/readback. R33's source stayed on its branch. Its unchanged protected check exited 1 on `assets/css/outreach-registration.css`, with 445/449 matching and four paths assigned to integration review. [R33 adoption and four-path tree][four] · [R31–32 lineage][one] · [R26 source][r26minden]

R33-4 records production registration submit `ACTIVE` v4 and volunteer submit `ACTIVE` v3. The confirmation worker was absent. Scoped reads were `outbox=false`, `enqueue_function=false`, `enqueue_trigger=false`, `claim_rpc=false`, `result_rpc=false` and `active_registration_confirmation_schedules=0`. The sender domain was verified with sending enabled. Four contact fields were absent, including the host pastor display setting. The release, campaign and mail operators own the corrected intake, trigger, worker, schedule, contact data, sender and controlled mailbox. [Production readback and exact owner assignments][four-mail]

R33's recorded Parent case matched one public submitted household, two active attendees, an acknowledged Parent waiver v1 covering both, one submission audit and one held event. Dispatch audits and dispatch events were both zero. The earlier investigator reported no confirmation in inbox or spam. The historical registration predates the queue and stays excluded from replay. The report contains no received confirmation artifact. It records intake open, attendee and volunteer intake enabled, waiver v1 required, zero campaign assignments and zero active assignments, in agreement with R33-5. [R33 readback][four-mail] · [R33 access reconciliation][five]

Local adopted-source outputs were `tests 7 / pass 7 / fail 0` for confirmation, including eight in-process SQL scenarios, and `107 Phase C DOM checks passed`. A 390 × 750 Chromium run observed 4,638 px of scroll, visible inline Section 7 feedback, a solid 2 px outline, focus, `aria-invalid=true`, retained fields and zero Self POSTs. Parent correction cleared the error, made one intercepted POST and rendered “YOU’RE REGISTERED!” Gateway, volunteer, routing and build output are quoted in the pinned report. The unchanged 445/449 result gates the adopted correction. [Exact local results][four-local]

R33-4 staged, in order, visitor route, deployed Self case, Parent attendee, received confirmation and volunteer. Its seven GETs returned `curl: (56) CONNECT tunnel failed, response 403` and `origin=000 proxy_connect=403 exit=56`. The three production preflight selectors used unmatched synthetic sentinels and found zero matching submissions. The release, Cloud, challenge, mail and acceptance owners are assigned per proof. The observed deployed error path, actual received mail, fresh visitor, attendee and volunteer receipts are NOT PROVEN. R33-4 made zero production releases, intake submissions or mail sends. The original closure session's response, deploy and settings revision remain a named record gap assigned to its owner, with capture on recurrence assigned to Minden acceptance. [Five staged steps and probes][four-hosted] · [R33 verdicts][four-verdicts]

## 5. R33-5 named access and visibility

R33-5 reported `Eligible holder sessions completed: 0/6` and `Account creations, assignment writes and notifications: 0`. The main callback and production Auth console and health returned CONNECT 403, while the admitted earlier preview callback returned CONNECT and HTTP 200. The scoped application read returned `42501: Registration access denied`. Of the four initial holder positions, 5.1 has a named canonical identity/scope record gap, 5.2 has historical verification without fresh canonical linkage, 5.3 has verified installed authority without the matching attributable receipt, and the approved 5.4 input matched zero subjects. The three relevant named login inputs were supplied per the governing record, resolving the older interim missing-email line. The six positions, ordinary callback input, approved role/scope expectations, reciprocal denial expectations and exact operators appear in the published access and hosted-pack tables. [Six R33 item verdicts and commands][five] · [Hosted pack][two-order]

The R33 Bessemer action is **DIAGNOSED-AND-OWNED**. Outreach engineering verifies the canonical source-preserving `bessemer_al_2026` mapping. Production Auth Admin then uses the approved private input to resolve or provision the verified subject without notifications. The authorized SowGo operator applies the reviewed effective period and Bessemer-only `outreach_coordinator` scope, and reads back `registration.access_changed`. The holder verifies the Bessemer picker, registration and check-in, with Huntsville and Minden denied. R33 read zero canonical Bessemer campaigns and zero matching subjects. [Exact Bessemer operator sequence][five-verdicts]

The R33 Minden host action is **DIAGNOSED-AND-OWNED**. Production Auth Admin resolves or provisions the approved subject without notification. An attributable SowGo operator with campaign `manage` and organization-wide `staff.manage` uses the private approved Minden manifest for one subject, campaign-only `host_pastor`, `view` and `registration.view` through 2 p.m. CST on December 19, 2026, and reads back the exact assignment and attributable audit. The holder confirms the roster and summary, no export, corrections, write or check-in, and Huntsville denial. R33 read zero matching subjects and zero effective assignments. [Exact host operator sequence and fixture boundary][five-verdicts]

R33-5's local Node suite outputs were 94 staff session/account-switch assertions, 95 database/security checks, 94 DOM checks and 159 callback assertions across 30 scenarios. The repository visibility one-liner had already been issued in R32-5. “GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.” Fresh R34 repository metadata returned `visibility=public`. [R33 access evidence][five] · [GitHub repository metadata][repo]

## 6. R33-6 closeout, transport and standing decisions

R33-6 issued both final scoped statements. Partner says “All eleven remain **NOT PROVEN, diagnosed-and-owned**.” The exact Partner source `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` passed 17/17 including Chromium, with zero failures and zero skips. Roddy says “The reviewed correction passes its disconnected checks. Main integration and all ten hosted receipts are **NOT PROVEN, diagnosed-and-owned**.” Its reviewed correction passed 129 database/security and 294 DOM/accessibility checks following the exact-main totals-only CSV failure. The report gives all eleven Partner and ten Roddy case records, their enabling owners and the named finance-fixture gap for the payment-method and designated-day numeric expectations. [Exact Partner and Roddy statements][partnerroddy]

The R33 ZIP was rebuilt byte-for-byte in private workspace storage. It measured **1,637,959 bytes** and SHA-256 **`750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`**. `unzip -t` returned “No errors detected in compressed data.” The package table enumerates all 18 entries and says only `source-manifest.json` differs against the earlier generation, where the `source` field points to the historical commit. The current manifest field was verified against exact main. [Per-entry audit and verification][package]

R33's `3a7b9ec6` preview remained a **named record gap**. Both the global and the isolated-project lookup returned “Failed to fetch API: 404.” The isolated acceptance project returned `currentDeploy={}`, and scoped historical draft `6b0ea55d859039a636144ede` also returned 404. The full ID, project, state, served assets and relationship to the ZIP and the isolated acceptance project remain unverified. The Netlify project operator or scope-authorized task-history holder owns recovery of the original full permalink or deploy card. [Preview record][package]

R33-6 stated “**HELD AT DAVID APPROVAL.**” Separate explicit approval was absent in its inputs, with Action Board item 13 outstanding. The ZIP was held in private workspace storage. Upload and alternate transport were unattempted. DT's separate action follows approved delivery and is the checksum-verified upload and Ready draft receipt in the isolated Netlify project. R33-6 stated “**Squash merge gate closed.** The unmet exact-head CI and pin clearance precluded execution.” Its record independently confirmed the production hold. [Exact package and transport disposition][package] · [Exact merge record and gate table][six]

R33-6 issued all seven decision positions below. R33-1 mapped positions (a)–(f) by substance and order to the six older owner positions and left the source index assigning the six Round 18 IDs `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31`, `R18-38` as a named record gap. The original Round 18 owner or scope-authorized history reader owns that source index. [R33 issued list][six-decisions] · [R33-1 crosswalk][one]

| Position | Published R33 disposition |
| --- | --- |
| (a) PR #178 scope | **DECIDED** as Path B. Exact-head CI was unproven and pins uncleared. |
| (b) Production hold | **ANSWERED** by authenticated readback and lock. Published deploy lock corroborated. |
| (c) Draft upload | **DT action, HELD AT DAVID APPROVAL.** The isolated Ready receipt follows approved transport. |
| (d) Bessemer login input | **SUPPLIED, CLOSED.** Scoped provisioning is diagnosed-and-owned. |
| (e) Minden host email and scope | **SUPPLIED AND RULED, CLOSED.** Campaign-only host scope and separate coordinator contact ruled. Scoped provisioning is diagnosed-and-owned. |
| (f) Allowlist publishes | **DONE** in both environments. Champion Life runtime remained partially effective. |
| (g) Owner-only Drive approval | **AWAITING DAVID’S WORD. HELD AT DAVID APPROVAL.** Action Board item 13 remains outstanding. |

## 7. Round 22 custody and the retained register

R33-1 states:

> R32-1 established six published Round 22 refs, PR scope and preview, releases, five handoff bodies, both closeout statements, archive/upload procedures, 90 verdict rows, 50 inherited crosswalk rows and six owner positions. Published custody closed at `R25-1.12`. The private finish, exact finish details, delivery receipts and composer observation remain the named record gap `R25-1.09`. The original Round 22 owner or scope-authorized history reader owns recovery. R33-6 carries the named gap.

The public custody row is proven. The private original transcript, finish and addendum receipt remain open under separate label R27-1. [R33-1 custody and retained register][one] · [R33 closeout][six]

R25 held 103 legacy rows, scored 40 proven, 57 not proven and six David-step-only. R26's legacy crosswalk was 44/59, and a separate 34-criterion instrument closed 16/18. R27 combined two private-record rows, added four Minden correction criteria, and replaced an access preflight with scoped live-session evidence. It produced the 37-row register, 20/17 through R28. Private artifact transport lost proof in R29 and brought the register to 19/18. Comparing the original R30, R31, R32 and R33 Git tables found **zero open labels entered and zero left**, and the 19 established proven labels and 18 R33 open labels exactly reconstruct R30's 37-row basis. R30 called private transport NOT PROVEN with a David-only gate. R31 through R33 classify it DAVID-STEP-ONLY and count it among the 18. The authenticated isolated draft upload and Ready receipt are a separate DT-only NOT PROVEN row. [R30 complete register][r30] · [R31 closeout][r31] · [R32 closeout][r32] · [R33 closeout][six]

**Formal R33 regression and sub-round enumeration — named record gap.** R33-6 identifies three engineer-side items still open: the reviewed protected-file baseline transition, the separate Roddy integration and the canonical Bessemer campaign mapping. The formal R33 0/3 or 0/4 outcome and underlying enumerations are absent from the available finish note and Git reports. The bundle's working or older count references remain distinct from an attributable R33 verdict. The original R33 owner or scope-authorized history reader owns supplying that enumerated private finish evidence. [R33 published register][six]

### Round 33 criterion table

The 19 PROVEN labels inherit the published R33-1 dispositions. Each of the 18 outstanding labels below comes from the published R33-6 register, with the R33 closing owner or recovery owner and the R34 evidence owner. [Established proven labels][one] · [Published R33 open labels and detailed dispositions][six]

| Criterion | Round 33 verdict | Attribution and clearing owner |
| --- | --- | --- |
| R27-1 published Round 26 outcomes and opening refs | PROVEN | Six confirmed immutable Round 31 branch heads, plus the prior published chain. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L99) |
| R27-1 Round 26 register basis and inherited dispositions | PROVEN | Published 34-criterion and 103-row tables and their crosswalk. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L100) |
| R27-1 private finish, transcript and addendum delivery | NOT PROVEN, named record gap | Original Round 22 owner or authorized task-history reader. Evidence owner R34-1, R34-6. [Prior disposition][six-register] |
| R27-1 Round 22 transcript gap disposition | PROVEN | Published custody and assigned private transcript gap at R25-1.09. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L102) |
| R27-2 fresh effective-state determination | PROVEN | PARTIALLY EFFECTIVE. One of the four original hosts returned HTTP/CONNECT 200. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L103) |
| R27-2 exact-main post-merge hosted acceptance | NOT PROVEN, diagnosed-and-owned | Preview, Auth, Cloud and fixture operators. Evidence owner R34-2. [Prior disposition][six-register] |
| R27-2 one-pass pack | PROVEN | 39 unique IDs, seven positions, and ten prerequisites, with ordered boundaries. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L105) |
| R27-2 hosted backlog execution | NOT PROVEN, diagnosed-and-owned | Cloud policy/runtime; deploy, Auth, fixture and release owners. Evidence owner R34-2. [Prior disposition][six-register] |
| R27-3 Bessemer closing form | PROVEN | Diagnosed-and-owned. Main 449/449. exact candidate 447/449 and first failing Bessemer pin. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L107) |
| R27-3 Path A record | PROVEN | Unselected candidate and two archived failures identified and traced. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L108) |
| R27-3 Path B candidate and conditions | PROVEN | Four exact paths, equal squash tree and both conditions stated. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L109) |
| R27-3 Path B exact-head CI | NOT PROVEN, diagnosed-and-owned | Repository integration and CI. Evidence owner R34-3. [Prior disposition][six-register] |
| R27-3 Round 27 authenticated hold receipt | PROVEN | Standing publishing Locked, builds Active, corroborated by fresh locked published production metadata. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L111) |
| R27-3 current scope-hosted frontend | NOT PROVEN, diagnosed-and-owned | Registration preview and Cloud policy operators. Evidence owner R34-2, with R34-3 source. [Prior disposition][six-register] |
| R27-4 Parent registration history | PROVEN | Accepted historical Parent registration and scoped aggregate receipt verified. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L113) |
| R27-4 attachment and stored intake state | PROVEN | Open intake, waiver v1 and zero effective assignments agreed across lines. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L114) |
| R27-4 public route and signed-out visitor | NOT PROVEN, diagnosed-and-owned | Cloud policy, intake release and Minden acceptance. Evidence owner R34-4. [Prior disposition][six-register] |
| R27-4 signed-out volunteer receipt | NOT PROVEN, diagnosed-and-owned | Cloud policy, fixture/mail and Minden acceptance. Evidence owner R34-4. [Prior disposition][six-register] |
| R27-4 confirmation candidate locally verified | PROVEN | Six passing JavaScript subtests and eight in-process PostgreSQL scenarios. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L117) |
| R27-4 received confirmation | NOT PROVEN, diagnosed-and-owned | Intake release, Supabase, mail and Minden acceptance. Evidence owner R34-4. [Prior disposition][six-register] |
| R27-4 Self signer field behavior locally verified | PROVEN | 107 DOM checks and observed Chromium inline highlight, focus, scroll and zero invalid POSTs. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L119) |
| R27-4 deployed Self signer field behavior | NOT PROVEN, diagnosed-and-owned | Integration, intake release, Cloud policy and Minden acceptance. Evidence owner R34-4. [Prior disposition][six-register] |
| R27-5 visibility | PROVEN | Published one-liner and fresh GitHub visibility=public. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L121) |
| R27-5 four established or requested grants and sessions | NOT PROVEN, diagnosed-and-owned or named record gap by holder | Authorized identity-record, Auth, scope and holder operators. Evidence owner R34-5. [Prior disposition][six-register] |
| R27-5 Bessemer city-lead grant | NOT PROVEN, diagnosed-and-owned | Outreach engineering, Production Auth Admin and authorized SowGo operator. Evidence owner R34-5. [Prior disposition][six-register] |
| R27-5 Minden host provisioning and assignment | NOT PROVEN, diagnosed-and-owned | Production Auth Admin and authorized SowGo operator. Evidence owner R34-5. [Prior disposition][six-register] |
| R27-5 six real-session proofs | NOT PROVEN, diagnosed-and-owned or named record gap by holder | Auth, scope, preview and approved holder/fixture operators. Evidence owner R34-5. [Prior disposition][six-register] |
| R27-6 Partner local statement and 11 staged cases | PROVEN | 17 passed, zero failed or skipped. all eleven hosted cases assigned. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L126) |
| R27-6 Partner PP08–PP18 hosted | NOT PROVEN, diagnosed-and-owned | Partner preview, backend and reciprocal fixture operators. Evidence owner R34-6. [Prior disposition][six-register] |
| R27-6 leadership local statement and staged cases | PROVEN | 129 database/security and 294 DOM/accessibility checks on reviewed correction and ten staged cases. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L128) |
| R27-6 leadership hosted and main integration | NOT PROVEN, diagnosed-and-owned | Repository integration, preview and finance fixture owners. Evidence owner R34-6. [Prior disposition][six-register] |
| R27-6 full ZIP audit and manifest | PROVEN | Exact 1,637,959-byte ZIP, full digest and 18 good archive entries. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L130) |
| R27-6 verified private artifact transport | DAVID-STEP-ONLY, counted NOT PROVEN | David for separate owner-only transfer approval. Evidence owner R34-6. [Prior disposition][six-register] |
| R27-6 DT authenticated isolated draft receipt | NOT PROVEN, DT-only, diagnosed-and-owned | DT after private delivery; Netlify operator or authorized history reader for the unidentified preview. Evidence owner R34-6. [Prior disposition][six-register] |
| R27-6 production readback | PROVEN | Ready, production, main, locked=true and exact published source c50b2ea. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L133) |
| R27-6 Path B squash merge | NOT PROVEN, diagnosed-and-owned | Integration and CI for preconditions; closeout owner for conditional merge. Evidence owner R34-3, R34-6. [Prior disposition][six-register] |
| R27-6 consolidated round register and owner positions | PROVEN | 37 retained labels, 18 open dispositions and seven standing positions accounted for. [Evidence](https://github.com/eaglevisiondigital/championlife/blob/8bf76bd29706edb6b50954efb06f183a9c3580a7/docs/acceptance/round-32/r32-1-round31-establishment.md#L135) |

### Appendix A. R33 hosted prerequisites and named obligations

The following tables preserve the original R33 wording. [R33 hosted pack][two]

| Input | Owner | State and clearing action |
| --- | --- | --- |
| Local source and tooling | Acceptance engineer | Satisfied at `b77be3c225f3abd687abb73a84e48e574ee6f977`. Node `v24.22.3`, existing test dependencies at lockfile versions, both browser harnesses pass `node --check`, system Chromium launches. |
| Managed transport and browser trust | Cloud Environment network policy and browser runtime owners | Open. Reconcile the effective routes listed above and restore certificate trust. |
| Exact-main dashboard and callback | Champion Life preview and Auth operators | Open. Bind a Ready immutable deploy with receipt for current main and its same-origin ordinary callback. |
| SowGo scope fixtures | SowGo scope and fixture owners | Open. Bind the approved isolated backend and approved Huntsville-only, Minden-only and cross-city sessions. |
| Path B frontend | Registration integration and preview owners | Open. R33-3 verifies candidate `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` and the protected-file gate. Qualify the canonical deployment or bind a successor with the same reviewed form blobs and verify source after any authorized merge. |
| Minden intake and consent | Corrective release, campaign and fixture owners | Open. Bind the reviewed scoped correction after protected-file review and release, qualify the intended open campaign, waiver v1, genuine challenge and approved test inputs. |
| Minden confirmation and volunteer receipt | Minden database, mail, campaign and release owners | Open. Bind the reviewed worker, gateway, trigger, scheduled processing, sender and campaign metadata. Provide a controlled inbox and readback capability for the approved proof case. |
| Six named-holder sessions | R33-5 with authorized Auth, scope, preview and holder operators | Open. Bind a verified subject, audited scope and genuine approved session for each holder on the same callback. R33-5 owns all six login receipts, including the only 5.2 receipt. |
| Partner PP08–PP18 | Partner preview, backend and reciprocal fixture operators | Open. Bind an eligible app and callback, isolated backend at `20261129160458`, approved reciprocal tenant fixtures and restoration baseline. |
| Leadership reports | Repository integration, Champion Life preview/Auth and finance fixture owners | Open. Integrate reviewed report correction, qualify the reports-only deployment and callback, then supply the canonical fixture and approved period, payment-method and special-day expectations. |

| ID | Position | Evidence needed and first unmet boundary |
| --- | --- | --- |
| `R23-2.04` | 2 | Exact-main anonymous gate. Preview owner must bind the immutable source and callback. |
| `R23-2.05` | 2 | Reciprocal scoped controls, cross-city positive and separate check-in. Preview, Auth and fixture binding open. |
| `R23-2.06` | 5.1 | Confirmed Outreach holder, shared with `R23-5.02`. Auth subject, effective grant and exact-main callback. |
| `R23-2.07` | 5.6 | Minden host, shared with `R23-5.09`. Auth, audited grant and exact-main callback. |
| `R23-3.10` | 3 | Canonical Ready preview and all three form blobs bound. Three canonical GETs stopped at CONNECT 403. Cloud policy owner restores reachability. |
| `R27-4.SIGNER-ERROR` | 4 | Inline Self error, highlight, focus, scroll and zero POST. Reviewed Minden correction requires the scoped release. SowGo and Champion Life routes returned CONNECT 403. |
| `R23-4.04` | 4 | Anonymous visitor route and accepted campaign-only record. CONNECT 403 and approved intake/challenge open. |
| `R23-4.05` | 4 | Fresh synthetic Parent receipt with two covered attendees. Intake and challenge open. Historical Parent case remains separately credited. |
| `R27-4.CONFIRMATION` | 4 | Received same-reference confirmation, required household and event content. Corrective release and controlled mail delivery binding. |
| `R23-4.08` | 4 | Volunteer accepted receipt, controlled inbox and campaign-only persisted record. CONNECT 403 and approved challenge open. |
| `R23-5.02` | 5.1 | Confirmed Outreach scoped app surfaces and denied unrelated campaign. Subject, grant and callback open. R33-5. |
| `R23-5.03` | 5.2 | Huntsville-only registration/check-in and Minden denial. Canonical identity and effective grant/audit confirmation and exact-main callback open. R33-5 owns the single hosted receipt. R33-2 stages its hosted scope evidence. |
| `R23-5.04` | 5.3 | Existing manager's permitted picker/workspace and unrelated-scope denial. Intended-scope attribution, audit and callback open. R33-5. |
| `R23-5.05` | 5.4 | Requested manager's intended scope and denied unrelated tenant. Auth subject, grant and callback open. R33-5. |
| `R23-5.07` | 5.5 | Bessemer-only registration and check-in, Huntsville and Minden denied. Mapping, subject, grant and callback open. R33-5. |
| `R23-5.09` | 5.6 | Minden-only read-only roster and summary. Auth subject, audited assignment and callback open. R33-5. |
| `R23-6.02` | 6 | Exact Partner app, backend, migration and A/B fixtures to bind, owned by Partner preview, backend and fixture operators. |
| `R23-6.03` | 6 | PP08 private storage denial and authorized digest parity. Partner prerequisites. |
| `R23-6.04` | 6 | PP09 designated areas for authorized test tenants. Partner prerequisites. |
| `R23-6.05` | 6 | PP10 required tags, tagged positive and untagged denial. Partner prerequisites. |
| `R23-6.06` | 6 | PP11 reciprocal foreign-scope denial. Partner prerequisites. |
| `R23-6.07` | 6 | PP12 scoped staff and participant views. Partner prerequisites. |
| `R23-6.08` | 6 | PP13 scoped content and authorized fixture digests. Partner prerequisites. |
| `R23-6.09` | 6 | PP14 tag removal with before, after and restored access. Partner prerequisites. |
| `R23-6.10` | 6 | PP15 session scope after link removal and restoration. Partner prerequisites. |
| `R23-6.11` | 6 | PP16 scoped drafts and publishing, with fixture restored. Partner prerequisites. |
| `R23-6.12` | 6 | PP17 one durable synthetic event registration and unchanged Auth count. Partner prerequisites. |
| `R23-6.13` | 6 | PP18 area designation and disabled finance workflows with unchanged counts. Partner prerequisites. |
| `R23-6.16` | 7 | Corrected leadership app, isolated backend, canonical ledger, comparison baseline and genuine reports-only role to bind. Preview, Auth and finance fixture owners. |
| `R23-6.17` | 7 | Leadership dashboard render. Leadership prerequisites. |
| `R23-6.18` | 7 | Canonical giving by fund. Leadership prerequisites. |
| `R23-6.19` | 7 | Period comparisons against approved baseline. Leadership prerequisites. |
| `R23-6.20` | 7 | Fund totals reconcile to $205. Leadership prerequisites. |
| `R23-6.21` | 7 | Two summary exports with only Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units), Net (Minor Units) and approved aggregates. Leadership prerequisites. |
| `R23-6.22` | 7 | Donor-detail denial `42501`. Leadership prerequisites. |
| `R23-6.23` | 7 | Refund-detail denial `42501`. Leadership prerequisites. |
| `R23-6.24` | 7 | Refund mutation denial `42501`, with fixture preserved. Leadership prerequisites. |
| `R23-6.25` | 7 | Merchant configuration denial `42501`. Leadership prerequisites. |
| `R23-6.26` | 7 | Staff administration denial `42501`, with fixture preserved. Leadership prerequisites. |

### Appendix B. R33 package entry audit

The following table is the historical R33 verification. R34-6 owns the fresh audit. [R33 package][package]

| Entry | Round 33 verification |
| --- | --- |
| `_headers` | Generated payload, historical bytes and manifest agree. Outbound connections and form actions are disabled. Crawling is disabled. |
| `assets/css/styles-base-20260915.css` | Exact main bytes, historical bytes and manifest agree. |
| `assets/css/styles.css` | Exact main bytes, historical bytes and manifest agree. |
| `assets/images/bessemer-qr.svg` | Filename present in main and both archives. |
| `assets/images/footer-raise-reign-reach.png` | Filename present in main and both archives. |
| `assets/images/king-kind-cover.svg` | Filename present in main and both archives. |
| `assets/images/lockliel-powered-logo.webp` | Filename present in main and both archives. |
| `assets/images/logo-gold.png` | Filename present in main and both archives. |
| `assets/images/sowgo-go-qr.svg` | Filename present in main and both archives. |
| `assets/js/champion-life-auth.js` | Exact main bytes, historical bytes and manifest agree. |
| `assets/js/site.js` | Exact main bytes, historical bytes and manifest agree. |
| `assets/js/supabase-config.js` | Generated null backend configuration, historical bytes and manifest agree. |
| `bessemer/index.html` | Exact main bytes, historical bytes and manifest agree. |
| `huntsville/es/index.html` | Exact main bytes, historical bytes and manifest agree. |
| `huntsville/index.html` | Exact main bytes, historical bytes and manifest agree. |
| `index.html` | Generated draft entry, historical bytes and manifest agree. |
| `robots.txt` | Generated crawl block, historical bytes and manifest agree. |
| `source-manifest.json` | Verified the `source` field is exact main. Comparing the two parsed manifests showed this is their only differing field. |

The Round 34 establishment made no merge or deployment changes.

[one]: https://github.com/eaglevisiondigital/championlife/blob/51085cc896b1c01806a3d89bc5c56f12169c9568/docs/acceptance/round-33/r33-1-round32-establishment.md
[two]: https://github.com/eaglevisiondigital/championlife/blob/dc2ed2b20fa1d32dfe984fd662bf918161b20423/docs/acceptance/round-33/r33-2-hosted-acceptance.md
[three]: https://github.com/eaglevisiondigital/championlife/blob/f4314607c63d1995292300cfe821ecfb681f3cd4/docs/acceptance/round-33/r33-3-pr178-scope-paths.md
[four]: https://github.com/eaglevisiondigital/championlife/blob/53dc09ddac8cd9660e257be0dd386e7dd9d81651/docs/acceptance/round-33/r33-4-minden-closeout.md
[five]: https://github.com/eaglevisiondigital/championlife/blob/acf0653cc321cfbced8d9413fa8cdd56159a4ba3/docs/acceptance/round-33/r33-5-named-access.md
[six]: https://github.com/eaglevisiondigital/championlife/blob/dcc31ca07c8b1764c91f13ea0538996deb9374dd/docs/acceptance/round-33/r33-6-closeout-consolidation.md
[package]: https://github.com/eaglevisiondigital/championlife/blob/dcc31ca07c8b1764c91f13ea0538996deb9374dd/docs/acceptance/round-33/r33-6-netlify-package.md
[partnerroddy]: https://github.com/eaglevisiondigital/championlife/blob/dcc31ca07c8b1764c91f13ea0538996deb9374dd/docs/acceptance/round-33/r33-6-partner-roddy.md
[two-network]: https://github.com/eaglevisiondigital/championlife/blob/dc2ed2b20fa1d32dfe984fd662bf918161b20423/docs/acceptance/round-33/r33-2-hosted-acceptance.md#fresh-effective-state
[two-pre]: https://github.com/eaglevisiondigital/championlife/blob/dc2ed2b20fa1d32dfe984fd662bf918161b20423/docs/acceptance/round-33/r33-2-hosted-acceptance.md#prerequisites
[two-order]: https://github.com/eaglevisiondigital/championlife/blob/dc2ed2b20fa1d32dfe984fd662bf918161b20423/docs/acceptance/round-33/r33-2-hosted-acceptance.md#one-pass-order-and-dry-run-boundaries
[two-obligations]: https://github.com/eaglevisiondigital/championlife/blob/dc2ed2b20fa1d32dfe984fd662bf918161b20423/docs/acceptance/round-33/r33-2-hosted-acceptance.md#obligation-register
[two-closing]: https://github.com/eaglevisiondigital/championlife/blob/dc2ed2b20fa1d32dfe984fd662bf918161b20423/docs/acceptance/round-33/r33-2-hosted-acceptance.md#handoff-closure
[three-checks]: https://github.com/eaglevisiondigital/championlife/blob/f4314607c63d1995292300cfe821ecfb681f3cd4/docs/acceptance/round-33/r33-3-pr178-scope-paths.md#checks
[three-hosted]: https://github.com/eaglevisiondigital/championlife/blob/f4314607c63d1995292300cfe821ecfb681f3cd4/docs/acceptance/round-33/r33-3-pr178-scope-paths.md#hosted-registration-remainder
[four-mail]: https://github.com/eaglevisiondigital/championlife/blob/53dc09ddac8cd9660e257be0dd386e7dd9d81651/docs/acceptance/round-33/r33-4-minden-closeout.md#confirmation-intake-and-assignment-readback
[four-local]: https://github.com/eaglevisiondigital/championlife/blob/53dc09ddac8cd9660e257be0dd386e7dd9d81651/docs/acceptance/round-33/r33-4-minden-closeout.md#fresh-local-results
[four-hosted]: https://github.com/eaglevisiondigital/championlife/blob/53dc09ddac8cd9660e257be0dd386e7dd9d81651/docs/acceptance/round-33/r33-4-minden-closeout.md#hosted-boundary-and-staged-order
[four-verdicts]: https://github.com/eaglevisiondigital/championlife/blob/53dc09ddac8cd9660e257be0dd386e7dd9d81651/docs/acceptance/round-33/r33-4-minden-closeout.md#closing-table
[five-verdicts]: https://github.com/eaglevisiondigital/championlife/blob/acf0653cc321cfbced8d9413fa8cdd56159a4ba3/docs/acceptance/round-33/r33-5-named-access.md#per-item-verdicts
[six-register]: https://github.com/eaglevisiondigital/championlife/blob/dcc31ca07c8b1764c91f13ea0538996deb9374dd/docs/acceptance/round-33/r33-6-closeout-consolidation.md#retained-register
[six-decisions]: https://github.com/eaglevisiondigital/championlife/blob/dcc31ca07c8b1764c91f13ea0538996deb9374dd/docs/acceptance/round-33/r33-6-closeout-consolidation.md#david-list-and-decided-inputs
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[pr181netlify]: https://github.com/eaglevisiondigital/championlife/pull/181#issuecomment-7278454191
[prs]: https://github.com/eaglevisiondigital/championlife/pulls
[tip]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[pr178checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[pr178run]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326
[b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[bchecks]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/checks
[merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[r26minden]: https://github.com/eaglevisiondigital/championlife/commit/8b34ce47e232d00f7dad50bba0de0d6d79a96c79
[r30three]: https://github.com/eaglevisiondigital/championlife/blob/6f543f896320288be21538350e5ab4e27287bea9/docs/acceptance/round-30/r30-3-pr178-scope-paths.md
[r30]: https://github.com/eaglevisiondigital/championlife/blob/3420267bca845cb9ffce0a522e5c7934104bfe6c/docs/acceptance/round-30/r30-6-closeout-consolidation.md
[r31]: https://github.com/eaglevisiondigital/championlife/blob/131d39606b9ccafa408c4b5730074ccdadd6e30e/docs/acceptance/round-31/r31-6-closeout-consolidation.md
[r32]: https://github.com/eaglevisiondigital/championlife/blob/5ec8eea41143666eca83b87f707076382ba74bb8/docs/acceptance/round-32/r32-6-closeout-consolidation.md
[repo]: https://api.github.com/repos/eaglevisiondigital/championlife
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
