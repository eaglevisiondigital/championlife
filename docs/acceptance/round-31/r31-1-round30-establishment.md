# R31-1 Round 30 establishment

All six Round 30 handoff branches were read back from GitHub. The published Round 29 and Round 30 registers have the same 37 row names, order and status values. Both score 19 PROVEN and 18 NOT PROVEN. The Round 30 owner task's original transcript, its attachments and any composer state remain a named record gap. [Round 30 closeout][r306]

## Opening GitHub and Netlify readback

| Ref or evidence source | Observed value |
| --- | --- |
| `main` | `b77be3c225f3abd687abb73a84e48e574ee6f977`, unchanged from PR #181. No Round 30 handoff is in main. [Main][main] |
| `codex/sowgo-dashboard-verification-20261129` | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. PR #181 had this final head and merged into main November 30, 2026 at 3:41:10 p.m. CST. [PR #181][pr181] |
| `codex/r2-7-sowgo-hosted-20261129` | `1349171af7593e781c00103c93e356b3014b5b1a`. PR #179 merged to the integration branch at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [PR #179][pr179] |
| `codex/registration-relationship-only-20261128` | PR #178 `state=open`, `merged=false`, `draft=false` and head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. [PR #178][pr178] |
| `codex/r30-1-round29-establishment` | `b8cd01ae26f4b96bf81ecd6c043c7333db6af39d`. [R30-1][r301] |
| `codex/r30-2-hosted-acceptance` | `e5daf62296331f3e0e4e13774a5144f1282cfb10`. [R30-2][r302] |
| `codex/r30-3-pr178-scope-paths` | `6f543f896320288be21538350e5ab4e27287bea9`. [R30-3][r303] |
| `codex/r30-4-minden-closeout` | `ccbc5c384c159eaf7e23d4f0b58d17a665fd52f7`. [R30-4][r304] |
| `codex/r30-5-named-access` | `1424bb0128f78efbbf6a92160cda8da10fb3ccc9`. [R30-5][r305] |
| `codex/r30-6-closeout-consolidation` | `3420267bca845cb9ffce0a522e5c7934104bfe6c`. [R30-6][r306] |
| Netlify PR #181 preview | `6b0d6b934ca9d250a75ceb0c`, `ready`, `deploy-preview`, `review_id=181`, source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. The PR comment's alias is `deploy-preview-181--championlifechurch.netlify.app` and Netlify's immutable permalink is `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. [Preview][preview] |
| Netlify production | `6b0c4de11dd24fb07cc5c9ef`, `state=ready`, `context=production`, `branch=main`, `locked=true`, commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, published November 29, 2026 at 10:08:16 a.m. CST. Build status Active comes from the standing authenticated receipt quoted by R30-3. [Production][production] · [Hold receipt quotation][r303] |

The supplied five-branch observation was interim. The GitHub pull head inventory contains none of the six Round 30 heads. The highest PR in that inventory and in the connected GitHub search is #181. #178 remains open. GitHub independently verified the reported absence of Round 30 PRs and the absence of a new merge on main. [PR search][prs] · [Main][main]

**Round 30 owner composer.** Draft presence is unverified. The workspace has no supported task-history reader for that owner session. The original owner or an authorized task-history operator can supply the finished record and a presence-only receipt. [Predecessor custody record][r301]

PR #178's tip subject is `Remove the one-time hosted acceptance harness`, parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. The tip removes the 126-line one-time browser harness and its package command. The PR diff retains the three reviewed registration pages and the Huntsville minimal safety test from the registration line. The earlier five-check view R30 described includes the successful old-base isolation job, successful Netlify preview and Netlify detail checks. The fresh combined status returns Netlify preview success and workflow run `46269897326` returns success on the PR-head query. Both the exact Path B SHA and GitHub test-merge SHA return `statuses: []` and `workflow_runs: []` on the current connector read. [PR checks][pr178-checks] · [Historical isolation run][old-check]

## R30-2 effective state and hosted pack

The original conclusion was “**PARTIALLY EFFECTIVE.** The runtime admits the immutable PR #181 preview. Its source is the pre-merge integration commit. The staged branch applies to the remaining obligations. Zero qualifying exact-main hosted acceptance cases ran.” The report records current desired/observed spec revision 1, 146 rules, enforced restricted policy, and exactly one custom host plus its `www` expansion. Its opening and closing probes establish the following. [Full report and pack][r302]

