# Round 14 PR #179 completion

## Disposition

Completion stopped at the hosted Chromium gate. GitHub `main` remains `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. PR #179 was squashed into `codex/sowgo-dashboard-verification-20261129` at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` in Round 12. Draft PR #181 stages that exact integration head for `main`. All three fresh GitHub Actions workflows completed successfully. David's November 29, 2026, 20:44 CST approval for the completion merge remains unspent. [PR #179](https://github.com/eaglevisiondigital/championlife/pull/179) · [Draft PR #181](https://github.com/eaglevisiondigital/championlife/pull/181)

## Round 13 source record

R13-1 gives the following verbatim outputs and states.

> GitHub returned zero PR workflow runs and zero combined-status entries on the integration head.

> Running the dashboard script with Chromium exited `1` at `page.goto: net::ERR_TUNNEL_CONNECTION_FAILED` on the pinned deploy. The route script exited `1` with the same error for all four recorded routes. A direct HTTPS GET to the pinned preview exited `56` with `CONNECT tunnel failed, response 403` and HTTP `000`.

R13-3 identifies the pinned route as `/staff-outreach-registration.html` on deploy `6b0c22ecd8ca064a7ef8eff5` and records its earlier build binding to PR #178 commit `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The older Chromium job passed the signed-out gate and both city directions on that earlier build. R14-1 attempted the owner task `6b0cf5aa-9a7c-83ea-a980-0f6dbee43011`. The CLI exited `1` with `403 Forbidden; content-type=text/plain; body=Domain forbidden`. Any exact final-message wording held only in that task is a named record gap. It would be recoverable from the owner's authenticated task transcript or an export. [R13-1](https://github.com/eaglevisiondigital/championlife/blob/59d6fdef1fd6b18f0c21e1551157f58c2f664fe5/docs/acceptance/round-13/r13-1-establishment.md#integration-readiness) · [R13-3](https://github.com/eaglevisiondigital/championlife/blob/2fb2053327b723835a11e71fb143bc82d792f899/docs/acceptance/r13-3-sowgo-dashboard.md) · [Archived Chromium job](https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629)

