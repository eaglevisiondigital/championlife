# R25-1 · Round 24 establishment

The six Round 24 GitHub heads establish the published outcome at **38 PROVEN, 54 NOT PROVEN and six DAVID-STEP-ONLY** across 98 rows. Each of the 95 Round 23 rows maps once and keeps its verdict. The one additional PROVEN row documents the disposition of the Round 22 record gap. Two additional NOT PROVEN rows identify missing evidence. The Round 24 original owner final remains inaccessible. [Round 24 table][r24-table] · [Round 23 table][r23-table]

## 1. Run-start GitHub and Netlify readback

| Ref or PR | Full SHA | Result |
| --- | --- | --- |
| `main` | `b77be3c225f3abd687abb73a84e48e574ee6f977` | The first-parent tip is the PR #181 squash with parent `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. This tip predates Round 24 and matches its published finish. No Round 24 merge appears on main. [Main][main] |
| `codex/sowgo-dashboard-verification-20261129`, PR #181 | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` | Closed and merged at `b77be3c225f3abd687abb73a84e48e574ee6f977`. [PR #181][pr181] |
| `codex/r2-7-sowgo-hosted-20261129`, PR #179 | `1349171af7593e781c00103c93e356b3014b5b1a` | Closed and merged into the integration branch at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [PR #179][pr179] |
| PR #180 head | `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb` | Closed and merged into main at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. [PR #180][pr180] |
| `codex/registration-relationship-only-20261128`, PR #178 | `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` | The remote branch and pull ref agree. GitHub returns open, unmerged, non-draft, mergeable. GitHub's returned PR base SHA is `f451e09370471ae769e45d8ba6077e87d4d9e89c` and its test merge is `987cfb249799bb3e5e8b276457314d6b0ae2fce7`. Scope, CI and hold are separate acceptance gates. [PR #178][pr178] · [Test merge][test-merge] |

R24-1 reconciled the previously reported values this way:

> The incumbent ref carries the Round 2 relationship-only registration change and exact safety-test assertion.

> The separately reported `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` is the earlier forms source “Keep outreach registration separate from account access”, with `[skip netlify]`. It is three commits behind `94f0ec3` on that history and is the recorded source of immutable deploy `6b0c22ecd8ca064a7ef8eff5`.

Fresh GitHub and Git agree. The current PR #178 message is “Remove the one-time hosted acceptance harness,” parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. Its tip restores the prior npm test command and removes the temporary harness, a two-file diff with one insertion and 127 deletions. The PR carries the Round 2 changes to `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. The earlier deploy source removed automatic account sign-in and browser storage from the pages. The Round 23 sweep reader owns the original readback behind the interim `aa33729e` label. [R24-1 reconciliation][r24-1] · [Current tip][pr178-tip] · [Historical source][forms-source] · [PR file list][pr178-files]

The incumbent head returned `netlify/championlifechurch/deploy-preview: success` and `46269897326 completed/success` for historical PR-triggered Isolated Outreach. The recorded job ran against the earlier-base test merge `8f8c543`. The four candidate failures below still govern exact-scope CI. On exact main, the combined status and PR-triggered workflow endpoints returned `{"statuses":[]}` and `{"workflow_runs":[]}`. On the historical PR #181 integration SHA the connector returned three Actions successes and a successful Netlify preview status. The GitHub CI owner holds the original source-bound receipt for the bundle's historical 13-check attribution. [PR #178 historical job][incumbent-ci] · [Exact-main checks][main-checks] · [PR #181 checks][pr181-checks]

All 12 exact same-repository GitHub PR head searches returned `{"issues":[]}`.

| Branch | Full GitHub head |
| --- | --- |
| `codex/r23-1-round22-establishment` | [`7e7a2f629373ef2177c5fd70b416ad01ed79db7c`][r23-1] |
| `codex/r23-2-hosted-acceptance` | [`5f699896136b19776db7f9f9b68bbad2a057404f`][r23-2] |
| `codex/r23-3-pr178-scope-paths` | [`992d2d66cc1819af2d9e6fbf4662070d595a6c6e`][r23-3] |
| `codex/r23-4-minden-closeout` | [`c35997e3fc1aecc2f79b2d2c26f450546a557825`][r23-4] |
| `codex/r23-5-named-access` | [`3b986b268a7696cf87721d7f8a51e6b91a184d39`][r23-5] |
| `codex/r23-6-closeout-consolidation` | [`ae9cb3517d75eef97b3aa425b148490b3c13febf`][r23-6] |
| `codex/r24-1-round23-establishment` | [`c578d69c2a6b069402bda1d6aeddd95c16e8e955`][r24-1] |
| `codex/r24-2-hosted-acceptance` | [`81af9a8fc1c71edabb311608099a4f566f874f4c`][r24-2] |
| `codex/r24-3-pr178-scope-paths` | [`7d802fe5dce5b17624732d5b444136c1e0cb198b`][r24-3] |
| `codex/r24-4-minden-closeout` | [`082b611408892e1857eacf1424c29e2d094032a1`][r24-4] |
| `codex/r24-5-named-access` | [`b66fda29c3674eaf95b83a90ab10d081281af158`][r24-5] |
| `codex/r24-6-closeout-consolidation` | [`060e41cfabfdd8705adf39dc532d0d856340e2c4`][r24-6] |

