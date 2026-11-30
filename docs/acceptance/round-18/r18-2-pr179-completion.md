# R18-2 · PR #179 completion through PR #181

PR #181 completed into `main` at `b77be3c225f3abd687abb73a84e48e574ee6f977`. GitHub returned `merged=true` and “Pull Request successfully merged.” The approved code merge followed a conflict-free exact-tree CI result and a fresh, passing immutable-preview Chromium run. Champion Life and SowGo retained their current production deploys. [GitHub PR][pr] · [Main squash][main] · [Hosted job][hosted]

## Round 17 evidence at opening

The committed R17-2 record at `6137317ccdbcfdaa778725726ac8b58431a4896d` supplies the four route results and ordered hosted pack. The bundle's finish record reports the November 30, 2026, clearance at about 2:59 p.m. CST, scoped to PR #181's immutable host and `package_managers` under restricted mode. The owner task transcript remains a record gap. R18-1's `codex cloud status 6b0dd9df-7c64-83e8-9c12-8d0ebad4501f` reached `403 Forbidden` with `Domain forbidden`. The task owner can supply that transcript. [R17-2 committed record][r17]

| Route | R17-2 committed outcome | R18 disposition |
| --- | --- | --- |
| Four historical destinations | “The confirmation did not complete. No settings changed.” The previous combined request returned `INVALID_ARGUMENT`. Current-task probes recorded `curl: (56) CONNECT tunnel failed, response 403`, `HTTP 000; CONNECT 403`, and `curl_exit=56`. | Startup policy and the managed-instance readback show no matching host rule, and each proxy probe returned `http_code=000 connect_code=403`. The allowed GitHub control returned `200 / 200` through the same proxy. |
| PR #181 immutable host | Netlify identified the ready exact-head preview. R17's one-host confirmation returned `INVALID_ARGUMENT` and “The confirmation did not complete. No settings changed.” Post-request readback stayed enforced at revision `1` with `allowed_hosts=[]`. Its dashboard GET failed at the same CONNECT boundary. | The managed runner's exact dashboard GET returned `HTTP/1.1 403 Forbidden`, `server: envoy`, `curl: (56) CONNECT tunnel failed, response 403`, `http_code=000 connect_code=403`. The separately provisioned repo CI job reached the same immutable URL with `HTTP 200 curl_exit=0`. |
| CI-hosted route | “No existing candidate workflow can exercise the exact hosted acceptance.” The existing workflow's base and head filters excluded #181, and its browser script pinned the earlier preview. The three candidate jobs ran test suites without a hosted browser step. | A read-only push workflow on this evidence branch checked out the exact PR head and invoked R17's pinned acceptance pack. GitHub recorded `hosted-dashboard: success`. |
| Same build on another approved host | “No alternate among those four names has the candidate's deploy identity.” The first old preview belonged to #180. The second lookup returned “Failed to fetch API: 404.” Both production deploys had different commit refs. | Current Netlify reads confirm old #180 preview `6b0c8ebaae33973bf3155440` at `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`, second deploy lookup `Failed to fetch API: 404`, and the distinct production IDs below. The exact immutable #181 preview supplied all acceptance evidence. |

R17-2 also issued the ordered hosted pack and recorded `Chromium preflight 156.0.8078.79 about:blank`. Its managed-runner result stopped at the egress boundary. The R18 diagnosis and exact owner actions were pushed and verified at `489adc4f4fc951b1ed2cb3af33f777c5583e8eb1` before the hosted job. The provider's enforced current policy explains the active denial. Previous confirmation-to-enforcement audit events require the Cloud Environment platform operator. [Diagnosis commit][diagnosis] · [Pinned pack][pack]

## Candidate and checks

GitHub and `git ls-remote` confirmed these exact refs immediately before the merge. The PR description correctly identified the PR #179 payload and stated “The multi-fund checkout stays DEFAULT-DISABLED. GiveHub remains the live giving route.” Readiness changed from draft to ready after both acceptance gates passed. The GitHub ref read after the readiness transition still matched these lines. [PR #181][pr] · [PR checks][pr-checks]

