# R23-1 · Round 22 establishment

The published Round 22 record contains 34 PROVEN, 50 NOT PROVEN and six DAVID-STEP-ONLY verdicts. Its table maps all 50 Round 21 open IDs once, in the same state, and retains six owner actions in order. The pinned publications and provider readbacks are recorded below. [R21 closeout][r21-published] · [R22 closeout][source-6]

## Run-start GitHub and Netlify readback

`git ls-remote origin` returned these refs. Each exact GitHub same-repository search `is:pr head:<Round 22 branch>` returned `{"issues":[]}`. Each Round 22 SHA has the verified main SHA as its sole parent and adds only the attributed evidence files. Their Git commit times are November 30, 2026, between 9:09:28 p.m. and 9:14:56 p.m. CST.

| GitHub ref | Full SHA | Published evidence |
| --- | --- | --- |
| `main` | `b77be3c225f3abd687abb73a84e48e574ee6f977` | [Main][fresh-main] |
| `codex/sowgo-dashboard-verification-20261129` | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` | [PR #181][fresh-pr181] |
| `codex/r2-7-sowgo-hosted-20261129` | `1349171af7593e781c00103c93e356b3014b5b1a` | [PR #179][fresh-pr179] |
| `codex/registration-relationship-only-20261128` | `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` | [PR #178][fresh-pr178] |
| `codex/r22-1-round21-establishment` | `3939848283d383db9800f46c33f4a9edc2fecc6d` | [Round 21 establishment][source-1] |
| `codex/r22-2-hosted-acceptance` | `cf9db10032471f09b5f5a8feb537d3e8dffebe45` | [SowGo hosted acceptance][source-2] |
| `codex/r22-3-pr178-scope-paths` | `74bbd3a08d6f6ccea689b5a31c8618c158ca0019` | [PR #178 scope paths][source-3] |
| `codex/r22-4-minden-closeout` | `f370db784c059328ce26cf4278219cb4266d6ca2` | [Minden closeout][source-4] |
| `codex/r22-5-named-access` | `6b7e2cb7ae26bf931338a83d4a153b5cfb3dd0d9` | [Named Outreach access][source-5] |
| `codex/r22-6-closeout-consolidation` | `14d15e2699be581dabe5292c3b0f29e1c7c13366` | [Consolidation][source-6] · [Exact-main ZIP manifest][archive-manifest] |

The latest first-parent commit on main is the November 30 3:41:09 p.m. CST PR #181 squash, parent `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The six branch parents, first-parent readback and published Round 22 finish agree that Round 22 landed no merge on main. PR #181 returned `state=closed, merged=true, merged_at=2026-11-30T21:41:10Z` with the integration head and merge commit above. PR #179 returned `state=closed, merged=true, merged_at=2026-11-30T03:25:57Z`, with its source head above and integration merge commit `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [Main][fresh-main] · [PR #181][fresh-pr181] · [PR #179][fresh-pr179] · [R22 finish][source-6]

The exact main checks page returned “There are no checks for this commit”. The same SHA returned `{"statuses":[]}` and `{"workflow_runs":[]}` from GitHub's combined-status and PR-triggered workflow readbacks. The bundle's “13 checks passed on the merge” lacks its original exact-head receipt. The pinned integration head returned completed/success for the three PR workflows below. The Round 18 log attributes those jobs to test merge `f903b4f`, whose tree matched the subsequent squash. The GitHub/CI owner supplies any exact-main green receipt and the original receipt behind the archived count. [Main checks][main-checks] · [Round 18 candidate record][r18-pr181]

| PR #181 candidate workflow | GitHub job readback |
| --- | --- |
| Shared Platform Gate 0 native upgrade | `46418739224 / 142118105852 native-upgrade completed success`. [Job][pr181-gate] |
| Isolated Outreach candidate | `46418739197 / 142118127968 isolation completed success`. [Job][pr181-isolation] |
| NMI Friday integration candidate | `46418739423 / 142118037258 integration completed success`. [Job][pr181-nmi] |

### PR #178 identity and checks

