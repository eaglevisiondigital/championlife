# R18-1 Round 17 establishment

The six GitHub-published Round 17 handoff records resolve at the supplied heads. Their published verdicts enumerate **27 PROVEN, 44 NOT PROVEN, and six separately tracked DAVID-STEP-ONLY** items. The Round 17 owner transcript and original in-task card remain a named record gap. The archived workstream records below establish the committed outcomes, including each remaining owner and the exact published David list.

## GitHub refs and Netlify deployment readback

`git ls-remote` against GitHub advertised these refs at the start of the handoff. The PR metadata and Netlify values were read from their respective connected providers.

| Ref or state | Verified result |
| --- | --- |
| `main` | `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, `Integrate default-disabled multi-fund checkout (#180) [skip netlify]`. PR #180 is merged. The exact-main public config contains `window.CHAMPION_NMI_GIVING=null;`. [Main](https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b) · [PR #180](https://github.com/eaglevisiondigital/championlife/pull/180) |
| `codex/sowgo-dashboard-verification-20261129` | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`; the #179 integration squash is outside main. [Integration](https://github.com/eaglevisiondigital/championlife/commit/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83) |
| PR #181 | `state=open`, `draft=true`, `mergeable=true`, `merged=false`, base `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, head `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`, and test merge `f903b4fcc6ea66f0794dee67a2474eb773dc0eb0`. [PR #181](https://github.com/eaglevisiondigital/championlife/pull/181) |
| PR #178 | `state=open`, `draft=false`, `mergeable=true`, `merged=false`, head `codex/registration-relationship-only-20261128` at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`, test merge `464a3392c8cf32980bd07f4fabd1521b5fff02b7`. The current connector returned base name `main` with a historical base SHA `f451e09370471ae769e45d8ba6077e87d4d9e89c`. The current GitHub test merge and exact-`main` candidates are separate evidence. [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178) · [Test merge](https://github.com/eaglevisiondigital/championlife/commit/464a3392c8cf32980bd07f4fabd1521b5fff02b7) |
| PR #179 historical source | `1349171af7593e781c00103c93e356b3014b5b1a`. GitHub advertises `codex/r2-7-sowgo-hosted-20261129`; the bundle's abbreviated literal branch returns no ref. PR #179 is closed and merged to integration at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [PR #179](https://github.com/eaglevisiondigital/championlife/pull/179) |
| `codex/r17-1-round16-establishment` | [`7fc9d0066d469bb222e4a3aad1cc851d7fce069c`][source-r17-1] |
| `codex/r17-2-pr179-completion` | [`6137317ccdbcfdaa778725726ac8b58431a4896d`][source-r17-2] |
| `codex/r17-3-pr178-scope-paths` | [`f6b5056e9f975a212491194aa56f449c67bed8cf`][source-r17-3] |
| `codex/r17-4-minden-closeout` | [`ad6d7ead20e406bf8ebeec34c64f887eecf5a295`][source-r17-4] |
| `codex/r17-5-named-access` | [`6c60aff6b2af03a53e154546bbd63f5f0133fd31`][source-r17-5] |
| `codex/r17-6-closeout-consolidation` | [`6a524780464d7bc2bdb50fbc12fbf0909e70c9cf`][source-r17-6] |
| PR #181 immutable deploy | `id=6b0d6b934ca9d250a75ceb0c`, `state=ready`, `context=deploy-preview`, `review_id=181`, `published_at=null`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Netlify's `links.permalink` returned `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`, matching the bundle. [Netlify preview](https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c) |
| Champion Life production | Site `2b2af9ba-7001-4e96-9aef-44f012cc4397` returned `currentDeploy.id=6b0c4de11dd24fb07cc5c9ef`, `state=ready`. The deploy returned `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `published_at=2026-11-29T16:08:16.452Z`, and alias `https://championlifefwb.com`. [Production deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef) |

R17-1 independently recorded the exact same production deployment as current and ready. Current GitHub readings for exact main returned `total_count=0`, `check_runs=[]`, combined status `state=pending`, `total_count=0`, `statuses=[]`, and Actions `total_count=0`, `workflow_runs=[]`. The R17-6 finish readback recorded the same empty exact-SHA evidence. The bundle preserves a historical ten-check claim. The GitHub/CI owner can close this record gap with the historical receipt for this exact SHA. [R17-1][source-r17-1] · [R17-6 finish][source-r17-6] · [Main checks](https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/checks)

The current `dev/partner-platform-20261129` branch advertises `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, the exact candidate R17-6 cites, apart from the bundle's older `6c5b1f2c` branch reference. The current Round 15 consolidation branch resolves to `4e3ba9db7c8be967c06fbaac34e1305a3cf770ad`. The supplied Round 15 finish prefix `3aeaeec` remains a discrepancy carried in R17-6. The Round 15 sweep owner owns the original full SHA or the contemporaneous source sweep. [Partner build](https://github.com/eaglevisiondigital/championlife/commit/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c) · [Round 15 published closeout](https://github.com/eaglevisiondigital/championlife/blob/4e3ba9db7c8be967c06fbaac34e1305a3cf770ad/docs/acceptance/round-15/r15-6-partner-roddy-closeout.md) · [R17-6][source-r17-6]

## Owner final and original approval card

**Named record gap.** The exact owner-task read through the official Codex CLI exited `1`:

```text
Error: http error: get_task_details failed: GET https://chatgpt.com/backend-api/wham/tasks/6b0dd9df-7c64-83e8-9c12-8d0ebad4501f failed: 403 Forbidden; content-type=text/plain; body=Domain forbidden
```

No owner-task read connector was exposed. The authorized workspace exact-ID search located the task ID only in the supplied bundle before reading the fetched GitHub record. David or the Round 17 task owner can recover the owner final, the original card, its clearance chronology and any post-clearance receipt from the authenticated task history as a private read-only export. The supplied account places clearance around 14:59 CST on November 30, 2026, for only PR #181's immutable hostname plus the package-manager preset, with restricted mode preserved. The committed R17-2 record independently establishes the narrower confirmation result and enforced readback. The exact owner card and sequence remain unverified at the original task source. [R17-2][source-r17-2] · [R17-6][source-r17-6]

## Candidate jobs and outcome sources

GitHub's current workflow and job reads return the following exact-candidate results. R17-2 records that the jobs checked out test merge `f903b4fcc6ea66f0794dee67a2474eb773dc0eb0` for head `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` and base `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The current job steps list native and fixture suites. No hosted browser step appears in the three jobs. The current legacy status reports `netlify/championlifechurch/deploy-preview=success`. R17-2 additionally quotes the archived Netlify redirect, header and changed-page checks below.

| Workflow and job | GitHub conclusion | Recorded candidate output |
| --- | --- | --- |
| Shared Platform Gate 0 native upgrade, `native-upgrade`, run `46418739224`, job `142118105852` | `completed / success` | “82 Gate 0 upgrade/regression checks passed”. [GitHub job](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/142118105852) |
| Isolated Outreach candidate, `isolation`, run `46418739197`, job `142118127968` | `completed / success` | “61 Huntsville registration checks passed”, “94 Phase C DOM checks passed”, “95 Phase C database/security checks passed”. [GitHub job](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/142118127968) |
| NMI Friday integration candidate, `integration`, run `46418739423`, job `142118037258` | `completed / success` | “61 Huntsville registration checks passed”, “66 minimal migration safety checks passed”. [GitHub job](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/142118037258) |

GitHub REST independently confirms the six exact-head check runs on `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. The three workflow jobs above succeeded. `Redirect rules - championlifechurch` (`141848110272`) and `Header rules - championlifechurch` (`141848104185`) succeeded. `Pages changed - championlifechurch` (`141848099578`) finished neutral. Including the successful legacy Netlify status, the tally is six successes and one neutral. The exact test-merge object itself returns zero check runs. The PR-head checks and the job checkout evidence together identify the tested merge candidate. [Exact PR #181 head check runs](https://api.github.com/repos/eaglevisiondigital/championlife/commits/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/check-runs) · [R17-2][source-r17-2]

GitHub REST independently confirms four check runs on PR #178's exact head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`: `Redirect rules - championlifechurch` (`141368691233`), `Header rules - championlifechurch` (`141368689137`) and `isolation` (`141368225450`) succeeded, and `Pages changed - championlifechurch` (`141368687337`) finished neutral. The legacy Netlify preview status succeeded. Those checks describe the original PR head, with no failures. R17-3's per-path evidence below names the separate open candidate CI and build-hold requirements. [Exact PR #178 head check runs](https://api.github.com/repos/eaglevisiondigital/championlife/commits/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f/check-runs) · [R17-3][source-r17-3]

The published R15-6, R16-6 and R17-6 closeouts each state the identical full acceptance ZIP digest, `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`, for the 1,637,959-byte archive. R17-6 compares all 18 entries to a rebuild at current main, with 17 matches, one source-SHA-only manifest change, zero missing and zero added. The source table and ordered draft procedure are reproduced below. [Round 15 closeout](https://github.com/eaglevisiondigital/championlife/blob/4e3ba9db7c8be967c06fbaac34e1305a3cf770ad/docs/acceptance/round-15/r15-6-partner-roddy-closeout.md) · [Round 16 closeout](https://github.com/eaglevisiondigital/championlife/blob/01eb6182568e5c75330a1bccd85c29184dbfabd0/docs/acceptance/round-16/r16-6-closeout-consolidation.md) · [R17-6 archive][source-r17-6]

## Round 16 and Round 17 count reconciliation

The two published closeout tables separately list the same 21 open hosted Partner and Roddy cases, and the same six David-only entries. Counting the handoff tables and adding the 21 hosted rows reproduces Round 16 at 22 PROVEN and 43 NOT PROVEN, and Round 17 at 27 PROVEN and 44 NOT PROVEN. The Round 17 reconciliation enumerates all 43 Round 16 open items in order. Older missing records in reconciliation rows 22–24 retain their named task and CI owners. They have their own crosswalk rows even though the Round 17 summary table changed scope. [Published Round 16 verdicts](https://github.com/eaglevisiondigital/championlife/blob/01eb6182568e5c75330a1bccd85c29184dbfabd0/docs/acceptance/round-16/r16-6-closeout-consolidation.md#consolidated-verdict-table) · [R17-1 Round 16 establishment][source-r17-1] · [R17-6][source-r17-6]

| Published verdict rows | Round 16 | Round 17 | Visible source of the difference |
| --- | ---: | ---: | --- |
| Lead | 6 | 8 | Published sources are grouped by the prior workstreams, with a separate immutable preview and production receipt. Historical gaps are in the 43-row reconciliation. |
| PR #181 | 7 | 8 | The exact-host and historical allowed-destination retry has its own row, alongside CI/alternate-host and hosted dashboard rows. |
| PR #178 | 8 | 10 | The earlier combined inventory and exact-candidate CI line splits into two lines per path. |
| Minden | 6 | 6 | Same number of workstream verdict rows. |
| Named access | 7 | 7 | Same number of workstream verdict rows. |
| Consolidation | 10 | 11 | Prior Partner and Roddy results and local readiness have separate rows. |
| Partner and Roddy hosted items | 21 | 21 | The individual cases remain open. |
| **Engineering items** | **65** | **71** | Six more published rows. |
| David-only | 6 | 6 | Tracked outside the engineering item count. |

The six published David items correspond to (a)–(f) in the supplied account. R17-6 recorded all six as DAVID-STEP-ONLY and added no seventh item. The historical wording of (f) below establishes R17-6's account. R18-2 owns the current diagnosis and closing action. [R17-6 David list][source-r17-6]

## Remaining record gaps and owners

| Provenance or requirement | Closing owner and action |
| --- | --- |
| Round 17 owner final and original approval card | David or the Round 17 task owner supplies the authenticated task export. The committed result of the exact one-host confirmation is available under R17-2. |
| Original Round 15 finish prefixes and owner-task transcript | Round 15 sweep owner supplies full historical SHAs. Round 15 task owner supplies transcript and approval card. The Round 17 Lead carried both. |
| Main's historical ten checks and older 10/10 and 3/3 claims | GitHub/CI and prior task owners supply exact-SHA and exact-candidate original receipts. Current unrelated PR checks cannot establish historical exact-main checks. |
| PR #181 hosted, merge and session gates | R18-2 owns reciprocity, hosted acceptance and the conditional merge. R18-5 owns the one current Huntsville lead recipient-session track. |
| Both PR #178 merge readiness paths | R18-3 and the repository integration/CI owner own per-path readiness. David's scope decision and authenticated Netlify hold readback remain separately tracked. |
| Minden live attendee, signer and volunteer receipts | R18-4 and the acceptance engineer own live receipt work with the environment and controlled inbox owners. David or the original session record owns the original submit-error receipt and any personal retry result. |
| Named recipient grant and verification receipts | R18-5 and the authorized access/recipient owners close the four scoped records through the private access system. The historical public record uses role aliases. |
| Partner and Roddy candidate proofs, Netlify archive and David procedures | R18-6 owns current closeout. Their historical app/fixture owners and each hosted closure are quoted below. |

[source-r17-1]: https://github.com/eaglevisiondigital/championlife/blob/7fc9d0066d469bb222e4a3aad1cc851d7fce069c/docs/acceptance/round-17/r17-1-round16-establishment.md
[source-r17-2]: https://github.com/eaglevisiondigital/championlife/blob/6137317ccdbcfdaa778725726ac8b58431a4896d/docs/acceptance/round-17/r17-2-pr179-completion.md
[source-r17-3]: https://github.com/eaglevisiondigital/championlife/blob/f6b5056e9f975a212491194aa56f449c67bed8cf/docs/acceptance/round-17/r17-3-pr178-scope-paths.md
[source-r17-4]: https://github.com/eaglevisiondigital/championlife/blob/ad6d7ead20e406bf8ebeec34c64f887eecf5a295/docs/acceptance/round-17/r17-4-minden-closeout.md
[source-r17-5]: https://github.com/eaglevisiondigital/championlife/blob/6c60aff6b2af03a53e154546bbd63f5f0133fd31/docs/acceptance/round-17/r17-5-named-access.md
[source-r17-6]: https://github.com/eaglevisiondigital/championlife/blob/6a524780464d7bc2bdb50fbc12fbf0909e70c9cf/docs/acceptance/round-17/r17-6-closeout-consolidation.md

## R17-2 published record

PR #181 routes, candidate CI, and exact hosted pack. The text within this source extract records Round 17. [Pinned publication][source-r17-2]

<details>
<summary>Read the R17-2 committed text</summary>

# R17-2 · PR #179 completion through PR #181

PR #181 is the completion vehicle. GitHub returned `state=open`, `draft=true`, `mergeable=true`, `merged=false`, with integration head `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` targeting `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The description identifies the PR #179 dashboard work and states “The multi-fund checkout stays DEFAULT-DISABLED. GiveHub remains the live giving route.” The hosted gate remains open and the conditional merge approval remains unspent. [PR #181][r17-2-pr]

## Merge and CI evidence

```text
git merge-tree --write-tree origin/main origin/codex/sowgo-dashboard-verification-20261129
b6ede1f32267325ca754826b81101f9da486bacb
GitHub merge ref  f903b4fcc6ea66f0794dee67a2474eb773dc0eb0
GitHub merge tree b6ede1f32267325ca754826b81101f9da486bacb
git diff --check exit 0
direct_same_site_asset_count=11
dashboard_and_assets_diff_exit=0

A .github/workflows/sowgo-hosted-dashboard.yml
M tools/backend-tests/huntsville-registration.test.mjs
A tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
A tools/backend-tests/sowgo-public-routes.browser.mjs
```

The merge simulation exited `0`, matches GitHub's merge tree, and changes exactly those four paths relative to current `main`. The preview source and simulated merge agree on the dashboard HTML and all eleven directly linked same-site assets. The simulated `assets/js/nmi-giving-config.js` contains `window.CHAMPION_NMI_GIVING=null;`. [Candidate][r17-2-candidate] [Merge ref][r17-2-merge]

The Round 16 candidate runs stand on the same base and head. The GitHub Actions connector returned `success` for all three jobs, and each job's log printed `HEAD is now at f903b4f Merge a5b87829c01e40ed2e0c8955ee72bc6d404d1a83 into 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`.

| Check | Run / job | Output from the exact candidate |
| --- | --- | --- |
| Shared Platform Gate 0 native upgrade · `native-upgrade` | [46418739224 / 142118105852][r17-2-gate] | `success` · “82 Gate 0 upgrade/regression checks passed” |
| Isolated Outreach candidate · `isolation` | [46418739197 / 142118127968][r17-2-outreach] | `success` · “61 Huntsville registration checks passed”, “94 Phase C DOM checks passed”, “95 Phase C database/security checks passed” |
| NMI Friday integration candidate · `integration` | [46418739423 / 142118037258][r17-2-nmi] | `success` · “61 Huntsville registration checks passed”, “66 minimal migration safety checks passed”. The generated build, frozen NMI, native, Deno and diff steps reported success. |
| Redirect rules · championlifechurch | 141848110272 | R16 recorded `success`. Current Netlify metadata reports “36 redirect rules processed”. |
| Header rules · championlifechurch | 141848104185 | R16 recorded `success`. Current Netlify metadata reports “6 header rules processed”. |
| Pages changed · championlifechurch | 141848099578 | R16 recorded `neutral`. Current Netlify metadata says “All files already uploaded”. |
| `netlify/championlifechurch/deploy-preview` | [Deploy][r17-2-deploy] | GitHub combined status returned `success`. |

## Four routes

1. **Four historical destinations.** Round 16 recorded “The confirmation did not complete. No settings changed.” for the combined five-host request, with `INVALID_ARGUMENT`. It recorded `observed_spec_revision=1`, `observations_current=true`, `mode=restricted`, `state=enforced`, `allowed_hosts=[]`, `presets=["package_managers"]`. Its baseline HTTP checks all met `curl: (56) CONNECT tunnel failed, response 403` and `HTTP 000; CONNECT 403`. The Round 11, 13, 14 and 15 confirmation history is in the same record. In this task, the connector also reported current observations, restricted/enforced mode, revision `1`, `allowed_hosts=[]`, and `package_managers`. A single contemporaneous probe per host through this task's inherited proxy returned the transport output below. The earlier scope request stands as the prior attempt. [Round 16 source][r17-2-r16]
2. **PR #181 immutable host.** The same Round 16 request and post-request readback covered the exact PR #181 host. The attachment reports that the prior approval card for the five destinations and package-manager preset was cleared from 1:48 to 1:50 p.m. CST on November 30, 2026. The task history endpoint returned `403 Forbidden` with `Domain forbidden`, so the task owner holds the gap in the card transcript and exact clearance text. The committed engineer readback records the grant as unapplied, with the same CONNECT failure at the dashboard URL. Current Netlify metadata independently matched `state=ready`, `context=deploy-preview`, `review_id=181`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`, `published_at=null`, and deploy `6b0d6b934ca9d250a75ceb0c`. The current environment's exact dashboard GET failed at the CONNECT boundary below. This round narrowed the request to the one immutable hostname on the current managed instance, retaining restricted mode and `package_managers`. The managed tool returned `INVALID_ARGUMENT` and “The confirmation did not complete. No settings changed.” The independent post-request readback matched the baseline below at revision `1`. [Round 17 lead evidence][r17-2-lead] [Round 16 source][r17-2-r16] [Immutable deploy][r17-2-deploy]
3. **CI-hosted route.** Round 16 recorded “No existing candidate workflow can exercise the exact hosted acceptance.” Round 15 and 16 refreshed the three candidate-only jobs on the same merged ref. The current job steps independently show local suites, with no dashboard invocation. The repository workflow uses `pull_request.branches: [codex/sowgo-dashboard-verification-20261129]` and `if: github.head_ref == 'codex/r2-7-sowgo-hosted-20261129'`. PR #181's actual base and head fail those filters. The browser script also pins the old preview. An approved hosted runner or the exact-host runner below can run the scoped pack. [Round 15 source][r17-2-r15] [Round 16 source][r17-2-r16] [Workflow][r17-2-workflow]
4. **Same build on another approved host.** Round 16 found “No alternate among those four names has the candidate's deploy identity.” Current Netlify lookups identified preview `6b0c8ebaae33973bf3155440` as PR #180 at `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. The connector returned “Failed to fetch API: 404” for `6b0c22ecd8ca064a7ef8ff5`, historically matched to PR #178 at `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. Production reads give `6b0c4de11dd24fb07cc5c9ef` at `c50b2eafa66a0de36b643efdb0c263828c6d60e1` for `championlifefwb.com` and `6b0c4e1365298161d49aa47d` at `e778cf0a999be530a1648a45c8cb8217e719fdb7` for `sowgo.org`. The Champion Life project reports its production deploy as current and ready. Netlify's matching mutable alias is outside the historical exact-host set. [Round 16 source][r17-2-r16] [PR #181 deploy][r17-2-deploy] [Champion Life production deploy][r17-2-production]

The independent current-task environment read and boundary probe returned the following for each listed destination, before any HTTP response from an origin.

```text
observations_current=true
observed_spec_revision=1
mode=restricted
state=enforced
allowed_hosts=[]
presets=["package_managers"]

6b0c8ebaae33973bf3155440--championlifechurch.netlify.app/
6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app/
sowgo.org/
championlifefwb.com/
6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html

curl: (56) CONNECT tunnel failed, response 403
HTTP 000; CONNECT 403
curl_exit=56
```

## Ordered hosted acceptance pack

1. Check GitHub PR #181's base, head and merge-ref SHAs and Netlify's deploy ID, review ID, commit and immutable permalink against this record. Refresh the merge simulation and candidate checks if either ref moves.
2. The Cloud Environment network-policy operator applies and reads back the exact immutable preview hostname on the intended current runner, preserving restricted mode and `package_managers`. The other four named hosts serve separate route proofs. Capture current enforced status and each applicable rule. An authenticated current-task environment confirmation belongs to the task owner when the managed workflow requires it.
3. Probe `/staff-outreach-registration.html` on the immutable preview through that runner's inherited proxy. Record HTTP `200` or the precise boundary result. CONNECT `403` before an origin response belongs to the Cloud Environment operator. A Netlify-origin `401` or `403` after transport succeeds belongs to the Netlify preview-access owner.
4. Check out the integration SHA detached. Install the existing lockfile with `npm ci --ignore-scripts --cache /path/to/writable/cache --prefix tools/backend-tests`. Acquire and inspect the [pinned existing runner][r17-2-pack], then use `CHROME_EXECUTABLE=/usr/bin/chromium bash /absolute/path/to/r15-2-hosted-acceptance.sh --hosted`. Require the signed-out `Sign In to Continue` gate without campaigns or totals, each city's allowed campaigns, totals and separate check-in sections, both reciprocal direct-link `42501` denials with no restricted heading or totals, and both cities under the cross-city fixture. The harness uses hosted dashboard assets and browser-local synthetic Auth and RPC responses. Real-session verification still depends on each account holder or an approved scoped test session and is distinct from the synthetic UI gate.
5. Once the hosted receipts and exact-head CI are both green, confirm GitHub's current refs and the applicable production-build hold. Complete via PR #181 with an expected-head guard and a merge commit carrying `[skip netlify]`. Read back main SHA, checks, four changed paths and production deploy state.

Local preflight exited `0`. `bash -n` accepted the pinned runner, npm reported `added 56 packages in 2s`, the Playwright import and generated Node syntax passed, and the dry run printed the following. A local browser launch printed `Chromium preflight 156.0.8078.79 about:blank`. The separate transport probe above reached the network boundary.

```text
34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b refs/heads/main
a5b87829c01e40ed2e0c8955ee72bc6d404d1a83 refs/pull/181/head
f903b4fcc6ea66f0794dee67a2474eb773dc0eb0 refs/pull/181/merge
Prepared exact-head Chromium harness for https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app
Network boundary: GET https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html awaits exact-host authorization and runner allowlist readback.
```

## Closing verdict

| Deliverable | Verdict | Evidence or owner |
| --- | --- | --- |
| PR description, exact head and base, deploy identity and conflict-free simulation | PROVEN | GitHub ref and Netlify reads plus identical merge trees above. |
| Exact candidate CI | PROVEN | Three latest jobs green and each log checks out the same merge ref. |
| Hosted frontend acceptance and reciprocal city rendering | NOT PROVEN | Diagnosed and owned. Current environment lacks the enforced destination grant. The network-policy operator owns the readback and the hosted acceptance engineer owns Chromium receipts after transport is restored. |
| Exact-head hosted pack | PROVEN | Preflight and the boundary probe are quoted above. |
| Completion merge | NOT PROVEN | PR #181 remains open and draft at the quoted head. The hosted acceptance engineer owns the gate above. |
| Real sessions | NOT PROVEN | The prior named remainders stand in the Round 15 record. R17-5 owns the single Huntsville city-lead evidence track. The outreach-manager session needs an authorized account-holder receipt. The Minden staff session follows both visitor receipts, with an authorized account holder. |

[r17-2-pr]: https://github.com/eaglevisiondigital/championlife/pull/181
[r17-2-candidate]: https://github.com/eaglevisiondigital/championlife/commit/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83
[r17-2-merge]: https://github.com/eaglevisiondigital/championlife/commit/f903b4fcc6ea66f0794dee67a2474eb773dc0eb0
[r17-2-r15]: https://github.com/eaglevisiondigital/championlife/blob/fec75da14916b433675e46c93821210a20e61695/docs/acceptance/round-15/r15-2-pr179-completion.md
[r17-2-r16]: https://github.com/eaglevisiondigital/championlife/blob/38e19dcc29e252e58684429b47121eef2d3b9077/docs/acceptance/round-16/r16-2-pr179-completion.md
[r17-2-lead]: https://github.com/eaglevisiondigital/championlife/blob/7fc9d0066d469bb222e4a3aad1cc851d7fce069c/docs/acceptance/round-17/r17-1-round16-establishment.md#r16-2-verification-routes
[r17-2-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[r17-2-production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[r17-2-workflow]: https://github.com/eaglevisiondigital/championlife/blob/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/.github/workflows/sowgo-hosted-dashboard.yml
[r17-2-pack]: https://github.com/eaglevisiondigital/championlife/blob/fec75da14916b433675e46c93821210a20e61695/docs/acceptance/round-15/r15-2-hosted-acceptance.sh
[r17-2-gate]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/142118105852
[r17-2-outreach]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/142118127968
[r17-2-nmi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/142118037258

</details>

## R17-3 published record

PR #178 candidate evidence and the full decision. The text within this source extract records Round 17. [Pinned publication][source-r17-3]

<details>
<summary>Read the R17-3 committed text</summary>

# Round 17 handoff R17-3 · PR #178 scope paths

## Round 16 record

The public Round 16 handoff records both candidate heads, both proof sets, and the full decision. Its conclusions were “**Hosted frontend acceptance stands for both candidates.**”, “**The squash message simulation stands on both exact trees.**”, and “**Authenticated production-build hold readback is still open.**” It assessed both candidates as “**NOT PROVEN.**” The Round 17 lead reported `codex cloud status` exited 1 with `403 Forbidden` and `Domain forbidden` for the separate owner task. The committed record is the source for Round 16 quotations. The task owner can recover any additions from the owner task final. [Round 16 record and decision][r17-3-r16]

## GitHub scope and protected inventory

GitHub main read `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. PR #178 is open, ready for review and reported mergeable, with base `main` and head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Its live test-merge ref `464a3392c8cf32980bd07f4fabd1521b5fff02b7` names current main and that PR head as parents, and its tree equals Path B. The four files shown in the PR confirm it already carries Path B. [PR files][r17-3-files] · [GitHub test merge][r17-3-test-merge] · [Main][r17-3-main]

| Path | Published candidate head | Exact diff against current main |
| --- | --- | --- |
| A | `codex/r14-3-pr178-path-a` · `c487842c3819117e67c7af639b25d7db69c2cb75` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`. [Candidate A][r17-3-a] |
| B | `codex/r14-3-pr178-path-b` · `d6f4f104e86746b992710e1f417eda6d5a4ca13b` | The three pages and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. [Candidate B][r17-3-b] |

Both candidates have current main as their sole parent. GitHub read back both branch heads, and both `git diff --check` commands exited 0. A fresh read-only comparison applied current main's protected-file inventory and overlay to all 449 paths on each tree. [Inventory guard][r17-3-guard] · [Protected-path overlay][r17-3-overlay]

```text
main: Protected inventory 449/449 matched. Flagged 0/449.
A: Protected inventory 447/449 matched. Flagged 2/449.
B: Protected inventory 447/449 matched. Flagged 2/449.
bessemer/index.html expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

Both flagged blobs contain the intentional English form edits. The Round 16 record quotes Path A's earlier two-pin diagnostic reaching a separate Bessemer assertion and reporting `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at `huntsville-minimal-safety.test.mjs:53:10`. That assertion permits the three reader-link changes. Path B's diagnostic with the same two pins reconciled returned `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed`. The repository integration/CI owner can clear the pins through an approved base change while preserving the other 447 checks. That owner also needs to reconcile the legacy assertion through the base for the three-file path and refresh and test each chosen candidate against the resulting base. Changing either candidate to carry the inventory update would exceed its named scope. [Round 16 diagnostics][r17-3-r16] · [Path A legacy assertion][r17-3-legacy]

Path B extends a whole-file equality assertion for Bessemer. It starts from the pinned production Git blob, applies the three reviewed reader-link replacements and the precise registration copy and JavaScript changes, then compares the result with the checked-out page. The surrounding suite uses an in-process PGlite database, Git blobs and local source fixtures to check the 22 baseline and two Huntsville migrations, rollback, schema and data preservation, RLS and least-privilege grants. The isolated Outreach workflow runs the suite through `npm test`, and `test:huntsville-safety` runs it locally. The earlier exact-tree builds each produced 511 files and `diff -qr` exited 0. The safety file is outside the production publish output. [Path B test diff][r17-3-b] · [Isolation CI][r17-3-ci] · [Build evidence][r17-3-r16]

## CI and hosted acceptance

GitHub's combined-status read for the original PR head returned `netlify/championlifechurch/deploy-preview: success`. The separate Actions isolation run `46269897326` is successful and the job log says `66 minimal migration safety checks passed`. The job explicitly checked out `HEAD is now at 8f8c543 Merge 94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f into f451e09370471ae769e45d8ba6077e87d4d9e89c`. That base precedes current main. The Round 16 record also reports successful `Redirect rules` and `Header rules`, and neutral `Pages changed` with `All files already uploaded by a previous deploy with the same commits.` Both exact candidates returned `statuses: []` and `workflow_runs: []` from the connector. Fresh candidate CI remains open for each path and belongs to the repository integration/CI owner. [PR checks][r17-3-checks] · [Isolation job][r17-3-isolation] · [Round 16 check tally][r17-3-r16]

**Hosted registration frontend acceptance stands for both candidates.** Netlify returned `id: 6b0c22ecd8ca064a7ef8eff5`, `state: ready`, `context: deploy-preview`, and `commit_ref: aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. Current `git diff --exit-code` comparisons on all three form files, between each candidate and both that deploy commit and harness commit `168ea7a43169c89ea6a1f6ebb413657779dae2aa`, each exited 0. GitHub job `141367651942` in run `46269716500` recorded the following from the immutable hosted preview. Browser Auth and inserts were stubbed, and the harness blocked external writes. [Netlify deploy][r17-3-preview] · [Hosted job][r17-3-hosted] · [Harness][r17-3-harness]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

This task's direct GET to the immutable preview at `/bessemer/` exited 56 with `curl: (56) CONNECT tunnel failed, response 403` and `HTTP 000`. A fresh hosted browser run would require the environment owner to enable outbound HTTPS to `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` in effect or the CI owner to supply an authorized hosted runner with that reachability. The archived run and byte comparisons establish the frontend proof recorded above. [Immutable preview][r17-3-immutable]

## Production-build hold

**The squash message simulation stands for both exact trees.** Netlify documents the commit message marker for skipping branch and production builds. The current parents and trees match the archived one-parent simulations. [Netlify deploy skip][r17-3-skip] · [Saved simulation][r17-3-r16]

```text
A tree=f17ecff1cba4312ee4fbebb614029732a8c7c31c
Verified one-parent squash message for 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b: Record registration as a relationship only (#178) [skip netlify]
B tree=d07e816a3947fc6b5fc5707120e43da81d7a3106
Verified one-parent squash message for 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b: Record registration as a relationship only (#178) [skip netlify]
```

**Authenticated production-build hold readback remains open.** The project endpoint returned `currentDeploy.id: 6b0c4de11dd24fb07cc5c9ef`, `state: ready`. The deploy endpoint returned `context: production`, `branch: main`, `build_id: 6b0c4de11dd24fb07cc5c9ed`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked: null`, and `skipped: null`. This identifies the published production build. The project connector omits live build settings. David owns the four-step authenticated settings or equivalent historical skipped-build readback. [Current production deploy][r17-3-prod] · [Readback procedure][r17-3-readback]

## David's decision

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update already on the PR?

**Path A.** Carry only the Bessemer and Huntsville English and Spanish HTML changes. They record the registration relationship, keep account access a separate step and retain the resource links. Archived hosted acceptance and the squash marker simulation stand. The base inventory and legacy Bessemer assertion need reconciliation, followed by fresh candidate CI and the authenticated build-hold readback. After a held squash, the registration changes can ship by the normal release path. Preserve the Path B head as an unmerged review record.

**Path B.** Carry the same three pages and the safety-test update. The test permits the exact reviewed Bessemer registration edits and continues to check the rest of the page for equality. Both paths produce the same public build. Archived hosted acceptance and the squash marker simulation stand. The base inventory needs reconciliation, followed by fresh candidate CI and the authenticated build-hold readback. The four-file scope retains the test adjustment for subsequent CI runs. Preserve the Path A head as an unmerged review record.

The recorded 05:39 merge authority and 09:23 build-hold authorization stand. The scope reply is the remaining scope decision. The chosen held squash can proceed after the technical gates clear, under the recorded authority.

Reply **A** for the three pages or **B** for the three pages and test.

## Merge readiness

- **Path A · NOT PROVEN.** The repository integration/CI owner must reconcile both protected pins and the legacy Bessemer assertion through the base, then record green CI on the three-page candidate. David supplies the authenticated hold readback and scope reply `A`.
- **Path B · NOT PROVEN.** The repository integration/CI owner must reconcile both protected pins through the base and record green CI on the four-file candidate. David supplies the authenticated hold readback and scope reply `B`.

[r17-3-r16]: https://github.com/eaglevisiondigital/championlife/blob/f637ea9746a8c07ee075959865c2cac73473401b/docs/acceptance/round-16/r16-3-pr178-scope-paths.md
[r17-3-files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[r17-3-test-merge]: https://github.com/eaglevisiondigital/championlife/commit/464a3392c8cf32980bd07f4fabd1521b5fff02b7
[r17-3-main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[r17-3-a]: https://github.com/eaglevisiondigital/championlife/tree/c487842c3819117e67c7af639b25d7db69c2cb75
[r17-3-b]: https://github.com/eaglevisiondigital/championlife/commit/d6f4f104e86746b992710e1f417eda6d5a4ca13b
[r17-3-guard]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/nmi-integration-inventory.mjs#L49
[r17-3-overlay]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/fixtures/nmi-current-main-protected.json
[r17-3-legacy]: https://github.com/eaglevisiondigital/championlife/blob/c487842c3819117e67c7af639b25d7db69c2cb75/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[r17-3-ci]: https://github.com/eaglevisiondigital/championlife/blob/d6f4f104e86746b992710e1f417eda6d5a4ca13b/.github/workflows/outreach-isolation.yml#L20
[r17-3-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[r17-3-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[r17-3-preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[r17-3-hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[r17-3-harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[r17-3-immutable]: https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app
[r17-3-skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[r17-3-prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[r17-3-readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback

</details>

## R17-4 published record

Minden routes, configuration, and visitor remainder. The text within this source extract records Round 17. [Pinned publication][source-r17-4]

<details>
<summary>Read the R17-4 committed text</summary>

# R17-4 Minden visitor close-out

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park in Minden, Louisiana. Living Word Minden is the local host. The recorded public route checks stand on the current production deploys. Connected production reads confirmed the campaign, consent configuration and open attendee and volunteer intake. The live Parent, Self and volunteer cases still need a browser that can reach the sites and their intake dependencies.

## Round 16 evidence

GitHub resolves R16-4 to `fee24564c8ae6ad5383c70f5033dfb863043ac50`. Its committed verdict reads “The four public routes retain their hosted evidence on the same production deploys, and production readback confirms open attendee and volunteer intake. An anonymous Parent submission, the live Self warning check and a volunteer submission remain open at the managed network boundary.” R16-4 records zero active/effective assignments and no corrective release. R15-4 at `86553fa70f1898654269765894257a6b5abe8c0e` includes an isolated signer-path replay and the reconciliation queries. The reported original visitor warning is recorded there. David or the original session record owns recovery of the separate submit error and any Parent retry receipt. [R16-4][r17-4-r16-4] · [R15-4][r17-4-r15-4] · [R17-1 establishment][r17-4-r17-1]

The Round 16 establishment traces the scoped approvals and exclusions. The Round 11 request left the proxy denial in effect. The Round 13 request returned “The confirmation did not complete. No settings changed.” The Round 14 request returned `INVALID_ARGUMENT` and “Could not verify the selected instance. No settings changed.” Round 15 cleared a four-host card and still reported proxy `CONNECT 403`. Round 16 combined the four hosts and PR #181’s immutable preview in a scoped request. R16-2 records `INVALID_ARGUMENT`, “The confirmation did not complete. No settings changed,” followed by enforced `allowed_hosts=[]`, `presets=["package_managers"]`, and `CONNECT 403` before origin responses. Candidate CI and the archived hosted Chromium job were separate runs. The latter recorded the public Minden route renders. The separate owner approval transcript and its sequence against the enforced readback are a record gap in R17-1. [R16-2][r17-4-r16-2] · [R17-1 route establishment][r17-4-r17-1]

## Hosted routes and production configuration

The Netlify production project readbacks returned `current` and `ready` for both deploys. Champion Life deploy `6b0c4de11dd24fb07cc5c9ef` serves source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. SowGo deploy `6b0c4e1365298161d49aa47d` serves source `e778cf0a999be530a1648a45c8cb8217e719fdb7`. The diff between published Champion Life source and main `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, scoped to the attendee and volunteer HTML, their three client controllers and both submit gateways, returned `git diff --exit-code=0`. [Champion Life deploy][r17-4-cl] · [SowGo deploy][r17-4-sg] · [Champion Life main][r17-4-main]

GitHub Actions run `46286404138`, job `141611227629`, step 6 (`Run node tools/backend-tests/sowgo-public-routes.browser.mjs`) returned `success`. The archived Chromium log shows these origin responses on the same published deploys. [Chromium job and log][r17-4-chromium]

| Start | Redirect and final response | Heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` to `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`, `200` | `Event Registration` |
| `https://sowgo.org/go` | `302`, `Location: /minden/`, `200` | `Family Fun Day` |
| `https://sowgo.org/minden/` | `200` | `Family Fun Day` |
| `https://championlifefwb.com/minden-serve` | `200` | `Minden Volunteer Application` |

Connected production Supabase reads returned the following for campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, code `minden_la_2026`. The assignment SELECT was restricted to the specified campaign and counted `active` rows whose `effective_at <= now()` and whose `expires_at` was null or future. Its output contains the count and grant shapes only. [Production project][r17-4-supabase] · [Assignment schema][r17-4-assignments]

```text
tenant=sowgo status=registration_open effectively_open=true campaign_revision=4
local_host=Living Word Church of Minden event_date=2026-12-19
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4
active_assignments=0 shapes=[]
```

`public.outreach_registration_config('minden-2026')` returned `event_name=FAMILY FUN DAY`, `venue=Victory Park`, `waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e`, `waiver_version=1`, `waiver_required=true`, `media_required=true` and `media_initials_required=true`. The role privilege read returned `anon_config_execute=true`. The published loader presents “Hosted by Champion Life Church + Living Word Minden.” The waiver installation record documents parity of the approved Huntsville liability and media text after the city and church substitutions. [Published form loader][r17-4-loader] · [Waiver installation][r17-4-waiver]

## Current browser boundary and isolated checks

The current environment readback reports `observations_current=true`, `spec_revision=1`, `observed_spec_revision=1`, `restricted`, `enforced`, `allowed_hosts=[]`, `presets=["package_managers"]`. Current signed-out GET probes for `/register`, `/go`, `/minden/` and `/minden-serve` each printed `curl: (56) CONNECT tunnel failed, response 403` with `response=000` and `redirects=0`. This occurred before origin response. The current production source and the matched archived Chromium runs support the route verdict. The open intake state is immediately re-confirmed by the connected SQL reads. No defect was established and no corrective release or campaign change occurred.

The existing local suite on main returned exit 0. Its aggregate output included `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks`, `94 Phase C DOM checks passed`, `29 Phase C gateway checks passed`, `95 Phase C database/security checks passed`, `29 volunteer gateway and email checks passed`, `17 field parity and public form behavior checks passed`, and `16 volunteer staff DOM/security checks passed`. A focused local form replay used the actual registration HTML and client controllers with a disconnected challenge and submit transport. [Existing main tests][r17-4-dom] · [Published signer check][r17-4-guard] · [Volunteer tests][r17-4-vol]

```text
PASS Minden Self plus covered minor: visible Parent/Legal guardian guidance, signer focus, all fields retained, zero gateway requests
PASS Minden Parent correction: one Minden payload, pinned waiver, two covered attendees, accepted synthetic confirmation
```

Production read-only preflight returned `Parent: Minden rows=0, other campaign rows=0, attending rows=0, pinned Parent signatures=0` and `Self: fixture rows=0`. The volunteer query returned `pending Minden rows=0, other campaign rows=0, provider state=null`. The preflight used unmatched synthetic fixtures to verify the aggregate reconciliation. [Prior exact fixture query definitions][r17-4-reconcile]

## One-pass hosted proof

1. The Cloud Environment owner verifies effective browser reachability to `sowgo.org`, `championlifefwb.com`, `exdocjbmylgxssanymjk.supabase.co`, `challenges.cloudflare.com` and `cdn.jsdelivr.net`. The last host is included in the package-manager preset. An existing authorized browser with those origins is another supported route. Start signed out. Open the three SowGo starts and the volunteer start and record the hop statuses, final URLs, headings plus the attendee config and security widget responses. The current shell dry-run stopped at the CONNECT gate on the first GET.
2. Open `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` as a guest. Verify the host, venue, waiver v1, household coverage, two acknowledgments, media and initials. Use `r17-minden-parent-RUN_ID@example.test`, with `RUN_ID` a unique UTC identifier, a fully synthetic adult and child household, reserved 555 phone numbers and synthetic address. Mark both attending and covered, set the minor relationship to Child and guardian to Parent, then sign as Parent with both acknowledgments and media initials. Complete the genuine `outreach-registration` security check. Submit once. Record the `200`, `accepted=true`, `attendee_count=2` and `R-…` reference if accepted. Reconcile the exact fixture and reference using query A. Require one `public`/`submitted` row under campaign `d26b8337` in the SowGo tenant, two active attending entries, one version 1 Parent signature with both attendees covered, and zero rows on other campaigns. [Query A][r17-4-reconcile]
3. Repeat in a fresh signed-out browser context using `r17-minden-self-RUN_ID@example.test`, with Self as the signer relationship. Submit once through the normal form. Capture the warning naming Parent or Legal guardian, focus on Signer Relationship, all fields retained and zero submit requests. Query B must return zero records for the synthetic Self fixture. A bare error or lost form state provides a case for correction. [Query B][r17-4-reconcile]
4. Start a fresh signed-out context on `/minden-serve`. The project email operator supplies the controlled test mailbox before the submission. The volunteer gateway persists a row and automatically attempts a confirmation email to the submitted address. Use a synthetic identity with `RUN_ID`, the approved address and a genuine `minden_volunteer` security check. Submit once and record the `200`, `accepted=true`, “Application Received,” and `V-…` receipt if accepted. Require one `pending` Minden application, zero rows on other campaigns and the recorded provider state via query C. Confirm receipt in the controlled inbox. [Query C][r17-4-reconcile] · [Volunteer submit handler][r17-4-mail]
5. Reconcile any ambiguous result against the same synthetic fixture before a retry. Record the timestamp, final URL, current deploy ID, safe browser output and aggregate receipt readback. If a defect is established, capture the served files, deploy IDs and Minden config revisions first. Any corrective release within the approved Minden surfaces needs its exact contents, new deploy ID or audited config revision, pre-release state, and the same-case verification. Changes outside the authorized surfaces require branch review.

## December 19 verdict

Open engineering proofs retain the Friday, December 18, 2026, CST close target from R16-4. The Cloud Environment owner owns the policy blockage. The Minden acceptance engineer owns the affected browser runs and receipt reconciliation once the browser is reachable. The email operator owns the approved controlled volunteer inbox.

| Path | Verdict | Evidence or remainder |
| --- | --- | --- |
| `/register`, `/go`, `/minden/`, `/minden-serve` | GREEN | Archived Chromium log matches current production deploys. |
| Campaign, open intake and approved consent | GREEN | Connected production campaign and public configuration readback. |
| Anonymous attendee and Parent with a covered minor | OPEN | Cloud Environment owner clears browser reachability. Minden acceptance engineer records a genuine receipt and campaign-only reconciliation by December 18. |
| Self with a covered minor | OPEN live | Cloud Environment owner clears browser reachability. Minden acceptance engineer records warning, focus, retention, zero submits and the fixture readback by December 18. The original visitor’s separate error and retry receipt remain with David or the original session record. |
| Anonymous volunteer | OPEN | Cloud Environment and email operators supply browser reachability and an approved inbox. Minden acceptance engineer records the genuine application and delivery by December 18. |
| Host grant attachment | GREEN read-only | Campaign-scoped check returned `active_assignments=0`, `shapes=[]`. |
| Waller account email and role | DAVID-STEP-ONLY | David and family supply the login email, and David chooses `host_pastor` or `local_coordinator`. Host account creation waits for both. Supply by December 18 if access is needed for the event. |

[r17-4-r16-4]: https://github.com/eaglevisiondigital/championlife/blob/fee24564c8ae6ad5383c70f5033dfb863043ac50/docs/acceptance/round-16/r16-4-minden-closeout.md
[r17-4-r15-4]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md
[r17-4-r16-2]: https://github.com/eaglevisiondigital/championlife/blob/38e19dcc29e252e58684429b47121eef2d3b9077/docs/acceptance/round-16/r16-2-pr179-completion.md
[r17-4-r17-1]: https://github.com/eaglevisiondigital/championlife/blob/7fc9d0066d469bb222e4a3aad1cc851d7fce069c/docs/acceptance/round-17/r17-1-round16-establishment.md#r16-2-verification-routes
[r17-4-cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[r17-4-sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[r17-4-main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[r17-4-chromium]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[r17-4-supabase]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[r17-4-assignments]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[r17-4-loader]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-public.js#L2
[r17-4-waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[r17-4-guard]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js#L47
[r17-4-dom]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/outreach-registration.dom.mjs
[r17-4-vol]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/package.json#L23
[r17-4-reconcile]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[r17-4-mail]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/functions/outreach-volunteer-submit/gateway.mjs#L49

</details>

## R17-5 published record

Scoped recipient records and visibility. The text within this source extract records Round 17. [Pinned publication][source-r17-5]

<details>
<summary>Read the R17-5 committed text</summary>

# Round 17 named Outreach access

Champion Life baseline `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. This record contains scoped readbacks and test results. Account identifiers and recipient-session evidence belong in the private access record.

## Grant and recipient-session evidence

Round 16 recorded, “Two Auth identities matched, each with prior sign-in and confirmed email. One lookup requires the canonical identity from the private access record, one verified identity requires an audited campaign grant, one installed grant requires reconciliation with its approval and attributable audit, and one exact login matched no Auth identity and requires authorized Auth provisioning and a reviewed grant.” The published [Round 16 record][r17-5-r16] carries those results and points to the [Round 15 per-account record][r17-5-r15]. The original Round 16 owner-task transcript remains a separate record gap. The task owner can supply its private account-level record to the authorized access administrator.

The Round 17 production SQL readback returned `sql_role=postgres, authenticated_actor=false`. For the named staff and coordinator rows, the query reported the following scoped results. Prior sign-in metadata shows a recorded sign-in event. Verification of the role-specific surfaces requires an attributable recipient session receipt.

| Account from access record | Scoped readback | Recipient session and closing action |
| --- | --- | --- |
| Confirmed Outreach staff member | `auth_candidates=0` under the supplied display name across the limited Auth profile, Staff directory and linked People lookup. | **NOT PROVEN.** The Outreach access administrator recovers the canonical verified Auth identity and approved scopes. The account holder verifies the intended campaign picker, registration and check-in surfaces and denial on an unassigned campaign in their own session. |
| Huntsville lead | `auth_candidates=1, confirmed=1, prior_sign_in=1`, with no effective directory, organization permission, campaign admin or campaign assignment rows attributable to this match. | **NOT PROVEN.** The authorized SowGo access operator records the reviewed Huntsville-only role and an attributable audit. The account holder verifies Huntsville registration and check-in totals and Minden isolation in their own session. R17-5 owns this proof and coordinated it with R17-2. |
| Existing Outreach manager | `auth_candidates=1, confirmed=1, prior_sign_in=1`. Effective directory, Outreach permissions and campaign management were observed in two organizations, with a Huntsville operational assignment. The two directory rows had no reviewed Person link and the checked attribution keys matched zero staff or campaign-access audit rows. | **NOT PROVEN.** The Outreach access administrator compares installed scope to the approval, reconciles the broader observed scope and recovers or records its reviewed audit. The account holder verifies the approved organization picker and Outreach management surfaces in their own session. |
| Requested Outreach manager | `auth_candidates=0` for the exact supplied login, with no attributable effective grant rows under that lookup. | **NOT PROVEN.** The authorized production Auth administrator resolves or provisions a verified identity through the approved private process. The `staff.manage` operator then records the reviewed People link, `outreach.view` and `outreach.manage` in the approved tenant, and any separately approved campaign-management capability. The account holder verifies the resulting scope in their own session. |

The anonymous read of the live outreach login and staff registration routes each stopped at the managed environment proxy. The environment operator owns routing to the staff origin and the approved production Auth path. The access administrator owns the separate grant and audit gaps. The recipient owns evidence from their authorized session. The sign-in form calls `signInWithOtp` with `shouldCreateUser: true`, so this run ended before initiating sign-in, sending a message or creating an account. [Sign-in code][r17-5-login] · [Scoped grant editor][r17-5-editor]

```text
curl: (56) CONNECT tunnel failed, response 403
HTTP=000 CONNECT=403
curl_exit=56
```

## Bessemer city-lead package

The private decision queue requests the Bessemer city lead's login/Auth email from David. [Round 16 queue entry][r17-5-r16]

The two existing verified Huntsville coordinators corroborate the `outreach_coordinator` capability pattern. Apply that pattern exclusively to the canonical Bessemer campaign once the verified subject and approved target are available. The assignment includes `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`, with the reviewed effective period and audit. The production read returned `canonical_bessemer_campaigns=0`, `legacy_source_bridge_exists=false`, `verified_huntsville_pattern_assignments=2`. Outreach engineering owns the reviewed canonical campaign and legacy-source mapping for `bessemer_al_2026`. After that work and the identity input, the authorized operator reviews the one campaign assignment and audit. The account holder verifies Bessemer access and denial on Huntsville and Minden in their own session. [Assignment contract][r17-5-assignment]

## Minden host package

The private decision queue requests the host account email for Living Word Minden and one role choice from David. [Round 16 queue entry][r17-5-r16]

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

Both options attach to SowGo campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, code `minden_la_2026`, slug `minden-2026`. Both expire at the verified campaign end, Saturday, December 19, 2026 at 2 p.m. CST, and omit `registration.export`. R17-4 independently returned `registration_open`, `active_assignments=0`, and `shapes=[]`. The production metadata read identified one eligible operator with SowGo campaign `manage` and organization-wide `staff.manage`. The authorized identity and approval are resolved in the private workspace. [Assignment contract][r17-5-assignment] · [Pinned SowGo manifest][r17-5-manifest]

1. Record the supplied email and scope choice privately. Resolve one verified Auth subject and confirm the exact tenant, campaign, host and event end.
2. Have the authorized independent approver verify their `staff.manage` and campaign `manage` while using their own session. Record the approval in the private access record.
3. Review the existing assignment generator and use the reviewed replay correction in the isolated operator copy. Set `approvedActorId` and one assignment's `userId`, `role`, `capabilities`, `expiresAt` and approval `reason` in a private manifest. Generate the proposed transaction with `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>`. Review its exact scope against live metadata before the authorized operator applies it. The pinned SowGo `main` still resolves to `e778cf0a999be530a1648a45c8cb8217e719fdb7`. The existing patch returned `Checking patch tools/city-lifecycle/assign.sql...` with exit 0 under `git apply --check --verbose`. Outreach engineering owns adoption in the operator copy for the Round 15 replay defect `42702 column reference "capabilities" is ambiguous`. [Replay correction][r17-5-replay]
4. Read back exactly one approved Minden assignment, keys, event expiry and attributable access audit. Verify the permitted controls in the account holder's session and verify that direct Huntsville navigation exposes no records or totals.

## Local regression results

The following existing tests used synthetic identities and a disposable database on the pinned Champion Life main. Their scope is local campaign authorization and session handling.

```text
$ node tools/backend-tests/outreach-staff-session.dom.mjs
94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).
$ node tools/backend-tests/outreach-registration.test.mjs
PASS campaign A cannot access B 2
PASS view does not imply export
PASS same-session revocation immediate
PASS expired campaign registration assignment denied
95 Phase C database/security checks passed
```

## Repository visibility

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [Round 16 line][r17-5-r16] · [GitHub repository metadata](https://api.github.com/repos/eaglevisiondigital/championlife)

[r17-5-r16]: https://github.com/eaglevisiondigital/championlife/blob/f73016fef12dad9a97030b697d808d5cb5d11f66/docs/acceptance/round-16/r16-5-named-access.md
[r17-5-r15]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-named-access.md
[r17-5-login]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/outreach-login.html#L169
[r17-5-editor]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20260928172557_people_staff_v1.sql#L319
[r17-5-assignment]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[r17-5-manifest]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/config/outreach/minden-2026.json
[r17-5-replay]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch

</details>

## R17-6 published record

Partner, Roddy, Netlify, all verdict rows, and the full David list. The text within this source extract records Round 17. [Pinned publication][source-r17-6]

<details>
<summary>Read the R17-6 committed text</summary>

# Round 17 closeout and consolidation

## Round 16 sources and current transport

The retrievable Round 16 closeout is commit `01eb6182568e5c75330a1bccd85c29184dbfabd0`. Its published verdict tables contain 22 PROVEN, 43 NOT PROVEN and six David-only entries. Its Partner statement reads “PP08–PP18 are individually NOT PROVEN hosted on Partner build `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`.” Its Roddy statement reads “The five canonical leadership scope items and five hosted authorization receipts are individually NOT PROVEN.” It also records all 18 archive entries, the full SHA-256, the four-step build-control readback and the six-step isolated draft upload. The retrievable Round 15 closeout head is `4e3ba9db7c8be967c06fbaac34e1305a3cf770ad` and the bundle's supplied finish prefix is `3aeaeec`. The owner-task transcript and original approval card are separate evidence gaps, recoverable from the task owner. [Round 16 table and final statements][r17-6-r16] · [Round 15 closeout][r17-6-r15] · [R17-1][r17-6-r17-1]

The access record spans the Round 11 confirmation and unchanged enforcement, Round 13 “The confirmation did not complete. No settings changed.”, Round 14 `INVALID_ARGUMENT` with “Could not verify the selected instance. No settings changed.”, and Round 15 zero enforced custom hosts and CONNECT 403. Round 16's committed route report quotes the exact five-host confirmation as `INVALID_ARGUMENT`, “The confirmation did not complete. No settings changed.” The bundle separately describes the earlier owner-card interaction. The current Cloud Environment observation is restricted and enforced, with `allowed_hosts=[]`, `presets=["package_managers"]`. Round 17 attempted confirmation for a narrower scope limited to PR #181’s immutable host, retaining `package_managers`. It returned `INVALID_ARGUMENT`, “The confirmation did not complete. No settings changed.” R17-2 records the new task’s credential-free foreground probes and final policy readback. This round's Partner/Roddy prerequisite changes were to read the current control-plane inventory, compare resolved source to the published artifacts, rebuild the public route manifest from clean inputs and run synthetic local suites. [Round 14 access record][r17-6-r14-access] · [Round 16 route record][r17-6-r16-2] · [Round 17 route record][r17-6-r17-2]

## Partner Platform PP08–PP18

The current GitHub Partner build `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` matches the prior acceptance source. The historical connected Supabase read returned `{"error":{"name":"NotFoundException","message":"Project not found"}}` and `INVALID_ARGUMENT`. This evidence is scoped to the connector’s visibility. The current connected inventory shows twelve projects, with zero matches for the historical ref and zero Partner or Roddy named acceptance projects. Netlify project name search for `partner` returned `[]`, and the exact Partner check status returned `{"statuses":[]}`. The five most recent ready Champion Life deployments are SowGo, three checkout previews and Minden production. The current Gate 0 configuration contains no dedicated Partner or Roddy pin. The clean-input branch build identifies the missing route binding. Existing project and deployment metadata do not supply an accepted Partner application route associated with this build. The Partner preview owner owns immutable app and route evidence. The Supabase organization owner owns the authoritative isolated project mapping, migration `20261129160458` and fixture access. [Partner build][r17-6-partner-build] · [Case definitions][r17-6-partner-cases] · [Historical project diagnosis][r17-6-partner-record] · [Recent Champion Life deploys][r17-6-production-deploys] · [Common target config][r17-6-gate0]

**Final hosted statement.** PP08–PP18 remain individually NOT PROVEN hosted on the pinned Partner build. PP08 and PP15 retain earlier hosted baselines, separate from the candidate acceptance. Current work reached the binding gate. After the owners resolve it, the managed environment owner records enforced exact-host egress and the acceptance engineer performs the case sequence. [Standing statement and baselines][r17-6-r16] · [Detailed prior procedure][r17-6-r15]

1. Match the ready immutable deployment to the GitHub build and bind its existing authorized isolated Supabase project and migration receipt. Record credential-free HTTPS origin and backend health checks from the approved runner. The dry-run stops at the absent approved app and backend binding.
2. Verify the dedicated route `/tools/partner-platform-preview/?tenant=<fixture-slug>`, the private bucket `partner-platform-preview-private`, the disposable synthetic A and B sessions and their distinct same-name tags, the sample media digests, optional course/event cases and a restoration baseline. Configure approved credentials through the preview owner's secure mechanism.
3. Run PP08–PP18 and retain item, UTC, immutable build, outcome, sanitized counts or digests, and positive and negative controls. Exercise both directions for members and partners. Restore disposable fixture state and record readback.

| Case | Verdict | Finishing evidence and owner |
| --- | --- | --- |
| PP08 private storage | NOT PROVEN | Preview operator and acceptance engineer record public denial and authorized PDF/MP4 digest matches. |
| PP09 own designated area | NOT PROVEN | Acceptance engineer records each tagged tenant opening its own areas and published rows. |
| PP10 required tag | NOT PROVEN | Acceptance engineer records both tenants' normal untagged denials and tagged controls. |
| PP11 reciprocal isolation | NOT PROVEN | Acceptance engineer records A-to-A and B-to-B successes and both cross-tenant denials under same-name distinct tags. |
| PP12 staff versus participant | NOT PROVEN | Acceptance engineer records draft access for staff, participant denial for untagged staff and the tagged control. |
| PP13 scoped content | NOT PROVEN | Preview operator and acceptance engineer match authorized media digests and confirm cross-tenant and untagged denials. |
| PP14 tag removal | NOT PROVEN | Fixture owner restores the synthetic tag, with acceptance evidence before, during and after the change. |
| PP15 linked identity revocation | NOT PROVEN | Fixture owner restores the disposable link, with same-session loss and recovery and a scoped participant control. |
| PP16 publishing | NOT PROVEN | Fixture owner and acceptance engineer record draft, published and restored states across both tenants and scoped course/media checks. |
| PP17 event registration | NOT PROVEN | Acceptance engineer and preview operator record two synthetic submissions, one stable relationship and unchanged synthetic Auth count. |
| PP18 configured areas and workflows | NOT PROVEN | Acceptance engineer records both designations and tag rules, and preview operator records disabled workflows and unchanged control totals. |

## Roddy leadership dashboard

The Netlify deploy read returned historical `6ad1c90586423e355100bf83` with `state=ready`, `context=branch-deploy`, `published_at=null` and source `764da6988eff29ffcb56564e0ba890c431b2932f`. Prior acceptance records identify a different historical fixture. Netlify project name search for `roddy` returned `[]`. GitHub combined status for the reviewed correction and current Roddy demo ref both returned `{"statuses":[]}`. The historical ready deploy, the known registration and checkout previews and the current SowGo candidate supply no corrected leadership build. Main's report script blob is `c27c640a9098bc2053f0066731052f1868fec5c0`. The archived reviewed totals-only correction is `69ff4f049ba04140ae0e36fe2218871d8292ef80`. The deployment owner supplies a ready isolated deployment with that correction, the origin and an approved backend pin. The fixture owner supplies disposable scoped Auth and the approved synthetic ledger. [Historical deployment][r17-6-roddy-deploy] · [Reviewed correction and local evidence][r17-6-roddy-fix] · [Current target config][r17-6-gate0]

**Final hosted closeout.** Dashboard rendering, giving by fund, period comparisons, fund totals, summary export and each of the five authorization decisions remain NOT PROVEN hosted on a corrected eligible build. The required fixture is $205 total, with Main $140, Youth $30, Kids $20 and Outreach $15. The dry-run stops at the absent accepted build and fixture binding. [Prior final closeout and prerequisites][r17-6-r16]

1. Bind the immutable deploy and separate approved backend. Fetch `/staff-giving-pastor.html` and backend `/auth/v1/health` from the permitted acceptance runner and record upstream status with deploy, source and artifact inventory.
2. Bind the existing synthetic leadership session and selected period to the canonical isolated ledger. Record total cents and the preview owner's scoped prior-period baseline. Verify the visible scope and control-route eligibility.
3. Record the rendered dashboard, fund totals, comparison values and totals-only CSV columns. Reconcile all four fund rows and both aggregate CSV money columns to 20,500 cents. Retain only aggregate receipts.
4. Run the five authorized denial checks in the isolated fixture and record each `42501`. Confirm aggregate export scope in the UI and retain sanitized results. [Detailed prior procedure][r17-6-r15]

| Scope or denial | Verdict | Finishing evidence and owner |
| --- | --- | --- |
| Leadership dashboard rendering | NOT PROVEN | Platform preview owner supplies corrected build, acceptance engineer records scoped render. |
| Giving by fund | NOT PROVEN | Fixture owner supplies scoped canonical fixture, acceptance engineer records all four fund rows. |
| Period comparisons | NOT PROVEN | Fixture owner supplies bound period and baseline, acceptance engineer records current, prior, difference and percentage. |
| Fund totals | NOT PROVEN | Acceptance engineer records four-fund and 20,500-cent reconciliation. |
| Summary export | NOT PROVEN | Acceptance engineer records aggregate headers and both columns reconciled to 20,500 cents. |
| Donor detail | NOT PROVEN | Acceptance engineer records hosted `42501` and absence from displayed scope. |
| Refund detail | NOT PROVEN | Acceptance engineer records hosted `42501`. |
| Refund mutation | NOT PROVEN | Acceptance engineer records hosted `42501` in the approved disposable fixture. |
| Merchant configuration | NOT PROVEN | Acceptance engineer records hosted `42501`. |
| Staff administration | NOT PROVEN | Acceptance engineer records hosted `42501` in the approved disposable fixture. |

## Netlify acceptance archive

Recovered the original and retained ZIP from the pinned GitHub commits and ran the retained builder once at its source and once against current main. The original, retained archive and pinned rebuild matched byte-for-byte. The isolated draft still has connect and form actions disabled, search indexing disabled and a null backend config. Individually verified all 18 regular entries. [Original ZIP][r17-6-origin-archive] · [Retained ZIP][r17-6-archive] · [Pinned builder][r17-6-zip-builder]

```text
current_main=34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
archive_bytes=1637959
archive_sha256=4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601
pinned_rebuild=PASS
archive_integrity=PASS ordered_regular_entries=18
manifest_payload_hashes=17/17 both isolated_controls=PASS
manifest_diff=source
main_git_blob_matches=13/13
matched=17 changed=1 missing=0 added=0
```

| Entry | Current-main rebuild |
| --- | --- |
| `_headers` | matched |
| `assets/css/styles-base-20260915.css` | matched |
| `assets/css/styles.css` | matched |
| `assets/images/bessemer-qr.svg` | matched |
| `assets/images/footer-raise-reign-reach.png` | matched |
| `assets/images/king-kind-cover.svg` | matched |
| `assets/images/lockliel-powered-logo.webp` | matched |
| `assets/images/logo-gold.png` | matched |
| `assets/images/sowgo-go-qr.svg` | matched |
| `assets/js/champion-life-auth.js` | matched |
| `assets/js/site.js` | matched |
| `assets/js/supabase-config.js` | matched |
| `bessemer/index.html` | matched |
| `huntsville/es/index.html` | matched |
| `huntsville/index.html` | matched |
| `index.html` | matched |
| `robots.txt` | matched |
| `source-manifest.json` | changed, source SHA only, `c50b2eafa66a0de36b643efdb0c263828c6d60e1` to `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` |

The isolated Netlify project connector resolves site `d0881861-fcf6-4b7a-99ce-57802983f986` as `champion-life-unified-outreach-acceptance`. Its ready listing again shows `outreach-gate1` previews `6ad8c39b81aaa732917342d5`, `6ad6b1dfbccac2ea25475a8c` and `6ad6ad83fc1454524e287e5f`. These are historical previews. The retained draft still needs the project owner's authenticated upload and readback. [Isolated deployment list][r17-6-isolated]

The Netlify project connector confirms live production deploy `6b0c4de11dd24fb07cc5c9ef`. The deploy API returns `ready`, `production`, `main`, `locked=null`, `skipped=null` and source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The project connector omits current production-build settings. The project owner's authenticated readback remains open. [Production deploy][r17-6-production] · [Netlify project settings][r17-6-production-config]

## Local readiness receipts for the two hosted packs

A clean-input Gate 0 build at current main exercised the branch route manifest.

```text
files=511 context=branch-deploy backend=blocked
leadership_route_present=false
partner_route_present=false
```

Partner's pinned build ran the committed `partner-platform-preview.test.mjs` and `partner-platform-preview.dom.mjs` with local Chromium and HLS.js 1.6.13. The fixture runs against PGlite and localhost. The authorization suite includes reciprocal tenant isolation, private media, workflow controls and synthetic restoration paths. The run exited 0. [Exact test source][r17-6-partner-tests]

```text
✔ PP11 local: same-name tags and dual links do not cross tenants
✔ PP18 local: tenant designation and explicit tag policy; financial workflows inactive
ℹ tests 17
ℹ pass 17
ℹ fail 0
ℹ skipped 0
```

The reviewed Roddy correction ran `npm --prefix tools/backend-tests run test:giving-reports` at `a30b09a3eb97ecb8c4036332af064c2a4ca75f64`, with exit 0. The canonical synthetic ledger and exact local denials stand in the pinned R14 record. Its `42501` denials are “Donor finance permission required” for both donor and refund detail, “Finance access denied” for refund mutation and merchant configuration, and “Access denied” for staff administration. Main's report asset remains different from this corrected artifact. [Correction, canonical fixture and exact local denials][r17-6-roddy-fix]

```text
129 GIV-2B database/security checks passed
PASS reports-only leadership export stays on summary with a donor report query
PASS leadership CSV contains only the fund totals columns and period metadata
292 GIV-2B DOM/accessibility checks passed
```

## Round 17 verdicts

Across the verdict tables, 27 items are PROVEN, 44 are NOT PROVEN and six are DAVID-STEP-ONLY. The 21 individual Partner and Roddy hosted verdicts appear in their tables above. Historical evidence is credited only against an independently matched artifact or state. David-only decisions and authorized session steps are marked separately from engineering verification.

| Handoff item | Verdict | Evidence or remaining closure |
| --- | --- | --- |
| R17-1 main, integration, PRs and six Round 16 heads | PROVEN | GitHub resolves all six evidence heads and current main, integration and PR refs. The supplied bare #179 source branch differs from current naming. [R17-1][r17-6-r17-1] |
| R17-1 PR #181 exact immutable preview and current production | PROVEN | Netlify returned ready `6b0d6b934ca9d250a75ceb0c` and live `6b0c4de11dd24fb07cc5c9ef`. [R17-1][r17-6-r17-1] |
| R17-1 owner task and original approval card | NOT PROVEN | Owner-task access returned `403 Domain forbidden`. Task owner supplies the original privately. [R17-1][r17-6-r17-1] |
| R17-1 four published R16-2 route outcomes and exact CI run | PROVEN | GitHub evidence recovers each route and the three succeeded exact-source candidate jobs. [R17-1][r17-6-r17-1] |
| R17-1 published R16-3 decision and both paths | PROVEN | Both exact candidate heads, files, proof states and decision were recovered. [R17-1][r17-6-r17-1] |
| R17-1 published R16-4 route/attendee/signer/volunteer and assignments | PROVEN | Committed record enumerates proofs and exact remaining gates. [R17-1][r17-6-r17-1] |
| R17-1 published R16-5 account states, grant packages and visibility | PROVEN | Committed account states, packages and public visibility line recovered. [R17-1][r17-6-r17-1] |
| R17-1 published R16-6 item verdicts, Partner and Roddy statements and archive | PROVEN | All 71 entries recovered with exact 22/43/6 counts, including all 43 owned remainders. [R17-1][r17-6-r17-1] |
| R17-2 #181 candidate description, head and clean current-base merge simulation | PROVEN | PR source `a5b87829…` against `34b1bdce…`, tree `b6ede1f32267325ca754826b81101f9da486bacb` matches the GitHub merge ref. [R17-2][r17-6-r17-2] |
| R17-2 exact-candidate CI | PROVEN | GitHub confirmed three succeeded exact-candidate jobs from attempt 3. These run CI checks on the repository candidate. [R17-2][r17-6-r17-2] |
| R17-2 in-task approved destinations, including exact preview retest | NOT PROVEN | Observed restricted and enforced, with zero custom hosts and `package_managers`. Read-only requests returned `HTTP 000; CONNECT 403`, exit 56. The narrower one-host confirmation returned `INVALID_ARGUMENT`, “The confirmation did not complete. No settings changed.” Environment owner owns active scope, then acceptance engineer owns execution. [R17-2][r17-6-r17-2] |
| R17-2 hosted CI alternative and same-build alternate host | NOT PROVEN | Existing hosted CI artifacts use another build and the older hosts have distinct deploy identities. Acceptance engineering owns the exact-head hosted runner after route clearance. [R17-2][r17-6-r17-2] |
| R17-2 hosted dashboard and reciprocal city isolation | NOT PROVEN | Candidate deploy metadata confirms readiness. The HTTP path stops at the managed proxy and exact-head hosted fixture receipts remain open. [R17-2][r17-6-r17-2] |
| R17-2 exact-head one-pass procedure | PROVEN | Checked pinned candidate, test dependencies and tooling in the dry run. [R17-2][r17-6-r17-2] |
| R17-2 conditional #179 completion | NOT PROVEN | GitHub still reports #181 draft and the source absent from main. Hosted acceptance is the merge prerequisite. [R17-2][r17-6-r17-2] |
| R17-2 post-merge scoped sessions | NOT PROVEN | The pre-merge scope remains in R17-5. The acceptance engineer owns post-merge checks after the conditional merge and authorized staff sessions. [R17-2][r17-6-r17-2] · [R17-5][r17-6-r17-5] |
| R17-3 two named candidate scopes and protected inventory run | PROVEN | Path A `c487842c…` is three HTML files and B `d6f4f104…` adds the safety test. Both inventory commands ran. [R17-3][r17-6-r17-3] |
| R17-3 Path A protected inventory clear | NOT PROVEN | `447/449 matched. Flagged 2/449`. Repository integration owner reconciles two reviewed pins and the legacy Bessemer assertion through the base. [R17-3][r17-6-r17-3] |
| R17-3 Path B protected inventory clear | NOT PROVEN | `447/449 matched. Flagged 2/449`. Repository integration owner reconciles two reviewed pins through the base. [R17-3][r17-6-r17-3] |
| R17-3 Path A candidate CI | NOT PROVEN | Current candidate statuses and workflow results are empty. CI owner runs exact refresh after protecting the reviewed three-file scope. [R17-3][r17-6-r17-3] |
| R17-3 Path B candidate CI | NOT PROVEN | Current candidate statuses and workflow results are empty. CI owner runs exact refresh after reconciling pins. [R17-3][r17-6-r17-3] |
| R17-3 Path A hosted frontend and hold simulation | PROVEN | Netlify `6b0c22ecd8ca064a7ef8ff5`, job `141367651942`, byte-matched three HTML files and simulated protected squash. This establishes the candidate mechanism. [R17-3][r17-6-r17-3] |
| R17-3 Path B hosted frontend, hold simulation and test scope | PROVEN | Same archived deployment receipt, byte-identical public builds and the exact reviewed test allowance. [R17-3][r17-6-r17-3] |
| R17-3 Path A merge-readiness | NOT PROVEN | Inventory, legacy equality assertion, exact CI, scope word and current Netlify readback remain with repository/CI and authorized owners. [R17-3][r17-6-r17-3] |
| R17-3 Path B merge-readiness | NOT PROVEN | Inventory, exact CI, scope word and current Netlify readback remain with repository/CI and authorized owners. [R17-3][r17-6-r17-3] |
| R17-3 decision package | PROVEN | One A/B decision package ties consequences to both candidate scopes. [R17-3][r17-6-r17-3] |
| R17-4 public registration and volunteer route proof | PROVEN | Archived Chromium job `141611227629`, current matching deploys, `/register` 302→200, `/go` 302→`/minden/` 200, Minden page served 200 and volunteer application rendered 200. [R17-4][r17-6-r17-4] |
| R17-4 campaign, intake, consent and assignment readback | PROVEN | Connected read returns d26b8337 `registration_open`, both paths enabled, approved waiver and zero active assignments. [R17-4][r17-6-r17-4] |
| R17-4 live Parent attendee receipt and campaign isolation | NOT PROVEN | Current live connection returns CONNECT 403. Environment owner restores approved route and Minden acceptance engineer reconciles the synthetic receipt to the one campaign by December 18 CST. [R17-4][r17-6-r17-4] |
| R17-4 live Self guidance and preserved entry | NOT PROVEN | Current live action blocked by managed transport. Minden acceptance engineer verifies guidance before data loss after the environment owner restores access. Original submit-error and retry receipts remain task/participant record gaps. [R17-4][r17-6-r17-4] |
| R17-4 live volunteer receipt and campaign isolation | NOT PROVEN | Environment owner supplies approved route, Minden operator supplies controlled synthetic receipt channel and acceptance engineer reconciles by December 18 CST. [R17-4][r17-6-r17-4] |
| R17-4 proof procedure, campaign scope and December 19 statement | PROVEN | Prepared route-specific proof, local Parent/Self readiness receipts and closing owners for the Saturday, December 19 event. [R17-4][r17-6-r17-4] |
| R17-5 Outreach staff recipient verification | NOT PROVEN | Access administrator supplies canonical identity and scoped receipt. The authorized holder records authenticated rendering when transport clears. [R17-5][r17-6-r17-5] |
| R17-5 Huntsville city lead grant and recipient verification | NOT PROVEN | Authorized SowGo operator owns grant readback and holder owns authenticated rendering. R17-5 owns this proof for the round. [R17-5][r17-6-r17-5] |
| R17-5 existing Outreach manager recipient verification | NOT PROVEN | Access administrator reconciles installed scopes and prior audit, then authorized holder verifies session. [R17-5][r17-6-r17-5] |
| R17-5 pending Outreach manager grant and recipient verification | NOT PROVEN | Auth and authorized grant operators own provisioning and effective scope. Recipient verifies only after completion in the approved route. [R17-5][r17-6-r17-5] |
| R17-5 Bessemer and Minden grant packages | PROVEN | Shapes recorded from checked-in controls and current read-only assignment state. The agent also recorded 94 local synthetic session assertions and 95 database/security checks. [R17-5][r17-6-r17-5] |
| R17-5 Bessemer campaign bridge and Minden reviewed replay adoption | NOT PROVEN | Current Bessemer campaign/bridge absent. Outreach engineering owns legacy mapping and operator adoption of the checked-in replay correction. [R17-5][r17-6-r17-5] |
| R17-5 repo visibility | PROVEN | “GitHub reports eaglevisiondigital/championlife as public, resolving the earlier private panel record.” [R17-5][r17-6-r17-5] |
| R17-6 Partner prior results and local readiness | PROVEN | Round 16 statement recovered. Current synthetic run `17 pass, 0 fail, 0 skipped`. [R16 evidence][r17-6-r16] · [Partner exact tests][r17-6-partner-tests] |
| R17-6 eligible Partner app, isolated backend and fixture | NOT PROVEN | Identified missing pin and no eligible release metadata. Partner release and Supabase owners supply authoritative deploy, migration and fixture, with managed egress after approval. [Partner source][r17-6-partner-build] · [Gate 0 config][r17-6-gate0] |
| R17-6 Partner final statement and one-pass procedure | PROVEN | Issued with one hosted verdict and owner for each case above. [Historical case definitions][r17-6-partner-cases] |
| R17-6 Roddy prior results and local readiness | PROVEN | Round 16 statement recovered. Current corrected local suites passed 129 database/security and 292 DOM checks. [Reviewed correction][r17-6-roddy-fix] |
| R17-6 corrected Roddy deploy, isolated backend and fixture | NOT PROVEN | The Platform preview owner supplies the corrected immutable deploy and match to the approved isolated fixture and scoped session. [Roddy deployment][r17-6-roddy-deploy] · [Reviewed correction][r17-6-roddy-fix] |
| R17-6 Roddy final statement and one-pass procedure | PROVEN | Issued with five hosted scope and five authorization verdicts and owners above. [Prior canonical procedure][r17-6-r15] |
| R17-6 archive file-by-file and full SHA-256 | PROVEN | Pinned rebuild byte-identical. Main rebuild compared 18 entries, 17 matched and one source-only manifest change. [Retained ZIP][r17-6-archive] · [Pinned builder][r17-6-zip-builder] |
| R17-6 isolated project and draft procedure | PROVEN | Confirmed Netlify project and the original package, six-step draft procedure below. [Isolated project][r17-6-isolated] |
| R17-6 production state and hold procedure | PROVEN | `6b0c4de11dd24fb07cc5c9ef` current/ready, four-step current control readback below. [Netlify current deploy][r17-6-production] |
| R17-6 all 43 prior open items, consolidated record and David list | PROVEN | Full reconciliation and six David-owned items below, with reports pinned individually. [Round 16 source table][r17-6-r16] |
| R17-6 exact-main current green totals | NOT PROVEN | Independent GitHub readback shows zero check runs, legacy `pending` with zero statuses, and zero workflows. The GitHub/CI owner supplies the historical ten-check receipt for this exact SHA. [GitHub main checks][r17-6-main-checks] |
| David (a) | DAVID-STEP-ONLY | PR #178 choice A or B. [R17-3][r17-6-r17-3] |
| David (b) | DAVID-STEP-ONLY | Current production-build hold control readback. [Production project configuration][r17-6-production-config] |
| David (c) | DAVID-STEP-ONLY | Authorized isolated draft upload. [Isolated project][r17-6-isolated] |
| David (d) | DAVID-STEP-ONLY | Bessemer city lead login input through the approved private route. [R17-5][r17-6-r17-5] |
| David (e) | DAVID-STEP-ONLY | Minden host login input plus campaign-limited scope choice. [R17-5][r17-6-r17-5] |
| David (f) | DAVID-STEP-ONLY | Authenticated environment owner route for the exact-host egress scope and readback. [R17-2][r17-6-r17-2] |

## Round 16 open-item reconciliation

The 43 named rows below correspond one-for-one to the Round 16 NOT PROVEN rows, in their published order. The named receipt or owner in the current verdict is carried on each row. [Published Round 16 table][r17-6-r16] · [Round 17 establishment][r17-6-r17-1]

| # | Round 16 open item | Round 17 disposition |
| --- | --- | --- |
| 1 | PP08 private storage | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 2 | PP09 own designated area | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 3 | PP10 required tag | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 4 | PP11 reciprocal isolation | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 5 | PP12 staff versus participant | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 6 | PP13 scoped content | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 7 | PP14 tag removal | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 8 | PP15 linked identity revocation | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 9 | PP16 publishing | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 10 | PP17 event registration | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 11 | PP18 configured areas and workflows | Carried. The Partner final statement above names the owner and exact finishing evidence on this row. |
| 12 | Leadership dashboard rendering | Carried. The Roddy final statement above names the owner and exact finishing evidence on this row. |
| 13 | Giving by fund | Carried. The Roddy final statement above names the owner and exact finishing evidence on this row. |
| 14 | Period comparisons | Carried. The Roddy final statement above names the owner and exact finishing evidence on this row. |
| 15 | Fund totals | Carried. The Roddy final statement above names the owner and exact finishing evidence on this row. |
| 16 | Summary export | Carried. The Roddy final statement above names the owner and exact finishing evidence on this row. |
| 17 | Donor detail | Carried. The Roddy final statement above names the owner and exact finishing evidence on this row. |
| 18 | Refund detail | Carried. The Roddy final statement above names the owner and exact finishing evidence on this row. |
| 19 | Refund mutation | Carried. The Roddy final statement above names the owner and exact finishing evidence on this row. |
| 20 | Merchant configuration | Carried. The Roddy final statement above names the owner and exact finishing evidence on this row. |
| 21 | Staff administration | Carried. The Roddy final statement above names the owner and exact finishing evidence on this row. |
| 22 | R16-1 six supplied Round 15 finish prefixes | Record gap. Round 15 sweep owner supplies the six original full SHAs or contemporaneous source sweep. [R17-1][r17-6-r17-1] |
| 23 | R16-1 Round 15 owner task final and original permission card | Record gap. Round 15 task owner supplies the owner transcript and approval card privately. [R17-1][r17-6-r17-1] |
| 24 | R16-1 Round 15 exact-main 10-check, R15-3 10/10 and R15-4 fresh-CI 3/3 tallies | Record gap. CI and task owners supply exact GitHub run records for the reported main and candidate tallies. [R17-1][r17-6-r17-1] |
| 25 | R16-2 qualified alternate hosted route | Carried. Acceptance engineer runs the matched candidate via isolated CI or approved origin after environment access is enforced. [R17-2][r17-6-r17-2] |
| 26 | R16-2 hosted dashboard and reciprocal city isolation | Carried. Managed environment owner resolves CONNECT and acceptance engineer runs both city directions on the exact deploy. [R17-2][r17-6-r17-2] |
| 27 | R16-2 #179 completion merge via PR #181 | Carried. PR #181 remains draft at the verified #179 source. Merge operator acts after exact hosted acceptance and required CI stand. [R17-2][r17-6-r17-2] |
| 28 | R16-2 carried recipient and Minden staff sessions | Carried. Authorized recipients and acceptance engineer produce scoped sessions after routing, grants and the applicable merge gate. [R17-2][r17-6-r17-2] · [R17-5][r17-6-r17-5] |
| 29 | R16-3 Path A protected inventory clear and green candidate CI | Carried. Integration/CI owner reconciles the two reviewed pins and base Bessemer legacy assertion and gets exact-A CI. [R17-3][r17-6-r17-3] |
| 30 | R16-3 Path B protected inventory clear and green candidate CI | Carried. Integration/CI owner reconciles the two reviewed pins and gets exact-B CI. [R17-3][r17-6-r17-3] |
| 31 | R16-3 Path A merge-readiness | Carried. Repo/CI owners clear technical gates, Netlify owner supplies the control, David chooses the scope. [R17-3][r17-6-r17-3] |
| 32 | R16-3 Path B merge-readiness | Carried. Repo/CI owners clear technical gates, Netlify owner supplies the control, David chooses the scope. [R17-3][r17-6-r17-3] |
| 33 | R16-4 Minden live attendee Parent submission and one-campaign isolation | Carried. Managed environment owner supplies route, acceptance engineer records isolated registration by December 18 CST. [R17-4][r17-6-r17-4] |
| 34 | R16-4 Minden live Self signer guidance | Carried. Managed environment owner supplies route, acceptance engineer records guidance and retry by December 18 CST. Source owner supplies the historical missing error receipt if available. [R17-4][r17-6-r17-4] |
| 35 | R16-4 Minden live volunteer submission and one-campaign isolation | Carried. Environment owner supplies route, Minden operator supplies controlled receipt channel and acceptance engineer reconciles by December 18 CST. [R17-4][r17-6-r17-4] |
| 36 | R16-5 confirmed Outreach staff recipient sign-in | Carried. Outreach access administrator reconciles canonical identity and campaign scopes, authorized holder records session after route clearance. [R17-5][r17-6-r17-5] |
| 37 | R16-5 Huntsville lead effective grant and recipient sign-in | Carried. Authorized SowGo access operator resolves grant, authorized account holder records session. R17-5 owns verification. [R17-5][r17-6-r17-5] |
| 38 | R16-5 existing Outreach manager recipient sign-in and verified scope | Carried. Access administrator reconciles installed scope and audit, authorized account holder records session. [R17-5][r17-6-r17-5] |
| 39 | R16-5 pending Outreach manager effective grant and recipient sign-in | Carried. Auth and authorized access administrators perform verified provisioning and grant, authorized account holder records session. [R17-5][r17-6-r17-5] |
| 40 | R16-5 Bessemer campaign bridge and Minden audited replay adoption | Carried. Outreach engineering owns Bessemer mapping and adoption of the reviewed replay correction. [R17-5][r17-6-r17-5] |
| 41 | R16-6 Partner accepted deploy and isolated project/fixtures | Record gap. Partner release owner supplies immutable app and route evidence, Supabase organization owner supplies authoritative isolated backend, migration and fixture. |
| 42 | R16-6 Roddy corrected immutable deployment and canonical scoped fixture | Record gap. Platform preview owner supplies corrected ready deploy and route/backend pin, preview fixture owner supplies canonical session and period. |
| 43 | R16-6 current main exact-SHA green check receipt | Record gap. GitHub/CI owner supplies exact-main historical/current check-run receipt. |

## David's six carried items

### (a) PR #178 scope

Should the eventual PR #178 squash carry only the three registration pages, or those pages plus the Huntsville safety test?

**Path A.** Carry the relationship-only Bessemer and Huntsville EN/ES registration pages. The three hosted page receipts and simulated `[skip netlify]` squash stand. The repository integration/CI owner resolves the two inventory pins and legacy Bessemer base assertion, then proves exact-candidate CI. The Netlify owner confirms the production-build control. Choosing A preserves the four-file candidate as an unmerged review record. [Path A proofs][r17-6-r17-3]

**Path B.** Carry the same pages with the reviewed test that preserves the Bessemer source equality checks outside the accepted form edits. The test stays in the repository test suite and the two public builds match. The three hosted page receipts and held squash simulation stand. The repository integration/CI owner resolves the two inventory pins and proves exact-candidate CI. The Netlify owner confirms the build control. Choosing B preserves the three-file candidate as an unmerged review record. [Path B proofs][r17-6-r17-3]

The supplied merge and build-hold decisions stand. The sole remaining scope decision is the one-word reply **A** or **B**. The technical prerequisites above determine when the authorized merge can proceed after the choice. [Decision package][r17-6-r17-3]

### (b) Production-build hold readback

1. In the authenticated `championlifechurch` project `2b2af9ba-7001-4e96-9aef-44f012cc4397`, filter Deploys to Production and record current deploy ID and commit with the live status. [Production deploys][r17-6-production-deploys]
2. Open **Project configuration → Developer settings → Continuous deployment**. Record the production branch, Deploy Previews setting and current production-only build control in Build settings and Branches and deploy contexts. Record any missing field. [Production settings][r17-6-production-config]
3. If the control is unavailable, filter Deploys to Production and Unsuccessful. Inspect exact main candidates `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. Record a matching deployment URL, site context, full SHA and the exact skipped-for-`[skip netlify]` reason, or the absence of applicable entries. [Round 16 procedure][r17-6-r16]
4. Return the settings or matching skip receipts with the live deployment line and whether the list shows a new production build. Report unreadable fields. [Production deploys][r17-6-production-deploys]

### (c) Isolated Netlify draft upload

1. In David's authenticated session, download the pinned ZIP via GitHub **Download raw file**. With Node.js 22.13.0 or later, run `npx --yes netlify-cli@27.20.1 status`. Use that CLI's `login` if needed. [Retained ZIP][r17-6-archive]
2. Verify the isolated site is `champion-life-unified-outreach-acceptance`, site `d0881861-fcf6-4b7a-99ce-57802983f986`. [Isolated project][r17-6-isolated]
3. From the download directory, verify the full hash and unpack into a fresh directory.

   ```sh
   printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
     'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
   draft_dir="$(mktemp -d)" &&
   unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
   cd "$draft_dir"
   ```

4. From the unpacked directory, explicitly upload as a draft. The pinned CLI command definition was inspected and supports `--no-build` and `--draft`.

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message "Round 17 registration acceptance 34b1bdce 4abee81f"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url` and `logs`. Confirm Ready and draft in Deploys and open its unique URL. If a receipt is missing, read the exact deploy error before retrying. [Isolated deploy list][r17-6-isolated]
6. Check `/bessemer/`, `/huntsville/` and `/huntsville/es/` at desktop and mobile widths, the two Huntsville language links, `X-Robots-Tag: noindex, nofollow` and CSP `connect-src 'none'`. Any optional synthetic submit should show localized failure with zero Auth or registration requests. Record complete route evidence and draft ID. Keep the deployment in draft. [Prior upload procedure][r17-6-r16]

### (d) Bessemer city-lead input

David input needed: the login/Auth email for Pastor Chris (Bessemer). Use the authorized private channel for the value. The `outreach_coordinator` shape is staged. Outreach engineering owns the missing campaign bridge before a scoped grant can execute. [Grant preparation][r17-6-r17-5]

### (e) Minden host inputs

David input needed: the Waller account email for Living Word Minden. Supply it through the authorized private channel with one scope choice.

- `host_pastor` gives read-only Minden roster and summaries.
- `local_coordinator` opens the Minden roster, registration corrections and check-in.

Both options exclude export and apply solely to campaign `d26b8337`, through December 19 at 2 p.m. CST. The current campaign has zero active assignments. [Grant preparation][r17-6-r17-5] · [Campaign evidence][r17-6-r17-4]

### (f) Active preview egress

The bundle reports approval in the prior task for four destinations plus PR #181's immutable host. The committed Round 16 confirmation returned `INVALID_ARGUMENT`, “The confirmation did not complete. No settings changed.” Round 17 tried the narrower confirmation for the PR #181 immutable host only, with the preset retained. It also returned `INVALID_ARGUMENT`, “The confirmation did not complete. No settings changed.” The final observed policy was restricted and enforced at revision 1, `allowed_hosts=[]`, `presets=["package_managers"]`. The exact host still returned `HTTP 000; CONNECT 403`, curl exit 56. [Prior routes][r17-6-r16-2] · [Current routes][r17-6-r17-2]

1. The authorized owner verifies the active task environment and confirms the exact named scope in the environment owner controls. The restricted policy retains `package_managers`. Confirm the two historical preview hosts `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` and `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app`, the two public sites `sowgo.org` and `championlifefwb.com`, and PR #181's immutable host `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` as separately confirmed and needed. [Exact current route record][r17-6-r17-2]
2. Return the authorized confirmation and current enforced readback from this instance. The environment owner resolves the mismatch when the route still stops at CONNECT. [Exact current route record][r17-6-r17-2]
3. The acceptance engineer records origin status and rendering once the changed scope takes effect, then runs the exact-head hosted synthetic browser pack on PR #181. A reachable origin returning an application error goes to the Netlify/site owner. Other preview projects need separately verified isolated app and backend bindings before use. [Hosted one-pass pack][r17-6-r17-2]

## Decisions already recorded

The supplied November 29 05:39 grant, November 29 20:44 PR #179 and #180 approvals, 09:23 build-hold authorization, 08:52 Minden release and corrective-surface authority, Huntsville replication default and 16:20 manager login inputs remain decided in the supplied record. The merged #180 code and PR #179 completion status are verified on GitHub. [R16 record][r17-6-r16] · [PR #180][r17-6-pr180] · [PR #181][r17-6-pr181]

The live giving switch stays outside this round. The supplied record says David requested Will's written multi-MID confirmation November 30 and awaits it. The sequence remains written confirmation, David's secure key entry, genuine sandbox run and reconciliation. GiveHub stays live, with the multi-fund config reading `window.CHAMPION_NMI_GIVING=null;` on main. [Current main][r17-6-main]

## Finish readback

GitHub `refs/heads/main` reads `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The current independent GitHub readback shows `total_count=0` check runs, legacy status `pending` with `statuses=[]`, and `workflow_runs=[]` for that SHA. The GitHub/CI owner can supply the historical ten-check receipt for this exact SHA. The #179 integration commit is absent as a main ancestor, `git merge-base --is-ancestor` exit 1, and `.github/workflows/sowgo-hosted-dashboard.yml` is present on the integration ref and absent from main. PR #181 remains draft at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Netlify reports live production deploy `6b0c4de11dd24fb07cc5c9ef`, ready, from `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. [Main][r17-6-main] · [Main checks][r17-6-main-checks] · [PR #181][r17-6-pr181] · [Current live deploy][r17-6-production]

The round recovered the published evidence and all 43 prior open entries, verified both PR #178 candidate scopes and their matching hosted archive, confirmed Minden's public route and current intake settings, staged named access and grant packages, and verified every entry of the isolated archive. Exact-host managed egress, exact-head hosted #181 acceptance and the #179 merge, both PR #178 readiness sets, three live Minden receipts, recipient sessions, Partner and Roddy isolated deployments and hosted receipts, and the exact-main green check tally retain named owners. The available local, hosted and control-plane evidence is identified per item above. [R17-1][r17-6-r17-1] · [R17-2][r17-6-r17-2] · [R17-3][r17-6-r17-3] · [R17-4][r17-6-r17-4] · [R17-5][r17-6-r17-5]

[r17-6-r17-1]: https://github.com/eaglevisiondigital/championlife/blob/7fc9d0066d469bb222e4a3aad1cc851d7fce069c/docs/acceptance/round-17/r17-1-round16-establishment.md
[r17-6-r17-2]: https://github.com/eaglevisiondigital/championlife/blob/6137317ccdbcfdaa778725726ac8b58431a4896d/docs/acceptance/round-17/r17-2-pr179-completion.md
[r17-6-r17-3]: https://github.com/eaglevisiondigital/championlife/blob/f6b5056e9f975a212491194aa56f449c67bed8cf/docs/acceptance/round-17/r17-3-pr178-scope-paths.md
[r17-6-r17-4]: https://github.com/eaglevisiondigital/championlife/blob/ad6d7ead20e406bf8ebeec34c64f887eecf5a295/docs/acceptance/round-17/r17-4-minden-closeout.md
[r17-6-r17-5]: https://github.com/eaglevisiondigital/championlife/blob/6c60aff6b2af03a53e154546bbd63f5f0133fd31/docs/acceptance/round-17/r17-5-named-access.md
[r17-6-r16]: https://github.com/eaglevisiondigital/championlife/blob/01eb6182568e5c75330a1bccd85c29184dbfabd0/docs/acceptance/round-16/r16-6-closeout-consolidation.md
[r17-6-r16-2]: https://github.com/eaglevisiondigital/championlife/blob/38e19dcc29e252e58684429b47121eef2d3b9077/docs/acceptance/round-16/r16-2-pr179-completion.md
[r17-6-r15]: https://github.com/eaglevisiondigital/championlife/blob/4e3ba9db7c8be967c06fbaac34e1305a3cf770ad/docs/acceptance/round-15/r15-6-partner-roddy-closeout.md
[r17-6-r14-access]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md
[r17-6-partner-build]: https://github.com/eaglevisiondigital/championlife/tree/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview
[r17-6-partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[r17-6-partner-tests]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/backend-tests/partner-platform-preview.test.mjs
[r17-6-partner-record]: https://github.com/eaglevisiondigital/championlife/blob/d518db35932fc90190b4b9932b43c6716675babd/tools/partner-platform-preview/acceptance/R14-HOSTED-ACCEPTANCE.md
[r17-6-gate0]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/config/platform/acceptance-targets.json
[r17-6-roddy-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83
[r17-6-roddy-fix]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md
[r17-6-origin-archive]: https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip
[r17-6-archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[r17-6-zip-builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[r17-6-isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[r17-6-production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[r17-6-production-deploys]: https://app.netlify.com/projects/championlifechurch/deploys
[r17-6-production-config]: https://app.netlify.com/projects/championlifechurch/configuration/deploys
[r17-6-pr180]: https://github.com/eaglevisiondigital/championlife/pull/180
[r17-6-pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[r17-6-main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[r17-6-main-checks]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/checks

</details>
