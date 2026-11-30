# R17-2 · PR #179 completion through PR #181

PR #181 is the completion vehicle. GitHub returned `state=open`, `draft=true`, `mergeable=true`, `merged=false`, with integration head `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` targeting `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The description identifies the PR #179 dashboard work and states “The multi-fund checkout stays DEFAULT-DISABLED. GiveHub remains the live giving route.” The hosted gate remains open and the conditional merge approval remains unspent. [PR #181][pr]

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

The merge simulation exited `0`, matches GitHub's merge tree, and changes exactly those four paths relative to current `main`. The preview source and simulated merge agree on the dashboard HTML and all eleven directly linked same-site assets. The simulated `assets/js/nmi-giving-config.js` contains `window.CHAMPION_NMI_GIVING=null;`. [Candidate][candidate] [Merge ref][merge]

The Round 16 candidate runs stand on the same base and head. The GitHub Actions connector returned `success` for all three jobs, and each job's log printed `HEAD is now at f903b4f Merge a5b87829c01e40ed2e0c8955ee72bc6d404d1a83 into 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`.

| Check | Run / job | Output from the exact candidate |
| --- | --- | --- |
| Shared Platform Gate 0 native upgrade · `native-upgrade` | [46418739224 / 142118105852][gate] | `success` · “82 Gate 0 upgrade/regression checks passed” |
| Isolated Outreach candidate · `isolation` | [46418739197 / 142118127968][outreach] | `success` · “61 Huntsville registration checks passed”, “94 Phase C DOM checks passed”, “95 Phase C database/security checks passed” |
| NMI Friday integration candidate · `integration` | [46418739423 / 142118037258][nmi] | `success` · “61 Huntsville registration checks passed”, “66 minimal migration safety checks passed”. The generated build, frozen NMI, native, Deno and diff steps reported success. |
| Redirect rules · championlifechurch | 141848110272 | R16 recorded `success`. Current Netlify metadata reports “36 redirect rules processed”. |
| Header rules · championlifechurch | 141848104185 | R16 recorded `success`. Current Netlify metadata reports “6 header rules processed”. |
| Pages changed · championlifechurch | 141848099578 | R16 recorded `neutral`. Current Netlify metadata says “All files already uploaded”. |
| `netlify/championlifechurch/deploy-preview` | [Deploy][deploy] | GitHub combined status returned `success`. |

## Four routes

