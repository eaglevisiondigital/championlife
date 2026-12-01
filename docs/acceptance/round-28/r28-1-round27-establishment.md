# Round 28 establishment of Round 27

The six published Round 27 handoffs are available at exact GitHub heads. Their verbatim records are linked below. The owner task's private final and receipts remain a named record gap. The published closeout goes beyond the bundle's interim summary on private Drive transport. It records verified owner-only delivery to Drive and an unconfirmed receipt by DT. [Round 27 closeout][r276] [Package audit][r27package]

## Opening GitHub and Netlify evidence

| Record | Fresh readback |
| --- | --- |
| `main` | `b77be3c225f3abd687abb73a84e48e574ee6f977`. First-parent Git history ends at the PR #181 squash at 2026-11-30 15:41:09 CST. The GitHub search for PRs merged on or after December 1 returned `issues=[]`. There was no Round 27 merge. The exact-main PR-triggered workflow query returned `workflow_runs=[]`. The historical 13-check claim lacks an exact-main receipt in this read. [Main][main] |
| Integration and PR #181 | `codex/sowgo-dashboard-verification-20261129` and the final PR head both read `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. GitHub returned `state=closed`, `merged=true`, and `merge_commit_sha=b77be3c225f3abd687abb73a84e48e574ee6f977`. [PR #181][pr181] |
| PR #179 | `codex/r2-7-sowgo-hosted-20261129` and `refs/pull/179/head` read `1349171af7593e781c00103c93e356b3014b5b1a`. GitHub reports the PR merged into the integration branch. [PR #179][pr179] |
| PR #180 | Its squash `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` is in main's first-parent history. Multi-fund checkout remains disabled by default. [PR #180][pr180] |
| PR #178 | `state=open`, `merged=false`, final head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` on `codex/registration-relationship-only-20261128`. Combined statuses report a successful Netlify preview and the historical PR-triggered isolation run `46269897326` reports success. The run used the earlier base. R27-1 recorded this same head and the older PR history. [PR #178][pr178] [Historical check][pr178-ci] [R27-1][r271] |
| Exact Path B | Candidate `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`, tree-equivalent to the current-main PR test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7` per R27-3. The GitHub connector returned `workflow_runs=[]` from the candidate's PR-triggered search. Matrix `46519722186` freshly reports `failure` for both Path B jobs `142204882552` and `142204883057`, and for both Path A jobs `142204883005` and `142204883020`. [R27-3][r273] [Matrix][matrix] |
| PR #181's immutable preview | Netlify deploy `6b0d6b934ca9d250a75ceb0c` reports `ready`, `review_id=181`, `context=deploy-preview`, source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Its permalink is `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. [Netlify preview][preview] |
| Champion Life production | The project connector identifies deploy `6b0c4de11dd24fb07cc5c9ef` as current and ready. The deploy reader returns production, branch `main`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true`, published 2026-11-29 10:08:16 CST. Builds Active comes from the archived authenticated receipt. The project/deploy connector omits that field. [Netlify deploy][production] [R27 package readback][r27package] |

PR #178 tip subject is “Remove the one-time hosted acceptance harness”, parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. The tip alone restores `tools/backend-tests/package.json` and deletes `tools/backend-tests/registration-preview-acceptance.mjs`. The four-file PR diff against its merge base is `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. The form diff keeps the registration relationship, removes automatic Auth account claims, OTP and registration storage. The test covers the approved changed source. GitHub already held this work before R26 and R27. [PR tip][pr178-tip] [R27 record][r271]

