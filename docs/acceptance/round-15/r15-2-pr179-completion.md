# R15-2 · Complete PR #179 through PR #181

## Disposition

PR [#181][pr] is the completion vehicle. It is an open, mergeable draft from `codex/sowgo-dashboard-verification-20261129` at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` into `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The merge simulation passed and all three fresh Round 15 Actions attempts passed on these exact refs. Hosted city-isolation output is outstanding. The completion merge remains stopped, and the November 29 20:44 CST approval remains unspent. The PR #179 dashboard workflow and browser tests are still outside `main`. [PR files][pr-files] · [Main readback][main]

## Round 14 record and live checks

The available R14-2 committed report at `215f1bc264574428413705c0581acc4c18c3b6d9` quotes its old dashboard target and failure exactly. R15-1's request for owner task `6b0d6ac7` returned `403 Forbidden; content-type=text/plain; body=Domain forbidden`. The owner transcript is recoverable through the owner's authenticated task history or an export. Where the transcript is unavailable, the quotations below come from the committed report. [R14-2][r14-2]

```text
dashboard exit 1
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/staff-outreach-registration.html
curl exit 56
curl: (56) CONNECT tunnel failed, response 403
preview curl_http=000
```

R14-2 closed the failure as “Diagnosed and owned by the Cloud Environment network-policy operator.” Its report identifies the HTTPS proxy rejection before the origin received a request, corroborated in Chromium and curl. The source captured redirect-route Chromium failures for `sowgo.org/register`, `sowgo.org/go`, `sowgo.org/minden/`, and `championlifefwb.com/minden-serve` at the same tunnel. R14-2 also records that the old preview had been bound to PR #178 commit `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and `outreach-registration-form.js` differed from the proposed #181 tree by 12 added and 11 removed lines. The original workflow targets pull requests into the integration branch and selects the original #179 feature branch. This explains why the old host and workflow cannot establish #181 acceptance. [R14-2 diagnosis][r14-2] · [Original workflow][workflow]

Round 11's approval (November 29, 20:21 CST) covered immutable hosts `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` and `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`, `sowgo.org`, and package-manager domains. Its finish records no enforced-policy change and proxy CONNECT 403. Round 13's approval (22:41 CST) added `championlifefwb.com`. Confirmation returned “The confirmation did not complete. No settings changed.” R14-4 requested that exact scope once, preserving restricted egress and `package_managers`. It returned `INVALID_ARGUMENT` and “Could not verify the selected instance. No settings changed.” Post-attempt status recorded current observations, restricted and enforced, `allowed_hosts: []`, and `presets: ["package_managers"]`. Both approved immutable hosts returned CONNECT 403, HTTP `000`, curl exit `56`. R14-4 closed the confirmation as owned by David's Codex session. [R14-4 and the numbered confirmation procedure][r14-4]

The live GitHub read reconciles Round 14's three green Actions workflows and the finish tally of six of seven checks. GitHub returned six check runs and a separate successful Netlify deploy-preview status. Six results are successful, one is neutral, and zero failed. All Actions attempts below began November 30 at 12:26:59 UTC and used `run_attempt=1` on `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [Checks][checks]

| Check | Record | Result |
| --- | --- | --- |
| Shared Platform Gate 0 native upgrade · `native-upgrade` | [46418739224 / 141848084272][gate0] | `completed / success` |
| NMI Friday integration candidate · `integration` | [46418739423 / 141848084161][nmi] | `completed / success` |
| Isolated Outreach candidate · `isolation` | [46418739197 / 141848083830][outreach] | `completed / success` |
| Redirect rules · championlifechurch | [141848110272][deploy] | `success`; “All redirect rules processed without errors.” |
| Header rules · championlifechurch | [141848104185][deploy] | `success`; “All header rules processed without errors.” |
| Pages changed · championlifechurch | [141848099578][deploy] | `neutral`; “All files already uploaded by a previous deploy with the same commits.” |
| `netlify/championlifechurch/deploy-preview` | [Deploy Preview][deploy] | `success` |

The terminal's GitHub REST and GraphQL commands returned `Forbidden`. The GitHub connector accepted a targeted rerun for each of the three single-job workflows and returned `success: true` for each request. The new attempt used the exact same head and GitHub merge ref and made no Git ref change. The Checks API and Actions jobs API agree on the latest results. All three job logs show `HEAD is now at f903b4f Merge a5b87829c01e40ed2e0c8955ee72bc6d404d1a83 into 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. [Actions checks][checks]

| Fresh Round 15 check | Run attempt / job | Completed UTC | Result |
| --- | --- | --- | --- |
| Shared Platform Gate 0 native upgrade · `native-upgrade` | [46418739224 / 2 / 142068119060][gate0-r15] | 18:09:13 | `completed / success`; “82 Gate 0 upgrade/regression checks passed” |
| Isolated Outreach candidate · `isolation` | [46418739197 / 2 / 142068239556][outreach-r15] | 18:11:48 | `completed / success`; “61 Huntsville registration checks passed”, “94 Phase C DOM checks passed”, “95 Phase C database/security checks passed” |
| NMI Friday integration candidate · `integration` | [46418739423 / 2 / 142068201794][nmi-r15] | 18:13:32 | `completed / success`; locked build, backend suite, frozen local suites, native concurrency, Deno check and `git diff --check` |

The latest redirect and header checks and deploy-preview status remain successful, with Pages changed still neutral. The refreshed PR read still returned `state=open`, `draft=true`, `mergeable=true`, and the same head, base, and merge-ref SHAs. [PR checks][checks] · [PR metadata][pr]

## Merge simulation and scope

GitHub's fetched PR merge ref has the same tree as the successful local merge simulation. The diff from live `main` lists exactly four paths. The seven paths GitHub lists on the PR use a merge-base comparison. The other three paths already agree with current `main` after the simulated merge. [PR files][pr-files]

```text
refs/heads/main     34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
refs/pull/181/head  a5b87829c01e40ed2e0c8955ee72bc6d404d1a83
refs/pull/181/merge f903b4fcc6ea66f0794dee67a2474eb773dc0eb0
merge-tree          b6ede1f32267325ca754826b81101f9da486bacb (exit 0)
PR merge tree       b6ede1f32267325ca754826b81101f9da486bacb
git diff --check    exit 0
A .github/workflows/sowgo-hosted-dashboard.yml
M tools/backend-tests/huntsville-registration.test.mjs
A tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
A tools/backend-tests/sowgo-public-routes.browser.mjs
```

The dashboard HTML and all ten repository assets directly linked by that page match between the preview commit and merged tree (`dashboard_page_and_linked_assets_diff_exit=0`). The simulated merge introduces zero changes to giving, checkout or Netlify config. The tracked giving config in the merge tree reads `window.CHAMPION_NMI_GIVING=null;`. The draft already described the #179 payload and preview gate. Its description now also says “The multi-fund checkout stays DEFAULT-DISABLED. GiveHub remains the live giving route.” The metadata update and a subsequent PR read confirmed the same draft state and head and base SHAs. [PR description][pr]

Local validation ran on the exact integration checkout with Node `v24.22.3`, Chromium `156.0.8078.79`, and lockfile dependencies. `npm ci --ignore-scripts --prefix tools/backend-tests` completed. Both browser sources passed `node --check`. The local backend suite exited `0` and printed the following. These are local checks. [Candidate source][candidate]

```text
61 Huntsville registration checks passed
94 Phase C DOM checks passed
95 Phase C database/security checks passed
66 minimal migration safety checks passed
npm_test_exit=0
```

## Route diagnosis and pack boundary

The Netlify connector returned `state=ready`, `context=deploy-preview`, `review_id=181`, `published_at=null`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`, and immutable deploy ID `6b0d6b934ca9d250a75ceb0c` on site `2b2af9ba-7001-4e96-9aef-44f012cc4397`. The immutable candidate host is `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. The historic exact-host approval covers different hosts. [Netlify deploy][deploy]

The current runner observation was restricted and enforced with `allowed_hosts: []` and the `package_managers` preset. A fresh HTTPS GET to `/` on the historically approved `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` returned the following. The old Chromium run was not repeated. [Historic route and cause][r14-2]

```text
curl: (56) CONNECT tunnel failed, response 403
HTTP 000
curl_exit=56
```

The one-pass runner now prepares a temporary harness targeting the immutable #181 build. It preserves the tested assertions and leaves the PR branch files intact. An initial pack preflight detected a transcription error in the old pin (`expected the original immutable origin exactly once`). The pin was corrected to the exact source line, and Bash syntax, Playwright import, and generated Node syntax all passed. The dry-run then exited `0` at the expected boundary. This corrects the harness target. Route clearance and the hosted product result still require evidence. [One-pass runner](r15-2-hosted-acceptance.sh)

```text
Prepared exact-head Chromium harness for https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app
Network boundary: GET https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html awaits exact-host authorization and runner allowlist readback.
```

**Diagnosed and owned by the Cloud Environment network-policy operator.** The inherited proxy blocks the historically approved route, and the current candidate hostname needs a separate exact-host confirmation. The operator must apply and verify that grant for the running instance. The approved-address confirmation procedure is carried as David item (f) below. If the candidate returns a Netlify-origin access response after egress is working, the Netlify preview-access owner handles that distinct response. Hosted acceptance remains pending the first candidate response and Chromium output.

## One-pass hosted acceptance

1. Read GitHub PR #181 and confirm the base, integration head and merge ref named above. Read Netlify deploy `6b0d6b934ca9d250a75ceb0c` on site `2b2af9ba-7001-4e96-9aef-44f012cc4397` and record `ready`, `deploy-preview`, `review_id=181`, the exact `commit_ref` and immutable permalink. Regenerate this pack and simulate again if either Git ref has moved. [GitHub PR][pr] · [Immutable deploy][deploy]
2. On the actual runner, retain restricted networking and `package_managers`, and apply and read back an explicit allowlist grant for `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. Keep the historically approved destinations where required for their own proofs. Record the confirmation response and enforced status. The candidate GET is the dry-run boundary. After clearance, the expected result is HTTP `200` for `/staff-outreach-registration.html`. An origin 401 or 403 hands the response to the Netlify preview-access owner. Proxy CONNECT 403 with HTTP `000` stays with the Cloud Environment operator. [R14-4 exact procedure][r14-4] · [R14-2 candidate scope][r14-2]
3. In a detached checkout of `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`, with Node and Chromium installed, run `npm ci --ignore-scripts --prefix tools/backend-tests` and then `bash /absolute/path/to/r15-2-hosted-acceptance.sh --hosted`. Save the status and output. Require HTTP `200`, the signed-out “Sign In to Continue” gate with no picker or totals, each city's allowed picker and totals, separate check-in rendering, both opposite-city `42501` direct-link denial lines with no restricted heading or totals, and both cities rendered under the synthetic cross-city fixture. The acceptance uses hosted HTML and assets with browser-local synthetic Auth and RPC fixtures. [Runner](r15-2-hosted-acceptance.sh) · [Dashboard assertions][dashboard]
4. Refresh the exact-ref merge simulation and fresh Actions runs above. Complete through PR #181 only when both gates stand, using GitHub's expected-head guard and a merge commit carrying `[skip netlify]`. Verify the new `main` SHA in GitHub, its checks, the four paths listed above, and the production deploy record. The source evidence records local merge planning and an open draft. [PR checks][checks]

## David item (f) · Scoped preview confirmation

The original R14-4 steps are recorded verbatim in its committed report. Apply those steps to the current Round 15 running task, preserve their historical scope, and confirm the separate #181 candidate host in the same authorized scope if the confirmation workflow exposes it. [R14-4 numbered procedure][r14-4]

1. In David's Codex desktop session, open the current Round 15 task's Cloud Environment approval card. If absent, open the running task's Environment settings → Network access, when offered, and verify the running `championlife` instance.
2. Retain **Restricted** and the package-manager preset. Confirm the historically scoped two immutable hosts, `sowgo.org`, and `championlifefwb.com`. Include `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` only under the explicit candidate-host grant. Save and record the exact confirmation response.
3. Read Cloud Environment status in the same task and verify current observations, `restricted`, `enforced`, the granted hosts, and `package_managers`. Route an unchanged scope or instance-verification error to the environment owner with the message.
4. On that runner with its configured proxy, record real HTTP responses for the approved host checks. Run the one-pass pack for the exact #181 host when its grant stands. HTTP `000` with CONNECT 403 leaves the environment step open. A Netlify-origin error establishes egress and is owned by the preview owner.

## Real-session remainders

R15-5 owns the sole Robert Conover recipient-path verification attempt this round. It confirmed a prior Auth sign-in and zero matching assignment/access rows, and both route checks stopped at CONNECT 403 with HTTP `000`. The sign-in and scope proof remains open. R15-2 recorded no named-user attempt. The three carry-forward dispositions are quoted verbatim from R14-2. [R14-2 real-session remainders][r14-2]

- **Robert Conover, R13-10** — “Current access read-back found no assignment. An authorized administrator verifies the approved Huntsville grant. The account holder signs in on the pinned staff dashboard and checks picker, campaign and check-in totals, and Minden denial without records or totals.”
- **Kelsea Johnson, R13-10** — “Account holder compares the dashboard picker, headings and totals to approved assignments and verifies denied links outside that scope. Check cross-city rendering where both assignments are approved.”
- **Minden staff session, R13-10** — “After both Minden visitor receipts, the authorized Minden account holder reconciles registration and volunteer workspaces and checks Huntsville denial without records or totals.”

[pr]: https://github.com/eaglevisiondigital/championlife/pull/181
[pr-files]: https://github.com/eaglevisiondigital/championlife/pull/181/files
[checks]: https://github.com/eaglevisiondigital/championlife/pull/181/checks
[main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[candidate]: https://github.com/eaglevisiondigital/championlife/commit/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83
[dashboard]: https://github.com/eaglevisiondigital/championlife/blob/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/.github/workflows/sowgo-hosted-dashboard.yml
[deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[gate0]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/141848084272
[nmi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/141848084161
[outreach]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/141848083830
[gate0-r15]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/142068119060
[outreach-r15]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/142068239556
[nmi-r15]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/142068201794
[r14-2]: https://github.com/eaglevisiondigital/championlife/blob/215f1bc264574428413705c0581acc4c18c3b6d9/docs/acceptance/round-14/r14-2-pr179-completion.md
[r14-4]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#davids-preview-confirmation-procedure