1. **Four historical destinations.** Round 16 recorded “The confirmation did not complete. No settings changed.” for the combined five-host request, with `INVALID_ARGUMENT`. It recorded `observed_spec_revision=1`, `observations_current=true`, `mode=restricted`, `state=enforced`, `allowed_hosts=[]`, `presets=["package_managers"]`. Its baseline HTTP checks all met `curl: (56) CONNECT tunnel failed, response 403` and `HTTP 000; CONNECT 403`. The Round 11, 13, 14 and 15 confirmation history is in the same record. In this task, the connector also reported current observations, restricted/enforced mode, revision `1`, `allowed_hosts=[]`, and `package_managers`. A single contemporaneous probe per host through this task's inherited proxy returned the transport output below. The earlier scope request stands as the prior attempt. [Round 16 source][r16]
2. **PR #181 immutable host.** The same Round 16 request and post-request readback covered the exact PR #181 host. The attachment reports that the prior approval card for the five destinations and package-manager preset was cleared from 1:48 to 1:50 p.m. CST on November 30, 2026. The task history endpoint returned `403 Forbidden` with `Domain forbidden`, so the task owner holds the gap in the card transcript and exact clearance text. The committed engineer readback records the grant as unapplied, with the same CONNECT failure at the dashboard URL. Current Netlify metadata independently matched `state=ready`, `context=deploy-preview`, `review_id=181`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`, `published_at=null`, and deploy `6b0d6b934ca9d250a75ceb0c`. The current environment's exact dashboard GET failed at the CONNECT boundary below. This round narrowed the request to the one immutable hostname on the current managed instance, retaining restricted mode and `package_managers`. The managed tool returned `INVALID_ARGUMENT` and “The confirmation did not complete. No settings changed.” The independent post-request readback matched the baseline below at revision `1`. [Round 17 lead evidence][lead] [Round 16 source][r16] [Immutable deploy][deploy]
3. **CI-hosted route.** Round 16 recorded “No existing candidate workflow can exercise the exact hosted acceptance.” Round 15 and 16 refreshed the three candidate-only jobs on the same merged ref. The current job steps independently show local suites, with no dashboard invocation. The repository workflow uses `pull_request.branches: [codex/sowgo-dashboard-verification-20261129]` and `if: github.head_ref == 'codex/r2-7-sowgo-hosted-20261129'`. PR #181's actual base and head fail those filters. The browser script also pins the old preview. An approved hosted runner or the exact-host runner below can run the scoped pack. [Round 15 source][r15] [Round 16 source][r16] [Workflow][workflow]
4. **Same build on another approved host.** Round 16 found “No alternate among those four names has the candidate's deploy identity.” Current Netlify lookups identified preview `6b0c8ebaae33973bf3155440` as PR #180 at `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. The connector returned “Failed to fetch API: 404” for `6b0c22ecd8ca064a7ef8ff5`, historically matched to PR #178 at `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. Production reads give `6b0c4de11dd24fb07cc5c9ef` at `c50b2eafa66a0de36b643efdb0c263828c6d60e1` for `championlifefwb.com` and `6b0c4e1365298161d49aa47d` at `e778cf0a999be530a1648a45c8cb8217e719fdb7` for `sowgo.org`. The Champion Life project reports its production deploy as current and ready. Netlify's matching mutable alias is outside the historical exact-host set. [Round 16 source][r16] [PR #181 deploy][deploy] [Champion Life production deploy][production]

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
4. Check out the integration SHA detached. Install the existing lockfile with `npm ci --ignore-scripts --cache /path/to/writable/cache --prefix tools/backend-tests`. Acquire and inspect the [pinned existing runner][pack], then use `CHROME_EXECUTABLE=/usr/bin/chromium bash /absolute/path/to/r15-2-hosted-acceptance.sh --hosted`. Require the signed-out `Sign In to Continue` gate without campaigns or totals, each city's allowed campaigns, totals and separate check-in sections, both reciprocal direct-link `42501` denials with no restricted heading or totals, and both cities under the cross-city fixture. The harness uses hosted dashboard assets and browser-local synthetic Auth and RPC responses. Real-session verification still depends on each account holder or an approved scoped test session and is distinct from the synthetic UI gate.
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

[pr]: https://github.com/eaglevisiondigital/championlife/pull/181
[candidate]: https://github.com/eaglevisiondigital/championlife/commit/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83
[merge]: https://github.com/eaglevisiondigital/championlife/commit/f903b4fcc6ea66f0794dee67a2474eb773dc0eb0
[r15]: https://github.com/eaglevisiondigital/championlife/blob/fec75da14916b433675e46c93821210a20e61695/docs/acceptance/round-15/r15-2-pr179-completion.md
[r16]: https://github.com/eaglevisiondigital/championlife/blob/38e19dcc29e252e58684429b47121eef2d3b9077/docs/acceptance/round-16/r16-2-pr179-completion.md
[lead]: https://github.com/eaglevisiondigital/championlife/blob/7fc9d0066d469bb222e4a3aad1cc851d7fce069c/docs/acceptance/round-17/r17-1-round16-establishment.md#r16-2-verification-routes
[deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/.github/workflows/sowgo-hosted-dashboard.yml
[pack]: https://github.com/eaglevisiondigital/championlife/blob/fec75da14916b433675e46c93821210a20e61695/docs/acceptance/round-15/r15-2-hosted-acceptance.sh
[gate]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/142118105852
[outreach]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/142118127968
[nmi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/142118037258