| Host tested by R30-2 | Custom allowlist | Origin HTTP / CONNECT |
| --- | --- | --- |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | Present | 200 / 200 on root, dashboard and login. |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | Absent | 000 / 403. |
| `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` | Absent | 000 / 403. The literal spelling was a historical probe. |
| `sowgo.org` | Absent | 000 / 403. The fourth original host. |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` | Absent | 000 / 403 on canonical Path B routes. |
| `main--championlifechurch.netlify.app` | Absent | 000 / 403 on dashboard. |
| `championlifefwb.com` | Absent | 000 / 403 on dashboard and Minden routes. |

Denied curl exited 56 with `curl: (56) CONNECT tunnel failed, response 403`. Chromium's direct admitted navigation returned `net::ERR_CERT_AUTHORITY_INVALID`. The disposition is diagnosed-and-owned by Cloud network policy and browser trust operators, the exact-main preview owner, and the per-position Auth and fixture operators. The archived Round 18 HTTP 200 and scoped synthetic browser receipts cover only source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` with an intercepted Auth adapter. [R30-2 probe detail][r302] · [Round 18 browser job][r18-browser]

The seven pack positions are transport and source, exact-main SowGo, Path B frontend, Minden, named holders, Partner PP08–PP18 and leadership finance. The pinned [prerequisites, ordered dry-run and all 39 individually named obligations][r302] preserve each input, expected evidence and first unmet step. A mechanical read found 39 unique IDs. At position 1, R30-2 recorded 94 DOM, 95 database/security and 129 routing/interaction checks and the exact partner-only policy check passing. Local Node and Chromium setup succeeded. The open prerequisites were managed transport and browser trust, exact-main deploy and callback, reciprocal dashboard fixtures, canonical Path B route reachability, approved Minden corrective release, consent, challenge and mail, scoped holder Auth and assignment, approved Partner backend/fixtures and the exact leadership app, Auth and ledger. Positions 5.1, 5.2 and 5.6 remain staged for Outreach staff, Huntsville and the Minden host. Position 5.2 was assigned once to R30-2. [Pack and prerequisites][r302] · [Access handoff][r305]

## R30-3 Path B and protected paths

The original conditions were exact Path B green CI **UNPROVEN** and authenticated production build hold **PROVEN**. The selection is scope Path B, recorded in the original as “Let's go with Path B: merge the same three files plus one test file.” Current candidate `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` and GitHub test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7` still resolve to the same Git tree, `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`. I independently read both tree IDs. The test merge parents are the verified current main and the open PR head, in that order. The four paths are `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. [R30-3 conditions and scope][r303] · [PR #178 files][pr178-files]

R30-3 recorded **Diagnosed-and-owned**. The pin overlay came from `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The authored page changes originate at `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and the current-main replay at `a006d81b6843c9b9d677b463683350b768858fc1`. Main matched 449 of 449 protected paths, and the candidate and test merge matched 447 of 449. The two conflicts are precisely the two unmatched files reported in the Round 27–30 chain.

| Protected file | Expected blob | Candidate and test-merge blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

The two archived Path B jobs `142204882552` and `142204883057` checked out the exact candidate and exited 1 with `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`. Registration failed the DOM/site output step and isolation failed the existing isolated test entry point. The same matrix reports both unchosen Path A jobs failing the Bessemer pin. Path A `a006d81b6843c9b9d677b463683350b768858fc1` also failed the detached legacy whole-file assertion in Round 24. Path B's Round 24 rehearsal passed 66 checks with two detached pin substitutions. Round 25's substituted rehearsal passed the backend workflow and built 511 files. R30-3's unmodified candidate passed 25 Huntsville DOM/calendar checks, 94 Phase C DOM checks and the site-build test. These rehearsals leave exact-candidate green CI open. The approved four-file scope and all 449 protection checks govern the integration and CI owner's baseline transition. R30-6 reported that the squash did not run. [Exact jobs, scoped rehearsal and archived routes][r303] · [Archived matrix][matrix]

## R30-4 Minden proof record