```text
34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b refs/heads/main
a5b87829c01e40ed2e0c8955ee72bc6d404d1a83 refs/pull/181/head
f903b4fcc6ea66f0794dee67a2474eb773dc0eb0 refs/pull/181/merge
git merge-tree --write-tree --messages: b6ede1f32267325ca754826b81101f9da486bacb
GitHub PR merge tree: b6ede1f32267325ca754826b81101f9da486bacb
git diff --check: exit 0
```

The three green candidate jobs stood on these unchanged refs. Each job's current log printed `HEAD is now at f903b4f Merge a5b87829c01e40ed2e0c8955ee72bc6d404d1a83 into 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The GitHub checks API and job steps returned the following results. [Candidate check runs][candidate-checks]

| Check | Run / job | Result and output |
| --- | --- | --- |
| Shared Platform Gate 0 native upgrade · `native-upgrade` | [46418739224 / 142118105852][gate] | `success`. `82 Gate 0 upgrade/regression checks passed` |
| Isolated Outreach candidate · `isolation` | [46418739197 / 142118127968][outreach] | `success`. `61 Huntsville registration checks passed`, `94 Phase C DOM checks passed`, `95 Phase C database/security checks passed` |
| NMI Friday integration candidate · `integration` | [46418739423 / 142118037258][nmi] | `success`. `61 Huntsville registration checks passed`, `66 minimal migration safety checks passed`. Generated build, frozen NMI, native, Deno and diff steps completed successfully. |
| Redirect rules · Champion Life | 141848110272 | `success`. Netlify reported `36 redirect rules processed`. |
| Header rules · Champion Life | 141848104185 | `success`. Netlify reported `6 header rules processed`. |
| Pages changed · Champion Life | 141848099578 | `neutral`. Netlify reported `All files already uploaded`. |
| `netlify/championlifechurch/deploy-preview` | [6b0d6b934ca9d250a75ceb0c][deploy] | `success`. Netlify reports this immutable build ready for exact head `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. |

## Hosted frontend acceptance

The verified workflow commit `dc016a838c4c283c63d9eef22d10d313142e3bfd` used a standard GitHub-hosted runner. Its only trigger was the workflow file push to `codex/r18-2-pr179-completion`, with read-only contents permission. It ran the R17 pack from `fec75da14916b433675e46c93821210a20e61695` against deploy `6b0d6b934ca9d250a75ceb0c`. The log verified the exact main, PR head and PR merge refs before testing. The browser fetched the hosted dashboard and used synthetic Auth and RPC responses scoped to test browser contexts. The test used no live user credentials, payment operations or production writes. [Workflow source][workflow] · [Hosted job][hosted] · [Exact deploy][deploy]

```text
HEAD is now at a5b8782 Verify SowGo dashboards on the existing hosted preview (#179)
Prepared exact-head Chromium harness for https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app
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

Each city render line follows a passing separate check-in section assertion. Each `42501` line follows assertions that no opposite-city heading or attendance totals appeared. Local pack preflight also completed `added 56 packages in 2s`, `Prepared exact-head Chromium harness`, and `Chromium preflight 156.0.8078.79 about:blank`; the hosted result above comes from GitHub's runner. [Harness assertions][harness] · [Hosted job][hosted]

**David item (f), CLOSED for #181.** GitHub-hosted Chromium reached the pinned preview and passed. Step 4 of the diagnosis assigns the historical approval audit to the Cloud Environment platform operator. The managed runner still gives CONNECT `403` for application hosts. The #181 acceptance needs no David action. [Diagnosis][diagnosis] · [Hosted job][hosted]

## Main and production readback

The exact expected-head squash reported `{"sha":"b77be3c225f3abd687abb73a84e48e574ee6f977","merged":true,"message":"Pull Request successfully merged"}` after a final base/head read. GitHub then reported PR #181 `state=closed`, `merged=true`. `git ls-remote` returned the same new `main` SHA. GitHub's main squash title includes `[skip netlify]`. [Main commit][main] · [Merged PR][pr]

```text
HEAD   b77be3c225f3abd687abb73a84e48e574ee6f977
parent 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
tree   b6ede1f32267325ca754826b81101f9da486bacb
git diff --exit-code origin/r18-2-merge origin/main: exit 0
direct_same_site_asset_count=11
dashboard_and_assets_diff_exit=0

A .github/workflows/sowgo-hosted-dashboard.yml
M tools/backend-tests/huntsville-registration.test.mjs
A tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
A tools/backend-tests/sowgo-public-routes.browser.mjs

window.CHAMPION_NMI_GIVING=null;
```

GitHub returned `{"total_count":0,"check_runs":[]}`, `{"total_count":0,"workflow_runs":[]}`, and an aggregate legacy status of `state=pending`, `total_count=0`, `statuses=[]` for the squash SHA. The green PR candidate jobs checked out the identical tree listed above. The isolated branch workflow carrying the hosted run is outside the merge. [Main checks][main-checks] · [Main Actions runs][main-runs]

Netlify's project readback showed Champion Life `6b0c4de11dd24fb07cc5c9ef` and SowGo `6b0c4e1365298161d49aa47d`, each `current` and `ready` before and after the merge. The public giving route remains GiveHub. [Champion Life production][production] · [SowGo production][sowgo-production]

## Real-session remainders against the merged tree

| Session | State and closure owner |
| --- | --- |
| Robert Conover | **NOT PROVEN.** R18-5 owns this single track. Its live access metadata found one confirmed Auth subject with prior sign-in, `directories=[]`, `permissions={}`, `campaign_administrators=[]`, `campaign_assignments=[]`, and `matching_campaign_audits=0`. The authorized SowGo operator applies and verifies the Huntsville-only grant. The account holder verifies Huntsville registration/check-in and Minden denial in his own session. |
| Kelsea Johnson | **NOT PROVEN.** R18-5's targeted private-system lookup returned `auth_candidates=0, confirmed=0, prior_sign_in=0` on the available identity linkage. The Outreach access administrator recovers her canonical verified subject and the approved scopes from the access record. The account holder then verifies the correct picker, headings, totals and check-in, plus the opposite-city denial for any unassigned scope. |
| Minden staff | **NOT PROVEN.** R18-4 reports the positive Parent and volunteer acceptance receipts still open and the exact campaign at `active=0` assignments. R18-5 owns the grant package for the pending email and role choice. After both visitor receipts and the approved grant, the authorized Minden account holder reconciles the registration and volunteer workspaces and verifies Huntsville denial without records or totals. |

The managed runner's application origins remain blocked at CONNECT. A legitimate named session for each remaining check belongs to the appropriate account holder or approved session owner. [Named access readback][named-access] · [R17 remainders][r17]

[pr]: https://github.com/eaglevisiondigital/championlife/pull/181
[pr-checks]: https://github.com/eaglevisiondigital/championlife/pull/181/checks
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[main-checks]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/b77be3c225f3abd687abb73a84e48e574ee6f977/check-runs?per_page=50
[main-runs]: https://api.github.com/repos/eaglevisiondigital/championlife/actions/runs?head_sha=b77be3c225f3abd687abb73a84e48e574ee6f977
[candidate-checks]: https://github.com/eaglevisiondigital/championlife/commit/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/checks
[diagnosis]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[r17]: https://github.com/eaglevisiondigital/championlife/blob/6137317ccdbcfdaa778725726ac8b58431a4896d/docs/acceptance/round-17/r17-2-pr179-completion.md
[pack]: https://github.com/eaglevisiondigital/championlife/blob/fec75da14916b433675e46c93821210a20e61695/docs/acceptance/round-15/r15-2-hosted-acceptance.sh
[harness]: https://github.com/eaglevisiondigital/championlife/blob/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/dc016a838c4c283c63d9eef22d10d313142e3bfd/.github/workflows/r18-2-sowgo-hosted-acceptance.yml
[hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[gate]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/142118105852
[outreach]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/142118127968
[nmi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/142118037258
[deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sowgo-production]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[named-access]: https://github.com/eaglevisiondigital/championlife/blob/72976136439568adac9bd8a61fd4a5d4f87f5ae5/docs/acceptance/round-18/r18-5-named-access.md