| Branch name | Full GitHub head | Verbatim record |
| --- | --- | --- |
| `codex/r27-1-round26-establishment` | `e37ebc5548d9cccc7016b4aceb8e0d32abd1aea8` | [Establishment][r271] |
| `codex/r27-2-hosted-acceptance` | `2945f61790082f001fe6f2af4f7e92eedfd097cc` | [Hosted acceptance and pack][r272] |
| `codex/r27-3-pr178-scope-paths` | `a2ce873418a9deade31c70e4e3cce0502d3254da` | [Scope, merge conditions and Bessemer closing][r273] |
| `codex/r27-4-minden-closeout` | `7908b44c7637b0c292f1a75349009622699305ef` | [Minden closeout][r274] |
| `codex/r27-5-named-access` | `70bb589f77a1cce5aae5251f298724f64bf8f606` | [Named access][r275] |
| `codex/r27-6-closeout-consolidation` | `2ba67a2e459bccd7d74f8006abe74df3b5e3815c` | [Closeout][r276] [Package audit][r27package] [Manifest][r27manifest] |

All six `git ls-remote --heads origin` reads matched the downloaded objects. GitHub's exact head-name PR searches returned `issues=[]` for each of the six branches, across all PR states. The Round 27 owner URL returned HTTP 403 in this runtime. The original owner or an authorized task-history reader owns recovery of the private final, finish details and private package receipt from the owner task.

Round 27 composer state was unobservable from this runtime. The owner task's composer and drafts were left untouched.

## R27-2 hosted determination and pack

> **PARTIALLY EFFECTIVE.** The Cloud Environment admitted the immutable PR #181 deploy and denied the other three required hosts at CONNECT. The full replay stays staged under the blocked branch. No current-main hosted acceptance case ran.

R27-2 quotes `{"mode":"restricted","state":"enforced","allowed_hosts":["6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app"],"presets":["package_managers"]}` at opening and close. In both reads the PR #181 immutable host returned CONNECT/HTTP `200/200`. `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`, `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` and the fourth host, `sowgo.org`, each returned CONNECT/HTTP `403/000`, curl 56, “CONNECT tunnel failed, response 403”. The earlier Round 18 closing diagnosed the allowlist enforcement boundary and assigned reconciliation to the Cloud Environment configuration owner. The Round 27 pack's position 3 and R25-2.13 separately identify the provider-confirmed PR #178 deploy ID `6b0c22ecd8ca064a7ef8eff5`. The listed probe spelling and that confirmed deploy spelling differ. [Exact Round 27 requests and runbook][r272] [Prior source][r256]

The pack is the linked R27-2 document's prerequisites, ordered replay and obligation register. Its structural check reports 39 unique obligations, keeping 37 inherited items in place and adding `R27-4.SIGNER-ERROR` and `R27-4.CONFIRMATION`. The order is resolve source and transport, exact-main dashboard, PR #178 forms, Minden, six holder sessions, Partner and leadership. Prerequisites retain their named operators and completion states in the source. Fresh local evidence quoted there includes `94 Phase C DOM checks passed`, `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks`, `PASS exact partner-only SowGo policy, retained configuration, CORS negatives and bounded shared gateway`, successful syntax checks on both hosted harnesses and Chromium 156 starting at `about:blank`. Archived hosted job `142202455640` established the historical pre-merge PR #181 signed-out gate, reciprocal synthetic city controls, cross-city picker and separate check-in. Exact-main deployed rendering, its backend/callback and actual holder sessions remain owned open prerequisites. [Full pack, per-step receipts and boundaries][r272]

## R27-3 Path B conditions and closing

> **Diagnosed-and-owned.** The Round 26 closure is current.