Round 26 implemented both fixes at `8b34ce47e232d00f7dad50bba0de0d6d79a96c79` and passed 105 DOM checks. Round 27 carried the same implementation at `7908b44c7637b0c292f1a75349009622699305ef`. Round 28 refined both the receipt and signer guidance at `6e1d88b8e070317c129d4fd461f01ca9c89daaad`. Round 29 adopted that implementation on its candidate branch at `066cbd31cf0eec4ec757640e5764647520af46bb` over the current main. Round 30 carried all eleven source and test files byte for byte. I compared the Round 26–27, Round 28–29 and Round 29–30 Git trees for `assets`, `supabase` and `tools`. Every pair matched within those paths. Round 27 through Round 30 provide no received confirmation and record no release of the candidate. [Round 26][r264] · [Round 27][r274] · [Round 28][r284] · [Round 29][r294] · [Round 30][r304]

The historical Parent production submission at 12:39:14 a.m. CST on December 1 has an accepted household, two attending members covered by waiver v1, one acknowledged Parent signature and zero confirmation audits or events in the established record. R30-4 found the live gateway active with no receipt outbox, enqueue trigger, claim/result RPCs, receipt Edge Function, worker schedule or configured campaign receipt contacts. The Round 29 report records the sending domain as verified. The tested correction queues scoped receipts in the same transaction as acceptance and renders the approved household and event details. R30-4's local results were six JavaScript and eight in-process database receipt cases and 107 DOM checks. Intercepted mobile Chromium observed a focused 2 px outlined signer field, inline associated message, scroll into the viewport and zero invalid POSTs. It observed one intercepted POST after Parent was selected. The protected inventory failed on the form CSS at 445/449. These are R30-4 results. [Production, candidate and local evidence][r304]

Archived jobs `141611227629` and `142203494343` cover the old route behavior and original Self guidance on the bound published releases. The candidate route, attendee, confirmation and volunteer proofs were staged at position 4. Seven fresh R30-4 GETs returned `origin=000`, `proxy_connect=403`. No live submission, send or release occurred in that handoff. The read-only record shows intake open, waiver v1 installed and zero effective assignments. The original intermittent closure remains a named evidence gap with the originating session operator or authorized reader, with a scoped reproduction on recurrence as the stated alternative. [Routes, dry run and December 19 verdict][r304]

## R30-5 named access and visibility

R30-5 verified that GitHub reports `eaglevisiondigital/championlife` as public, and cites Round 29's issued visibility sentence. The supplied Bessemer and established-account login inputs supersede the earlier interim missing-input wording. The open operator work is subject verification, scope and attributable audit. The earlier login record and the R30 pack publish the following positions with protected subject details retained in their authorized operator records. [Round 30 access][r305] · [Round 29 visibility and per-account record][r295]

| Position | Established state and staged proof |
| --- | --- |
| 5.1 Outreach staff | Verified canonical subject and intended role remain to be bound by access and app operators. Then show picker, registration and check-in with unrelated campaign denied. |
| 5.2 Huntsville lead | Auth subject confirmed in predecessor record. SowGo operator supplies attributable Huntsville scope and audit. R30-2 owns the holder receipt once. Capture registration/check-in and Minden denial. |
| 5.3 Existing manager | Installed authority recorded. Access administrator must reconcile intended scope, Huntsville attachment and audit. Then show authorized management and unrelated scope denied. |
| 5.4 Requested manager | Production Auth Admin resolves verified subject through an approved no-notification path. An operator with `staff.manage` confirms active People link and applies the reviewed permissions and audit. |
| 5.5 Bessemer lead | `canonical_sowgo_bessemer=0`. Outreach engineering owns canonical mapping. Production Auth Admin resolves the verified subject with the supplied input through the supported no-notification path. An authorized SowGo operator applies campaign-only `outreach_coordinator` with the approved effective period and attributable audit. Then show Bessemer-only registration and check-in. |
| 5.6 Minden host | Exact campaign attachment recorded with zero effective assignments. Production Auth Admin owns verified subject provisioning through the approved no-notification path. Authorized SowGo operator applies and audits campaign-only `host_pastor`, `view` and `registration.view` through 2 p.m. CST December 19. The coordinator is an approved contact. Capture read-only roster and summary with unrelated campaigns, edits, export and check-in unavailable. |

Each holder replay binds the exact ready main deploy and same-origin callback at `/outreach-login.html?next=%2Fstaff-outreach-registration.html`. The provider Auth requests stopped at CONNECT 403 and available context had `sql_role=postgres`, `authenticated_actor=false`. R30-5 reported no real holder login, with six staged. Local suites returned 94 session, 95 database/security, 94 DOM and 159 callback/provider-policy assertions. [Operator sequence, inputs and full original per-case evidence][r305]