The PR #181 Netlify bot names `6b0d6b934ca9d250a75ceb0c` and the integration SHA. The exact Netlify detail returned `state=ready`, `context=deploy-preview`, `review_id=181`, `published_at=null`, the same SHA and the immutable permalink `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. [Bot receipt][pr181-bot] · [Netlify deploy][preview181]

| Project | Current ready published deployment | Exact source |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef`, production, published November 29 at 10:08:16 a.m. CST. `locked=null, skipped=null`. [Netlify][cl] | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` |
| SowGo | `6b0c4e1365298161d49aa47d`, production, published November 29 at 10:08:59 a.m. CST. [Netlify][sg] | `e778cf0a999be530a1648a45c8cb8217e719fdb7` |

Round 24 composer observation remains unavailable. The exact owner-task page returned `http=403 connect=200` and `Domain forbidden`.

## 2. R24-2 · Effective state and one-pass hosted pack

> **BRANCH STILL EMPTY.** The active Champion Life environment reported `allowed_hosts=[]` under the enforced restricted policy. Managed HTTPS requests stopped at proxy CONNECT 403 with HTTP 000 from the origin.

The opening and closing evidence was `observations_current=true`, running, observed revision 1, and `{"mode":"restricted","state":"enforced","allowed_hosts":[],"presets":["package_managers"]}`. At 10:36:16 p.m. CST on November 30 the hosts for the three immutable previews, SowGo, Champion Life, Supabase Auth and Turnstile were each absent from both host lists. Their managed GETs returned `curl: (56) CONNECT tunnel failed, response 403`, `http_connect=403 http_code=000`, and exit 56. At 10:40:47 p.m. CST the exact PR #181 dashboard GET returned the same result. The provider confirmed the full PR #178 host stem `6b0c22ecd8ca064a7ef8eff5`. The supplied short spelling returned `INVALID_ARGUMENT`. The CDN was effectively present via the package-manager preset. [Host-by-host membership and GETs][r24-2-policy] · [Closing output][r24-2-closure]

The ordered pack at `81af9a8fc1c71edabb311608099a4f566f874f4c:docs/acceptance/round-24/r24-2-hosted-acceptance.md` identifies all 37 cases, inputs, evidence and stopping points. The order is 1 runner and transport, 2 exact-main dashboard, 3 scoped PR #178 frontend, 4 Minden visitor intake and readback, 5 named sessions and city grants, 6 Partner, and 7 Roddy. All 37 carried their NOT PROVEN hosted or binding verdict. The signed-out gate, reciprocal city scope and cross-city controls were archived on the pre-squash PR #181 build in job `142202455640`. Exact-main synthetic and real rendering remain open. Position 5 assigns the Huntsville holder receipt to R24-2 and the three other named receipts to R24-5. Minden needs accepted visitor evidence, the host grant and an ordinary holder session. [Order and exact inputs][r24-2-pack] · [Each case and boundary][r24-2-cases] · [Archived job][hosted181]

The prerequisites explicitly identify owners and states for the runner, four corrected hosts, additional app and callback origins, exact-main deploy/Auth binding, archived #178 source, Minden campaign and challenge, volunteer inbox and restricted readback, four holder sessions, city grants, Partner app/migration/fixtures and Roddy corrected app/backend/fixture. The runner and archived form source were locally satisfied. Full immediate replay was NOT PROVEN. Round 24 records browser syntax checks, Playwright/Chromium startup, `94 Phase C DOM checks passed`, `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks`, and the exact Partner-only SowGo policy PASS. The Round 25 replay owner adopts the actual prerequisite rows and each of the 37 published cutoffs. [Exact prerequisites][r24-2-prereqs] · [Local test output and Publish procedure][r24-2-pack]

