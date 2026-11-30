# Round 16 · PR #179 completion through PR #181

## Candidate and prior record

[PR #181][pr] was read from GitHub as open, draft, and mergeable. The target was `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The integration branch `codex/sowgo-dashboard-verification-20261129` was at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. GitHub supplied synthetic merge ref `f903b4fcc6ea66f0794dee67a2474eb773dc0eb0` with those two parents. An independent GitHub PR reread confirmed that the live description accurately identifies PR #179's dashboard work and says “The multi-fund checkout stays DEFAULT-DISABLED. GiveHub remains the live giving route.”

Git transport reported the Round 15 R15-2 branch at `fec75da14916b433675e46c93821210a20e61695`. The branch head differs from the submitted bundle's claimed finish head. The [committed R15-2 report][r15] and [R15 consolidation][r157] are the sources for the following. The separate owner task's complete final text remains a record gap owned by the owner-task record holder.

| Round | Scoped access record |
| --- | --- |
| 11 | The approval at 20:21 CST on November 29 covered two immutable previews and `sowgo.org`, with the package-manager domains preserved. The committed record reports no change in enforcement and CONNECT 403. |
| 13 | The approval at 22:41 CST added `championlifefwb.com`. The result was “The confirmation did not complete. No settings changed.” |
| 14 | The four-host request returned `INVALID_ARGUMENT` and “Could not verify the selected instance. No settings changed.” The readback showed restricted/enforced, `allowed_hosts: []`, and `package_managers`. The earlier Chromium dashboard failed with `net::ERR_TUNNEL_CONNECTION_FAILED` at the PR #178 immutable preview. |
| 15 | The bundle records approval at 12:35 CST on November 30. The R15 consolidation records the scoped request returning `INVALID_ARGUMENT` and “The confirmation did not complete. No settings changed.” The committed R15-2 record quotes `curl: (56) CONNECT tunnel failed, response 403`, `HTTP 000`, and `curl_exit=56` for `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app`. |

R15-2's diagnosis reads “**Diagnosed and owned by the Cloud Environment network-policy operator.** The inherited proxy blocks the historically approved route, and the current candidate hostname needs a separate exact-host confirmation. The operator must apply and verify that grant for the running instance.” Its hosted pack stopped at its dry-run boundary. Its three fresh Actions jobs checked GitHub's candidate merge ref in runner-local suites. Shared Platform Gate 0 printed “82 Gate 0 upgrade/regression checks passed.” Isolated Outreach printed “61 Huntsville registration checks passed”, “94 Phase C DOM checks passed”, and “95 Phase C database/security checks passed.” NMI Friday integration reported lockfile install, generated build, local suites, native concurrency, Deno check, and diff check. R15-2's GitHub tally records six successes, one neutral Pages changed check, and zero failures. Those CI checks do not establish hosted dashboard acceptance.

## Merge simulation

```text
merge-tree=b6ede1f32267325ca754826b81101f9da486bacb
GitHub merge tree=b6ede1f32267325ca754826b81101f9da486bacb
git diff --check: exit 0
A .github/workflows/sowgo-hosted-dashboard.yml
M tools/backend-tests/huntsville-registration.test.mjs
A tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
A tools/backend-tests/sowgo-public-routes.browser.mjs
Linked asset count=11
Dashboard and linked same-site assets diff=0
```

The computed tree matches the GitHub merge-ref tree. The dashboard HTML and all eleven distinct same-site assets directly linked from it match the preview source tree. Giving, payments, and Netlify config have an empty delta against current `main`. The simulated tree's config reads `window.CHAMPION_NMI_GIVING=null;`.

## Fresh candidate CI

The GitHub connector accepted targeted reruns for all three candidate jobs and returned `success: true` for each request. The three [Actions checks][checks] completed successfully in run attempt 3. Each Actions run advertises head `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`; each fresh log prints `HEAD is now at f903b4f Merge a5b87829c01e40ed2e0c8955ee72bc6d404d1a83 into 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`.

| Check | Run / job | Result |
| --- | --- | --- |
| Shared Platform Gate 0 native upgrade · native-upgrade | [46418739224 / 142118105852][gate] | `completed / success`; “82 Gate 0 upgrade/regression checks passed” |
| Isolated Outreach candidate · isolation | [46418739197 / 142118127968][outreach] | `completed / success`; “61 Huntsville registration checks passed”, “94 Phase C DOM checks passed”, “95 Phase C database/security checks passed” |
| NMI Friday integration candidate · integration | [46418739423 / 142118037258][nmi] | `completed / success`; “61 Huntsville registration checks passed”, “66 minimal migration safety checks passed”, generated build, frozen suites, native concurrency, Deno and `git diff --check` |
| Redirect rules · championlifechurch | 141848110272 | `success`; “36 redirect rules processed” |
| Header rules · championlifechurch | 141848104185 | `success`; “6 header rules processed” |
| Pages changed · championlifechurch | 141848099578 | `neutral`; “All files already uploaded” |
| netlify/championlifechurch/deploy-preview | [Preview][deploy] | `success` |

## Hosted routes

The Netlify site is `2b2af9ba-7001-4e96-9aef-44f012cc4397`. Its [deploy record][deploy] gives `state=ready`, `context=deploy-preview`, `review_id=181`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`, `published_at=null`, and immutable deploy ID `6b0d6b934ca9d250a75ceb0c`. The permalink is `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. The GitHub Netlify preview status is `success` and points to its mutable PR alias.

The initial current-run policy read returned `observations_current: true`, `mode: restricted`, `state: enforced`, `allowed_hosts: []`, and `presets: ["package_managers"]`. The fresh baseline request to each endpoint below returned `curl: (56) CONNECT tunnel failed, response 403` followed by `HTTP 000; CONNECT 403`.

| Route | Endpoint exercised |
| --- | --- |
| Historically scoped preview 1 | `https://6b0c8ebaae33973bf3155440--championlifechurch.netlify.app/` |
| Historically scoped preview 2 | `https://6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app/` |
| Historically scoped SowGo site | `https://sowgo.org/` |
| Historically scoped Champion Life site | `https://championlifefwb.com/` |
| PR #181 immutable build | `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html` |

The round submitted one current-task `cloud_environment.request_changes` confirmation covering the four historically approved destinations and the separately identified immutable PR #181 host, retaining restricted access and `package_managers`. The combined request applied the same task-instance confirmation to both exact scopes. It returned `INVALID_ARGUMENT`: “The confirmation did not complete. No settings changed.”

The independent post-request policy readback was:

```text
observed_spec_revision=1
observations_current=true
mode=restricted
state=enforced
allowed_hosts=[]
presets=["package_managers"]
```

Both scopes remain unapplied. The baseline curl outputs above are the current runner transport evidence. With the same policy revision after the single confirmation, the hosted route was left at the recorded boundary. David's authenticated running-task session and the Cloud Environment network-policy operator own confirming the named scope and obtaining its enforced readback. The hosted acceptance engineer owns the subsequent exact-host probe and Chromium evidence.

### CI-hosted route

R15-2's three refreshed checks were Actions jobs on the PR merge ref. Their job definitions and steps have no hosted dashboard invocation. The original [SowGo dashboard workflow][workflow] specifies `pull_request.branches: [codex/sowgo-dashboard-verification-20261129]` and `if: github.head_ref == 'codex/r2-7-sowgo-hosted-20261129'`. PR #181 targets `main` from the integration branch. The original test also pins the old immutable preview rather than the #181 deploy. No existing candidate workflow can exercise the exact hosted acceptance. The targeted Actions refresh covers candidate CI only.

### Other approved hosts

Netlify records `6b0c8ebaae33973bf3155440` as PR #180 head `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. The host for `6b0c22ecd8ca064a7ef8ff5` is tied to prior PR #178 commit `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` by the [Round 15 record][r15]. The fresh connector lookup of that old deploy returned `INVALID_ARGUMENT`. Netlify ties `championlifefwb.com` to production deploy `6b0c4de11dd24fb07cc5c9ef` from `c50b2eafa66a0de36b643efdb0c263828c6d60e1` and `sowgo.org` to production deploy `6b0c4e1365298161d49aa47d` from `e778cf0a999be530a1648a45c8cb8217e719fdb7`. The recognized matching mutable alias is also outside the four existing approval names. No alternate among those four names has the candidate's deploy identity.

## One-pass acceptance

1. Read [PR #181][pr] and [Netlify deploy][deploy] again. Require the exact integration SHA, base SHA, merge ref, deploy ID, review ID, and permalink listed above. Recalculate the merge simulation and refresh CI if either Git head moves.
2. Open this running task's Cloud Environment network settings. Retain **Restricted** and the **package_managers** preset. Apply the two historically approved preview hosts, `sowgo.org`, and `championlifefwb.com`, plus the separately scoped exact immutable PR #181 host when it is approved. Capture the confirmation result and the live policy showing current observations, an enforced restricted scope, and every effective hostname. Submit only that named scope.
3. Check the exact dashboard URL through the configured proxy. Expect HTTP `200`. If proxy CONNECT returns `403` before the origin response, the Cloud Environment operator owns the route. If CONNECT succeeds and the origin returns `401` or `403`, the Netlify preview-access operator owns the origin response.
4. Check out `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` detached. Install lockfile dependencies with `npm ci --ignore-scripts --cache /path/to/writable/npm-cache --prefix tools/backend-tests`. Download the [existing repo runner][pack] from `fec75da14916b433675e46c93821210a20e61695` and run it with `--hosted` using Node and `CHROME_EXECUTABLE=/usr/bin/chromium`. Record HTTP `200`, signed-out “Sign In to Continue” with no list or totals, the Huntsville-only and Minden-only pickers with their expected synthetic totals and separate check-in sections, both reciprocal direct-link `42501` denials without restricted heading or totals, and the cross-city fixture rendering. The harness uses browser-local synthetic Auth and RPC fixtures for frontend behavior. The real-account and backend authorization evidence are separate.
5. After both gates pass, refresh current refs and check that a merge commit with `[skip netlify]` preserves the production hold under the applicable build configuration. Complete PR #181 with GitHub's expected-head guard. Verify the new `main` SHA, its GitHub checks, all four code paths above, and the production deploy record.

The exact detached source pack was dry-run with Chromium available, a working Playwright import, and Bash and generated Node syntax checked. A default npm cache failure `ENOENT` at the unwritable home cache was fixed with a workspace-local cache. The install then reported `added 56 packages in 2s`. The run printed:

```text
34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b refs/heads/main
a5b87829c01e40ed2e0c8955ee72bc6d404d1a83 refs/pull/181/head
f903b4fcc6ea66f0794dee67a2474eb773dc0eb0 refs/pull/181/merge
Prepared exact-head Chromium harness for https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app
Network boundary: GET https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html awaits exact-host authorization and runner allowlist readback.
```

## Verdict and real-session ownership

| Deliverable | Verdict | Evidence or owner |
| --- | --- | --- |
| Exact candidate, description, immutable deploy, and merge simulation | PROVEN | The readbacks and tree equality above identify the proposed build against current `main`. |
| Fresh candidate CI | PROVEN | Three of three exact-head Actions jobs passed in attempt 3. The full head snapshot is six successes and one neutral result, with no failures. |
| Hosted reciprocal city acceptance | NOT PROVEN | **Diagnosed and owned.** Cloud Environment network-policy operator owns enforced exact-host egress. The hosted acceptance engineer owns the browser receipts after the dashboard GET reaches the origin. |
| Completion merge into main | NOT PROVEN | The deployment frontend gate remains open. PR #181 is open and draft, the completion approval is unspent, and `main` still advertises `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. |
| Exact-host one-pass pack | PROVEN | The detached exact-head preflight output and expected live receipts are above. |
| Real-session carry-forward | NOT PROVEN | R16-5 owns the single Huntsville city-lead recipient-path attempt. Previously recorded city-lead, outreach-manager, and Minden staff session remainders remain tracked in the [committed prior record][r15]. |

GitHub's exact-SHA checks endpoint for current main returned `total_count=0`, and combined status returned `pending` with `statuses=[]`. Current main's tree lacks the three added workflow/browser paths shown in the simulation. The production deploy still reads current and ready at `6b0c4de11dd24fb07cc5c9ef` on `c50b2eafa66a0de36b643efdb0c263828c6d60e1`.

[pr]: https://github.com/eaglevisiondigital/championlife/pull/181
[r15]: https://github.com/eaglevisiondigital/championlife/blob/fec75da14916b433675e46c93821210a20e61695/docs/acceptance/round-15/r15-2-pr179-completion.md
[r157]: https://github.com/eaglevisiondigital/championlife/blob/b9eadfa0ae860f19baf1aa1f3d1537deb40746c5/docs/acceptance/round-15/r15-7-consolidation.md
[pack]: https://github.com/eaglevisiondigital/championlife/blob/fec75da14916b433675e46c93821210a20e61695/docs/acceptance/round-15/r15-2-hosted-acceptance.sh
[deploy]: https://app.netlify.com/sites/2b2af9ba-7001-4e96-9aef-44f012cc4397/deploys/6b0d6b934ca9d250a75ceb0c
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/.github/workflows/sowgo-hosted-dashboard.yml
[checks]: https://github.com/eaglevisiondigital/championlife/pull/181/checks
[gate]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/142118105852
[outreach]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/142118127968
[nmi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/142118037258