## R30-6 package and closing positions

Both hosted closing statements were issued with staged evidence and owning operators for each case. Partner had 17 passing local tests and eleven hosted cases pending. Leadership had 129 database/security and 294 DOM/accessibility checks passing on the reviewed correction and ten cases pending on the canonical $205 fixture. Round 30 reproduced the summary CSV regression on main. Integration owns the reviewed correction's main admission and the preview, Auth and fixture owners bind the qualified hosted replay. [Original Partner and leadership statements][partner]

The package audit reproduced `gp-r26-acceptance-draft-d0881861.zip`, 1,637,959 bytes, SHA-256 `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`. The archive check returned 18 OK entries, with 17 historical matches, one changed `source-manifest.json` and zero missing or added entries. The verified current manifest matches the Round 29 manifest bytes. The itemized audit names every entry and the image counts. The preview `3a7b9ec6` remained a named record gap after literal and project-scoped Not Found/INVALID_ARGUMENT. Netlify or the authorized task-history operator owns recovery of full deploy ID, project, assets/provenance and Ready state. [Original package audit and per-file table][package]

Round 29 recorded a read-only output path and an automatic Drive approval rejection concerning ownership, privacy and exact authorization. Round 30's package report records no new transfer under the separate explicit approval gate. The transport was **HELD AT DAVID APPROVAL** for the owner-only Drive route. DT owns receipt hash verification and the signed-in isolated Netlify draft and Ready receipt after approved delivery. Round 30 likewise kept the squash merge unexecuted on unproven exact Path B CI and retained the production hold. [R30-6 closeout][r306] · [Package and transport][package]

| Round 30 position | Published disposition |
| --- | --- |
| (a) PR #178 scope | Path B decided. Exact CI and the squash were open. |
| (b) Production build hold | Answered and locked, with prior authenticated builds Active receipt and fresh deploy lock. |
| (c) Isolated Netlify draft upload | DT owns the signed-in draft and Ready receipt after approved transport and checksum verification. |
| (d) Bessemer lead login input | Supplied. App mapping and grant remain with operators. |
| (e) Minden host inputs and Parent acceptance | Supplied, scope decided and historical Parent acceptance established. |
| (f) Allowlist publishes | Both recorded. Runtime determination partially effective, with the pre-merge preview alone admitted. |
| (g) Owner-only ZIP Drive approval | Awaiting David's word. Standing request December 1 at about 3:27 a.m. CST on Action Board item 13. |

The first six map by substance and order to the published Round 24 and 29 lists. Round 30 separately adds (g). The legacy IDs `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31` and `R18-38` are preserved by the predecessors. Which original Round 18 ID maps to each position remains a named record gap for its original owner or authorized history reader. [Original seven positions][r306] · [Round 29 issued list][r296] · [Round 24 list][r246]

## Round 22 and private source custody

R30-1 records that R29-1 traced the published Round 22 chain through R25-1, R26-1, R27-1 and R28-1. It recovered six GitHub refs, PR scope and preview, releases, five handoff bodies, both closeout statements, archive and upload procedures, 90 verdict rows, 50 inherited crosswalk rows and six owner positions. Published custody closed at `R25-1.12`. The original private Round 22 finish, exact finish details, receipts and composer observation remain `R25-1.09`. The original Round 22 owner or a scope-authorized task-history reader supplies the verbatim finish and receipt material. The prior register scores custody disposition and the original-source gap separately. The Round 30 owner task's verbatim private finish, addenda, retrieval or delivery receipts, and composer presence remain with the original Round 30 owner or an authorized history operator. The compressed finish supplied in the task independently reports six done subagents, submission at 3:50:10 a.m. CST on December 1, finish around 4:03 a.m. CST and 13m 10s worked. [R30-1 custody detail][r301] · [Published Round 22 establishment][r231]

## Retained Round 30 register