The Round 11 approval at 20:21 CST covered the two pinned preview hosts, `sowgo.org`, and package-manager domains. Its finish record states “Cloud Environment access request did NOT change enforced network policy; hosted checkout NOT established (proxy CONNECT 403).” The Round 13 approval at 22:41 CST added `championlifefwb.com` and returned “The confirmation did not complete. No settings changed.” R14-4 made the single scoped request for this round and received “Could not verify the selected instance. No settings changed.” with `INVALID_ARGUMENT`. The current environment status returned current observations, restricted policy in enforced state, an empty custom allowlist, and only the package-manager preset. [Round 12 record of Round 11 approval](https://github.com/eaglevisiondigital/championlife/blob/8d640d371b01e4ce7e65038e051d56754534367f/docs/acceptance/r12-3-sowgo-readiness.md#interactive-boundary-and-one-pass-acceptance) · [R13 consolidation](https://github.com/eaglevisiondigital/championlife/blob/84773c23baeea6aba31ba02d85ba7be5e7ca452e/docs/acceptance/round-13/r13-10-consolidation.md)

## Route diagnosis and candidate preview

The project harness ran once from the exact integration checkout, using the inherited network settings, Node `v24.22.3`, Chromium `156.0.8078.79`, and the lockfile dependencies. The fixtures use browser-local Auth and RPC data.

```text
dashboard exit 1
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/staff-outreach-registration.html
curl exit 56
curl: (56) CONNECT tunnel failed, response 403
preview curl_http=000

public route harness exit 1; excerpts
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://sowgo.org/register
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://sowgo.org/go
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://sowgo.org/minden/
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://championlifefwb.com/minden-serve
```

**Diagnosed and owned by the Cloud Environment network-policy operator.** The HTTPS proxy denied CONNECT in two independent clients before the preview received a page request. The enforced allowlist and the failed Round 14 confirmation explain the reproduced browser error. The route fix requires a current, enforced, exact-host grant on the actual runner or an authorized operator's runner with equivalent route access. The latest public-route harness exited before any route rendered.

The Netlify connector returned `Failed to fetch API: 404` both for the historic deploy ID `6b0c22ecd8ca064a7ef8eff5` and for the same ID scoped to site `2b2af9ba-7001-4e96-9aef-44f012cc4397`. This leaves current availability of that old deploy unestablished. Git comparison of the old preview source and the current proposed merge tree also shows 12 added and 11 removed lines in the dashboard-loaded `assets/js/outreach-registration-form.js`. The page and ten other explicitly linked local assets match. Netlify independently records the other initially approved deploy, `6b0c8ebaae33973bf3155440`, under PR #180 at `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`.

Draft #181 generated a new Netlify deploy. The Netlify read-back returned these fields.

```text
id=6b0d6b934ca9d250a75ceb0c
site_id=2b2af9ba-7001-4e96-9aef-44f012cc4397
state=ready
context=deploy-preview
review_id=181
branch=codex/sowgo-dashboard-verification-20261129
commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83
published_at=null
permalink=https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app
```

The new immutable origin binds to the exact integration head and needs its own explicit grant. It was left unprobed under the current scope. The repository's hosted workflow listens to pull requests targeting the integration branch and requires the original #179 feature branch. Its browser script pins the earlier #178 deploy. Its old run cannot provide new output for #181. The one-pass pack retargets a temporary script after a new exact-host grant. Local validation passed for Bash syntax, the Node substitution, and syntax of the generated script. [New deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c) · [Hosted workflow](https://github.com/eaglevisiondigital/championlife/blob/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/.github/workflows/sowgo-hosted-dashboard.yml)

## Merge simulation and current-head CI

GitHub advertised both refs at the start and on the readiness refresh. Integration and `main` are two commits ahead and two behind each other. The clean local simulation and GitHub's draft merge ref produced the same tree.

```text
git rev-list --left-right --count <main>...<integration>     2    2
git merge-tree --write-tree <main> <integration>             b6ede1f32267325ca754826b81101f9da486bacb  (exit 0)
refs/pull/181/head                                          a5b87829c01e40ed2e0c8955ee72bc6d404d1a83
refs/pull/181/merge                                         f903b4fcc6ea66f0794dee67a2474eb773dc0eb0
PR merge tree                                               b6ede1f32267325ca754826b81101f9da486bacb
git diff --check <main> <PR merge ref>                     (exit 0)
```

The proposed tree would add the hosted workflow and both browser scripts and update `tools/backend-tests/huntsville-registration.test.mjs`. Both browser scripts and their workflow remain outside `main`. [GitHub comparison](https://github.com/eaglevisiondigital/championlife/compare/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b...a5b87829c01e40ed2e0c8955ee72bc6d404d1a83) · [PR files](https://github.com/eaglevisiondigital/championlife/pull/181/files)

The integration head opened this round with zero PR workflow runs and zero combined statuses. The draft base is exact `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. Actions then reported three fresh `pull_request` runs at 12:26:59 UTC on November 30 on the exact integration head. The jobs use GitHub's PR merge ref. Netlify returned successful redirect and header checks and a neutral Pages changed check on the deploy preview. The deploy read-back remained unpublished. The Netlify project independently returned current deploy `6b0c4de11dd24fb07cc5c9ef`, state `ready`, still the published production deploy. The live Checks and combined-status APIs returned zero checks and statuses on the unchanged main SHA during this handoff. The bundle records the historical ten checks for the #180 merge. [Actions checks](https://github.com/eaglevisiondigital/championlife/pull/181/checks)

The exact integration checkout also passed both Node syntax checks and `npm test --prefix tools/backend-tests` (exit `0`). Test output included these lines.

```text
61 Huntsville registration checks passed
94 Phase C DOM checks passed
95 Phase C database/security checks passed
66 minimal migration safety checks passed
```

GitHub reported `status=completed` and `conclusion=success` for all three runs and jobs.

| Workflow | Run and job | UTC completion | Result |
| --- | --- | --- | --- |
| Shared Platform Gate 0 native upgrade | [46418739224 / 141848084272](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/141848084272) | 12:27:39 | `completed / success` |
| Isolated Outreach candidate | [46418739197 / 141848083830](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/141848083830) | 12:30:09 | `completed / success` |
| NMI Friday integration candidate | [46418739423 / 141848084161](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/141848084161) | 12:32:22 | `completed / success` |

The NMI job API reports success for the locked build check, backend suite, frozen local suite, native concurrency group, Deno check, and diff check. These runs satisfy the fresh integration CI gate. Hosted Chromium is still required. Draft #181 is open, mergeable, and unmerged against the same main and integration SHAs.

## One-pass hosted acceptance

1. **Verify exact head, base and deploy.** Read GitHub's integration SHA `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` and base `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` on draft #181. Confirm the current PR merge ref has these parents and matches a clean `git merge-tree --write-tree` result. Read the Netlify deploy `6b0d6b934ca9d250a75ceb0c` on site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, capture `ready`, `deploy-preview`, `review_id=181`, exact `commit_ref`, and immutable permalink. These reads passed on the current refs.
2. **Clear the route and capture first response.** Have the Cloud Environment network-policy operator apply and verify scoped egress for `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`, `sowgo.org`, and `championlifefwb.com`, retaining the package-manager preset including `cdn.jsdelivr.net`. Use the actual runner's inherited proxy and CA trust. First request the candidate's `/staff-outreach-registration.html` and require HTTP `200`. If the origin itself requires preview access, obtain an authorized preview session from the Netlify access owner and record what the origin returned. This is the dry-run boundary. Chromium and curl stopped on the original approved pin before an HTTP response, and the newly discovered candidate origin needs its own explicit grant.
3. **Run synthetic dashboard acceptance from the exact integration checkout.** Install `npm ci --ignore-scripts --prefix tools/backend-tests` using a writable npm cache. With the grant in force, run the existing Playwright script using the temporary exact-origin substitution below. Capture exit `0`, the HTTP `200` signed-out heading and absence of picker/totals, Huntsville-only and Minden-only picker entries and totals with separate check-in rendering, both cross-city dashboards for the synthetic two-city fixture, and both `PASS hosted fixture direct link denied` lines with no restricted heading or totals. The script uses browser-local Auth and RPC fixtures.

   ```bash
   set -euo pipefail
   test "$(git rev-parse HEAD)" = a5b87829c01e40ed2e0c8955ee72bc6d404d1a83
   candidate_origin='https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app'
   test "$(curl --fail --silent --show-error --max-time 20 --output /dev/null \
     --write-out '%{http_code}' "$candidate_origin/staff-outreach-registration.html")" = 200
   runner_copy="$(mktemp tools/backend-tests/.r14-2-hosted-dashboard.XXXXXX.mjs)"
   trap 'rm -f "$runner_copy"' EXIT
   node --input-type=module - "$runner_copy" "$candidate_origin" <<'NODE'
   import assert from 'node:assert/strict';
   import { readFileSync, writeFileSync } from 'node:fs';

   const [destination, origin] = process.argv.slice(2);
   const source = readFileSync('tools/backend-tests/sowgo-hosted-dashboard.browser.mjs', 'utf8');
   const pin = "const hostedOrigin = 'https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app';";
   const sections = source.split(pin);
   assert.equal(sections.length, 2);
   writeFileSync(destination, sections.join(`const hostedOrigin = ${JSON.stringify(origin)};`));
   NODE
   CHROME_EXECUTABLE=/usr/bin/chromium node "$runner_copy"
   ```

4. **Capture public routes.** At the same checkout, run `CHROME_EXECUTABLE=/usr/bin/chromium node tools/backend-tests/sowgo-public-routes.browser.mjs`. Require logs showing the redirects and final `200` response and headings for `sowgo.org/register` (Minden intake, Event Registration), `sowgo.org/go` (Minden event, Family Fun Day), `sowgo.org/minden/` (Family Fun Day) and `championlifefwb.com/minden-serve` (Minden Volunteer Application). Review the HTTP values as the recorder prints them. These route reads establish rendering.
5. **Recheck release gates.** Record the synthetic output, fresh successful Actions runs for the same integration head and GitHub's current base and merge state. If either ref changed, recompute the proposed merge against the new base and establish CI for the selected head and base. Under the existing completion approval and only once all gates pass, use PR #181 to complete into `main` using a merge commit with the expected-head guard and the applicable Netlify skip marker. Read back the new main SHA, its checks, and the four expected files named above. The actual account checks use authorized user sessions and the scope and evidence below.

## Real-session remainders

R14-2 exercised no named-user sessions. R14-5 owns this round's Robert Conover sign-in verification. The exact original Round 13 owner final text is unavailable. The committed R13-10 consolidation gives these three verbatim dispositions. Robert Conover, Kelsea Johnson, and the Minden-only staff session are identified in the linked committed R12-3 checklist. [R13-10 carry-forward](https://github.com/eaglevisiondigital/championlife/blob/84773c23baeea6aba31ba02d85ba7be5e7ca452e/docs/acceptance/round-13/r13-10-consolidation.md) · [Named checklist](https://github.com/eaglevisiondigital/championlife/blob/8d640d371b01e4ce7e65038e051d56754534367f/docs/acceptance/r12-3-sowgo-readiness.md#interactive-boundary-and-one-pass-acceptance)

- **Robert Conover, R13-10** — “Current access read-back found no assignment. An authorized administrator verifies the approved Huntsville grant. The account holder signs in on the pinned staff dashboard and checks picker, campaign and check-in totals, and Minden denial without records or totals.”
- **Kelsea Johnson, R13-10** — “Account holder compares the dashboard picker, headings and totals to approved assignments and verifies denied links outside that scope. Check cross-city rendering where both assignments are approved.”
- **Minden staff session, R13-10** — “After both Minden visitor receipts, the authorized Minden account holder reconciles registration and volunteer workspaces and checks Huntsville denial without records or totals.”