## 3. R24-3 · Bessemer diagnosis and scope gates

> **Diagnosed-and-owned.** The Round 23 diagnosis stands on the same main and candidate trees.

> The repository integration and CI owner holds the base reconciliation.

All four archived jobs failed at `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html` with exit 1. Path A `a006d81b6843c9b9d677b463683350b768858fc1` carried precisely the three HTML pages and failed Registration `142204883005` and Outreach Isolation `142204883020`. Path B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` added `tools/backend-tests/huntsville-minimal-safety.test.mjs` and failed Registration `142204882552` and Outreach Isolation `142204883057`. The PR exact test-merge tree equals the four-file candidate tree. Round 24 traced the source pins to the previous English pages and the new bytes to the reviewed relationship-only change. [Exact jobs, Git trees and scope][r24-3]

```text
b77be3c 449/449 protected paths match
a006d81 447/449 protected paths match
6a6293a 447/449 protected paths match
bessemer/index.html: expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html: expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

The detached rehearsal applied only the two reviewed pin substitutions to copies. Both returned `PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected`. A then exited 1 at `huntsville-minimal-safety.test.mjs:53:10`, `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal`. B exited 0 with `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed`. It covered 22 baseline and two Huntsville migrations in disposable PGlite, including schema preservation, rollback, least privilege and registration safety. Both production-context builds reported 511 files and byte-identical output, with all three HTML pages matching their built copies and the safety test absent from dist. This is local rehearsal evidence. [Exact close, rehearsal and test coverage][r24-3-pin]

The archived byte-matched frontend receipts and squash-message simulations stand on both paths. A requires a scope-compatible base reconciliation of two pins and its separate whole-file assertion; B requires the two pins. Each needs green exact-scope CI and an authenticated production hold. The published R24-3 decision section records “The current task inputs contain no A/B selection.” The private original remained inaccessible in Round 25. The full issued question, consequences and exact A/B replies are preserved with the verbatim per-path verdicts. [Issued decision and two readiness verdicts][r24-3-decision]

## 4. R24-4 · Minden

The archived route job `141611227629` established the live /register → 302 → 200 Event Registration, /go → 302 → 200 Family Fun Day, /minden/ → 200 Family Fun Day and /minden-serve → 200 Minden Volunteer Application on the still-current deployment pair. Archived hosted job `142203494343` established Self with a covered minor and the guidance “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” It focused the signer, retained the entered fields, and recorded zero submissions or writes. A Parent retry from the historical visitor session has no receipt. [Standing hosted outcomes and Self output][r24-4-hosted]