The 37-row comparison began with Round 27. Round 26's 34-criterion table was 16 PROVEN and 18 NOT PROVEN. Round 27 combined two private record criteria into one, added four local and hosted Minden correction rows and replaced the named-access preflight with scoped live-session proof. Round 27 and Round 28 scored 20/17 on the resulting 37 rows. Round 25's separate legacy register has 103 rows at 40/57 with six owner-only, and Round 26's legacy crosswalk records those 103 IDs at 44/59. A mechanical comparison returned `R29 -> R30 label, state and order equality: True`. The only Round 28 to Round 29 status change was `R27-6 verified private artifact transport`. No item entered, left or changed status in the Round 29 to Round 30 transition. R30-6's separate 40 standalone positions scored 19/21. [R25 register][r256] · [R26 register][r266] · [R27 register][r276] · [R28 register][r286] · [R29 register][r296] · [Original R30 table][r306]

The published table below retains the original NOT PROVEN scores for the private transfer and its downstream draft receipt. The transfer is David-step-only, **HELD AT DAVID APPROVAL**. The downstream receipt is DT-only. Those are the roles attached to those two NOT PROVEN rows in the reported 19/18 total.

| Exact retained criterion | R29 | R30 | Round 30 evidence or owner and closure |
| --- | --- | --- | --- |
| R27-1 published Round 26 outcomes and opening refs | PROVEN | PROVEN | Six published Round 29 refs and their exact source records. [R30-1][r301] |
| R27-1 Round 26 register basis and inherited dispositions | PROVEN | PROVEN | 34-criterion and 103-row tables and the predecessor crosswalk recovered. [R30-1][r301] |
| R27-1 private finish, transcript and addendum delivery | NOT PROVEN | NOT PROVEN | Named record gap. Original owner or authorized task-history reader recovers the private finish, transcript and delivery receipt. R31-1 owns documenting the gap. [R30-1][r301] |
| R27-1 Round 22 transcript gap disposition | PROVEN | PROVEN | Published custody and original-source remainder assigned as above. [R30-1][r301] |
| R27-2 fresh effective-state determination | PROVEN | PROVEN | PARTIALLY EFFECTIVE. One original pre-merge host answered 200/200, three original hosts failed CONNECT 403. [R30-2][r302] |
| R27-2 exact-main post-merge hosted acceptance | NOT PROVEN | NOT PROVEN | R31-2, Champion Life preview, Auth and fixture owners qualify exact-main deploy and reciprocal controls, then run position 2. [R30-2][r302] |
| R27-2 one-pass pack | PROVEN | PROVEN | 39 obligations staged across seven ordered positions. [R30-2][r302] |
| R27-2 hosted backlog execution | NOT PROVEN | NOT PROVEN | R31-2, Cloud policy and position owners qualify exact origins, Auth, fixtures and release inputs, then replay positions 2–7. [R30-2][r302] |
| R27-3 Bessemer closing form | PROVEN | PROVEN | Diagnosed-and-owned. Main 449/449, candidate and test merge 447/449. Integration and CI own full-guard reconciliation. [R30-3][r303] |
| R27-3 Path A record | PROVEN | PROVEN | Unchosen candidate and archived failed matrix established. [R30-3][r303] |
| R27-3 Path B candidate and conditions | PROVEN | PROVEN | Candidate, PR head, merge tree and separate conditions established. [R30-3][r303] |
| R27-3 Path B exact-head CI | NOT PROVEN | NOT PROVEN | R31-3, integration and CI owners align the reviewed source and exact pins, preserve 449 checks and obtain exact-candidate green CI. [R30-3][r303] |
| R27-3 Round 27 authenticated hold receipt | PROVEN | PROVEN | Archived publishing Locked and builds Active receipt, plus fresh deploy lock. [R30-3][r303] |
| R27-3 current scope-hosted frontend | NOT PROVEN | NOT PROVEN | R31-2 and R31-3 with Cloud and preview owners admit source-equivalent canonical deploy and capture three position 3 route receipts. [R30-2][r302] · [R30-3][r303] |
| R27-4 Parent registration history | PROVEN | PROVEN | Firsthand accepted Parent registration and historical scoped row. [R30-4][r304] |
| R27-4 attachment and stored intake state | PROVEN | PROVEN | Campaign and intake attachment; zero effective assignments in read-only check. [R30-4][r304] · [R30-5][r305] |
| R27-4 public route and signed-out visitor | NOT PROVEN | NOT PROVEN | R31-4 and release and fixture owners provide eligible routes, approved synthetic household and challenge, then capture the campaign-only position 4 roster receipt. [R30-4][r304] |
| R27-4 signed-out volunteer receipt | NOT PROVEN | NOT PROVEN | R31-4 and Minden acceptance owners qualify the exact form and eligible fixture and capture the separate volunteer receipt and isolation. [R30-4][r304] |
| R27-4 confirmation candidate locally verified | PROVEN | PROVEN | Six JavaScript and eight database receipt cases passed locally. [R30-4][r304] |
| R27-4 received confirmation | NOT PROVEN | NOT PROVEN | R31-4, Minden release, database and mail operators bind the reviewed path, sender and controlled inbox, then capture the same-reference received email. [R30-4][r304] |
| R27-4 Self signer field behavior locally verified | PROVEN | PROVEN | The local DOM suite and intercepted Chromium verified highlighting, inline alert, focus and scroll. [R30-4][r304] |
| R27-4 deployed Self signer field behavior | NOT PROVEN | NOT PROVEN | R31-4 and Minden release bind reviewed hosted intake and record the failing Self case's field behavior and zero invalid submits. [R30-4][r304] |
| R27-5 visibility | PROVEN | PROVEN | GitHub returned public. The connector independently returned `visibility=public` in Round 31. [R30-5][r305] |
| R27-5 four established or requested grants and sessions | NOT PROVEN | NOT PROVEN | R31-5 plus authorized Auth and scope operators resolve each subject, grant and audit. The R31-2 and R31-5 work allocates the Huntsville holder receipt once. [R30-5][r305] · [R30-2][r302] |
| R27-5 Bessemer city-lead grant | NOT PROVEN | NOT PROVEN | R31-5, Outreach engineering, Production Auth Admin and approved app operator establish canonical mapping, verified subject, scoped grant and audit. [R30-5][r305] |
| R27-5 Minden host provisioning and assignment | NOT PROVEN | NOT PROVEN | R31-5, Production Auth Admin and authorized SowGo operator provision the verified subject and record campaign-only two-view grant and audit. [R30-5][r305] |
| R27-5 six real-session proofs | NOT PROVEN | NOT PROVEN | R31-2/R31-5, Auth and scope operators and verified holders obtain exact deploy/callback, grants and the ordinary scoped six-session receipts. [R30-5][r305] · [R30-2][r302] |
| R27-6 Partner local statement and 11 staged cases | PROVEN | PROVEN | 17 local tests passed and case receipts/owners recorded. [R30-6 Partner][partner] |
| R27-6 Partner PP08–PP18 hosted | NOT PROVEN | NOT PROVEN | R31-6 and Partner preview, Supabase and fixture owners bind the app, migration and controlled A/B cases and obtain eleven hosted receipts. [R30-6 Partner][partner] |
| R27-6 leadership local statement and staged cases | PROVEN | PROVEN | 129 database/security and 294 DOM/accessibility checks passed; ten canonical fixture cases staged. [R30-6 leadership][partner] |
| R27-6 leadership hosted and main integration | NOT PROVEN | NOT PROVEN | R31-6, integration, preview and finance fixture owners admit reviewed correction and replay on eligible app, backend and scoped synthetic ledger. [R30-6 leadership][partner] |
| R27-6 full ZIP audit and manifest | PROVEN | PROVEN | 18 OK ZIP entries, byte size, full hash and current-main manifest. [R30-6 audit][package] |
| R27-6 verified private artifact transport | NOT PROVEN | NOT PROVEN | David-step-only approval. R31-6 holds the exact ZIP until separately explicit approval authorizes the owner-only Drive route. [R30-6 audit][package] |
| R27-6 DT authenticated isolated draft receipt | NOT PROVEN | NOT PROVEN | DT only. Receive approved file, verify full checksum and record signed-in isolated draft ID and Ready receipt. [R30-6 audit][package] |
| R27-6 production readback | PROVEN | PROVEN | Ready, production, main, locked, `c50b2ea`. The prior receipt supplies builds Active. [R30-6 closeout][r306] · [Netlify][production] |
| R27-6 Path B squash merge | NOT PROVEN | NOT PROVEN | R31-6 gates on R31-3's exact CI, hold and cleared pins. Repository integration and CI own the protection-preserving transition. [R30-3][r303] · [R30-6][r306] |
| R27-6 consolidated round register and owner positions | PROVEN | PROVEN | The original register names all 37 rows, separately counted standalones and seven decision positions. [R30-6][r306] |

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[prs]: https://github.com/eaglevisiondigital/championlife/pulls?q=is%3Apr+sort%3Acreated-desc
[pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr178-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[pr178-files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[old-check]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[r18-browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[r231]: https://github.com/eaglevisiondigital/championlife/blob/7e7a2f629373ef2177c5fd70b416ad01ed79db7c/docs/acceptance/round-23/r23-1-round22-establishment.md
[r246]: https://github.com/eaglevisiondigital/championlife/blob/060e41cfabfdd8705adf39dc532d0d856340e2c4/docs/acceptance/round-24/r24-6-closeout-consolidation.md
[r256]: https://github.com/eaglevisiondigital/championlife/blob/07828a19babee799a9bc93a0ce38a5d334720292/docs/acceptance/round-25/r25-6-closeout-consolidation.md
[r264]: https://github.com/eaglevisiondigital/championlife/blob/8b34ce47e232d00f7dad50bba0de0d6d79a96c79/docs/acceptance/round-26/r26-4-minden-closeout.md
[r266]: https://github.com/eaglevisiondigital/championlife/blob/c8046a7c7c218cd4bf81a0ed28b675a1ec835b2f/docs/acceptance/round-26/r26-6-closeout-consolidation.md
[r274]: https://github.com/eaglevisiondigital/championlife/blob/7908b44c7637b0c292f1a75349009622699305ef/docs/acceptance/round-27/r27-4-minden-closeout.md
[r276]: https://github.com/eaglevisiondigital/championlife/blob/2ba67a2e459bccd7d74f8006abe74df3b5e3815c/docs/acceptance/round-27/r27-6-closeout-consolidation.md
[r284]: https://github.com/eaglevisiondigital/championlife/blob/6e1d88b8e070317c129d4fd461f01ca9c89daaad/docs/acceptance/round-28/r28-4-minden-closeout.md
[r286]: https://github.com/eaglevisiondigital/championlife/blob/37d6b2d5fea30cb8652f1d6071ccf53bfd0b4391/docs/acceptance/round-28/r28-6-closeout-consolidation.md
[r294]: https://github.com/eaglevisiondigital/championlife/blob/066cbd31cf0eec4ec757640e5764647520af46bb/docs/acceptance/round-29/r29-4-minden-closeout.md
[r295]: https://github.com/eaglevisiondigital/championlife/blob/4b73d2537fe9429fc6da0708e7a9399957368a08/docs/acceptance/round-29/r29-5-named-access.md
[r296]: https://github.com/eaglevisiondigital/championlife/blob/d59c651e239c221b8269692793c5030b3522172b/docs/acceptance/round-29/r29-6-closeout-consolidation.md
[r301]: https://github.com/eaglevisiondigital/championlife/blob/b8cd01ae26f4b96bf81ecd6c043c7333db6af39d/docs/acceptance/round-30/r30-1-round29-establishment.md
[r302]: https://github.com/eaglevisiondigital/championlife/blob/e5daf62296331f3e0e4e13774a5144f1282cfb10/docs/acceptance/round-30/r30-2-hosted-acceptance.md
[r303]: https://github.com/eaglevisiondigital/championlife/blob/6f543f896320288be21538350e5ab4e27287bea9/docs/acceptance/round-30/r30-3-pr178-scope-paths.md
[r304]: https://github.com/eaglevisiondigital/championlife/blob/ccbc5c384c159eaf7e23d4f0b58d17a665fd52f7/docs/acceptance/round-30/r30-4-minden-closeout.md
[r305]: https://github.com/eaglevisiondigital/championlife/blob/1424bb0128f78efbbf6a92160cda8da10fb3ccc9/docs/acceptance/round-30/r30-5-named-access.md
[r306]: https://github.com/eaglevisiondigital/championlife/blob/3420267bca845cb9ffce0a522e5c7934104bfe6c/docs/acceptance/round-30/r30-6-closeout-consolidation.md
[partner]: https://github.com/eaglevisiondigital/championlife/blob/3420267bca845cb9ffce0a522e5c7934104bfe6c/docs/acceptance/round-30/r30-6-partner-roddy.md
[package]: https://github.com/eaglevisiondigital/championlife/blob/3420267bca845cb9ffce0a522e5c7934104bfe6c/docs/acceptance/round-30/r30-6-netlify-package.md