GitHub returned `state=open, merged=false, draft=false, mergeable=true` with head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Its PR file-list response returned `bessemer/index.html`, `huntsville/es/index.html`, `huntsville/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. The path-limited main-to-head diff returned four modified paths. The PR carries Path B's three registration pages and safety test. Its metadata records the older base `f451e09370471ae769e45d8ba6077e87d4d9e89c`. GitHub's current synthetic merge ref `987cfb249799bb3e5e8b276457314d6b0ae2fce7` and `git merge-tree --write-tree b77be3c 94f0ec3` resolve to Path B tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`. [PR #178][fresh-pr178] · [Files][pr178-files] · [GitHub synthetic merge][pr178-merge] · [Scope and chronology][source-3]

Its tip message reads “Remove the one-time hosted acceptance harness”. Parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa` carried that harness. The tip change restores the prior npm test command in `tools/backend-tests/package.json` and deletes `tools/backend-tests/registration-preview-acceptance.mjs`: `2 files changed, 1 insertion(+), 127 deletions(-)`. Round 18 already recorded this exact head and Round 22 preserved it. The separate Round 18 scope evidence commit `16e0a6543d08af6c924c1603b331166c534fcbaa` is based on the Path B candidate, and the published R22/R21 history identifies it as a separate scope record. [Tip][pr178-tip] · [Round 18 scope evidence][r18-scope] · [R22-1 history][source-1]

GitHub reported `netlify/championlifechurch/deploy-preview: success` for the tip. PR-triggered run `46269897326`, job `141368225450`, returned `completed/success`; the archived log used the earlier-base test merge `8f8c543`. The only discussion entry returned was a Netlify bot deployment notification. Exact candidate workflow `46519722186` returned all four jobs `completed/failure`. The pinned R22-3 record below contains the four job IDs, assertion output, both protected-file mismatches and each path's unresolved exact-tree checks. [PR checks][pr178-checks] · [Historical job][pr178-historical] · [Candidate run][pr178-candidate] · [Bot notice][pr178-bot]

### Deploy identity and current production

PR #181's GitHub Netlify bot reports “Deploy Preview for championlifechurch ready!” for commit `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` and deploy `6b0d6b934ca9d250a75ceb0c`. The independent Netlify read returned `state=ready, context=deploy-preview, review_id=181, published_at=null` and the immutable permalink host `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. The matching ref and host agree with the archived Round 18 record. The PR preview serves the integration SHA. The hosted exact-main binding remains a separate obligation. [Netlify bot][pr181-bot] · [Immutable Netlify deploy][preview-181] · [Archived Chromium][r18-hosted]

| Project | Published project readback | Deploy detail |
| --- | --- | --- |
| Champion Life | `current`, `ready`, `6b0c4de11dd24fb07cc5c9ef` | Production main `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, published November 29 at 10:08:16 a.m. CST, `locked=null, skipped=null`. [Deploy][prod-cl] |
| SowGo | `current`, `ready`, `6b0c4e1365298161d49aa47d` | Production main `e778cf0a999be530a1648a45c8cb8217e719fdb7`, published November 29 at 10:08:59 a.m. CST. [Deploy][prod-sg] |

Both production IDs match the Round 22 finish. The Netlify project read does not expose the effective production-only build control. The authorized site owner still owns the authenticated readback or equivalent verifiable hold receipt in D(b). [Round 22 Netlify record][source-6]

## Owner record and named gaps

The read-only request for owner task `6b0e38cb-48d4-83ea-8842-34939cf1c02f` produced `HTTP 403; CONNECT 200` and `Domain forbidden`. No connected task-history reader was exposed. A local search for the task ID in task materials located the supplied bundle only. The R22 task owner or an authorized history reader can recover its private final text, any supplementary receipts and exact finish evidence from task history. The complete published Round 22 per-item outcomes are available below. [Owner task][owner-task] · [R22 publications][source-6]

The Round 22 composer state was unobservable at that boundary and the composer was left untouched.

The original Round 21 owner final, historical Round 19 raw probe and replay pack, and historical approval-to-enforcement receipts retain their filed owners in R22-1.06, R22-2.09 and R22-2.10. The source R18 consolidation contains the owner positions but lacks the requested numeric ID index. DT or the original Round 18 owner supplies the indexed table or transcript for `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31` and `R18-38`. [R22-1 Round 21 establishment][source-1] · [Round 18 closeout][r18-closeout] · [R22-2 old record gaps][source-2]

## Reconciliation

Recounting the separately published verdicts and matching every old open ID against the R22 table returned the following.

```text
Round 21: 34 PROVEN, 50 NOT PROVEN, 6 DAVID-STEP-ONLY
Round 22: 34 PROVEN, 50 NOT PROVEN, 6 DAVID-STEP-ONLY
Round 21 NOT PROVEN rows mapped: 50 distinct / 50 total / 0 duplicates / 0 missing
Round 21 NOT PROVEN rows closed in Round 22: 0
New Round 22 NOT PROVEN rows: 0
Round 22 inheritance: identical numeric handoff/item suffix for all 50 open rows
```

The two rounds have the same 50 open evidence obligations. Every one has a published owner or named gap in the exact table below. Its D(a)–D(f) map to the same six substance positions in Round 21 and the bundle: PR #178 scope, authenticated production hold readback, the isolated Netlify draft and Ready receipt, Pastor Chris's Auth email, the Waller email and role choice, and scoped allowlist Publish. All six remain open in the Round 22 publication. The recorded production deploys settle the current published IDs and leave the effective build-control readback open. The dated access grants and approved merge, production hold, Minden release and attendee-terms decisions are recorded under “Decided items” in the source. [Round 21 closeout and David list][r21-published] · [Round 22 closeout and David list][source-6]

## Published outcome index

| Handoff | Verified outcome and next evidence owner |
| --- | --- |
| R22-1 | Published Round 21 establishment preserved the per-item verdicts, six owner positions and 48 inherited Round 20 open dispositions. Its private owner final and exact-main green receipt gaps stand with the history and CI owners. [Published establishment][source-1] |
| R22-2 | Its explicit “BRANCH STILL EMPTY” describes the enforced custom network allowlist. The Git branch adds `docs/acceptance/round-22/r22-2-hosted-acceptance.md`. The pinned source gives its fresh and closing evidence, exact-main and private-session remainders, and the ordered dry-run pack. R23-2 owns the fresh determination and master pack. [Published hosted acceptance][source-2] |
| R22-3 | The Bessemer hash failure was diagnosed-and-owned, with concrete Bessemer/Huntsville hashes, the four failed jobs and the distinct Path A legacy assertion. Both readiness verdicts remained NOT PROVEN. The published source re-issued the A/B choice and recorded no answer. R23-3 revalidates the diagnosis and technical gates. [Published scope record][source-3] |
| R22-4 | Hosted route and Self guidance evidence stand on the published release. Interim open intake and zero assignments were corroborated by the final read. The signed-out attendee, Parent and volunteer receipts remained open. The original submit-error snapshot and any Parent retry are with the original holder, and the historic intermittent close requires the historical config response and served revision. R23-4 owns fresh staged proofs and readback. [Published Minden closeout][source-4] |
| R22-5 | The published access record preserves the four role-labeled results in order, separate grant and real-session gaps, the `94/95/94` local results, the exact Pastor Chris line and both Minden role packages. It confirms R19-5 issued the public-repository one-liner, with R20-5 and R21-5 carrying it. R23-5 owns the account and grant-side remainder. [Published access][source-5] |
| R22-6 | The published Partner and Roddy statements were issued with per-item hosted remainders. The archive records both full hashes, all 18 entry states, and the exact-main manifest's source update. The staged upload procedure retains the provenance-pinned original archive. R23-6 owns fresh package and final-state reconciliation. [Published consolidation][source-6] |

## Verbatim published handoff text

The following published bodies come from the pinned Git objects above. Heading depth and reference labels are adapted for this combined document. The full Round 21 establishment as issued, including its long quoted excerpts, remains at its immutable source. The public role-labeled access record preserves the private identity boundary. [R22-1][source-1]

[owner-task]: https://chatgpt.com/codex/tasks/6b0e38cb-48d4-83ea-8842-34939cf1c02f
[fresh-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[main-checks]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977/checks
[fresh-pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[fresh-pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[fresh-pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[pr178-files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[pr178-tip]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[pr178-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[pr178-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[pr178-historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[pr178-candidate]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[pr178-bot]: https://github.com/eaglevisiondigital/championlife/pull/178#issuecomment-7256273099
[pr181-bot]: https://github.com/eaglevisiondigital/championlife/pull/181#issuecomment-7278454191
[pr181-gate]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/142118105852
[pr181-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/142118127968
[pr181-nmi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/142118037258
[preview-181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[prod-cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[prod-sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[r18-hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[r18-pr181]: https://github.com/eaglevisiondigital/championlife/blob/2bcedec50ca3a8f1c17d0efeaa91d92484c6af5d/docs/acceptance/round-18/r18-2-pr179-completion.md
[r18-scope]: https://github.com/eaglevisiondigital/championlife/commit/16e0a6543d08af6c924c1603b331166c534fcbaa
[r18-closeout]: https://github.com/eaglevisiondigital/championlife/blob/cf5fdcd9f811e50f9fe5af872a795578d79f5833/docs/acceptance/round-18/r18-6-closeout-consolidation.md
[r21-published]: https://github.com/eaglevisiondigital/championlife/blob/a7bfb0dd025df70a39efd2c5cf3123d9db8fbe46/docs/acceptance/round-21/r21-6-closeout-consolidation.md
[source-1]: https://github.com/eaglevisiondigital/championlife/blob/3939848283d383db9800f46c33f4a9edc2fecc6d/docs/acceptance/round-22/r22-1-round21-establishment.md
[source-2]: https://github.com/eaglevisiondigital/championlife/blob/cf9db10032471f09b5f5a8feb537d3e8dffebe45/docs/acceptance/round-22/r22-2-hosted-acceptance.md
[source-3]: https://github.com/eaglevisiondigital/championlife/blob/74bbd3a08d6f6ccea689b5a31c8618c158ca0019/docs/acceptance/round-22/r22-3-pr178-scope-paths.md
[source-4]: https://github.com/eaglevisiondigital/championlife/blob/f370db784c059328ce26cf4278219cb4266d6ca2/docs/acceptance/round-22/r22-4-minden-closeout.md
[source-5]: https://github.com/eaglevisiondigital/championlife/blob/6b7e2cb7ae26bf931338a83d4a153b5cfb3dd0d9/docs/acceptance/round-22/r22-5-named-access.md
[source-6]: https://github.com/eaglevisiondigital/championlife/blob/14d15e2699be581dabe5292c3b0f29e1c7c13366/docs/acceptance/round-22/r22-6-closeout-consolidation.md
[archive-manifest]: https://github.com/eaglevisiondigital/championlife/blob/14d15e2699be581dabe5292c3b0f29e1c7c13366/docs/acceptance/round-22/r22-6-netlify-source-manifest.json

### R22-2 · SowGo hosted acceptance

**BRANCH STILL EMPTY.** On December 1, 2026 UTC, the running Champion Life environment reported no custom hosts. The managed proxy rejected a fresh request to the immutable PR #181 preview before the origin connection. Exact-main hosted rendering, isolation and recipient sessions each remain open. The earlier PR #181 preview receipt stands for its recorded source.

#### Round 21 record

GitHub returned `54d738f391bd55ce1c48287e9270cdfc536f2de7` for `codex/r21-2-hosted-acceptance`. The branch contains one commit beyond main and a 129-line acceptance report. The Round 21 finish line's “still EMPTY” refers to the network determination. The branch contains the determination, an ordered replay pack and its closing verdicts. R22-1 independently verified that branch and reported the private owner-task route returned HTTP 403. The original task owner holds any supplemental transcript evidence. [R21-2][q2-r21-2] · [R21-6][q2-r21-6]

R21-2 concluded:

> **BRANCH STILL EMPTY.** Compared with the established R20-2 result, the enacted custom list remains empty and the managed transport still rejects the immutable control host before origin HTTP. David owns the Publish action below. The preview owner owns the independent exact-main target binding.

R21-2 recorded `observations_current=true`, `observed_phase="running"`, `network_policy.mode="restricted"`, `network_policy.state="enforced"`, `network_policy.presets=["package_managers"]` and `network_policy.allowed_hosts=[]`. Its membership table reported “No” for the three immutable previews, the bundle's alternate spelling of the second preview and `sowgo.org`. Its independent HEAD at 8:19:29 p.m. CST on November 30 quoted:

```text
$ curl --head --silent --show-error --max-time 15 https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/
HTTP/1.1 403 Forbidden
server: envoy
curl: (56) CONNECT tunnel failed, response 403
curl_exit=56
```

The R21-2 pack recorded local syntax, Chromium startup and registration DOM success, plus an unresolved source-bound preview and the failed transport control. It carried the exact-main anonymous gate, both synthetic isolation directions, the cross-city control and the Outreach and Minden authorized dashboard checks. It assigned the single Huntsville recipient proof to R21-5. [R21-2 pack][q2-r21-2] · [R21-5 access record][q2-r21-5]

The underlying Round 18 diagnosis, read directly from its GitHub artifact, stated:

> **DIAGNOSED-AND-OWNED.** The Cloud Environment's restricted policy is enforced with no application hosts, and Envoy rejects the destination at CONNECT before the origin responds. The Cloud Environment configuration owner owns the policy change and enforcement readback. The Cloud Environment platform operator owns the past confirmation-to-enforcement audit, which requires provider-side records for the earlier tasks.

Round 18's first remaining action was for the configuration owner to publish the exact PR #181 immutable hostname while retaining restricted mode and `package_managers`, then start a runner from the published configuration and read back enforcement. The platform operator's historical audit remains a separate record gap. [Round 18 diagnosis][q2-r18-diagnosis]

#### Fresh effective-state evidence

The current Cloud Environment status returned these fields at run start:

```text
observations_current=true
observed_phase="running"
observed_spec_revision="1"
network_policy.mode="restricted"
network_policy.state="enforced"
network_policy.presets=["package_managers"]
network_policy.allowed_hosts=[]
```

| Exact host checked | In custom list | In complete effective list |
| --- | --- | --- |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | No | No |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` | No | No |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | No | No |
| `sowgo.org` | No | No |
| `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` (bundle spelling) | No | No |

Netlify's site-scoped deploy lookup returned `INVALID_ARGUMENT` for the bundle's 23-character ID `6b0c22ecd8ca064a7ef8ff5`. The lookup at `6b0c22ecd8ca064a7ef8eff5` returned `state=ready`, `context=deploy-preview` and the immutable permalink with the extra `e` after `8`. Use the provider-confirmed spelling. [PR #178 Netlify deploy][q2-preview178]

At `2026-12-01T03:04:25Z`, the managed shell made a GET through its inherited proxy. This exercised destination enforcement over a new connection independently of the settings read:

```text
$ curl -sS --max-time 20 -o /dev/null -w 'HTTP %{http_code}\n' https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/
curl: (56) CONNECT tunnel failed, response 403
HTTP 000
```

**BRANCH STILL EMPTY.** The conclusion agrees with R21-2. The method changed from HEAD to GET and both were refused at CONNECT. `HTTP 000` records the absence of an origin HTTP response. David owns the scoped Publish. The preview owner owns the independent exact-main deployment binding. [R21 boundary][q2-r21-2] · [Publish procedure](#david-item-f--publish-the-scoped-custom-allowlist)

At `2026-12-01T03:10:40Z`, the closing settings read again returned `observations_current=true`, `observed_phase="running"`, `observed_spec_revision="1"`, `mode="restricted"`, `state="enforced"`, `presets=["package_managers"]` and `allowed_hosts=[]`. The task source configuration version equaled the latest published version and each host in the table remained absent from the complete effective list.

#### Deployment identity and Round 18 credit

GitHub returned `b77be3c225f3abd687abb73a84e48e574ee6f977  refs/heads/main`. The source tree is `b6ede1f32267325ca754826b81101f9da486bacb`, also recorded in the Round 18 merge acceptance. The run-start Netlify inventories covered the five most recent Champion Life records and three isolated-site records. Their metadata identified these relevant ready deployments:

| Target | Provider readback |
| --- | --- |
| Champion Life production | `6b0c4de11dd24fb07cc5c9ef`, `ready`, `production`, branch `main`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. [Netlify][q2-production] |
| PR #181 immutable preview | `6b0d6b934ca9d250a75ceb0c`, `ready`, `deploy-preview`, review `181`, source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [Netlify][q2-preview181] |
| PR #180 immutable preview | `6b0c8ebaae33973bf3155440`, `ready`, `deploy-preview`, review `180`, source `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. [Netlify][q2-preview180] |
| PR #178 immutable preview | `6b0c22ecd8ca064a7ef8eff5`, `ready`, `deploy-preview`, review `178`, source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. [Netlify][q2-preview178] |
| Isolated acceptance site | Latest three returned `6ad8c39b81aaa732917342d5`, `6ad6b1dfbccac2ea25475a8c` and `6ad6ad83fc1454524e287e5f`, each ready on `outreach-gate1` with `commit_ref=null`. Previous alias lookup at `6b0e18864113fb25d7049b96` returned `INVALID_ARGUMENT`. [Isolated deploy inventory][q2-isolated] |

The reviewed inventories supply no ready exact-main deploy receipt. The Champion Life preview owner binds the exact GitHub source to a ready isolated immutable deploy and records its origin and approved backend. [GitHub main][q2-main] · [Round 18 merge evidence][q2-r18-2]

Round 18's Chromium job `142202455640` used hosted HTML and assets from the immutable PR #181 deployment with Auth and RPC responses supplied by the test browser. Its archived logs were read again for Round 22:

```text
GET https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html HTTP 200 curl_exit=0
PASS hosted anonymous gate HTTP 200 and Sign In to Continue; no campaign list or totals
PASS hosted fixture campaign picker Huntsville-only staff ["Huntsville Outreach / City Hangout"]
PASS hosted fixture renders Huntsville Outreach / City Hangout {"households":8,"adults":11,"minors":4,"attendees":15}
PASS hosted fixture direct link denied Huntsville-only staff Minden, Louisiana — December 19, 2026 42501
PASS hosted fixture campaign picker Minden-only staff ["Minden, Louisiana — December 19, 2026"]
PASS hosted fixture renders Minden, Louisiana — December 19, 2026 {"households":2,"adults":2,"minors":1,"attendees":3}
PASS hosted fixture direct link denied Minden-only staff Huntsville Outreach / City Hangout 42501
PASS hosted fixture campaign picker cross-city staff ["Huntsville Outreach / City Hangout","Minden, Louisiana — December 19, 2026"]
PASS hosted fixture renders Huntsville Outreach / City Hangout {"households":8,"adults":11,"minors":4,"attendees":15}
PASS hosted fixture renders Minden, Louisiana — December 19, 2026 {"households":2,"adults":2,"minors":1,"attendees":3}
```

This receipt proves the pre-squash preview's frontend acceptance against synthetic Auth and RPC fixtures. The merged main and real recipient proofs have their own receipt requirements below. R21-2 recorded no receipt on the exact-main surface. [Archived Actions job][q2-hosted] · [Original acceptance report][q2-r18-2]

#### One-pass hosted replay

1. **Pin current main and prepare the browser.** Match the GitHub `refs/heads/main` SHA `b77be3c225f3abd687abb73a84e48e574ee6f977` and tree `b6ede1f32267325ca754826b81101f9da486bacb`. The dashboard harness `tools/backend-tests/sowgo-hosted-dashboard.browser.mjs` has Git blob `058e7a8a44a2f5b3e4d2f9414eb9c10aeabc44a2`. Run `node --check` on that and `tools/backend-tests/sowgo-public-routes.browser.mjs`. Launch the locked Playwright dependency with `/usr/bin/chromium` and open `about:blank`. The dry run recorded the following local results:

   ```text
   dashboard_harness_syntax=0
   public_routes_harness_syntax=0
   Playwright 1.62.1; Chromium 156.0.8078.79; URL about:blank
   chromium_preflight=0
   94 Phase C DOM checks passed
   dom_exit=0
   ```

2. **Bind the preview to exact main.** The preview owner records Netlify project ID, immutable HTTPS permalink, deploy ID, `state=ready`, isolation context and `commit_ref=b77be3c225f3abd687abb73a84e48e574ee6f977`. The immutable `6b0d6b934ca9d250a75ceb0c` remains the reviewed transport control. For real sessions the authorized app owner supplies the exact approved Auth/backend origin and callback binding for the exact-main deployment. The dry run reached the provider inventories and found the source binding open. [Provider evidence](#deployment-identity-and-round-18-credit)

3. **Read the enacted policy and test transport.** After Publish, verify current observations, enforcement and exact membership of each required host on the task that will execute the replay. Run one managed-proxy GET to the reviewed transport control and a GET to `/staff-outreach-registration.html` on the verified exact-main origin. Capture CONNECT code, origin HTTP code and exit status. Expect successful transport and dashboard HTTP 200. The dry run stopped at this check on the reviewed control with CONNECT 403 and `HTTP 000`. The configuration owner closes an ungranted exact destination. The deployment owner closes any upstream denial after a successful CONNECT. [Boundary evidence](#fresh-effective-state-evidence)

4. **Record the hosted frontend cases.** Make a temporary sibling copy of the pinned dashboard harness and change only its `hostedOrigin` to the verified exact-main permalink, using its scheme and hostname with no trailing slash. Save the one-line diff and run `CHROME_EXECUTABLE=/usr/bin/chromium node <temporary-harness>`. Record the anonymous gate with HTTP 200, `Sign In to Continue` and no picker or totals. Huntsville-only fixture `031beee0-42a4-4000-8000-000000000001` renders `8/11/4/15` households/adults/minors/attendees and denies the Minden link. Minden-only fixture `031beee0-42a4-4000-8000-000000000002` renders `2/2/1/3` and denies Huntsville. Each denial must show `Registration Access Unavailable`, fixture `42501`, and no foreign heading or totals. The cross-city control lists and renders both cities. Positive cases require `Event-Day Check-In Totals (Separate)`. Label the test Auth and RPC responses synthetic. [Harness][q2-harness] · [Prior hosted output][q2-hosted]

5. **Record authorized recipient sessions.** R22-5 owns Robert Conover's single integrated sign-in, Huntsville controls and Minden denial receipt. R22-2 consumes that receipt without repeating sign-in. For Kelsea Johnson, R22-5 supplies the canonical subject and approved access evidence through the private access record. Her authorized holder uses ordinary sign-in at `/outreach-login.html?next=%2Fstaff-outreach-registration.html` and supplies the exact-main dashboard picker's approved scope, registration and check-in controls, and an unassigned-city denial with no protected rows or totals. The Minden staff receipt uses the authorized holder for SowGo campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` once R22-5 records the approved host grant and R22-4 has independently reconciled the public attendee and volunteer flows. Record the Minden picker, role-appropriate controls and direct Huntsville denial with no rows or totals. [R21-5 authorized session and grant record][q2-r21-5]

6. **Attach the receipts.** For each observation capture UTC timestamp, full source SHA, immutable deploy ID, origin, expected access decision and observed outcome. Keep subject identifiers and signed-in session artifacts in the authorized access record. The branch evidence uses role, control and access-decision labels.

#### Verdicts and backlog ownership

| Round 21 obligation | Round 22 verdict | Closing form and owner |
| --- | --- | --- |
| R21-2.01 · Fresh allowlist determination | PROVEN | Current enforced `allowed_hosts=[]`, complete effective list omits the scoped hosts, and the managed control GET returned CONNECT 403. |
| R21-2.02 · Historical PR #181 preview | PROVEN | Round 18 archived job `142202455640` at deployment `6b0d6b934ca9d250a75ceb0c` and source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. |
| R21-2.03 · Ordered replay and dry run | PROVEN | Two syntax checks, Chromium startup and local registration DOM exit 0. Provider inventory and managed transport checkpoints reached. |
| R21-2.04 · Exact-main anonymous gate and dashboard rendering | NOT PROVEN | Diagnosed-and-owned. Managed CONNECT 403 and missing exact-main deployment binding. David Publishes, the preview owner binds exact main, and the acceptance engineer records HTTP 200, the anonymous gate and hosted renders. |
| R21-2.05 · Exact-main reciprocal isolation, cross-city control and separate check-in | NOT PROVEN | Diagnosed-and-owned. Managed CONNECT 403 and missing exact-main binding. The preview and fixture owners bind their inputs, then the acceptance engineer records both denials, the cross-city control and separate check-in after Publish. |
| R21-2.06 · Exact-main Outreach recipient dashboard | NOT PROVEN | Diagnosed-and-owned. CONNECT 403 and exact-main binding gate the real session. The Outreach access administrator and R22-5 recover canonical subject and approved scope privately. After Publish and preview binding, the authorized holder records picker, controls and unassigned-city denial. |
| R21-2.07 · Exact-main Minden recipient dashboard | NOT PROVEN | Diagnosed-and-owned. CONNECT 403 and exact-main binding gate the real session. R22-4 closes public Minden proofs. R22-5 closes the authorized Minden grant after the recorded host inputs. After Publish and preview binding, the holder records Minden rendering and isolation. |
| R21-2.08 · Hosted backlog ownership sweep | PROVEN | R21-6 inherited row 24 and the two R19-2 exact-main additions map to .04–.07 and the single R22-5 Huntsville proof. R22-3 owns scoped registration replay, R22-4 owns public Minden visitor and volunteer proofs, R22-5 owns named access and assignment, and R22-6 owns Partner and Roddy. [Round 21 crosswalk][q2-r21-6] |
| R21-2.09 · Round 19 raw host probe and ordered replay pack | NOT PROVEN | Named record gap. The R19-2 GitHub artifact identifies an outbound boundary without verbatim probe or replay. The original R19-2 task owner recovers the full private logs and pack from the owner task's transcript or attachments. [R19-2][q2-r19-2] |
| R21-2.10 · Historical approval-to-enforcement audit | NOT PROVEN | Named record gap. The Cloud platform operator and original task owner recover the historical confirmation, policy-application and enforcement receipts from the provider audit and original tasks. [Round 18 diagnosis][q2-r18-diagnosis] |

**Robert Conover.** The single approved login proof belongs to R22-5 and remains open at this shared hosted boundary. The acceptance pack takes the evidence from that handoff when the authorized grant, audit and sign-in are verified.

#### David item (f) · Publish the scoped custom allowlist

1. Open **Settings → Codex Cloud → Environments** and select **championlife**.
2. In restricted network settings, retain `package_managers` and set the custom allowlist to these exact hosts:
   - `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`
   - `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`
   - `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`
   - `sowgo.org`
3. Select **Publish** to enact the rules. **Save draft** retains the current enforced policy. The acceptance engineer reads back the applied policy and records upstream status through fresh connections. The preview owner supplies the source-bound exact-main origin, and each line handoff identifies any case-specific app, challenge and backend origins in its replay.

[q2-r21-2]: https://github.com/eaglevisiondigital/championlife/blob/54d738f391bd55ce1c48287e9270cdfc536f2de7/docs/acceptance/round-21/r21-2-hosted-acceptance.md
[q2-r21-5]: https://github.com/eaglevisiondigital/championlife/blob/4a0e2acbbb4f7d44d6e2b10c41b6e1b0e87f39b2/docs/acceptance/round-21/r21-5-named-access.md
[q2-r21-6]: https://github.com/eaglevisiondigital/championlife/blob/a7bfb0dd025df70a39efd2c5cf3123d9db8fbe46/docs/acceptance/round-21/r21-6-closeout-consolidation.md
[q2-r19-2]: https://github.com/eaglevisiondigital/championlife/blob/5975cb8c7e2b502495fc6a25aea294ee846678e2/docs/acceptance/round-19/r19-2-hosted-acceptance.md
[q2-r18-diagnosis]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[q2-r18-2]: https://github.com/eaglevisiondigital/championlife/blob/2bcedec50ca3a8f1c17d0efeaa91d92484c6af5d/docs/acceptance/round-18/r18-2-pr179-completion.md
[q2-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[q2-harness]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[q2-hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[q2-preview178]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[q2-preview180]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c8ebaae33973bf3155440
[q2-preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[q2-production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[q2-isolated]: https://app.netlify.com/sites/d0881861-fcf6-4b7a-99ce-57802983f986/deploys

### R22-3 · R22-3 PR #178 scope and merge readiness

#### Round 21 establishment and GitHub readback

The R21-3 branch record at `3540f1aa30edb35f3f05753155cfa1bf79d41df1` gives the full prior result and A/B package. Its closing diagnosis says “The repository integration and CI owner owns the reviewed base reconciliation for both pins, preserving all exact source checks, and the base legacy assertion for A.” Its two readiness verdicts were “A · NOT PROVEN for merge readiness” and “B · NOT PROVEN for merge readiness”. It states “The current task record contains no scope reply, and the GitHub discussion has one Netlify bot comment. PR #178 is open and unmerged.” The R22-1 owner-task lookup returned HTTP 403. The account that owns the previous Codex task can recover any additional final wording from the task record. [R21-3 record][q3-r21]

GitHub returned `state=open`, `merged=false`, `draft=false`, `mergeable=true`, `head_sha=94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` and `changed_files=4`. The head removes the one-time hosted acceptance harness. The PR contains `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`, the Path B scope. The PR connector's `base_sha=f451e09370471ae769e45d8ba6077e87d4d9e89c` differs from the current main ref. The GitHub test merge has parents `b77be3c225f3abd687abb73a84e48e574ee6f977` and `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Its tree equals both `git merge-tree --write-tree b77be3c 94f0ec3` and Path B. [PR][q3-pr] · [Current main][q3-main] · [GitHub test merge][q3-merge]

| Scope | Candidate SHA | Tree | Paths relative to current main |
| --- | --- | --- | --- |
| A | `a006d81b6843c9b9d677b463683350b768858fc1` | `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | The three registration HTML pages. [Candidate A][q3-a] |
| B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | The same three pages and the Huntsville safety test. [Candidate B][q3-b] |

GitHub served both candidate commits. A has current main as its parent and B has A as its parent. `git diff --check b77be3c <candidate>` exited 0 for each. The existing candidates still give both scopes against current main.

#### Candidate CI and protected-file diagnosis

The GitHub Actions job list and the logs name the following four failures. Each log sets `CANDIDATE_SHA` to the exact candidate above and contains the same assertion and exit code. Neither candidate has a combined-status entry. The PR head does have a successful Netlify deploy-preview status. The historical `Isolated Outreach candidate` success ran against `8f8c543`, the PR merge with the previous `f451e09` base. The current candidate jobs remain red. [Candidate workflow][q3-ci] · [Historical isolation job][q3-historical] · [PR checks][q3-checks]

| Candidate check | Job | Conclusion |
| --- | --- | --- |
| Path A registration | [142204883005][q3-a-reg] | `failure` |
| Path A outreach-isolation | [142204883020][q3-a-iso] | `failure` |
| Path B registration | [142204882552][q3-b-reg] | `failure` |
| Path B outreach-isolation | [142204883057][q3-b-iso] | `failure` |

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1',
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f',
Process completed with exit code 1.
```

A fresh Git-tree inventory used each tree's own protected manifest and current-main overlay precedence. The checked files and overlay did not change between `34b1bdce` and `b77be3c`. `git diff --exit-code` for the three forms and overlay returned 0. [Inventory guard][q3-guard] · [Current-main overlay][q3-pins]

```text
main b77be3c, tree b6ede1f32267325ca754826b81101f9da486bacb: 449/449 matched
Path A a006d81, tree 9a6ac29cc54cf9fbe5152a16959c68be4850a31d: 447/449 matched
Path B 6a6293a, tree b7c38bf1c99b5902909e32e5c422a2513ce8ef98: 447/449 matched
PR merge 987cfb2, tree b7c38bf1c99b5902909e32e5c422a2513ce8ef98: 447/449 matched
bessemer/index.html: expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html: expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

**Diagnosed-and-owned.** The R21 diagnosis stands against the same base, PR and candidate trees. `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` added pins for the English pages before the reviewed source in `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The source commit retains the registration relationship insert and resource links, updates copy and removes automatic sign-in and registration browser storage. Both scopes exclude the pin file. A also excludes the update to the separate Bessemer whole-file assertion, which still expects the earlier reader-link edits alone. The repository integration and CI owner owns a reviewed base reconciliation of both pins and, for A, the legacy assertion. It must preserve the exact checks, retain the chosen file scope, and produce green registration and outreach-isolation CI for the refreshed exact tree. [Overlay introduction][q3-pin-change] · [Registration change][q3-registration-change] · [Path A legacy assertion][q3-legacy]

Fresh local `npm run test:huntsville-safety --prefix tools/backend-tests` exited 1 for both original candidate trees at `verifyIntegrationInventory`, before the separate whole-file assertion, with the Bessemer values above. A production-context *local* build on each exact checkout printed `"files":511,"context":"production","backend":"unchanged-production-default"`. `find dist -type f | wc -l` returned `511` on each and `diff -qr <A>/dist <B>/dist` returned 0.

B's test uses an in-memory PGlite database and repository SQL. It runs 22 baseline migrations and two Huntsville candidate migrations, and checks rollback, schema and data preservation, least-privilege grants and RLS, and a disabled draft campaign without waiver or user grants. Its changed assertion reconstructs the exact expected Bessemer page from the pinned production source with the reviewed reader-link and registration edits. The outreach isolation workflow runs it via `npm test`. The site's explicit publish inventory excludes the test, and the fresh A/B build comparison shows identical published files. [Path B test change][q3-b] · [CI workflow][q3-workflow] · [Site build][q3-build]

#### Hosted frontend acceptance

**Archived immutable proof stands for both candidate form surfaces.** Netlify reread `id=6b0c22ecd8ca064a7ef8eff5`, `state=ready`, `context=deploy-preview`, `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The permalink uses `8eff5`, including the `e` omitted in the bundle spelling. All six `git diff --exit-code` comparisons of the three form files between A/B and the deployed commit, harness commit `168ea7a`, and PR head `94f0ec3` exited 0. GitHub's archived Chromium log reports the following for the deployed form bytes. The harness intercepted writes and stubbed the relationship insert and Auth calls. [Immutable deploy][q3-preview] · [Chromium log][q3-browser] · [Harness][q3-harness]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

**One-pass replay when a candidate changes or the archived evidence needs refreshing.** R22-2 found **BRANCH STILL EMPTY** with `observations_current:true`, `mode:"restricted"`, `state:"enforced"`, and `allowed_hosts:[]`. David owns publishing the corrected championlife allowlist. Preparation reached step 3 in this Cloud environment.

1. Compare the candidate's three form blobs with `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. Require `git diff --exit-code` 0 to reuse immutable deploy `6b0c22ecd8ca064a7ef8eff5`. For changed blobs, first establish a corresponding immutable deployment and matching fixture.
2. Extract the three pages, locked backend package and harness from `168ea7a43169c89ea6a1f6ebb413657779dae2aa` into scratch. Set `const previewAlias = preview;` so the first request uses the immutable host. Install the locked packages or reuse packages installed from the identical lockfile. The Round 22 scratch harness returned `Harness syntax exit 0` and the installed Playwright 1.62.1 with `/usr/bin/chromium` printed `Playwright Chromium in-memory preflight PASS`.
3. GET `https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/bessemer/` using the environment's route. Require HTTP 200. The Round 22 result was `http_code=000 http_connect=403`, `curl: (56) CONNECT tunnel failed, response 403`, exit 56.
4. Once that GET returns 200, run `CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs` from scratch. Keep the request interception and stubbed writes. Capture the deploy ID, candidate SHA/tree and the result for each of Bessemer, Huntsville English and Huntsville Spanish, including HTTP status, language, relationship insert and absence of OTP, browser storage and external writes.

#### Production-build hold

**The recorded squash-marker simulation stands on both exact candidate trees.** The Round 18 record gives the simulation below. Netlify documents `[skip netlify]` for Git-triggered production and branch builds. [Round 18 hold simulation][q3-hold] · [Netlify skip behavior][q3-skip]

```text
A tree=9a6ac29cc54cf9fbe5152a16959c68be4850a31d
B tree=b7c38bf1c99b5902909e32e5c422a2513ce8ef98
Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]
```

**Named record gap for authenticated production-build control.** The fresh Netlify championlifechurch project read reports the current published deploy as `6b0c4de11dd24fb07cc5c9ef`, `state=ready`. The detail shows `context=production`, `branch=main`, `build_id=6b0c4de11dd24fb07cc5c9ed`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=null` and `skipped=null`. That project endpoint omits build settings. David owns the authenticated project control readback or equivalent Netlify skipped-production evidence, following the recorded four steps. Verification at the merge event remains required. [Production deploy][q3-production] · [Hold readback][q3-readback]

#### David's scope decision

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?

**PATH A.** The three registration pages record a relationship, keep account access separate, and retain resources. Archived immutable browser acceptance and the squash-marker simulation stand. Both protected English page pins, the legacy Bessemer whole-file assertion, green exact-tree CI, and the authenticated hold readback remain open. When these clear, the held squash puts the three pages on main for the normal release path. The Path B candidate stays available for review.

**PATH B.** The same pages plus the CI safety test keep an exact whole-file assertion with the reviewed registration edits. A later reviewed Bessemer source change may need an approved update to that assertion. Both paths produced identical published files in the local builds. Archived immutable browser acceptance and the squash-marker simulation stand. Both protected English page pins, green exact-tree CI, and the authenticated hold readback remain open. When these clear, the held squash puts the pages and test on main for the normal release path. The Path A candidate stays available for review.

The November 29, 05:39 CST merge and 09:23 CST hold authorizations stand. David's word is the only outstanding scope input. Once the named technical and hold gates clear, the held squash can run under those authorizations. The current task has no A/B reply, and the only GitHub discussion entry is a Netlify bot comment. PR #178 remains open and unmerged. [PR discussion][q3-pr]

Reply **A** for the three pages or **B** for the three pages and the test.

- **A · NOT PROVEN for merge readiness.** David's `A` and authenticated hold readback, and the repository integration and CI owner's reviewed reconciliation of both pins and the legacy assertion followed by green CI on the exact three-file scope, remain outstanding.
- **B · NOT PROVEN for merge readiness.** David's `B` and authenticated hold readback, and the repository integration and CI owner's reviewed reconciliation of both pins followed by green CI on the exact four-file scope, remain outstanding.

[q3-r21]: https://github.com/eaglevisiondigital/championlife/blob/3540f1aa30edb35f3f05753155cfa1bf79d41df1/docs/acceptance/round-21/r21-3-pr178-scope-paths.md
[q3-pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[q3-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[q3-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[q3-a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[q3-b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[q3-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[q3-a-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[q3-a-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[q3-b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[q3-b-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[q3-historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[q3-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[q3-guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[q3-pins]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[q3-pin-change]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[q3-registration-change]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[q3-legacy]: https://github.com/eaglevisiondigital/championlife/blob/a006d81b6843c9b9d677b463683350b768858fc1/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[q3-workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml#L20
[q3-build]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/site-build/build.mjs#L128
[q3-preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[q3-browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[q3-harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[q3-hold]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#production-build-hold
[q3-skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[q3-production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[q3-readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback

### R22-4 · R22-4 Minden visitor close-out

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park with Living Word Minden. The published deploys still match the hosted routing and Self-signer evidence. Fresh production evidence confirms the attendee and volunteer intake settings are enabled and the campaign has zero assignments. The signed-out attendee, Parent and volunteer submissions remain open at the managed network boundary. [Champion Life deploy][q4-cl-deploy] · [SowGo deploy][q4-sg-deploy] · [Production project][q4-project]

#### Round 21 record

The R21-4 branch resolves to `d2c8e4ac247039fba303fe8d1965c7016703e4b2`. Its opening verdict reads:

> Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park with Living Word Minden. Archived hosted route and Self-signer checks are tied to the two current production deploys. The production campaign readback confirms both intake settings are enabled and zero campaign assignments are active. Live anonymous attendee, Parent and volunteer receipts remain open at the managed network boundary.

R21-4 carries the R20-4 finding “The historical registration-closed cause remains unestablished” and the release record “The fresh records show open intake, so this round made no corrective release or campaign change.” It records the Round 19 disconnected two-attendee Parent payload and mocked receipt, the Round 18 hosted Self warning, and Round 21's read-only Minden assignment values `total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]`. The R22-1 owner-task route returned HTTP `403`. The original owner task wording remains a named record gap for the owner. The branch document and its underlying hosted sources support the dispositions below. [R21-4][q4-r21-4] · [R20-4][q4-r20-4] · [R21 consolidation][q4-r21-6] · [R22 establishment][q4-r22-1]

#### Standing hosted routing and Self-signer evidence

Fresh Netlify project responses returned `state=current` and `currentDeploy.state=ready` for both archived releases. Deploy detail returned `context=production`, `branch=main` and the listed source commits. Independently, GitHub `refs/heads/main` for SowGo returned the published source. A `git diff --exit-code` of the Champion Life registration and volunteer HTML, their three JavaScript files, and their two submit-function directories returned `0` between the published source and current main `b77be3c225f3abd687abb73a84e48e574ee6f977`. [Champion Life main][q4-main] · [SowGo main][q4-sg-source]

| Project | Current ready production deploy | Source commit |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` [Deploy][q4-cl-deploy] |
| SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` [Deploy][q4-sg-deploy] |

Round 22 fetched archived hosted job `141611227629` and read the following GET status, `Location`, final URL and heading. The published SowGo source pins the evergreen redirects as `302!`. [Hosted route log][q4-route-log] · [Evergreen redirect source][q4-redirects]

| Visitor entry | Observed redirects and final status | Rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → `200` | `Event Registration` |
| `https://sowgo.org/go` | `302 Location: /minden/` → `https://sowgo.org/minden/` → `200` | `Family Fun Day` |
| `https://sowgo.org/minden/` | `200` | `Family Fun Day` |
| `https://championlifefwb.com/minden-serve` | `200` | `Minden Volunteer Application` |

Round 22 also fetched archived hosted Chromium job `142203494343`. It recorded `config 200; waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park`. For the Self-selected covered child case it observed “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” The final line was `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`. Both archives stand on the fresh metadata readback of the same published releases. [Hosted Self log][q4-self-log] · [Champion Life deploy][q4-cl-deploy] · [SowGo deploy][q4-sg-deploy]

The firsthand case involved a signed waiver for an adult and a child with relationship set to Self. The supplied record contains the warning quoted above. The original session's submit error capture and the outcome of any Parent retry remain missing. The archived hosted proof confirms the warning and retained form behavior for the matching Self case. It supplies no acceptance evidence for Parent. The historic deliberately disabled pre-activation intake returned `P0001 Registration unavailable` in Round 2. The later intermittent symptom lacks its own response, config snapshot and served revisions. [Round 18 evidence][q4-r18-4] · [Round 2 activation][q4-waiver] · [R21-4 firsthand record][q4-r21-4]

#### Fresh production read-only evidence

Read-only queries against Supabase project `exdocjbmylgxssanymjk` constrained the campaign by campaign ID, tenant ID, SowGo tenant slug, campaign code and public slug. Assignment counts and role/capability shapes use `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())`. The separate public config RPC projection returned the installed waiver and controls, with Huntsville replication established by the Round 2 installation record. The event and grant attachment were shared with R22-5. [Production project][q4-project] · [Assignment schema][q4-assignment] · [Waiver installation][q4-waiver]

```text
campaign_id=d26b8337-d215-42d3-ac3b-c771f7f07db7 tenant_slug=sowgo tenant_id=d8c16880-d116-40d2-b851-522a0e510726 code=minden_la_2026
public_slug=minden-2026 status=registration_open effectively_open=true campaign_revision=4
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19
host_organization_id=e34d3d76-fdca-48fb-947a-962f133d9567 event_end=2026-12-19 20:00:00+00
total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]
event_name=FAMILY FUN DAY venue=Victory Park waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e waiver_version=1
waiver_required=true media_required=true media_initials_required=true structured_address=true emergency_phone_required=true
```

The campaign's effective intake state supplies no basis for a corrective release or campaign change. The host account awaits the Waller account email from David and his family and David's `host_pastor` or `local_coordinator` choice. R22-4 exercised read-only access and made zero deploys, submissions, assignment changes or account changes.

#### Network boundary and preflight

R22-2 concluded **BRANCH STILL EMPTY** from `observations_current:true`, `network_policy.mode:"restricted"`, `state:"enforced"`, `allowed_hosts:[]`, the absence of each corrected host in the effective list, and `curl: (56) CONNECT tunnel failed, response 403` on the immutable PR #181 preview. R22-4 then ran one GET for each scoped Minden URL. Each probe stopped before an origin response or form initialization. [R22-2 determination and Publish steps][q4-r22-2]

| Scoped GET | Transport output |
| --- | --- |
| `https://sowgo.org/register` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://sowgo.org/go` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://sowgo.org/minden/` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://championlifefwb.com/minden-serve` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://exdocjbmylgxssanymjk.supabase.co/rest/v1/` | `origin=000 proxy_connect=403`, `curl_exit=56` |

All seven emitted `curl: (56) CONNECT tunnel failed, response 403`. David owns the effective Publish described by R22-2. The Minden visitor path depends on `sowgo.org`, `championlifefwb.com`, `challenges.cloudflare.com` and `exdocjbmylgxssanymjk.supabase.co`. The existing package-manager preset covers `cdn.jsdelivr.net`. The signed-out browser checks await effective access for those origins. [R22-2 access record][q4-r22-2]

All four local preflight commands on Champion Life `b77be3c225f3abd687abb73a84e48e574ee6f977` exited `0`. The outputs below are local suite results. [Test source][q4-tests]

```text
node tools/backend-tests/outreach-registration.dom.mjs
94 Phase C DOM checks passed
node tools/backend-tests/outreach-registration-gateway.test.mjs
29 Phase C gateway checks passed
npm --prefix tools/backend-tests run test:volunteer
29 volunteer gateway and email checks passed
17 field parity and public form behavior checks passed
16 volunteer staff DOM/security checks passed
node tools/backend-tests/outreach-sowgo-routing.dom.mjs
PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks
```

Production reconciliation queries A and C completed read-only with unused synthetic sentinels. This verifies the reconciliation path ready for genuine references. [Pinned reconciliation SQL A and C][q4-reconcile]

```text
A: minden_rows=0 other_campaign_rows=0 accepted_minden_rows=0 active_attending=0 matching_parent_signatures=0
C: minden_rows=0 other_campaign_rows=0 pending_minden_rows=0 receipt_provider_state=null
```

#### Ordered hosted run

1. After Publish, start signed out at `https://sowgo.org/register`, `/go`, `/minden/` and `https://championlifefwb.com/minden-serve`. Capture live status, redirects, final URL, headings, current deploy IDs, registration config, consent controls and genuine Turnstile loads. Preserve the hosted Self archive already verified on the standing release. **The R22 dry run stopped here at the managed CONNECT, before any origin response.** [Evergreen redirect source][q4-redirects] · [Hosted Self log][q4-self-log]
2. Use the public `/register` redirect for the combined attendee and Parent proof. Set a fresh UTC `RUN_ID` of form `YYYYMMDDTHHMMSSZ`. Use Morgan Synthetic (38), Alex Synthetic (9), `r22-minden-parent-RUN_ID@example.test`, contact `+12025550100`, emergency `+12025550101` and `100 Synthetic Avenue, Minden, LA 71055`. Verify the host, venue, waiver v1 and separate waiver, authority and media controls. Mark both attending and covered. Set the minor to Child with guardian Parent, choose Signer Relationship `Parent`, sign as Morgan Synthetic, check both acknowledgments and the media permission, and enter `MS` for media initials. Complete the genuine `outreach-registration` widget and submit once. Capture HTTP `200`, `accepted=true`, `attendee_count=2`, the `R-…` receipt and “YOU’RE REGISTERED!”. **This awaits the step 1 origin and widget loads.** [Public registration source][q4-registration]
3. Run pinned query A for the exact synthetic email and `R-…` reference. Require `minden_rows=1`, `other_campaign_rows=0`, `accepted_minden_rows=1`, `active_attending=2` and `matching_parent_signatures=1`. The query pins campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, the SowGo tenant, a `public` / `submitted` registration and the acknowledged `parent` signature with two covered attendees on waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` v1. Reconcile any ambiguous response before considering a retry. **The SQL path was exercised with unused sentinels. Accepted registration and isolation await the genuine step 2 receipt.** [Pinned reconciliation SQL A][q4-reconcile]
4. The project email operator identifies an existing approved project-controlled `VOLUNTEER_TEST_MAILBOX` before submitting. Open `/minden-serve` signed out as `Riley` / `Synthetic-RUN_ID` using that mailbox. Choose Yes for attendance, No for RV experience and I will be driving myself. Complete genuine `minden_volunteer` verification and submit once. Capture HTTP `200`, `accepted=true`, “Application Received” and the `V-…` receipt. Query C must return `minden_rows=1`, `other_campaign_rows=0`, `pending_minden_rows=1` and the confirmation provider state. Confirm actual delivery in the approved inbox. **This awaits both step 1 and the approved inbox. SQL C was exercised with unused sentinels.** [Volunteer contract][q4-volunteer] · [Pinned reconciliation SQL C][q4-reconcile]
5. If a defect recurs, record the exact origin and config statuses, safe error code, served asset revisions, dependency state, current deploy IDs and previous campaign settings before any correction. The November 29, 08:52 CST order covers `/register`, `/go`, `/minden/`, the intake form and Minden-only restoration of `registration_open`. Record a scoped release's exact contents, resulting deploy ID or audited configuration revision, prior production state for rollback and same-case verification. Broader corrections go to a review branch. **Await a reproduced defect with a working origin.** [Release baseline][q4-r18-4]

#### December 19 verdict

The engineering cutoff remains **Friday, December 18, 2026 CST**, before Minden Family Fun Day on **Saturday, December 19, 2026**. The table carries the five individual open R21-4 rows and their dispositions. R21-4.04–05 carry Round 20 row 32 and the anonymous visitor addition. R21-4.06 carries Round 20 row 33, R21-4.08 carries row 34 and R21-4.07 carries the historical registration-closed addition. [R21 consolidation and Round 20 crosswalk][q4-r21-6]

| Path | Round 22 state | Evidence or exact remainder with clearing owner |
| --- | --- | --- |
| R21-4.01 Evergreen registration, event and volunteer routes | GREEN | Hosted job `141611227629`, with both production releases still current and ready. |
| R21-4.02 Open intake, Living Word Minden host, approved consent and waiver v1 | GREEN | Fresh production config, published waiver installation and hosted render on the active release. |
| R21-4.03 Self signer with a covered minor | GREEN | Hosted job `142203494343` recorded the exact warning, retained controls, focused relationship field and zero submits. |
| R21-4.04 Anonymous attendee acceptance and Minden isolation | NOT PROVEN | Diagnosed-and-owned. David Publishes effective access. The Minden acceptance engineer runs steps 1–3 and records receipt and Minden-only readback by December 18 CST. |
| R21-4.05 Parent signer with a covered minor | NOT PROVEN | Diagnosed-and-owned at the same step 1 boundary. The Minden acceptance engineer records the Parent signature and two covered attendees in step 3 by December 18 CST. |
| R21-4.06 Original reported error and any Parent retry | NOT PROVEN | Named record gap. David or the original session owner retrieves the error capture and any retry result privately from the original session record by December 18 CST if available. |
| R21-4.07 Intermittent registration-closed cause | NOT PROVEN | Named record gap. The original session owner recovers the missing origin and config statuses, safe error and served revisions. The Minden acceptance engineer captures the same fields on a recurrence by December 18 CST. |
| R21-4.08 Volunteer acceptance, Minden isolation and delivery | NOT PROVEN | Diagnosed-and-owned. David Publishes access. The project email operator supplies the approved inbox. The Minden acceptance engineer records the submission, SQL, provider state and actual delivery by December 18 CST. |
| R21-4.09 Host grant attachment | GREEN read-only | Exact campaign, tenant, host and event cutoff verified with zero total or active assignments and `[]` shapes. |
| R21-4.10 Local preflight and cutoff package | GREEN local preflight | Registration 94/29, volunteer 29/17/16 and routing 129, all exit `0`. The hosted steps and clearing owners are recorded above. |
| D(e) Host account and grant | DAVID-STEP-ONLY | David and his family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`. Both were requested November 30 at 16:24 CST. The host account awaits both by December 18 CST if needed for the event. |

[q4-r21-4]: https://github.com/eaglevisiondigital/championlife/blob/d2c8e4ac247039fba303fe8d1965c7016703e4b2/docs/acceptance/round-21/r21-4-minden-closeout.md
[q4-r20-4]: https://github.com/eaglevisiondigital/championlife/blob/ad1552eef459657ee106d411aeedae30d40ad748/docs/acceptance/round-20/r20-4-minden-closeout.md
[q4-r21-6]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-6-closeout-consolidation/docs/acceptance/round-21
[q4-r18-4]: https://github.com/eaglevisiondigital/championlife/blob/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5/docs/acceptance/round-18/r18-4-minden-closeout.md
[q4-r22-1]: https://github.com/eaglevisiondigital/championlife/tree/codex/r22-1-round21-establishment
[q4-r22-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r22-2-hosted-acceptance
[q4-route-log]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[q4-self-log]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343#step:5:1
[q4-cl-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[q4-sg-deploy]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[q4-sg-source]: https://github.com/eaglevisiondigital/sowgo/commit/e778cf0a999be530a1648a45c8cb8217e719fdb7
[q4-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[q4-redirects]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/public/_redirects
[q4-assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32-L39
[q4-waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[q4-project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[q4-tests]: https://github.com/eaglevisiondigital/championlife/tree/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests
[q4-reconcile]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[q4-registration]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js
[q4-volunteer]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/MINDEN-VOLUNTEER-V1.md

### R22-5 · Round 22 named Outreach access

November 30, 2026 · Champion Life main `b77be3c225f3abd687abb73a84e48e574ee6f977`

#### Round 21 record

GitHub returned `4a0e2acbbb4f7d44d6e2b10c41b6e1b0e87f39b2` for the R21-5 branch. Its four closing verdicts follow in their published account order. The R21-5 branch also reproduces the corresponding closing statements from R20-5 at `ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d`. R22-1 reported HTTP 403 for the separate Round 21 owner task. Its final text is a named record gap for the Round 21 task owner or a reviewer with access to that task. [R21-5][q5-r21-5] · [R20-5][q5-r20-5] · [R22-1][q5-r22-1]

| Account label | R21-5 recipient verdict and closing owner, quoted |
| --- | --- |
| Confirmed Outreach staff member | “**NOT PROVEN**, named access record gap and hosted boundary. The access administrator recovers the canonical verified subject and approved tenant and campaign scopes from the private access record. The holder supplies the approved picker, registration and check-in controls, and an outside-scope denial after hosted access is effective.” |
| Huntsville lead | “**NOT PROVEN**, diagnosed and owned. The authorized SowGo operator applies the reviewed Huntsville-only grant for its approved period and records its attributable audit. The holder supplies Huntsville registration and check-in totals and Minden denial. R21-5 owns this round's single named recipient proof. R21-2 owns exact-main dashboard acceptance.” |
| Existing Outreach manager | “**NOT PROVEN** for approved scope, audit and recipient session, diagnosed and owned. The access administrator matches the installed access to the reviewed scope and recovers its audit or performs the reviewed reconciliation through an authorized operator. The holder supplies the approved picker and Outreach management controls.” |
| Requested Outreach manager | “**NOT PROVEN**, diagnosed and owned. The Auth administrator resolves one verified subject or uses the supported no-email provisioning method and verifies ownership privately. The authorized `staff.manage` operator applies the reviewed staff link and permissions. The holder supplies the approved picker and management controls.” |

R21-5 recorded the common login-route boundary as `curl: (56) CONNECT tunnel failed, response 403`, `http_code=000 connect_code=403` and `curl_exit=56`. The four real-recipient proofs remained open. Its local test totals were 94 staff session assertions, 95 database and security checks and 94 DOM checks. [R21-5][q5-r21-5]

#### Round 22 identity, scope and login evidence

The Supabase management connector returned `Champion Life Platform`, `ACTIVE_HEALTHY`, project `exdocjbmylgxssanymjk`. A read-only aggregate SELECT in that project returned `sql_role=postgres, authenticated_actor=false`. The first lookup used the confirmed staff member's normalized name in Auth profile metadata, linked People and staff directory. The other three used exact supplied sign-in identifiers. The read returned counts, campaign and organization scope, and capability labels. A prior sign-in means the Auth record has a historical sign-in timestamp. The private access record holds exact login identifiers and recipient receipts. [Staff assignment and editor][q5-staff-editor] · [Campaign assignment and audit][q5-assignment]

| Account label | Round 22 management read | Grant verdict and closing owner | Real login verdict and closing owner |
| --- | --- | --- | --- |
| Confirmed Outreach staff member | `auth_candidates=0, confirmed=0, prior_sign_in=0`. No attributable effective directory, key, campaign grant, active account link or matching audit in Champion Life or SowGo. | **NOT PROVEN**, named record gap. The Outreach access administrator recovers the canonical verified Auth subject and approved tenant and campaign scope from the private access record and reconciles the grant against that subject. | **NOT PROVEN**, exact route stopped at CONNECT 403. After the network Publish and access reconciliation, the holder can show the approved picker, registration and check-in controls and one outside-scope denial in their own session. |
| Huntsville lead | `auth_candidates=1, confirmed=1, prior_sign_in=1`. `active_directory_revisions=[], effective_permission_keys=[], campaign_administrators=[], campaign_assignments=[], active_portal_links=0, staff_access_audits=0, campaign_access_audits=0`. | **NOT PROVEN**, diagnosed and owned. The authorized SowGo operator applies the reviewed Huntsville-only `outreach_coordinator` grant for its approved effective period and reads its audit. | **NOT PROVEN**, exact route stopped at CONNECT 403. After the Publish and audited grant, the holder can show the Huntsville picker, registration and check-in totals and a Minden denial with zero disclosed rows or totals. R22-5 owns the round's single named Huntsville lead recipient-session proof, including rendering on a verified main build. |
| Existing Outreach manager | `auth_candidates=1, confirmed=1, prior_sign_in=1`. Revision-1 directories, seven dated organization permission keys and campaign `manage` in each of `champion-life` and `sowgo`. One SowGo Huntsville `internal_team` assignment with five operations keys. `department_scoped_rows=0, active_portal_links=0, staff_access_audits=0, campaign_access_audits=0`. | **PROVEN** for the installation read. **NOT PROVEN** for reconciliation with reviewed scope and audit, diagnosed and owned. The Outreach access administrator matches both installed scopes to the approval and recovers the attributable audit or performs the reviewed reconciliation through an authorized operator. | **NOT PROVEN**, exact route stopped at CONNECT 403. After the Publish and reconciliation, the holder can show the approved organization picker, Outreach management surfaces and an outside-scope denial. |
| Requested Outreach manager | `auth_candidates=0, confirmed=0, prior_sign_in=0`. No attributable effective directory, key, campaign grant, active account link or matching audit in Champion Life or SowGo. | **NOT PROVEN**, diagnosed and owned. The production Auth administrator resolves one verified account or uses supported no-email provisioning and verifies ownership privately. The authenticated `staff.manage` operator applies a reviewed SowGo directory link and Outreach permissions. | **NOT PROVEN**, exact route stopped at CONNECT 403. After the Publish and grant, the holder can show the approved picker, Outreach management surfaces and an outside-scope denial. |

The existing manager's effective permission keys in each organization were `followup.manage`, `followup.read`, `outreach.manage`, `outreach.view`, `people.create`, `people.read` and `people.update`. The Huntsville assignment had `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`. For the requested manager, the reviewed pattern is a SowGo directory link and `outreach.view` plus `outreach.manage`. The operator confirms whether the separate campaign `manage` grant is in the approved scope. [R20-5 pattern][q5-r20-5] · [Staff editor][q5-staff-editor]

The current SQL session had no authenticated actor. The audited staff editor requires an authenticated actor with `staff.manage` and a reviewed linked account. The management connector did not expose Auth Admin `createUser`. The sign-in page uses `signInWithOtp` with `shouldCreateUser:true` and would send email, so the dry-run stopped before any form submission. This handoff performed zero account, grant, invitation or assignment writes. [Staff editor][q5-staff-editor] · [Sign-in source][q5-login] · [Auth Admin documentation][q5-auth-admin]

R22-2 chose **BRANCH STILL EMPTY** at 9:04:25 p.m. CST, November 30, 2026. The fresh Cloud status showed `observations_current:true`, restricted policy, `state:"enforced"`, `allowed_hosts:[]`, and all corrected hosts absent from the effective list. R22-5 made one anonymous HEAD request at 9:05:52 p.m. CST to the exact login route on the immutable PR #181 deploy `6b0d6b934ca9d250a75ceb0c`. The HTTP request did not reach the app. [R22-2][q5-r22-2] · [Login route probe][q5-probe]

```text
curl: (56) CONNECT tunnel failed, response 403
http_code=000 connect_code=403
curl_exit=56
```

##### One-pass recipient verification

1. David publishes the corrected championlife environment allowlist on the R22-2 record. Run the exact anonymous login HEAD once and record upstream HTTP. The hosted owner identifies the approved deploy ID and URL that serve main at `b77be3c225f3abd687abb73a84e48e574ee6f977`, and confirms its login return origin. Use the immutable PR #181 host for the transport probe. [R22-2][q5-r22-2] · [Probe][q5-probe]
2. The owners listed above complete their grant checks, using the canonical login identifiers and scope approvals in the private access record. The Huntsville lead grant uses SowGo campaign `338d0b6c-596e-43ea-9878-5b9baeb8aa24`, `outreach_coordinator`, and the five campaign keys listed under Bessemer. Read the approved effective period, one confirmed subject, one effective campaign attachment and its attributable access audit. [R20-5][q5-r20-5] · [Campaign assignment contract][q5-assignment]
3. Each holder signs in to the approved exact-main deployment and opens `/staff-outreach-registration.html` and their approved Outreach management workspace. Record the Auth return, deploy ID, picker options and claim-appropriate controls in the private access record. For the Huntsville lead, capture Huntsville registration and check-in totals and verified denial for Minden campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`. For each of the other three, use the approved tenant and campaign set and capture a denied campaign outside that set with no rows or totals disclosed. R22-2 retains its separate exact-main dashboard smoke check. [Staff workspace][q5-staff-ui]

#### Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

**PROVEN** for role shape. Production returned `canonical_huntsville_campaigns=1, verified_huntsville_shape_count=2`. The reviewed Huntsville configuration prescribes `outreach_coordinator` and the campaign-only keys `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`. Apply that shape to the canonical SowGo Bessemer campaign `bessemer_al_2026` for its reviewed effective period. Use the audited city-assignment flow with one verified subject, one campaign and an attributable approval. [Campaign assignment contract][q5-assignment] · [R21-5][q5-r21-5]

**NOT PROVEN** for attachment and grant. Production read back `canonical_bessemer_campaigns=0, legacy_source_bridge_exists=false`. Outreach engineering owns releasing and accepting the missing source-preserving campaign mapping. After its acceptance and receipt of the Auth email, the authorized SowGo operator resolves the verified subject, applies the prepared single-campaign role and reads its effective assignment and audit. The holder verifies Bessemer controls in their own session and Huntsville and Minden denials with no rows or totals disclosed. [Bessemer mapping and preservation proof][q5-bessemer]

#### Minden host grant

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

**PROVEN** for the two prepared role shapes and campaign attachment. Each expires at the event end, December 19, 2026 at 2 p.m. CST (`2026-12-19T20:00:00Z`), and omits `registration.export`. R22-4 read the exact live campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, `minden_la_2026`, slug `minden-2026`, under SowGo tenant `d8c16880-d116-40d2-b851-522a0e510726` and linked host organization `e34d3d76-fdca-48fb-947a-962f133d9567`. Its read returned `total_assignments=0, active_effective_assignments=0, active_assignment_shapes=[]`. **DAVID-STEP-ONLY** for the account email and selection of one scope. The Minden host account remains unprovisioned pending both. [R22-4][q5-r22-4] · [R21-5][q5-r21-5] · [Campaign assignment contract][q5-assignment]

1. Record the supplied email and scope decision in the private access record. Re-read the SowGo campaign, linked host and event cutoff. Production Auth Admin resolves one verified subject or uses approved no-email creation and verifies ownership privately.
2. The authorized SowGo approver documents their effective campaign `manage`, organization `staff.manage` and approval in the private access record.
3. Pin SowGo at `e778cf0a999be530a1648a45c8cb8217e719fdb7` and use the reviewed replay correction in the isolated operator copy. Populate `approvedActorId` and exactly one assignment's `userId`, `role`, `capabilities`, `expiresAt` and `reason` in the private manifest. Generate with `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>`. The authorized operator reviews the tenant, campaign, subject, exact role, keys and expiry, then applies the reviewed transaction. Outreach engineering owns adoption of the replay correction in the operator copy. Its archived cause was `42702 column reference "capabilities" is ambiguous` on identical replay. R20-5 verified repetition with synthetic identities on a disposable local database. [Generator][q5-generator] · [Replay correction][q5-replay] · [R20-5][q5-r20-5]
4. Read back a single effective Minden assignment and attributable `registration.access_changed` event. Verify the exact selected keys and expiry and zero added tenant-wide or other campaign grants. The holder uses their own approved hosted session to verify the Minden picker, the selected role's rendered controls and Huntsville denial with no rows or totals. [Campaign assignment contract][q5-assignment] · [Staff workspace][q5-staff-ui]

#### Repository visibility

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [GitHub repository metadata][q5-github]

R19-5 originally issued this line. R20-5 and R21-5 carried it. Fresh GitHub metadata for repository ID `1323316717` again returned `visibility=public`. [R19-5][q5-r19-5] · [R20-5][q5-r20-5] · [R21-5][q5-r21-5]

#### Local preflight

The three existing suites ran at the starting main on Node 22.23.5. The fixtures used local database and DOM execution.

```text
$ node tools/backend-tests/outreach-staff-session.dom.mjs
94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).
exit=0

$ node tools/backend-tests/outreach-registration.test.mjs
PASS campaign A cannot access B 2
PASS view does not imply export
95 Phase C database/security checks passed
exit=0

$ node tools/backend-tests/outreach-registration.dom.mjs
PASS 403 clears protected content
PASS session expiry clears household
94 Phase C DOM checks passed
exit=0
```

[q5-r19-5]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md
[q5-r20-5]: https://github.com/eaglevisiondigital/championlife/blob/ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d/docs/acceptance/round-20/r20-5-named-access.md
[q5-r21-5]: https://github.com/eaglevisiondigital/championlife/blob/4a0e2acbbb4f7d44d6e2b10c41b6e1b0e87f39b2/docs/acceptance/round-21/r21-5-named-access.md
[q5-r22-1]: https://github.com/eaglevisiondigital/championlife/tree/codex/r22-1-round21-establishment
[q5-r22-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r22-2-hosted-acceptance
[q5-r22-4]: https://github.com/eaglevisiondigital/championlife/tree/codex/r22-4-minden-closeout
[q5-staff-editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20260928172557_people_staff_v1.sql#L319
[q5-login]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/outreach-login.html#L169
[q5-staff-ui]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/assets/js/outreach-registration-staff.js
[q5-auth-admin]: https://supabase.com/docs/reference/javascript/auth-admin-createuser
[q5-probe]: https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/outreach-login.html?next=%2Fstaff-outreach-registration.html
[q5-assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[q5-bessemer]: https://github.com/eaglevisiondigital/championlife/blob/7e408d78b88d983d3558aa5ade8f5787de5e4009/docs/BESSEMER-PRODUCTION-RELEASE-CANDIDATE.md#bessemer-mapping-and-preservation-proof
[q5-generator]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/manage.mjs
[q5-replay]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch
[q5-github]: https://api.github.com/repos/eaglevisiondigital/championlife

### R22-6 · Round 22 closeout and consolidation

#### Leadership export finding

GitHub main uses giving report asset `c27c640a9098bc2053f0066731052f1868fec5c0`. Round 18's disconnected canonical fixture diagnosed summary exports that selected extra field headings from returned rows and used the report query to select the export. The reviewed correction at `5a5ce77aff2c7302c44559ff85d761579a549682` pins the leadership view to summary and projects aggregate fund amounts and period metadata. Fresh Git readback resolves the corrected asset to `69ff4f049ba04140ae0e36fe2218871d8292ef80`. **Diagnosed-and-fixed on the reviewed branch.** The preview owner still owns binding the correction to a ready isolated deploy and the fixture owner owns the approved reports-only fixture. [Round 18 diagnosis and correction][q6-r18] · [Correction commit][q6-roddy-fix] · [Main][q6-main]

#### Round 21 opening evidence

The public R21-6 source resolves to `a7bfb0dd025df70a39efd2c5cf3123d9db8fbe46`. The original owner final is a named record gap. R22-1 received a forbidden response on the owner route. The published branch provides both statements, the archive states and both authenticated procedures. [R21-6][q6-r21-6] · [R22-1][q6-r22-1]

> **Partner final hosted acceptance statement.** PP08–PP18 each remain **NOT PROVEN** on the approved hosted source. Historical PP08 and PP15 hosted baselines retain their original source provenance. Each closing item below is diagnosed-and-owned, pending the common Publish and isolated app, backend and fixture binding.

> **Roddy final hosted closeout.** Dashboard rendering, giving by fund, period comparisons, fund totals, summary export and all five authorization decisions each remain **NOT PROVEN** on an eligible hosted build. The archived correction recorded 129 local database/security and 292 DOM/accessibility checks. The canonical fixture is $205 total, Main $140, Youth $30, Kids $20 and Outreach $15.

> retained: CRC=ok entry_count=18 unique=true ordered=true payload_hashes=17 isolation_headers=ok
> current main: CRC=ok entry_count=18 unique=true ordered=true payload_hashes=17 isolation_headers=ok
> matched=17 changed=1 missing=0 added=0 exact_main_git_blobs=13

R21-6 recorded the full retained and rebuilt SHA-256 values in its file inventory and re-staged a four-step production-hold readback and a six-step authenticated draft upload. The published source carries the original statement texts, the local Partner output of 17 pass / 0 fail / 0 skipped, the two aggregate canonical replay receipts, and the authenticated procedures. [Original text and archive evidence][q6-r21-6]

#### Hosted execution boundary

R22-2 read the live environment at `2026-12-01T03:04:25Z` with `observations_current:true`, `mode:"restricted"`, `state:"enforced"`, `allowed_hosts:[]`. Its immutable PR #181 control returned `curl: (56) CONNECT tunnel failed, response 403` and `HTTP 000`. **BRANCH STILL EMPTY.** At `2026-12-01T03:10:40Z`, the effective policy was still enforced revision 1 with `allowed_hosts=[]`. The one-pass packs below use David item (f) and both lines' separately verified bindings. [Exact environment evidence][q6-r22-2]

The clean exact-main branch build returned `{"files":511,"context":"branch-deploy","backend":"blocked"}`. Its output omitted both the Partner preview route and the leadership route. Netlify project-name search `partner-platform` returned `[]`. The fresh read of the historical leadership deploy `6ad1c90586423e355100bf83` returned `state=ready`, `context=branch-deploy`, `published_at=null`, source `764da6988eff29ffcb56564e0ba890c431b2932f`. The known build uses a different fixture and source. Local preflight stopped at app and isolated backend binding. The shared first permitted live control stopped at proxy CONNECT. [Builder][q6-builder-main] · [Target configuration][q6-targets] · [Provider deploy][q6-roddy-deploy]

#### Partner final hosted acceptance statement

Every PP08–PP18 case in the [verdict table](#round-22-verdict-table) is **NOT PROVEN hosted**. The exact GitHub source remains `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` on `dev/partner-platform-20261129`. Fresh disconnected PGlite, Chromium and DOM preflight on the pinned Git archive and HLS.js 1.6.13 returned `tests 17 / pass 17 / fail 0 / skipped 0`. Historical hosted PP08 and PP15 baseline receipts retain their source attribution. The previously diagnosed connector error `NotFoundException: Project not found` / `INVALID_ARGUMENT` is scoped to the prior connector identity. The Supabase organization owner owns confirming the eligible isolated project and migration `20261129160458`. [Pinned cases][q6-partner-cases] · [Prior diagnosis and baseline receipts][q6-r18]

1. Partner preview owner binds a ready immutable deploy and `/tools/partner-platform-preview/?tenant=<fixture-slug>` to the exact GitHub source. Supabase organization owner supplies the isolated project and applied migration receipt. After effective publication of the required hosts, record app and backend health upstream status. **Dry run ended at this step.** No eligible source-bound app/backend pair was returned and the shared immutable control ended at CONNECT 403.
2. Fixture owner supplies two approved synthetic tenants with designations for members and partners, each area's local tags, same-name foreign tags, tagged, untagged, dual-linked and staff sessions, private bucket `partner-platform-preview-private`, synthetic PDF/MP4/HLS digests and disposable course and event objects. Use the approved private route for session inputs. Record pre-run counts and permitted restoration.
3. Acceptance engineer runs PP08–PP18 in the table's order. For the members and partners areas independently, preserve tagged A-to-A and B-to-B successes, untagged controls, and foreign A-to-B and B-to-A denials under distinct same-name tags. Record timestamp, immutable deploy ID, source, statuses and sanitized counts or digests. Fixture owner restores reversible synthetic state and verifies restoration. [Pinned cases][q6-partner-cases]

#### Roddy final hosted closeout

All five approval scope items and all five restricted RPC decisions in the [verdict table](#round-22-verdict-table) are **NOT PROVEN hosted**. The canonical fixture is $205 total with Main $140, Youth $30, Kids $20 and Outreach $15. The Round 21 corrected-source JSDOM receipt reads `PASS ordinary route scoped dashboard, canonical four-fund totals, period comparison, and eight-column summary CSV reconciled gross=20500 net=20500` and `PASS alternate query scoped dashboard, canonical four-fund totals, period comparison, and eight-column summary CSV reconciled gross=20500 net=20500`. Fresh JSDOM on the same corrected source returned `PASS ordinary route: dashboard, four fund rows, comparison, total, eight-column CSV gross=20500 net=20500` and the same result for the alternate query, exit 0. The Round 18 disconnected 129 database/security and 292 DOM/accessibility checks stand for that source. [R21-6][q6-r21-6] · [R18 correction and fixture receipts][q6-r18]

1. Platform preview owner binds a ready immutable deploy ID/URL sourced at `5a5ce77aff2c7302c44559ff85d761579a549682`, corrected reporting blob `69ff4f049ba04140ae0e36fe2218871d8292ef80`, route `/staff-giving-pastor.html` and approved isolated backend. With effective allowed hosts, record dashboard and backend health upstream statuses. **Dry run ended at this step.** The isolated build omitted the route, the available historic deploy is ineligible, and the shared immutable control ended at CONNECT 403.
2. Fixture owner attaches the approved synthetic reports-only session, disposable organization, canonical ledger, period and matching prior baseline. Acceptance engineer captures the render, four fund rows, their 20,500-cent total, comparing periods, difference and percent.
3. Verify that normal and alternate report query paths yield a summary export with Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units) and Net (Minor Units). Record four fund totals and both column sums of 20,500 cents.
4. Run the five approved denial checks with the same scoped synthetic session and a disposable fixture. Historical disconnected receipts are donor detail and refund detail `42501 Donor finance permission required`, refund mutation and merchant configuration `42501 Finance access denied`, and staff administration `42501 Access denied`. Capture those five responses and verify the authorized test state is preserved. [Pinned denial receipts][q6-roddy-local]

#### Netlify package and production state

Recovered the [retained ZIP][q6-archive] at Git object `76f2361beed36d9629fabd8a5313cd0859802ad2` and [original ZIP][q6-original] at `fd3261102dfd75b5c72e565b5765de9fc2e2185f`. Rebuilding with the pinned builder at the retained source `c50b2eafa66a0de36b643efdb0c263828c6d60e1` reproduced both ZIPs byte for byte. Rebuilt independently with exact GitHub main `b77be3c225f3abd687abb73a84e48e574ee6f977`. [Pinned deterministic builder][q6-builder]

| Archive | Bytes | Full SHA-256 |
| --- | ---: | --- |
| Original, retained and original-source rebuild | 1,637,959 | `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601` |
| Exact-main rebuild | 1,637,959 | `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60` |

| Archive entry | Retained versus exact-main rebuild |
| --- | --- |
| `_headers` | Matched |
| `assets/css/styles-base-20260915.css` | Matched |
| `assets/css/styles.css` | Matched |
| `assets/images/bessemer-qr.svg` | Matched |
| `assets/images/footer-raise-reign-reach.png` | Matched |
| `assets/images/king-kind-cover.svg` | Matched |
| `assets/images/lockliel-powered-logo.webp` | Matched |
| `assets/images/logo-gold.png` | Matched |
| `assets/images/sowgo-go-qr.svg` | Matched |
| `assets/js/champion-life-auth.js` | Matched |
| `assets/js/site.js` | Matched |
| `assets/js/supabase-config.js` | Matched |
| `bessemer/index.html` | Matched |
| `huntsville/es/index.html` | Matched |
| `huntsville/index.html` | Matched |
| `index.html` | Matched |
| `robots.txt` | Matched |
| `source-manifest.json` | Changed |

The audit returned `CRC=ok per_payload_hashes=17 unique=18 matched=17 changed=1 missing=0 added=0 exact_main_git_blobs=13`. The six image filenames are listed. Both packages have `connect-src 'none'`, `form-action 'none'`, null client backend configuration and indexing denial. The sole change within the manifest is `source`, from `c50b2eafa66a0de36b643efdb0c263828c6d60e1` to `b77be3c225f3abd687abb73a84e48e574ee6f977`. The [committed exact-main manifest](https://github.com/eaglevisiondigital/championlife/blob/14d15e2699be581dabe5292c3b0f29e1c7c13366/docs/acceptance/round-22/r22-6-netlify-source-manifest.json) records the verified source. David item (c) uses the retained, provenance-pinned ZIP. [Retained archive][q6-archive] · [Current main][q6-main]

| Site | Fresh project and site-scoped deployment evidence |
| --- | --- |
| Champion Life | `current`, `ready`, `6b0c4de11dd24fb07cc5c9ef`, production `main`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked:null`, `skipped:null`. [Netlify][q6-championlife] |
| SowGo | `current`, `ready`, `6b0c4e1365298161d49aa47d`, production `main`, source `e778cf0a999be530a1648a45c8cb8217e719fdb7`. [Netlify][q6-sowgo] |
| Isolated acceptance | `currentDeploy:{}` and first read alias `6b0e39787296a3cf00a20ee9`. Exact site-scoped deploy lookup returned `Failed to fetch API: 404` / `INVALID_ARGUMENT`. David's authenticated Ready receipt remains pending. [Netlify][q6-isolated] |

The authenticated effective production-only build control is outside the connector's project read fields. The production record's null lock and skip fields leave that specific readback open with the site owner, as in David item (b).

#### Round 22 verdict table

Published or prepared evidence and its corresponding hosted receipt are separate obligations. Each inherited unresolved ID appears in the table with its current disposition. David-step-only positions are outside the engineer tally.

| ID | Round 22 evidence obligation | Verdict | Round 21 open ID | Round 22 evidence or named closing action |
| --- | --- | --- | --- | --- |
| R22-1.01 | GitHub main, integration, PRs #178–181 and six Round 21 heads | PROVEN | — | Fresh GitHub main, integration and PR heads plus all six Round 21 refs resolved. Exact same-repo branch PR queries returned no issues. [R22-1][q6-r22-1] |
| R22-1.02 | R21-2 branch contents, #178 head identity and timeline | PROVEN | — | Fresh GitHub showed PR #178 four-file head `94f0ec3` with parent `168ea7a`, cleanup diff `2 files changed, 1 insertion(+), 127 deletions(-)`; R21-2 Git branch contains its evidence document. [R22-1][q6-r22-1] |
| R22-1.03 | PR #181 immutable preview and historic candidate checks | PROVEN | — | Scoped Netlify immutable deploy `6b0d6b934ca9d250a75ceb0c` is `ready`, review 181, source `a5b87829`. Archived candidate checks stand for that source. [R22-1][q6-r22-1] |
| R22-1.04 | Round 21 verbatim published handoff outcomes | PROVEN | — | All published R21-2 through R21-6 outcomes were carried from the exact Git objects, with sensitive recipient labels kept private. [R22-1][q6-r22-1] |
| R22-1.05 | Round 21 verdicts, 48 inherited Round 20 dispositions and six David positions | PROVEN | — | Published table counted `34 PROVEN / 50 NOT PROVEN / 6 DAVID-STEP-ONLY`; all 48 Round 20 rows were mapped, with one added fresh replay gate and six owner positions. [R22-1][q6-r22-1] |
| R22-1.06 | Original Round 21 owner final, exact finish and composer observation | NOT PROVEN | R21-1.06 | Named record gap. R22-1 received `HTTP/2 403` and `Domain forbidden` for the original Round 21 task. Its owner or authorized history reader supplies the private final, supporting acceptance and finish evidence. Composer state was unobservable at the same boundary. [R22-1][q6-r22-1] |
| R22-1.07 | Round 18 numeric David ID crosswalk | NOT PROVEN | R21-1.07 | Named record gap. DT or the original task owner supplies the indexed Round 18 verdict table or original transcript with the six exact ID-to-position links. [R22-1][q6-r22-1] |
| R22-1.08 | Exact current-main green check receipt | NOT PROVEN | R21-1.08 | Named record gap. GitHub exact current-main queries gave `statuses:[]` and `workflow_runs:[]`. CI owner supplies an exact-head green receipt, distinct from archived PR #181 candidate checks. [R22-1][q6-r22-1] |
| R22-2.01 | Fresh allowlist branch determination | PROVEN | — | Fresh and closing environment reads were restricted, enforced and `allowed_hosts=[]`. Managed GET ended at CONNECT 403 / HTTP 000. Both independently support BRANCH STILL EMPTY. [R22-2][q6-r22-2] |
| R22-2.02 | Historical source-bound PR #181 hosted dashboard and reciprocal fixture scope | PROVEN | — | Archived job `142202455640` reads `HTTP 200`, live hosted frontend and reciprocal synthetic fixture controls on immutable deploy `6b0d6b934ca9d250a75ceb0c` at source `a5b87829`. [R22-2][q6-r22-2] |
| R22-2.03 | Exact-main ordered replay and boundary preflight | PROVEN | — | Two syntax checks, isolated Chromium startup and 94 local registration DOM checks exited 0. Replay arrived at the provider binding and live proxy steps. [R22-2][q6-r22-2] |
| R22-2.04 | Post-merge main signed-out gate and dashboard rendering | NOT PROVEN | R21-2.04 | Diagnosed-and-owned. David Publishes item (f), preview owner binds the isolated host to exact main, and acceptance engineer records the live signed-out gate and dashboard renders. [R22-2][q6-r22-2] |
| R22-2.05 | Post-merge main reciprocal isolation, cross-city control and separate check-in | NOT PROVEN | R21-2.05 | Diagnosed-and-owned. The preview and fixture owners bind exact main and approved scopes. After item (f), acceptance engineer records both denials, cross-city positive and separate check-in. [R22-2][q6-r22-2] |
| R22-2.06 | Exact-main Outreach staff recipient dashboard | NOT PROVEN | R21-2.06 | Diagnosed-and-owned. Access administrator recovers canonical subject and approved access. Preview owner and David clear deploy binding and enforcement. Authorized holder records the allowed dashboard and an unassigned-city denial. [R22-2][q6-r22-2] · [R22-5][q6-r22-5] |
| R22-2.07 | Exact-main Minden recipient dashboard | NOT PROVEN | R21-2.07 | Diagnosed-and-owned. R22-4 closes public proofs and R22-5 closes the scoped grant after item (e). Preview owner binds main and David Publishes. The authorized holder records the Minden render and foreign-campaign denial. [R22-2][q6-r22-2] |
| R22-2.08 | Hosted backlog ownership sweep | PROVEN | — | The backlog crosswalk maps received Round 21 open rows. R22-5 owns a single Huntsville lead sign-in and scope receipt for both handoffs. [R22-2][q6-r22-2] · [R22-5][q6-r22-5] |
| R22-2.09 | Round 19 raw host probe and ordered pack | NOT PROVEN | R21-2.09 | Named record gap. Original R19-2 task owner supplies the underlying raw probes and replay pack from the private transcript or attachments. [R22-2][q6-r22-2] |
| R22-2.10 | Historical approval-to-enforcement audit | NOT PROVEN | R21-2.10 | Named record gap. Cloud operator and original owner retrieve historical confirmation, policy-application and enforcement receipts from provider audit and prior tasks. [R22-2][q6-r22-2] |
| R22-3.01 | PR head and exact Path A scope candidate | PROVEN | — | Fresh GitHub PR metadata confirms open four-file head `94f0ec3`. Path A exact candidate `a006d81b6843c9b9d677b463683350b768858fc1` resolves with the three registration pages. [R22-3][q6-r22-3] |
| R22-3.02 | Exact Path B scope candidate and test | PROVEN | — | Path B exact candidate `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` resolves with the three registration pages and safety test. [R22-3][q6-r22-3] |
| R22-3.03 | Protected Bessemer diagnosis and Huntsville pin evidence | PROVEN | — | Diagnosed-and-owned. Main matches 449/449. Both candidates match 447/449. The two changed English pages are Bessemer and Huntsville. Their reviewed bytes differ from base source pins. A also retains the old Bessemer whole-file assertion. Integration/CI owner reconciles reviewed pins and that assertion. [R22-3][q6-r22-3] |
| R22-3.04 | Path A protected inventory | NOT PROVEN | R21-3.04 | Diagnosed-and-owned. Repository integration/CI owner reconciles the two reviewed English page pins and the legacy same-file assertion on A. [R22-3][q6-r22-3] |
| R22-3.05 | Path B protected inventory | NOT PROVEN | R21-3.05 | Diagnosed-and-owned. Repository integration/CI owner reconciles the two reviewed English page pins on B. [R22-3][q6-r22-3] |
| R22-3.06 | Path A exact-tree CI | NOT PROVEN | R21-3.06 | Diagnosed-and-owned. Archived exact-tree jobs `142204883005` and `142204883020` failed. Repository integration/CI owner reconciles the guards and obtains green exact-three-file CI. [R22-3][q6-r22-3] |
| R22-3.07 | Path B exact-tree CI | NOT PROVEN | R21-3.07 | Diagnosed-and-owned. Archived exact-tree jobs `142204882552` and `142204883057` failed. Repository integration/CI owner reconciles the guards and obtains green exact-four-file CI. [R22-3][q6-r22-3] |
| R22-3.08 | Archived Path A frontend proof and fresh replay preflight | PROVEN | — | The archived immutable form acceptance and exact page blob match stand for the three pages, with job `141367651942` at deploy `6b0c22ecd8ca064a7ef8eff5`. [R22-3][q6-r22-3] |
| R22-3.09 | Archived Path B frontend proof and publication parity | PROVEN | — | The archived immutable browser evidence stands for the same three blobs and the archived A/B build comparison produced 511 identical public files. [R22-3][q6-r22-3] |
| R22-3.10 | Fresh hosted replay on the scoped pages | NOT PROVEN | R21-3.10 | Diagnosed-and-owned. CONNECT 403 blocks fresh source-bound browser replay. David Publishes and acceptance engineer captures the registration form replay on the verified immutable host. [R22-3][q6-r22-3] |
| R22-3.11 | A/B squash marker simulation | PROVEN | — | Reviewed exact A/B squash trees and `[skip netlify]` simulation stand. Effective provider hold receipt is separately open in item (b). [R22-3][q6-r22-3] |
| R22-3.12 | Path A merge readiness | NOT PROVEN | R21-3.12 | Diagnosed-and-owned. Integration/CI owner closes both pins, the legacy whole-page assertion and green three-file CI. David supplies A and authenticated hold evidence. [R22-3][q6-r22-3] |
| R22-3.13 | Path B merge readiness | NOT PROVEN | R21-3.13 | Diagnosed-and-owned. Integration/CI owner closes both pins and green four-file CI. David supplies B and authenticated hold evidence. [R22-3][q6-r22-3] |
| R22-3.14 | Reissued decision and verified merge status | PROVEN | — | Exact A/B words re-issued. GitHub PR remains `state=open, merged=false` at `94f0ec3`. The task and reviewed discussion supplied no scope word. [R22-3][q6-r22-3] |
| R22-4.01 | Evergreen attendee, event and volunteer routing | PROVEN | — | Re-read hosted job `141611227629`, archived `302` and `200` route renders, and matching current ready production deploys. [R22-4][q6-r22-4] |
| R22-4.02 | Open intake, consent, Minden host and waiver v1 | PROVEN | — | Fresh read confirmed `registration_open`, `effectively_open=true` and attendee/volunteer enabled. Hosted release shows approved consent and waiver `2402b492`. [R22-4][q6-r22-4] |
| R22-4.03 | Hosted Self guidance with covered minor | PROVEN | — | Re-read hosted job `142203494343`. Self with a covered minor shows the Parent/Legal guardian warning, retained fields, focus on relationship and zero submits. [R22-4][q6-r22-4] |
| R22-4.04 | Genuine signed-out attendee receipt and Minden isolation | NOT PROVEN | R21-4.04 | Diagnosed-and-owned. Seven origin probes ended at CONNECT 403. David Publishes and Minden engineer records an anonymous accepted receipt and Minden-only readback by December 18 CST. [R22-4][q6-r22-4] |
| R22-4.05 | Parent signature and two covered attendees | NOT PROVEN | R21-4.05 | Diagnosed-and-owned. At the same proxy boundary, David Publishes and Minden engineer records Parent signature and two Minden-only linked attendees by December 18 CST. [R22-4][q6-r22-4] |
| R22-4.06 | Original reported error and any Parent retry | NOT PROVEN | R21-4.06 | Named record gap. Original session owner or David supplies the safe error capture and any Parent retry result from the private session by December 18 CST if available. [R22-4][q6-r22-4] |
| R22-4.07 | Historical intermittent registration-closed cause | NOT PROVEN | R21-4.07 | Named record gap. Original session owner recovers historic origin and config status, safe response and revision. Minden engineer captures these fields if the symptom recurs by December 18 CST. [R22-4][q6-r22-4] |
| R22-4.08 | Genuine volunteer receipt, isolation and delivery | NOT PROVEN | R21-4.08 | Diagnosed-and-owned. After effective Publish and project email operator supplies a controlled inbox, Minden engineer records acceptance, SQL, provider state and actual delivery by December 18 CST. [R22-4][q6-r22-4] |
| R22-4.09 | Host attachment and assignment readback | PROVEN | — | Fresh filtered read on `d26b8337`: zero total and active assignments, `active_assignment_shapes=[]`, with tenant, host and event cutoff confirmed. [R22-4][q6-r22-4] |
| R22-4.10 | Local intake preflight and December 19 cutoff package | PROVEN | — | Registration 94/29, volunteer 29/17/16 and routing 129, all local exit 0. Ordered hosted pack and December 18 CST clearing cutoff stand for the December 19 event. [R22-4][q6-r22-4] |
| R22-5.01 | Four account and scoped permission readbacks | PROVEN | — | Fresh aggregate Auth confirmation and historical sign-in counts were `0/1/1/0` in the established four-role order. PostgreSQL admin read has `authenticated_actor=false`. Exact login HEAD produced `http_code=000 connect_code=403`, exit 56. [R22-5][q6-r22-5] |
| R22-5.02 | Confirmed Outreach staff member's approved grant and real session | NOT PROVEN | R21-5.02 | Named record gap. Confirmed Outreach staff has zero attributable current Auth and grant evidence. Access administrator recovers canonical subject and approved scope from private access records; holder verifies after binding and effective access. [R22-5][q6-r22-5] |
| R22-5.03 | Huntsville lead grant and real session | NOT PROVEN | R21-5.03 | Diagnosed-and-owned. Confirmed historical Auth, zero effective directory/grant/assignment/audit. Authorized SowGo operator applies reviewed grant and audit; holder records authorized Huntsville and Minden denial in the single R22-5 real sign-in. [R22-5][q6-r22-5] |
| R22-5.04 | Existing manager approved scope, audit and real session | NOT PROVEN | R21-5.04 | Diagnosed-and-owned. Existing manager shows two organization roles, seven dated permissions plus manage in each, one Huntsville internal-team assignment and zero reviewed links/audits. Access administrator reconciles evidence, holder supplies real scoped session. [R22-5][q6-r22-5] |
| R22-5.05 | Requested manager grant and real session | NOT PROVEN | R21-5.05 | Diagnosed-and-owned. Requested manager zero attributable Auth/grant. Auth Admin confirms canonical ownership, staff operator applies reviewed link and permission, and holder records the approved controls. [R22-5][q6-r22-5] |
| R22-5.06 | Bessemer city-lead shape | PROVEN | — | Two active verified Huntsville coordinator grant shapes supply the roles-only Bessemer pattern. [R22-5][q6-r22-5] |
| R22-5.07 | Bessemer canonical target, grant and receipt | NOT PROVEN | R21-5.07 | Diagnosed-and-owned. Provider read gave `canonical_bessemer_campaigns=0` and `legacy_source_bridge_exists=false`. Outreach engineering releases the compatible mapping and authorized operator applies the prepared grant after input (d). [R22-5][q6-r22-5] |
| R22-5.08 | Both Minden host grant shapes and operator package | PROVEN | — | R22-4 confirmed zero Minden assignments and the event cutoff. Both campaign-only grant options and the authorized replay are staged, pending item (e). [R22-4][q6-r22-4] · [R22-5][q6-r22-5] |
| R22-5.09 | Hosted adoption of Minden operator replay correction | NOT PROVEN | R21-5.09 | Diagnosed-and-owned. Outreach engineering adopts the pinned replay fix on the authorized operator copy. Operator records the scoped grant and audit after item (e). [R22-5][q6-r22-5] |
| R22-5.10 | Repository visibility statement | PROVEN | — | R19-5 issued the standing one-liner. “GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.” GitHub freshly showed `visibility=public`. [R22-5][q6-r22-5] |
| R22-5.11 | Local access preflight | PROVEN | — | Local results exit 0: 94 Outreach staff-session, 95 Phase C database/security and 94 Phase C DOM, all synthetic. [R22-5][q6-r22-5] |
| R22-6.01 | Partner pinned source, local readiness and boundary pack | PROVEN | — | Pinned GitHub source `1d23f7e1`, disconnected `17 pass / 0 fail / 0 skipped`, project inventory `[]` and exact-main route omission establish local readiness and the replay boundary. [Partner run](#partner-final-hosted-acceptance-statement) |
| R22-6.02 | Partner app, approved backend and fixture binding | NOT PROVEN | R21-6.02 | Diagnosed-and-owned. Partner preview owner binds a ready exact-source isolated app, Supabase organization owner confirms current eligible project and migration, and fixture owner supplies approved synthetic controls. [Partner run](#partner-final-hosted-acceptance-statement) |
| R22-6.03 | PP08 private storage | NOT PROVEN | R21-6.03 | Diagnosed-and-owned. Preview operator and acceptance engineer record anonymous access denial and authorized PDF/MP4 controls matching the fixture digests. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.04 | PP09 designated areas | NOT PROVEN | R21-6.04 | Diagnosed-and-owned. Acceptance engineer records tagged A opening its own members and partners areas and published rows, then repeats for tagged B. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.05 | PP10 required tags | NOT PROVEN | R21-6.05 | Diagnosed-and-owned. Acceptance engineer records each untagged linked fixture's denial and its local-tag positive controls on both designated areas. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.06 | PP11 reciprocal isolation | NOT PROVEN | R21-6.06 | Diagnosed-and-owned. Acceptance engineer records A-to-A and B-to-B allow, and A-to-B and B-to-A deny for members and partners with the same-name distinct tags. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.07 | PP12 staff versus participant | NOT PROVEN | R21-6.07 | Diagnosed-and-owned. Acceptance engineer records staff management draft access, untagged staff participant denial and tagged participant control. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.08 | PP13 scoped content | NOT PROVEN | R21-6.08 | Diagnosed-and-owned. Preview operator and acceptance engineer record authorized file digest matches and untagged and foreign-tenant denials for those fixture objects. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.09 | PP14 tag removal | NOT PROVEN | R21-6.09 | Diagnosed-and-owned. Fixture owner and acceptance engineer record same-session access before removal, denial on the next protected request, signed-URL behavior for the measured lifetime, and restored allowed state. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.10 | PP15 linked identity revocation | NOT PROVEN | R21-6.10 | Diagnosed-and-owned. Fixture owner and acceptance engineer record same-session revocation, synthetic authorization denial and positive restoration control. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.11 | PP16 publishing | NOT PROVEN | R21-6.11 | Diagnosed-and-owned. Fixture owner and acceptance engineer record draft visibility, publication, scoped course and media controls in both tenants, then restoration. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.12 | PP17 event registration | NOT PROVEN | R21-6.12 | Diagnosed-and-owned. Preview operator and acceptance engineer record two synthetic attempts, one stable relationship and unchanged synthetic Auth count. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.13 | PP18 areas and workflows | NOT PROVEN | R21-6.13 | Diagnosed-and-owned. Preview operator and acceptance engineer record both tenant designations and tag rules, disabled financial workflows and unchanged workflow counts. [Partner run and boundary](#partner-final-hosted-acceptance-statement) |
| R22-6.14 | Partner final hosted acceptance statement issued | PROVEN | — | One statement records all eleven hosted cases with case-specific closure. [Partner final](#partner-final-hosted-acceptance-statement) |
| R22-6.15 | Roddy reviewed export correction and canonical local replay | PROVEN | — | Reviewed correction blob `69ff4f04` stands. Both disconnected canonical routes show the 20,500-cent total and eight-column summary CSV. [Leadership fixture](#roddy-final-hosted-closeout) |
| R22-6.16 | Roddy app, approved backend and canonical fixture binding | NOT PROVEN | R21-6.16 | Diagnosed-and-owned. Preview owner binds ready corrected source and isolated backend, fixture owner supplies canonical reports-only session and baseline. The historical deploy and its fixture are ineligible. [Leadership run](#roddy-final-hosted-closeout) |
| R22-6.17 | Leadership dashboard rendering | NOT PROVEN | R21-6.17 | Diagnosed-and-owned. Platform preview owner binds corrected build and fixture. Acceptance engineer records scoped render. [Leadership run and boundary](#roddy-final-hosted-closeout) |
| R22-6.18 | Giving by fund | NOT PROVEN | R21-6.18 | Diagnosed-and-owned. Fixture owner binds the canonical ledger. Acceptance engineer records the four fund rows. [Leadership run and boundary](#roddy-final-hosted-closeout) |
| R22-6.19 | Period comparisons | NOT PROVEN | R21-6.19 | Diagnosed-and-owned. Fixture owner supplies the canonical baseline. Acceptance engineer records the period and comparison. [Leadership run and boundary](#roddy-final-hosted-closeout) |
| R22-6.20 | Fund totals | NOT PROVEN | R21-6.20 | Diagnosed-and-owned. Acceptance engineer reconciles the four fund amounts to 20,500 cents in the hosted session. [Leadership run and boundary](#roddy-final-hosted-closeout) |
| R22-6.21 | Summary export | NOT PROVEN | R21-6.21 | Diagnosed-and-owned. Acceptance engineer records the approved aggregate fields and reconciles both money columns to 20,500 cents. [Leadership run and boundary](#roddy-final-hosted-closeout) |
| R22-6.22 | Donor-detail protection | NOT PROVEN | R21-6.22 | Diagnosed-and-owned. Acceptance engineer records hosted `42501` and scope receipt. [Leadership run and boundary](#roddy-final-hosted-closeout) |
| R22-6.23 | Refund-detail protection | NOT PROVEN | R21-6.23 | Diagnosed-and-owned. Acceptance engineer records hosted `42501` and scope receipt. [Leadership run and boundary](#roddy-final-hosted-closeout) |
| R22-6.24 | Refund-mutation protection | NOT PROVEN | R21-6.24 | Diagnosed-and-owned. Acceptance engineer records hosted `42501` using the approved disposable fixture and unchanged state. [Leadership run and boundary](#roddy-final-hosted-closeout) |
| R22-6.25 | Merchant-configuration protection | NOT PROVEN | R21-6.25 | Diagnosed-and-owned. Acceptance engineer records hosted `42501` and scope receipt. [Leadership run and boundary](#roddy-final-hosted-closeout) |
| R22-6.26 | Staff-administration protection | NOT PROVEN | R21-6.26 | Diagnosed-and-owned. Acceptance engineer records hosted `42501` using the approved disposable fixture and unchanged state. [Leadership run and boundary](#roddy-final-hosted-closeout) |
| R22-6.27 | Roddy final hosted closeout statement issued | PROVEN | — | One statement records the five scope items and five denial receipts with a responsible owner for each remainder. [Leadership final](#roddy-final-hosted-closeout) |
| R22-6.28 | Netlify archive identity, file audit and exact-main source manifest | PROVEN | — | Full retained and exact-main ZIP hashes, all 18 CRC-valid entries, 17 matched, one manifest source-only change, 0 missing/added, and 13/13 main Git blobs. [Package record](#netlify-package-and-production-state) |
| R22-6.29 | Netlify provider reads and two prepared owner procedures | PROVEN | — | Both production deploys current/ready. Isolated site alias scoped read returned 404 and no uploaded Ready receipt. Four-step hold and six-step isolated draft owner procedures are staged. [Package record](#netlify-package-and-production-state) · [David list](#david-list) |
| R22-6.30 | Full current verdict, inherited crosswalk and owner action continuity | PROVEN | — | All 50 Round 21 open items map individually in this table and six owner steps keep their established positions. [Reconciliation](#round-21-reconciliation) · [David list](#david-list) |
| R22-6.31 | Final main, PR #178 and production readback | PROVEN | — | Exact main and PR #178 state were read back, current ready production IDs confirmed and exact-main checks shown with their named gap. [Final readback](#final-readback) |
| D(a) | PR #178 A/B scope reply | DAVID-STEP-ONLY | D(a) | [David list](#david-list) |
| D(b) | Authenticated production hold readback | DAVID-STEP-ONLY | D(b) | [David list](#david-list) |
| D(c) | Authenticated isolated Netlify draft upload and Ready receipt | DAVID-STEP-ONLY | D(c) | [David list](#david-list) |
| D(d) | Bessemer city lead login/Auth email | DAVID-STEP-ONLY | D(d) | [David list](#david-list) |
| D(e) | Minden host account email and `host_pastor` or `local_coordinator` scope | DAVID-STEP-ONLY | D(e) | [David list](#david-list) |
| D(f) | Publish the restricted custom allowlist | DAVID-STEP-ONLY | D(f) | [David list](#david-list) |

#### Round 21 reconciliation

R22-1 verified the published Round 21 result of 34 PROVEN, 50 NOT PROVEN and six David-step-only positions, together with its 48-row Round 20 crosswalk. The Round 20–21 arithmetic splits three obligations (+4), moves the build-hold row into its existing David position (−1), deduplicates two overlaps (−2), and adds the fresh scoped replay (R21-3.10, +1). The current table maps all 50 Round 21 open IDs exactly once to named owners or named records. Some archived source-bound proofs and preparation rows stand separately from the still-open hosted receipts. [R22-1][q6-r22-1] · [Round 21 and its inherited crosswalk][q6-r21-6]

#### David list

All six actions remain in the established Round 21 and Round 20 order. This round updates (a) with R22-3's verified readiness and (b) with the live production deploy readback, preserves the retained archive in (c) and the two access inputs in (d) and (e), and refreshes (f) with current effective-state evidence. The original Round 18 ID-to-position key for `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31` and `R18-38` remains a named record gap in the original task records with DT or the original task owner. [R22-1 reconciliation][q6-r22-1] · [Round 21 published list][q6-r21-6] · [Round 20 published list][q6-r20-6]

##### (a) PR #178 scope

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?

**PATH A.** The three registration pages record a relationship, keep account access separate, and retain resources. Archived immutable browser acceptance and the squash-marker simulation stand. Both protected English page pins, the legacy Bessemer whole-file assertion, green exact-tree CI, and the authenticated hold readback remain open. When these clear, the held squash puts the three pages on main for the normal release path. The Path B candidate stays available for review.

**PATH B.** The same pages plus the CI safety test keep an exact whole-file assertion with the reviewed registration edits. A later reviewed Bessemer source change may need an approved update to that assertion. Both paths produced identical published files in the local builds. Archived immutable browser acceptance and the squash-marker simulation stand. Both protected English page pins, green exact-tree CI, and the authenticated hold readback remain open. When these clear, the held squash puts the pages and test on main for the normal release path. The Path A candidate stays available for review.

The November 29, 05:39 CST merge and 09:23 CST hold authorizations stand. David's word is the only outstanding scope input. Once the named technical and hold gates clear, the held squash can run under those authorizations. The current task has no A/B reply, and the only GitHub discussion entry is a Netlify bot comment. PR #178 remains open and unmerged. [PR discussion][q6-pr178] · [R22-3][q6-r22-3]

Reply **A** for the three pages or **B** for the three pages and the test.

- **A · NOT PROVEN for merge readiness.** David's `A` and authenticated hold readback, and the repository integration and CI owner's reviewed reconciliation of both pins and the legacy assertion followed by green CI on the exact three-file scope, remain outstanding.
- **B · NOT PROVEN for merge readiness.** David's `B` and authenticated hold readback, and the repository integration and CI owner's reviewed reconciliation of both pins followed by green CI on the exact four-file scope, remain outstanding.

##### (b) Production-build hold readback

1. In authenticated `championlifechurch`, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, filter Deploys to Production and record current deployment ID, exact source commit and live status. Current connector shows `6b0c4de11dd24fb07cc5c9ef`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. [Production deploys][q6-production-deploys]
2. Open **Project configuration → Developer settings → Continuous deployment**. Record the production branch, Deploy Previews setting and current production-only build control in Build settings and Branches and deploy contexts. Record any missing field. [Production project settings][q6-production-config]
3. If the control is unavailable, filter Deploys to Production and Unsuccessful. Inspect exact main candidates `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. Record a matching deployment URL, site context, full SHA and the exact skipped-for-`[skip netlify]` reason, or the absence of applicable entries. [Round 18 procedure][q6-r18]
4. Return the settings or matching skip receipts with the live deployment line and whether the list shows a new production build. Report unreadable fields. [Production deploys][q6-production-deploys]

##### (c) Isolated Netlify draft upload

1. In David's authenticated session, download the retained ZIP with GitHub **Download raw file**. With Node.js 22.13.0 or later, use `npx --yes netlify-cli@27.20.1 status` and that CLI's `login` if needed. [Retained ZIP][q6-archive]
2. Verify the isolated site `champion-life-unified-outreach-acceptance`, site `d0881861-fcf6-4b7a-99ce-57802983f986`. [Isolated project][q6-isolated]
3. From the download directory, verify the full retained hash and unpack into a fresh directory.

   ```sh
   printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
     'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
   draft_dir="$(mktemp -d)" &&
   unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
   cd "$draft_dir"
   ```

4. From the unpacked directory, upload an explicit draft. The installed pinned CLI source registers the hidden `--draft` option and makes it conflict with `--prod` and `--prod-if-unlocked`. The deploy code sends the corresponding draft flag. R20 parsed CLI help and read the source without uploading. [Netlify CLI source][q6-cli]

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message "Round 22 registration acceptance retained c50b2eaf 4abee81f"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url` and `logs`. Confirm Ready and draft in Deploys and open the unique URL. If a receipt is missing, read the exact deploy error before retrying. [Isolated deploy list][q6-isolated]
6. Verify `/bessemer/`, `/huntsville/` and `/huntsville/es/` at desktop and mobile widths, both Huntsville language links, `X-Robots-Tag: noindex, nofollow` and CSP `connect-src 'none'`. If running the optional synthetic submission, confirm localized failure with zero Auth or registration requests. Record route evidence and the draft ID and retain draft status. [Prior upload package][q6-r18]

##### (d) Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

Supply it through the authorized private channel. The approved city-lead shape is prepared. Outreach engineering owns the compatible canonical campaign mapping. [R22-5][q6-r22-5]

##### (e) Minden host

David input needed: the Waller account email for Living Word Minden.

Supply it through the authorized private channel and choose one role.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

Both apply to SowGo campaign `d26b8337` only, omit export, and expire at the event end on December 19, 2026, 2 p.m. CST. Fresh production assignment counts are zero. [R22-4][q6-r22-4] · [R22-5][q6-r22-5]

##### (f) Managed environment allowlist Publish

**BRANCH STILL EMPTY.** R22-2's concluded evidence was restricted and enforced, `allowed_hosts=[]`, with the fresh immutable managed GET returning `curl: (56) CONNECT tunnel failed, response 403` and `HTTP 000`. The closing policy read at `2026-12-01T03:10:40Z` stayed restricted and enforced at revision 1, `observations_current=true`, `presets=["package_managers"]`, `allowed_hosts=[]`. [R22-2][q6-r22-2]

1. Open **Settings → Codex Cloud → Environments** and select **championlife**.
2. In restricted network settings, retain `package_managers` and set the custom allowlist to these exact hosts:
   - `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`
   - `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`
   - `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`
   - `sowgo.org`
3. Select **Publish** to enact the rules. **Save draft** retains the current enforced policy. The acceptance engineer reads back the applied policy and records upstream status through fresh connections. The preview owner supplies the source-bound exact-main origin, and each line handoff identifies any case-specific app, challenge and backend origins in its replay.

Publishing clears the common managed access gate. Preview and fixture owners supply the source-bound app, case-specific backend and challenge origins, and approved scoped fixtures recorded in their replay packs.

The live giving switch is outside Round 22. GiveHub stays live. David sent the written request to Will on November 30 from a mailbox DT cannot read and spoke with him that day. Will confirmed the four processor labels and separate bank accounts, said NMI cannot split one transaction across MIDs today, and is consulting solutions engineering. Written confirmation of the tokenize-once, one-transaction-per-fund model remains pending. David's secure key entry, a genuine sandbox run and reconciliation follow in that order, with DT confirming any eventual switch with David.

#### Decided items

The November 29 05:39 CST full-authority grant, 20:44 CST conditioned merge approvals, 09:23 CST production-build hold authorization, 08:52 CST Minden release and corrective-surface authorization, Huntsville attendee-terms replication default, and 16:20 CST delivery of the two outreach manager login emails stand. PR #180 merged at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` in Round 12. PR #179's content merged through PR #181 at `b77be3c225f3abd687abb73a84e48e574ee6f977` in Round 18. [PR #180][q6-pr180] · [PR #181][q6-pr181] · [R22-1][q6-r22-1]

#### Final readback

GitHub main resolves to `b77be3c225f3abd687abb73a84e48e574ee6f977`. Exact-main GitHub combined statuses returned `statuses:[]` and the PR workflow lookup returned `workflow_runs:[]`. Archived PR #181 checks belong to their recorded source. GitHub PR #178 remains open/unmerged at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`, with the three registration pages and safety test still different from main. Champion Life production is current/ready at `6b0c4de11dd24fb07cc5c9ef` and SowGo production is current/ready at `6b0c4e1365298161d49aa47d`. R22 produced no merge, production deploy or isolated draft upload. [Main][q6-main] · [PR #178][q6-pr178] · [R22-1 checks][q6-r22-1] · [Champion Life deploy][q6-championlife] · [SowGo deploy][q6-sowgo]

| Handoff | GitHub branch readback SHA | Evidence |
| --- | --- | --- |
| R22-1 | `3939848283d383db9800f46c33f4a9edc2fecc6d` | [Round 21 establishment][q6-r22-1] |
| R22-2 | `cf9db10032471f09b5f5a8feb537d3e8dffebe45` | [Effective-state determination and SowGo hosted acceptance][q6-r22-2] |
| R22-3 | `74bbd3a08d6f6ccea689b5a31c8618c158ca0019` | [PR #178 scope paths][q6-r22-3] |
| R22-4 | `f370db784c059328ce26cf4278219cb4266d6ca2` | [Minden closeout][q6-r22-4] |
| R22-5 | `6b7e2cb7ae26bf931338a83d4a153b5cfb3dd0d9` | [Named access][q6-r22-5] |
| R22-6 | Current evidence file | [Closeout branch][q6-r22-6] |

**Round 22 closes with 34 PROVEN, 50 NOT PROVEN and six DAVID-STEP-ONLY.** All 50 Round 21 open IDs have a Round 22 owner or named record gap. Fresh GitHub, Netlify and configuration evidence establishes the prior branch record, effective empty allowlist, two precisely scoped candidates and four archived CI failures, standing Minden routing and Self guidance, open intake and zero assignments, access readback and prepared grants, both closeout statements, and the exact-main archive audit. The live acceptance, recipient sessions, candidate readiness and records listed as NOT PROVEN retain their individual closing actions.

[q6-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[q6-pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[q6-pr180]: https://github.com/eaglevisiondigital/championlife/pull/180
[q6-pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[q6-r18]: https://github.com/eaglevisiondigital/championlife/blob/cf5fdcd9f811e50f9fe5af872a795578d79f5833/docs/acceptance/round-18/r18-6-closeout-consolidation.md
[q6-r20-6]: https://github.com/eaglevisiondigital/championlife/blob/3bb903510a88a05cd402e4179a5776353a90ce7b/docs/acceptance/round-20/r20-6-closeout-consolidation.md
[q6-partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[q6-roddy-fix]: https://github.com/eaglevisiondigital/championlife/commit/5a5ce77aff2c7302c44559ff85d761579a549682
[q6-roddy-local]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md
[q6-roddy-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83
[q6-targets]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/config/platform/acceptance-targets.json
[q6-original]: https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip
[q6-archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[q6-builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[q6-isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[q6-production-deploys]: https://app.netlify.com/projects/championlifechurch/deploys
[q6-production-config]: https://app.netlify.com/projects/championlifechurch/configuration/deploys
[q6-championlife]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[q6-sowgo]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[q6-cli]: https://github.com/netlify/cli/blob/v27.20.1/src/commands/deploy/index.ts
[q6-r22-1]: https://github.com/eaglevisiondigital/championlife/blob/3939848283d383db9800f46c33f4a9edc2fecc6d/docs/acceptance/round-22/r22-1-round21-establishment.md
[q6-r22-2]: https://github.com/eaglevisiondigital/championlife/blob/cf9db10032471f09b5f5a8feb537d3e8dffebe45/docs/acceptance/round-22/r22-2-hosted-acceptance.md
[q6-r22-3]: https://github.com/eaglevisiondigital/championlife/blob/74bbd3a08d6f6ccea689b5a31c8618c158ca0019/docs/acceptance/round-22/r22-3-pr178-scope-paths.md
[q6-r22-4]: https://github.com/eaglevisiondigital/championlife/blob/f370db784c059328ce26cf4278219cb4266d6ca2/docs/acceptance/round-22/r22-4-minden-closeout.md
[q6-r22-5]: https://github.com/eaglevisiondigital/championlife/blob/6b7e2cb7ae26bf931338a83d4a153b5cfb3dd0d9/docs/acceptance/round-22/r22-5-named-access.md
[q6-r22-6]: https://github.com/eaglevisiondigital/championlife/tree/codex/r22-6-closeout-consolidation
[q6-r21-6]: https://github.com/eaglevisiondigital/championlife/blob/a7bfb0dd025df70a39efd2c5cf3123d9db8fbe46/docs/acceptance/round-21/r21-6-closeout-consolidation.md
[q6-builder-main]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/site-build/build.mjs