The fresh R24 read on campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` returned `registration_open`, both intake flags true, waiver v1 `2402b492-ba03-48b2-ac34-ca45e6a9530e`, `total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]`. Seven named GETs returned `origin=000 proxy_connect=403`, exit 56. The pack puts the public route check and source confirmation before the staged anonymous attendee/Parent submission, same-reference database readback, volunteer submission and inbox delivery. The pre-activation `P0001 Registration unavailable` finding already had a distinct history. The intermittent later registration-closed incident and original error remain private gaps. There was no new mutation, assignment or release. [Readback and exact local test commands][r24-4-config] · [Seven probes, each dry-run cutoff and December 18 deadline][r24-4-stage]

R24-4 recorded local counts of 94/29/95 for registration, 29/17/16/60 for volunteer and 129 routing, a disconnected Parent fixture, and three zero-row sentinel queries. The attendee, Parent and volunteer receipts remain with the Minden acceptance engineer. The environment owner verifies all dependencies, David owns Publish, and the mail operator supplies the approved test inbox. Original session owner or David recovers the prior error and any historical retry privately. These event proof owners have a December 18 CST clearance target for the December 19 event. [Local output and named closing actions][r24-4]

## 5. R24-5 · Named access

Roles are correlated in the supplied assignment order. The published production read states `sql_role=postgres`, `authenticated_actor=false` and `auth_candidates=0/1/1/0`. It made zero account, grant, invitation or assignment writes. [R24-5][r24-5]

| Recipient role | Published R24 grant and real receipt state |
| --- | --- |
| Confirmed Outreach staff member | Zero attributable subject or grant. The Outreach access administrator recovers the approved canonical subject and scope. The real recipient proof remains in position 5. |
| Huntsville lead | One confirmed subject and historical sign-in, zero effective grants or audits. The authorized SowGo operator applies and reads back the reviewed campaign-only role. R24-2 owns the shared real receipt. |
| Existing Outreach manager | Both organization scopes, seven effective keys each and a Huntsville attachment were installed. Approved scope and audit reconciliation and the ordinary holder-session proof remain with the Outreach access administrator and holder. |
| Requested Outreach manager | The supplied identifier had no confirmed subject or grants. Production Auth Admin supplies the supported verified subject. The authenticated staff operator records the reviewed role and audit and the holder verifies the actual session. |

Round 24 expressly says “The Round 23 calls for three of the recipients already used the supplied login identifiers privately. The branch evidence identifies live verification and grant work as the outstanding steps for the two Outreach managers.” This supports the supplied-input record and resolves the interim sweep's three-email interpretation for those two. The underlying sweep note remains with its original reader if the source wording is needed. All four ordinary login cases are staged with scoped controls at position 5 and stopped before Auth. The Huntsville lead proof has one owner. [Per-account inputs and expected receipts][r24-5-stage]

> David input needed: the login/Auth email for Pastor Chris (Bessemer).

The Bessemer grant shape and both Minden scope options were prepared. The Bessemer canonical campaign mapping and reviewed production role remain open. The Minden option `host_pastor` is read-only through `view` and `registration.view`. The `local_coordinator` can also use `registration.manage` and `checkin.manage`. Both are campaign-only and expire December 19 at 2 p.m. CST, with the email and choice still owed. The operator rehearsed all three city roles. The filed local suites returned `94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login)`, `95 Phase C database/security checks passed` and `94 Phase C DOM checks passed`. [Bessemer and Minden packages][r24-5] · [Local acceptance outputs][r24-5-tests]

> GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.

R19-5 first issued that line, R24-5 preserved it, and GitHub's current repository metadata independently returned `visibility=public`. [Original one-liner][r19-5] · [R24-5 reprise][r24-5-visibility] · [GitHub repository][repo]

## 6. R24-6 · Verdict table, David list and hosted statements

The [verbatim 98-row verdict table][r24-table] preserves every row, verdict and closing owner, including all 54 NOT PROVEN items. All 95 Round 23 IDs, including all 52 open IDs, carry forward once with their prior verdict. No inherited item explains the posted increase from 37 to 38 proven.

| Newly added Round 24 ID | Verdict | Issued obligation |
| --- | --- | --- |
| R24-1.10 | NOT PROVEN | Round 23 original owner final, finish, and composer observation |
| R24-1.11 | NOT PROVEN | Interim Round 23 sweep ref readback underlying aa33729e label |
| R24-1.12 | PROVEN | Round 22 private transcript gap disposition |

R24-1.12 establishes the documented gap, attempted access, owner and recovery action. R24-1.09 still tracks the original Round 22 transcript. The new PROVEN row resolves the arithmetic without treating the transcript as recovered. [Purpose accounting and exact row names][r24-table]

The [complete issued David list][r24-owner-list] reproduces all six positions in full. The IDs stay unchanged from Round 23 and the supplied six-position mapping. All six remained open.

| Position | Substance |
| --- | --- |
| D(a) | PR #178 A/B |
| D(b) | Authenticated production-build hold readback |
| D(c) | Isolated draft at `d0881861-fcf6-4b7a-99ce-57802983f986` and Ready receipt |
| D(d) | Pastor Chris's login/Auth email |
| D(e) | Waller account email and host scope |
| D(f) | Scoped allowlist Publish |

Published Round 18 establishes its contemporaneous positions and the historical closure of its then-current (f). The indexed crosswalk for `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31` and `R18-38` remains a named gap owned by DT or the original Round 18 task owner. They recover it from the submitted final or indexed verdict table. [Round 18 published list][r18-6] · [Round 23 issued list][r23-owner-list] · [Round 24 issued list][r24-owner-list]

> **Partner final hosted acceptance statement.** PP08 through PP18 each remain NOT PROVEN hosted. Their local preflight passed, and the cases above are staged in order with their approved inputs, receipt and closing owner for the one-pass replay after effective access and the named bindings are verified.

> **Roddy final hosted closeout.** The leadership dashboard, giving by fund, period comparisons, fund totals and totals-only export passed disconnected on the reviewed correction. All five scope receipts and all five separately identified denials remain NOT PROVEN hosted, staged for one pass at the exact corrected application, approved backend and scoped synthetic fixture.

R24-6 published the Partner local output `tests 17 / pass 17 / fail 0 / skipped 0`. It published the Roddy local results `129 GIV-2B database/security checks passed` and `292 GIV-2B DOM/accessibility checks passed`, plus the canonical reconciliation `gross=20500 net=20500`. The exact-main totals-only export defect was reproduced locally, with the reviewed fix at `5a5ce77aff2c7302c44559ff85d761579a549682` and isolated-hosted source and fixture bindings still open. The R25 closeout owner inherits all case-specific remainders. [Issued statements, inputs and per-case owners][r24-6-pack]

The archive audit records all 18 entries individually, with `matched=17 changed=1 missing=0 added=0 exact_main_git_blobs=13`. Round 24 closed the manifest discrepancy in the audit by regenerating the current-main `source` value and verifying identity of all 17 payload entries. The retained ZIP is preserved for the draft upload. The full retained SHA-256 was `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. The exact-main rebuild was `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`. The build hold and draft upload procedures were restaged. The isolated site reported `currentDeploy={}`, and its displayed alias returned site-scoped 404 / INVALID_ARGUMENT. [File-by-file audit and archive provenance][r24-archive] · [Exact-main source manifest][r24-manifest] · [Issued owner procedures][r24-owner-list]