The mismatch is in the protected inventory pinned by `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. Current main matches 449/449. Path A, Path B and the GitHub test merge each match 447/449 against those pins. All four matrix jobs fail with `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`. The two unmatched entries are `bessemer/index.html`, pin `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f`, actual `7351ff55988644cf4fd53c9ce30375c211e55dc1`, and `huntsville/index.html`, pin `35bd1f73473f54c48ce8fada01571570aa28c4b4`, actual `8bd8215d759111c14aafcba9684c0c0de6ff5250`. These are the same two paths recorded in R26. The integration and CI owners own a scope-preserving base transition and successful exact-head CI. The pin-substitution Path B rehearsal reached 449/449 and R24 saw 66 passing checks on the substituted tree. R25 recorded full local backend coverage and a 511-file production-context build on its detached rehearsal. These are rehearsals at different trees. [R27 tracing][r273] [R26 baseline][r263]

R27-6 issued these condition states. Green CI on the exact Path B candidate was **NOT PROVEN**, with both failures named. The authenticated release hold was **PROVEN**, with live `locked=true` and the carried signed-in Active builds / Locked auto publishing receipt. Path A remains unchosen and unmerged at `a006d81b6843c9b9d677b463683350b768858fc1`. It failed its matrix jobs and the detached legacy Bessemer assertion. The Path B merge did not run. The selected scope stands. R27-3 contains the test details and archived frontend controls. The public record contains the final scope and condition statements. The private owner decision wording is an original-task record gap where the public source lacks it. [Scope and condition evidence][r273] [Issued merge gate and owner positions][r276]

## R27-4 Minden

R27-4 directly descends from the R26-4 branch fix `8b34ce47e232d00f7dad50bba0de0d6d79a96c79`. The production rollout remained open. The fresh read at the time found `outreach-registration-submit ACTIVE v4 verify_jwt=false`, an absent worker and `confirmation_outbox_exists=false`, `confirmation_claim_rpc_exists=false`, `confirmation_result_rpc_exists=false`, `confirmation_enqueue_trigger_enabled=false`. The archived accepted Parent registration matched two attendees, one acknowledged Parent signature, one submission audit and no confirmation dispatch audit or event. An archived inbox and spam check found no received confirmation. No Round 27 proof send or received message was recorded. Provider activation and an approved controlled inbox remained open with the release and mail operators. [R27-4 complete record][r274] [R26-4 typed record][r264]

R27-4 quotes six renderer JavaScript cases and eight PGlite scenarios passed. Registration DOM passed 105 checks. Its local Chromium replay observed the Section 7 chooser with `aria-invalid=true`, focus, 2 px outline, described error and the entire control in view. It observed zero refused Self POSTs and one intercepted corrected Parent POST covering both attendees. The local full backend and integration guard each exited 1 on `Protected production file: assets/css/outreach-registration.css`. Minden attachment matched and effective assignments were zero in the aggregate production read. Seven GETs on four origins stopped before origin HTTP at CONNECT 403. Position 4 stages fresh signed-out route, Self field, Parent attendee submission, received registration email, then volunteer submission/receipt. R27-4's original session owner retains the historic intermittent closure capture gap. The December 18 CST acceptance cutoff stands ahead of December 19. [Exact local counts, provider boundary and all staged cases][r274] [Master pack][r272]

## R27-5 Named access

> GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.

That one-liner was originally issued in R19-5 and is re-quoted by R27-5. Current GitHub repository metadata independently returns `visibility=public`. R27-5 preserves the Huntsville and existing manager historical sign-ins, installed existing-manager authority, absence of a documented current holder-session verification, and prior no-match reads for confirmed Outreach staff, requested manager and Bessemer lead. The records stage the confirmed Outreach staff member, the Huntsville lead, the existing manager, the requested manager, the Bessemer lead and the Minden host once each in positions 5.1–5.6. The first four have their per-role approved scope, attributable audit, login and denial receipts still open as listed in the R27-5 table. [R27-5 exact role matrix][r275] [R26-5 named evidence][r265] [Original visibility record][r195]

R27-5's Minden assignment remained unexecuted, with zero effective assignments and a prepared campaign-only `host_pastor` shape for `view` and `registration.view`. Production Auth Admin owns verified identity provisioning via the supported no-email flow and the authorized SowGo operator owns attributable assignment and readback. The coordinator stays a contact. For the Bessemer lead, Outreach engineering owns canonical Bessemer mapping, followed by the same provisioning and attributable application grant path. The input emails for the two managers and the Bessemer lead stand supplied in the bundle's owner record. Missing Auth subjects or approved operator proofs in the published engineering read do not reopen those supplied inputs. The published R27 local suites exited 0 with 94 staff session, 95 database/security, 94 registration DOM and 159 callback checks. [R27-5 prerequisites, counts and remaining per-person actions][r275]

## R27-6 statements, archive and owner positions

The published closeout issued both acceptance statements in staged form. All PP08–PP18 hosted cases were **NOT PROVEN**, with 17/17 local Partner checks and per-case position 6 evidence held for the correct preview, backend and fixtures. All five leadership scopes and five hosted denial controls were **NOT PROVEN**, with local replay at 129 database/security checks, 294 DOM/accessibility checks, eight synthetic assertions and five expected `42501` denials. The canonical fixture is Main $140, Youth $30, Kids $20 and Outreach $15, total $205. The exact Partner and leadership closing receipts and owners are in the published case tables. [Verbatim Partner and leadership statements][r276]

R27's 18-entry audit is linked with each path's match state. All 18 passed CRC. Its current-main rebuild updated the single `source-manifest.json` source field and verified the other 17 payload hashes. `gp-r26-acceptance-draft-d0881861.zip` was 1,637,959 bytes, SHA-256 `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`. The older retained build was 1,637,959 bytes, SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. The task output attempt returned `mkdir: cannot create directory ‘/codex’: Read-only file system`. The connected Drive then returned `shared=false`, owner-only access, and a fresh authenticated download matched every byte. The owner task holds the private retrieval identifier. DT's receipt remained unconfirmed and the isolated Netlify draft Ready receipt remained DT's step. The verified private storage result was already recorded in R27, after the interim checkpoint in the bundle. R28-6 owns verifying the bytes and obtaining a working path for DT in this round. [Exact archive and transport record][r27package] [Current-main manifest][r27manifest]

The six positions reproduce the published R27 statements below. Their order and substance match R24's issue. The historical numerical R18 mapping remains a record gap with DT or the Round 18 owner. The R18 aggregate IDs are `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31` and `R18-38`. Their position-by-position alignment requires the original indexed table. [Published R27 and R24 owner positions][r276] [R24 issued list][r246]

| Position | Published R27 disposition |
| --- | --- |
| D(a) Path B | Scope decided. The exact CI gate leaves the merge open with registration integration and CI. |
| D(b) Production hold readback | Closed. Current deploy `locked=true`, published at `c50b2ea`, and the archived authenticated state shows builds Active. |
| D(c) Isolated draft | Exact ZIP privately retrievable. DT owns the draft upload and Ready receipt. |
| D(d) Bessemer login input | Supplied. Engineering execution remains in R27-5. |
| D(e) Minden host inputs and Parent test | Supplied and decided. The historical Parent case is recorded as accepted. Production provisioning, assignment and technical proof are engineering remainders. |
| D(f) Effective preview access | Both prior Publishes were reported. Three effective-host omissions persist. Cloud policy owner reconciles the actual runtime, and the preview and fixture owners bind eligible sources. |

## Round 22 transcript disposition

R27-1 recorded R26-1's preservation of R25-1's recovery of six GitHub refs, PR scope and preview, releases, five handoff bodies, both closeout statements, archive and upload procedures, 90 verdict rows, 50 inherited crosswalk rows and six owner positions. R25-1.12 closed the public custody disposition. The original Round 22 final, exact finish, supporting receipts and composer observation remain a named private gap at R25-1.09. The Round 22 owner or authorized history reader restores them privately from the owner task. The additional private Round 21/23/24/26 sources, historical sweep, and R18 index stay with their named owners in the crosswalk. No earlier private outcomes were inferred from the custody closure. [R27-1 disposition][r271] [Recovered public Round 22 record][r231]

## Registers and evidence gaps

The [register crosswalk](r28-1-register-crosswalk.md) provides all 37 Round 27 original verdicts and 17 original open dispositions, compares each Round 26 current criterion with its Round 27 counterpart, and carries all 103 historical Round 25 rows by stable ID. Counts from the source rows are 40/57/six owner-only for R25; 44/59 on R26's independently updated 103-row inherited instrument; 16/18 on R26's separate 34 current criteria; and 20/17 on R27's 37 deliverables including the one DT-only receipt. The Round 27 private final and its supplemental receipt wording still need original history access. GitHub records settle the branch evidence and the discrepancies identified above. [Round 25 register][r256] [Round 26 current and inherited bases][r266] [Round 27 issued register][r276]

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr178-tip]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[pr178-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326
[pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[pr180]: https://github.com/eaglevisiondigital/championlife/pull/180
[pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[r195]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md
[r231]: https://github.com/eaglevisiondigital/championlife/blob/7e7a2f629373ef2177c5fd70b416ad01ed79db7c/docs/acceptance/round-23/r23-1-round22-establishment.md
[r246]: https://github.com/eaglevisiondigital/championlife/blob/060e41cfabfdd8705adf39dc532d0d856340e2c4/docs/acceptance/round-24/r24-6-closeout-consolidation.md
[r256]: https://github.com/eaglevisiondigital/championlife/blob/07828a19babee799a9bc93a0ce38a5d334720292/docs/acceptance/round-25/r25-6-closeout-consolidation.md
[r263]: https://github.com/eaglevisiondigital/championlife/blob/bf5ae028993f5a6cb2c8a9ac1535e13f361022ac/docs/acceptance/round-26/r26-3-pr178-scope-paths.md
[r264]: https://github.com/eaglevisiondigital/championlife/blob/8b34ce47e232d00f7dad50bba0de0d6d79a96c79/docs/acceptance/round-26/r26-4-minden-closeout.md
[r265]: https://github.com/eaglevisiondigital/championlife/blob/5106490da8be2224993ef05612cec13a8d9ccfcb/docs/acceptance/round-26/r26-5-named-access.md
[r266]: https://github.com/eaglevisiondigital/championlife/blob/c8046a7c7c218cd4bf81a0ed28b675a1ec835b2f/docs/acceptance/round-26/r26-6-closeout-consolidation.md
[r271]: https://github.com/eaglevisiondigital/championlife/blob/e37ebc5548d9cccc7016b4aceb8e0d32abd1aea8/docs/acceptance/round-27/r27-1-round26-establishment.md
[r272]: https://github.com/eaglevisiondigital/championlife/blob/2945f61790082f001fe6f2af4f7e92eedfd097cc/docs/acceptance/round-27/r27-2-hosted-acceptance.md
[r273]: https://github.com/eaglevisiondigital/championlife/blob/a2ce873418a9deade31c70e4e3cce0502d3254da/docs/acceptance/round-27/r27-3-pr178-scope-paths.md
[r274]: https://github.com/eaglevisiondigital/championlife/blob/7908b44c7637b0c292f1a75349009622699305ef/docs/acceptance/round-27/r27-4-minden-closeout.md
[r275]: https://github.com/eaglevisiondigital/championlife/blob/70bb589f77a1cce5aae5251f298724f64bf8f606/docs/acceptance/round-27/r27-5-named-access.md
[r276]: https://github.com/eaglevisiondigital/championlife/blob/2ba67a2e459bccd7d74f8006abe74df3b5e3815c/docs/acceptance/round-27/r27-6-closeout-consolidation.md
[r27package]: https://github.com/eaglevisiondigital/championlife/blob/2ba67a2e459bccd7d74f8006abe74df3b5e3815c/docs/acceptance/round-27/r27-6-netlify-package.md
[r27manifest]: https://github.com/eaglevisiondigital/championlife/blob/2ba67a2e459bccd7d74f8006abe74df3b5e3815c/docs/acceptance/round-27/r27-6-netlify-source-manifest.json