## 7. Round 22 transcript disposition and evidence limits

R24-1 recovered through R23-1 the six Round 22 GitHub refs, PR scope and preview, current releases, five line-handoff bodies, both closeout statements, archive and upload procedures, the 90-row verdict and 50-row inherited crosswalk, and all six David positions. Its exact dispositions remain:

| Private record or original receipt | Recovery owner and action |
| --- | --- |
| Round 22 owner final, supporting receipts, exact finish and composer observation | Round 22 owner or authorized task-history reader retrieves the submitted record privately. Round 24 recorded the gap and proved its disposition under R24-1.12. R25 exact-task read returned `http=403 connect=200`, `Domain forbidden`. |
| Round 23 owner final, supporting receipts, exact finish and composer observation | Round 23 owner or authorized task-history reader supplies the submitted private record. R24 recorded the same HTTP 403 boundary. |
| Round 24 owner final, supporting receipts, exact finish and composer observation | Round 24 owner or authorized task-history reader supplies the submitted private record. R25 exact-task read returned `http=403 connect=200`, `Domain forbidden`. |
| Round 21 owner final, finish and composer observation | Round 21 owner or authorized task-history reader supplies the original private record. |
| Round 19 raw probe and replay pack | Original R19-2 owner recovers the exact private cutoff output and staged pack. |
| Historical approval-to-enforcement audit | Cloud platform operator and original task owner correlate confirmation, policy application and enforcement. |
| Original six-position numeric owner key | DT or Round 18 task owner supplies the indexed table or submitted final. |
| Exact-main historical green check receipt | GitHub CI owner provides the source-bound evidence and attributes which checks ran on the published integration or exact main. |
| Interim `aa33729e` sweep readback | Original sweep reader supplies the exact historical ref observation and window. |

The supplied compressed finish lists `4/4, 48/48, 52/52, 39/39, 29/29, 24/24` across the handoffs. R24's published commands and outputs above are attributable on their own check granularity, including the detached scope rehearsal, named access's 94/95/94 and Partner's 17/17. A mapping of the compressed denominators to the exact underlying test output remains a detail for the Round 24 owner source. The bundle describes 39/39 as a subset and says the 1,048-test suite was not run locally. [Published source record and Round 22 dispositions][r24-1] · [Round 22 original recovered-record index][r23-1]

Local record validation from the pinned Git objects and branch evidence:

```text
PASS 8 of 8 published Round 24 documents match their Git blob IDs
PASS 98 unique Round 24 verdicts: 38 PROVEN / 54 NOT PROVEN / 6 DAVID-STEP-ONLY
PASS 95 prior IDs mapped once with identical verdicts, 52 inherited open and 0 promoted
PASS 3 additions and 6 ordered David positions, with 37 ordered hosted and binding rows preserved
```

The seven appendix files and the R24-1 original already present on this branch reproduce the committed texts byte for byte. For relative links into the earlier Round 23 appendix, use the R24-1 original. The Round 24 private task finish, composer observation, older named records and exact-main check-claim attribution retain the owners above. [Verbatim Round 24 appendix](r25-1-published-round-24) · [R24-1 original][r24-1]

[repo]: https://github.com/eaglevisiondigital/championlife
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[main-checks]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977/checks
[pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr178-files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[pr178-tip]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[forms-source]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[incumbent-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[pr180]: https://github.com/eaglevisiondigital/championlife/pull/180
[pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[pr181-bot]: https://github.com/eaglevisiondigital/championlife/pull/181#issuecomment-7278454191
[pr181-checks]: https://github.com/eaglevisiondigital/championlife/commit/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/checks
[preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[hosted181]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[r23-1]: https://github.com/eaglevisiondigital/championlife/blob/7e7a2f629373ef2177c5fd70b416ad01ed79db7c/docs/acceptance/round-23/r23-1-round22-establishment.md
[r23-2]: https://github.com/eaglevisiondigital/championlife/commit/5f699896136b19776db7f9f9b68bbad2a057404f
[r23-3]: https://github.com/eaglevisiondigital/championlife/commit/992d2d66cc1819af2d9e6fbf4662070d595a6c6e
[r23-4]: https://github.com/eaglevisiondigital/championlife/commit/c35997e3fc1aecc2f79b2d2c26f450546a557825
[r23-5]: https://github.com/eaglevisiondigital/championlife/commit/3b986b268a7696cf87721d7f8a51e6b91a184d39
[r23-6]: https://github.com/eaglevisiondigital/championlife/commit/ae9cb3517d75eef97b3aa425b148490b3c13febf
[r24-1]: ../round-24/r24-1-round23-establishment.md
[r24-2]: r25-1-published-round-24/r24-2-hosted-acceptance.md
[r24-2-policy]: r25-1-published-round-24/r24-2-hosted-acceptance.md#prior-decision-and-fresh-read
[r24-2-closure]: r25-1-published-round-24/r24-2-hosted-acceptance.md#closure
[r24-2-prereqs]: r25-1-published-round-24/r24-2-hosted-acceptance.md#replay-prerequisites
[r24-2-pack]: r25-1-published-round-24/r24-2-hosted-acceptance.md#ordered-one-pass-execution
[r24-2-cases]: r25-1-published-round-24/r24-2-hosted-acceptance.md#prior-obligations-and-round-changes
[r24-3]: r25-1-published-round-24/r24-3-pr178-scope-paths.md
[r24-3-pin]: r25-1-published-round-24/r24-3-pr178-scope-paths.md#protection-diagnosis-and-closing-action
[r24-3-decision]: r25-1-published-round-24/r24-3-pr178-scope-paths.md#build-hold-and-decision
[r24-4]: r25-1-published-round-24/r24-4-minden-closeout.md
[r24-4-hosted]: r25-1-published-round-24/r24-4-minden-closeout.md#hosted-evidence-that-stands
[r24-4-config]: r25-1-published-round-24/r24-4-minden-closeout.md#current-minden-configuration-and-attachment
[r24-4-stage]: r25-1-published-round-24/r24-4-minden-closeout.md#r24-one-pass-hosted-contribution
[r24-5]: r25-1-published-round-24/r24-5-named-access.md
[r24-5-stage]: r25-1-published-round-24/r24-5-named-access.md#hosted-replay-contribution
[r24-5-tests]: r25-1-published-round-24/r24-5-named-access.md#local-acceptance-evidence
[r24-5-visibility]: r25-1-published-round-24/r24-5-named-access.md#repository-visibility
[r24-6]: r25-1-published-round-24/r24-6-closeout-consolidation.md
[r24-table]: r25-1-published-round-24/r24-6-closeout-consolidation.md#round-24-verdict-table
[r24-owner-list]: r25-1-published-round-24/r24-6-closeout-consolidation.md#david-list
[r24-archive]: r25-1-published-round-24/r24-6-closeout-consolidation.md#netlify-archive-record
[r24-manifest]: r25-1-published-round-24/r24-6-netlify-source-manifest.json
[r24-6-pack]: r25-1-published-round-24/r24-6-partner-roddy-hosted-pack.md
[r23-table]: https://github.com/eaglevisiondigital/championlife/blob/ae9cb3517d75eef97b3aa425b148490b3c13febf/docs/acceptance/round-23/r23-6-closeout-consolidation.md#round-23-verdict-table
[r23-owner-list]: https://github.com/eaglevisiondigital/championlife/blob/ae9cb3517d75eef97b3aa425b148490b3c13febf/docs/acceptance/round-23/r23-6-closeout-consolidation.md#david-list
[r18-6]: https://github.com/eaglevisiondigital/championlife/blob/cf5fdcd9f811e50f9fe5af872a795578d79f5833/docs/acceptance/round-18/r18-6-closeout-consolidation.md
[r19-5]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md#L3
