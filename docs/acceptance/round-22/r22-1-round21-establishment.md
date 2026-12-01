# R22-1 · Round 21 establishment

GitHub resolves all six Round 21 report branches. Their published verdict table has **34 PROVEN, 50 NOT PROVEN and 6 DAVID-STEP-ONLY** rows, and their crosswalk accounts for all 48 Round 20 open items. The original Round 21 owner final remains a named record gap. The appendix preserves the published handoff outcomes and verdicts from exact Git objects. It uses role labels for the two recipient names in the SowGo report. [Round 21 consolidation][source-6] · [Round 20 establishment][source-1]

## Fresh GitHub and Netlify readback

`git ls-remote origin` returned the following refs. Each exact same-repository GitHub search for `is:pr head:<round-21-branch>` returned `{ "issues": [] }`. Each branch contains one new acceptance document compared with main. The GitHub pull-request and hosting connectors supplied provider state independently of the local checkout.

| Ref | SHA | Evidence |
| --- | --- | --- |
| `main` | `b77be3c225f3abd687abb73a84e48e574ee6f977` | [Main][fresh-main] |
| `codex/sowgo-dashboard-verification-20261129` | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` | [PR #181 final head][fresh-pr181] |
| `codex/r2-7-sowgo-hosted-20261129` | `1349171af7593e781c00103c93e356b3014b5b1a` | [PR #179 final head][fresh-pr179] |
| `codex/registration-relationship-only-20261128` | `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` | [PR #178 final head][fresh-pr178] |
| `codex/r21-1-round20-establishment` | `9b1dad046f888f9c4df98013f499e307ee06fce6` | [R21-1][source-1] |
| `codex/r21-2-hosted-acceptance` | `54d738f391bd55ce1c48287e9270cdfc536f2de7` | [R21-2][source-2] |
| `codex/r21-3-pr178-scope-paths` | `3540f1aa30edb35f3f05753155cfa1bf79d41df1` | [R21-3][source-3] |
| `codex/r21-4-minden-closeout` | `d2c8e4ac247039fba303fe8d1965c7016703e4b2` | [R21-4][source-4] |
| `codex/r21-5-named-access` | `4a0e2acbbb4f7d44d6e2b10c41b6e1b0e87f39b2` | [R21-5][source-5] |
| `codex/r21-6-closeout-consolidation` | `a7bfb0dd025df70a39efd2c5cf3123d9db8fbe46` | [R21-6][source-6] |

Main's latest first-parent commit is the November 30 15:41 CST PR #181 squash, and its parent is `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The first-parent history and published finish together establish that no merge landed in Round 21. At the current exact main SHA, the GitHub combined status connector returned `statuses:[]` and the PR-triggered workflow connector returned `workflow_runs:[]`. The archived PR #181 candidate green evidence covers its own source. The CI owner owns the exact-main green check receipt gap. [Main][fresh-main] · [Round 21 owner disposition][source-6]

GitHub PR #181 returned `state=closed`, `merged=true`, `merged_at=2026-11-30T21:41:10Z`, `head_sha=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` and `merge_commit_sha=b77be3c225f3abd687abb73a84e48e574ee6f977`. PR #179 returned `state=closed`, `merged=true`, `merged_at=2026-11-30T03:25:57Z`, and merge commit `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` against the integration branch. GitHub `refs/pull/179/head` and its still-extant source branch both resolve to `1349171af7593e781c00103c93e356b3014b5b1a`. [PR #181][fresh-pr181] · [PR #179][fresh-pr179]

Netlify's GitHub bot points PR #181 to deploy `6b0d6b934ca9d250a75ceb0c`. The site-scoped Netlify record returned `state=ready`, `context=deploy-preview`, `review_id=181`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`, `published_at=null` and `links.permalink=https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. The permanent hostname agrees with Round 21's record. Its PR alias is `deploy-preview-181--championlifechurch.netlify.app`. [GitHub bot][fresh-bot] · [Netlify preview][fresh-preview]

| Site | Project connector | Scoped deploy connector |
| --- | --- | --- |
| Champion Life | `current` with `currentDeploy.state=ready`, ID `6b0c4de11dd24fb07cc5c9ef`. | `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `published_at=2026-11-29T16:08:16.452Z`, `locked=null`, `skipped=null`. [Deploy][fresh-championlife] |
| SowGo | `current` with `currentDeploy.state=ready`, ID `6b0c4e1365298161d49aa47d`. | `context=production`, `branch=main`, `commit_ref=e778cf0a999be530a1648a45c8cb8217e719fdb7`, `published_at=2026-11-29T16:08:59.102Z`. [Deploy][fresh-sowgo] |

Both currently published deployments match R21-6's finish readback. The Netlify project connector omits the production-only build setting. The authenticated readback or equivalent skip receipt remains with the project owner in D(b). [Round 21 production record][source-6]

### PR #178 identity and checks

GitHub returned `state=open`, `merged=false`, `draft=false`, `mergeable=true`, `head_sha=94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`, `changed_files=4`, `additions=36`, `deletions=72`. The four changed files are `bessemer/index.html`, `huntsville/es/index.html`, `huntsville/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. Local `git merge-tree --write-tree b77be3c 94f0ec3` returned `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, the exact Round 21 Path B test-merge tree. GitHub's PR metadata still returns the historic base SHA `f451e09370471ae769e45d8ba6077e87d4d9e89c`. [PR #178][fresh-pr178] · [Changed files][fresh-pr178-files] · [Round 21 scope record][source-3]

The tip's message is “Remove the one-time hosted acceptance harness” and its parent is `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. `git diff --shortstat 94f0ec3^ 94f0ec3` returned `2 files changed, 1 insertion(+), 127 deletions(-)`. It restores the package test command in `tools/backend-tests/package.json` and deletes `tools/backend-tests/registration-preview-acceptance.mjs`. The scoped `git diff --exit-code` on the three registration forms returned 0 with empty output. Round 18 already recorded this cleanup commit as the PR head, and it remains the head Round 21 left in place. Git identifies `16e0a6543d08af6c924c1603b331166c534fcbaa` as “Record Round 18 PR #178 scope evidence [skip netlify]”, parent `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` on the separate scope line. This resolves the supplied head-move chronology discrepancy. [PR head][fresh-head178] · [Separate scope evidence commit][fresh-scope-ref] · [Round 21 establishment][source-1]

GitHub combined statuses report `netlify/championlifechurch/deploy-preview` as `success` for this PR head. GitHub Actions reports PR-triggered run `46269897326`, `status=completed`, `conclusion=success`, with job `141368225450`, `name=isolation`, `conclusion=success`. The published job log identifies the historical test merge `8f8c543` of `94f0ec3` into `f451e093`. Round 21 also recorded the historical successful redirects and headers checks and neutral Pages changed result. The refreshed run `46519722186` separately reports all four exact-candidate jobs as `completed/failure`. [Historical run][fresh-historical] · [Candidate run][fresh-candidate] · [Round 21 check history][source-1]

## Owner task and inherited record gaps

The Round 21 owner task's authorized read-only route returned `HTTP/2 403`, `server: envoy`, and body `Domain forbidden`. The original task owner or an authorized task-history reader can supply the final, any supplementary receipts and the exact finish record through the private channel. The branch documents establish the public outcome. Any discrepancy with the inaccessible owner final remains open.

Composer state was unobservable because the task route returned HTTP 403.

R21-2's Git branch adds `docs/acceptance/round-21/r21-2-hosted-acceptance.md` at its verified head. Its **BRANCH STILL EMPTY** finding describes the effective custom allowlist of Round 21. The branch content and that finding resolve the ambiguity in the finish-level wording. The R21-2 result is historical; R22-2 owns the fresh enforced-state determination. [R21-2][source-2]

R21-5 uses four public role labels in the same order as the task's four named recipients. The published all-four CONNECT failure occurred on one anonymous login-route probe. The sanitized aggregate evidence in the R21-5 appendix establishes each account's recorded state and its individual remainder. The repository visibility one-liner was issued in R19-5, carried in R20-5 and verified in R21-5. [R21-5][source-5]

## Round 20 to Round 21 reconciliation

The actual R21-6 verdict table contains 34 PROVEN, 50 NOT PROVEN and 6 DAVID-STEP-ONLY rows. The separate inherited crosswalk contains all 48 distinct Round 20 open items, consistent with the earlier 30 PROVEN, 48 NOT PROVEN and 6 DAVID-STEP-ONLY tally. The inherited crosswalk maps to 49 distinct engineer-open Round 21 rows after accounting for overlaps and the hold's separate owner position. The sole new scored engineer-open row is R21-3.10, the fresh hosted replay on the scoped registration pages. The exact arithmetic is below. [Round 20 establishment][source-1] · [Round 21 consolidation][source-6]

| Change from the 48 inherited rows | Effect on distinct engineer-open rows |
| --- | ---: |
| Row 24 maps to R21-2.06, R21-2.07 and R21-5.03 for the separate recipient receipts. | +2 |
| Row 32 maps to R21-4.04 and R21-4.05 for the separate visitor and signer receipts. | +1 |
| Row 39 maps to R21-5.07 and R21-5.09 for the Bessemer mapping and Minden replay correction. | +1 |
| Row 29 maps to the existing authenticated readback owner position D(b). | −1 |
| Row 36 overlaps the recipient proof in row 24 at R21-5.03. | −1 |
| The R20-4 attendee addition overlaps row 32 at R21-4.04. | −1 |
| R21-3.10 is the separately scored fresh scoped hosted replay. | +1 |
| Total | 50 |

The six David positions retain the same order and substance as Round 20. The filed R21-6 language is reproduced below. Positions (a) through (f) map in order to the PR #178 scope, authenticated production hold readback, authenticated isolated draft and Ready receipt, Pastor Chris's Auth email, Minden host email and scope, and the effective allowlist Publish. R21-2 refreshed (f) with the enforced runtime result and the canonical PR #178 hostname containing `8eff5`. The build-hold readback and isolated upload each remain open. The original Round 18 numeric ID-to-position key for `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31` and `R18-38` is a named record gap. DT or the original owner supplies the indexed table or transcript. The public Round 18, 19 and 20 consolidations preserve the six-position continuity. Round 18 closed the historical item (f) on the PR #181 hosted receipt. The later published item (f) concerns enforced managed access, and the exact numeric ID mapping remains open. [Round 18 consolidation][fresh-r18] · [Round 20 establishment][source-1] · [Round 21 consolidation][source-6]

The census scores issued Partner and Roddy statements as proven publication of the records and separately grades every underlying hosted case. The Partner statement leaves all eleven PP08–PP18 receipts open. The Roddy statement leaves five dashboard receipts and five scope-denial receipts open. The Round 21 Netlify inventory shows seventeen matched entries, one changed manifest source, zero missing, and hashes for both the retained and exact-main rebuild. [Round 21 consolidation][source-6]

## Validation output

The table, inherited rows, published excerpts and Markdown references were checked against the fetched Git objects. `git diff --cached --check` exited 0.

```text
R21 verdict rows: 34 PROVEN / 50 NOT PROVEN / 6 DAVID-STEP-ONLY
Inherited Round 20 crosswalk: 48 unique rows
David items: six ordered positions (a)–(f)
Five handoff quotes match their Git objects after indicated account-label and Markdown changes
Markdown reference links: 130 unique, all references resolved
```

## Published Round 21 handoff outcomes

Each subsection quotes the corresponding exact GitHub document, including the complete R21-6 verdict table, inherited crosswalk and issued owner list. Reference-link identifiers are prefixed to keep links local to their sources. The conclusions and times in the quoted records are Round 21 evidence.

### R21-2 · SowGo hosted acceptance

[Published source][source-2]

**BRANCH STILL EMPTY.** The running Champion Life environment reports zero custom hosts. A live probe reached the managed proxy and received CONNECT 403 before the origin connection. This is the same branch published by Round 20. The historical PR #181 hosted proof stands. Exact-main acceptance requires a source-bound Netlify target and effective access to it. [Round 20 R20-2][q2-r20-2] · [Round 20 closeout][q2-r20-6]

#### Opening record

Round 20's last GitHub line is `2874924be9d3d39399833ca017b46ada683b7f66`, titled `Correct immutable registration preview hostname in Round 20 pack [skip netlify] [skip ci]`. Its branch carries two commits beyond main and the published pack. This supersedes the sweep's empty-branch note. Its determination reads verbatim:

> **BRANCH STILL EMPTY**, unchanged from Round 19. The managed runtime has no custom host rules, and a live request to the PR #181 immutable preview received proxy CONNECT 403. The historical preview browser receipt stands. Exact-main hosted rendering, reciprocal city fixture rendering and recipient-session checks remain open on the named gates below.

The published report quotes `network_policy.allowed_hosts=[]`, restricted and enforced settings, `HTTP/1.1 403 Forbidden`, `server: envoy`, `curl: (56) CONNECT tunnel failed, response 403` and `curl exit 56`. Its pack reached the managed transport boundary after local syntax and browser startup. It carried exact-main signed-out/rendering, reciprocal synthetic scopes, Outreach recipient and Minden recipient checks, and assigned single-track Huntsville recipient verification to R20-5. [Round 20 R20-2][q2-r20-2]

The Round 18 diagnosis reads verbatim:

> **DIAGNOSED-AND-OWNED.** The Cloud Environment's restricted policy is enforced with no application hosts, and Envoy rejects the destination at CONNECT before the origin responds. The Cloud Environment configuration owner owns the policy change and enforcement readback. The Cloud Environment platform operator owns the past confirmation-to-enforcement audit, which requires provider-side records for the earlier tasks.

Its first remaining action was to publish the exact PR #181 immutable host in the Champion Life runner configuration while keeping restricted mode and `package_managers`, then start a runner from that configuration and verify the enacted policy. Separate Round 18 CI supplied the historical acceptance. The owner-task transcript remains a separate gap. R21-1's direct read returned `HTTP/2 403`, `server: envoy` and `Domain forbidden`. The original owner can supply the Round 20 final record through an authorized access channel. [Round 18 diagnosis][q2-r18-diagnosis] · [Round 18 browser receipt][q2-hosted]

#### Current effective state

The Cloud Environment status connector returned the following fields for the current task. The live HEAD at 8:19:29 p.m. CST on November 30, 2026 exercised the configured proxy separately from the settings read.

```text
observations_current=true
observed_phase="running"
network_policy.mode="restricted"
network_policy.state="enforced"
network_policy.presets=["package_managers"]
network_policy.allowed_hosts=[]
```

| Host | Present in custom or expanded effective list |
| --- | --- |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | No |
| `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` as written in the bundle | No |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` as verified by Netlify | No |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | No |
| `sowgo.org` | No |

```text
$ curl --head --silent --show-error --max-time 15 https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/
HTTP/1.1 403 Forbidden
server: envoy
curl: (56) CONNECT tunnel failed, response 403
curl_exit=56
```

**BRANCH STILL EMPTY.** Compared with the established R20-2 result, the enacted custom list remains empty and the managed transport still rejects the immutable control host before origin HTTP. David owns the Publish action below. The preview owner owns the independent exact-main target binding.

#### Source and hosted identity

GitHub returned `b77be3c225f3abd687abb73a84e48e574ee6f977 refs/heads/main`. The isolated worktree at that commit reports tree `b6ede1f32267325ca754826b81101f9da486bacb`, which Round 18 established as the tested squash tree. The connector's exact SHA combined status was `statuses:[]`, and the pull-request workflow wrapper returned `workflow_runs:[]`. The tested candidate and historical hosted job have separate receipts. [Main][q2-main] · [PR #181][q2-pr181] · [Round 18 merge evidence][q2-r18-2]

| Target | Fresh provider readback |
| --- | --- |
| Champion Life current production | `current`, `ready`, `6b0c4de11dd24fb07cc5c9ef`, branch `main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`. [Deploy][q2-production] |
| PR #181 immutable | `ready`, `deploy-preview`, `review_id=181`, `6b0d6b934ca9d250a75ceb0c`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [Deploy][q2-preview181] |
| PR #180 immutable | `ready`, `deploy-preview`, `review_id=180`, `6b0c8ebaae33973bf3155440`, `commit_ref=dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. [Deploy][q2-preview180] |
| PR #178 immutable | `ready`, `deploy-preview`, `review_id=178`, `6b0c22ecd8ca064a7ef8eff5`, `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The site-scoped lookup returned `INVALID_ARGUMENT` for the 23-character bundle spelling `6b0c22ecd8ca064a7ef8ff5`. The verified permalink includes the `e` after `8`. [Deploy][q2-preview178] |
| Prior isolated alias `6b0e18864113fb25d7049b96` | Unscoped deploy read returned `INVALID_ARGUMENT`. [Round 20 isolated package record][q2-r20-6] |

The retrieved provider records supply no ready immutable target for `b77be3c225f3abd687abb73a84e48e574ee6f977`. The preview owner recovers a matching ready isolated target or supplies its release receipt. The deployed PR #181 source is the pre-squash integration commit, and the live production source is older. [PR #181 deploy][q2-preview181] · [Production deploy][q2-production]

#### Round 18 archived hosted result

GitHub Actions job `142202455640` returned the following lines on a fresh archive read. The historical harness used hosted dashboard HTML and assets and supplied synthetic Auth and RPC replies in its own browser contexts. The proof covers that immutable PR #181 build and fixture behavior. [Job][q2-hosted] · [Deploy][q2-preview181] · [R18-2 report][q2-r18-2]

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

#### Ordered one-pass exact-main replay

1. **Pin source and launch browser locally.** Read `refs/heads/main` on GitHub and match the checkout SHA and tree above. Run `node --check tools/backend-tests/sowgo-hosted-dashboard.browser.mjs` and `node --check tools/backend-tests/sowgo-public-routes.browser.mjs`. Use the locked Playwright dependency from `tools/backend-tests` and launch `/usr/bin/chromium` against `about:blank`. Round 21 got `dashboard_harness_syntax=0`, `public_routes_harness_syntax=0`, `Playwright 1.62.1; Chromium 156.0.8078.79; URL about:blank`, and `chromium_preflight=0`. The optional DOM suite initially lacked `jsdom` in the clean worktree. Running `node tools/backend-tests/outreach-registration.dom.mjs` in the clean matching source checkout with the installed test dependencies exited 0 with `94 Phase C DOM checks passed`. These are local results. [Main][q2-main] · [Harness][q2-harness]
2. **Bind the hosted deploy.** The Champion Life preview owner provides `deploy_id`, immutable HTTPS origin, project and deployment context, `state=ready`, and `commit_ref` equal to the current GitHub main SHA. The site and IDs checked in Round 21 are in the table. Record the URL and the complete SHA. For real sessions also obtain the approved isolated Auth/backend binding for that deploy. Use the host named by the binding in addition to the common published access in the next step. Round 21's dry run reached the provider records in the table and found the target identity still open. [Deploy][q2-preview181] · [Round 20 closing actions][q2-r20-2]
3. **Check enacted managed transport.** After David Publishes, read `observations_current`, `state`, and effective membership for the authorized deploy hostname. If its policy is not applied, keep the managed network action with the configuration owner. Use `curl --head --silent --show-error --max-time 15` on the exact immutable host root through the configured network, then on `/staff-outreach-registration.html` with the exact deployment bound. Capture CONNECT status, origin HTTP status and curl exit code. Expect successful transport and origin HTTP 200 for the dashboard. **Round 21 dry-run boundary:** the root HEAD to the reviewed immutable control stopped at CONNECT 403, exit 56. An origin rejection after successful CONNECT belongs to the deployment access owner. [Current boundary](#current-effective-state)
4. **Run local-prepared browser assertions against the bound origin.** In the test package, use a temporary copy of `tools/backend-tests/sowgo-hosted-dashboard.browser.mjs`, changing only `hostedOrigin` from its older immutable pin to the approved target. Record the one-line diff, original harness SHA, and run `CHROME_EXECUTABLE=/usr/bin/chromium node <prepared-harness>`. Save timestamp, full source/deploy and outputs. The anonymous view shows `Sign In to Continue` with no picker or totals. Huntsville fixture campaign `031beee0-42a4-4000-8000-000000000001` shows `8/11/4/15` households/adults/minors/attendees, and Minden `031beee0-42a4-4000-8000-000000000002` shows `2/2/1/3`. Each city-specific picker shows its own city only, and a direct link to the opposite city shows `Registration Access Unavailable` with fixture `42501` and no heading or totals. The cross-city control shows both, and every positive render shows `Event-Day Check-In Totals (Separate)`. Keep the fixture output labeled synthetic. [Harness][q2-harness] · [Archived comparison][q2-hosted]
5. **Record the approved recipient sessions.** R21-5 owns the Huntsville lead's real recipient verification once. R21-2 consumes that receipt without repeating login. R21-5 also owns confirmed Outreach staff member's identity/scope preparation. The Outreach access operator confirms the canonical subject and approved grants privately, and her authorized holder uses the normal approved sign-in route. With the same approved session, record exact-main dashboard picker, scope, registration and check-in controls and any unassigned-city denial. For the Minden staff case on campaign `d26b8337`, R21-4 supplies genuine attendee and volunteer receipts and R21-5 supplies the authorized host-grant receipt after the host inputs. The authorized Minden holder uses the regular sign-in flow and records Minden registration and volunteer reconciliation, Minden dashboard rendering and Huntsville denial with no records or totals. Capture only public-safe role labels, controls and access decisions. [Round 18 recipient remainder][q2-r18-2] · [Round 20 grant record][q2-r20-5]
6. **Attach the receipts.** Record source SHA, immutable deploy ID, origin, UTC timestamp, expected decision and observed result per case. Keep real session artifacts and individual data in the authorized service. Keep each missing receipt open under its named owner. [Round 20 pack][q2-r20-2]

#### Verdict and backlog ownership

| Item | Verdict | Closing form and action |
| --- | --- | --- |
| Current effective-state branch and comparison | PROVEN | Enforced `allowed_hosts=[]`, exact-host lookups empty, managed control request CONNECT 403 exit 56. Same branch as R20-2. |
| Historical PR #181 dashboard, reciprocal synthetic city scopes and anonymous gate | PROVEN | GitHub job `142202455640`, ready deploy `6b0d6b934ca9d250a75ceb0c`, source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. |
| Exact-main replay pack and dry run | PROVEN | Two syntax checks, Chromium startup and local DOM check passed. The pack named the exact deployment binding gap and stopped at the managed transport control. |
| Exact-main signed-out gate and dashboard rendering | NOT PROVEN | Diagnosed-and-owned. CONNECT 403 confirms managed egress is denied. David Publishes, the preview owner supplies the exact ready deploy, and the acceptance engineer records the anonymous gate and positive hosted renders. |
| Exact-main reciprocal synthetic isolation, cross-city control and separate check-in | NOT PROVEN | Diagnosed-and-owned. Same CONNECT and binding gates. The acceptance engineer records both denied links, positive controls and separate check-in from the pack. |
| Exact-main confirmed Outreach staff member recipient dashboard | NOT PROVEN | Diagnosed-and-owned. R21-5's fresh aggregate gave `auth_candidates=0, confirmed=0, prior_sign_in=0` and no effective grant rows. The Outreach access administrator supplies verified subject/scope privately, David clears managed egress, the preview owner binds exact main, and her authorized holder supplies dashboard and unassigned-city access decisions. |
| Exact-main Minden recipient dashboard | NOT PROVEN | Diagnosed-and-owned. CONNECT 403 plus exact target, receipt and authorized assignment prerequisites. The preview owner binds exact main. David Publishes and supplies host inputs. R21-4 closes public visitor proof and R21-5 closes authorized grant proof. The holder supplies the dashboard and isolation receipts. |
| the Huntsville lead recipient verification | NOT PROVEN | R21-5 owns the single proof. The exact authorized grant, audited scope and recipient session remain with the authorized SowGo operator and recipient. The current managed gate applies. |
| Hosted backlog ownership sweep | PROVEN | R20-6 inherited row 24 and the two R19-2 exact-main additions are dispositioned above. Rows 25–31 belong to R21-3, rows 32–34 to R21-4, rows 35–39 to R21-5, and Partner/leadership rows 1–21 and 40–41 to R21-6. The historical transcript/audit and exact-main CI rows 22–23 and 42 are named record gaps. [R20-6 inherited table][q2-r20-6] |
| R19-2 raw ordered pack and precise probe output | NOT PROVEN | Named record gap. R19-2's published note omits its full probe transcript and replay pack. The original task owner retrieves the private R19-2 evidence attachments or final transcript. |
| Historical approval-to-enforcement audit | NOT PROVEN | Named record gap. The Cloud Environment platform operator and original task owner retrieve the confirmation events and policy-application/enforcement receipts from the provider audit and original task. |

#### David item (f) · Publish the scoped custom allowlist

1. Open **Settings → Codex Cloud → Environments** and select **championlife**.
2. In restricted network settings, retain the `package_managers` preset and set the custom allowlist to these exact verified hosts:
   - `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`
   - `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`
   - `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`
   - `sowgo.org`
3. Select **Publish**. **Save draft** retains the existing enforced policy. The acceptance engineer reads back the exact enacted scope. The preview owner still supplies the source-bound exact-main origin. The line owners supply any approved case-specific application, challenge and backend origins for their one-pass packs. [Round 20 packaged item][q2-r20-2] · [Canonical PR #178 deploy][q2-preview178]

[q2-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[q2-pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[q2-r18-2]: https://github.com/eaglevisiondigital/championlife/blob/2bcedec50ca3a8f1c17d0efeaa91d92484c6af5d/docs/acceptance/round-18/r18-2-pr179-completion.md
[q2-r18-diagnosis]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[q2-r20-2]: https://github.com/eaglevisiondigital/championlife/blob/2874924be9d3d39399833ca017b46ada683b7f66/docs/acceptance/round-20/r20-2-hosted-acceptance.md
[q2-r20-5]: https://github.com/eaglevisiondigital/championlife/blob/ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d/docs/acceptance/round-20/r20-5-named-access.md
[q2-r20-6]: https://github.com/eaglevisiondigital/championlife/blob/3bb903510a88a05cd402e4179a5776353a90ce7b/docs/acceptance/round-20/r20-6-closeout-consolidation.md
[q2-hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[q2-harness]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[q2-preview178]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[q2-preview180]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c8ebaae33973bf3155440
[q2-preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[q2-production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef

### R21-3 PR #178 scope and merge readiness

[Published source][source-3]

#### Round 20 record and current GitHub state

The [Round 20 record][q3-r20] closes with “Both paths remain **NOT PROVEN** for merge readiness” in its quotation of Round 19, then reissues the same A/B choices and records “The active task and PR discussion supplied no scope word at the merge check. GitHub's discussion contained one Netlify deploy-preview bot comment. PR #178 remains open and unmerged.” The committed record is the source for the full issued wording and path-specific evidence. R21-1's owner-task lookup returned HTTP 403 with `Domain forbidden`. The task owner owns recovery of any additional final text through Codex task history.

GitHub returned `state=open`, `merged=false`, `draft=false`, `mergeable=true`, `head_sha=94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`, and `changed_files=4`. Its changed-filenames endpoint showed the Path B scope. GitHub's PR connector still returned `base_sha=f451e09370471ae769e45d8ba6077e87d4d9e89c`. The current GitHub refs and the parents of its merge object establish the comparison base for this handoff. `refs/heads/main` is `b77be3c225f3abd687abb73a84e48e574ee6f977` and `refs/pull/178/merge` is `987cfb249799bb3e5e8b276457314d6b0ae2fce7`, with current main and `94f0ec3` as parents. `git merge-tree --write-tree b77be3c 94f0ec3` returned `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, equal to the GitHub merge tree and Path B. [PR files][q3-files] · [Main][q3-main] · [GitHub test merge][q3-pr-merge]

`94f0ec3` is “Remove the one-time hosted acceptance harness,” with parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. It removes the temporary harness, restores the package test command, and preserves the three page blobs from its parent (`git diff --exit-code`, exit 0). The Round 18 GitHub record already identifies `94f0ec3` as the PR head and `16e0a65` as a scope evidence commit. The bundle's Round 19 head-move and three-file PR descriptions disagree with these records. [PR head][q3-head] · [Round 18 record][q3-r18] · [Round 18 evidence commit][q3-old-evidence]

| Path | Candidate SHA and tree | Exact paths from current main |
| --- | --- | --- |
| A | `a006d81b6843c9b9d677b463683350b768858fc1` · `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`. [Candidate A][q3-a] |
| B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` · `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | The three Path A paths plus `tools/backend-tests/huntsville-minimal-safety.test.mjs`. [Candidate B][q3-b] |

Both commits resolved in GitHub, and `git diff --check b77be3c <candidate>` exited 0 for each. Path A's parent is current main, and Path B's parent is A. The existing candidates therefore supply both unchanged scopes on the current base.

#### Exact candidate CI and protected Bessemer diagnosis

GitHub Actions run `46519722186` names all four candidate jobs. I reread each log and matched its `CANDIDATE_SHA` to the table above. Each job ended with `Process completed with exit code 1.` The candidate combined status lists are empty. The separate historical PR isolation success checked `8f8c543 Merge 94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f into f451e09370471ae769e45d8ba6077e87d4d9e89c`. The PR branch also has a successful Netlify preview status. [Exact candidate workflow][q3-ci] · [Historical isolation job][q3-historical] · [PR checks][q3-pr-checks]

| Candidate job | GitHub result |
| --- | --- |
| Path A · registration | `failure` · [142204883005][q3-a-reg] |
| Path A · outreach-isolation | `failure` · [142204883020][q3-a-iso] |
| Path B · registration | `failure` · [142204882552][q3-b-reg] |
| Path B · outreach-isolation | `failure` · [142204883057][q3-b-iso] |

The original logs give the same assertion across all four jobs.

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1',
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f',
Process completed with exit code 1.
```

I compared each Git-tree blob to the 449-file protected inventory, applying the guard's current-main overlay precedence. The exact protected files and overlay were byte-identical through the PR #181 merge (`git diff --exit-code 34b1bdce b77be3c -- bessemer/index.html huntsville/index.html tools/backend-tests/fixtures/nmi-current-main-protected.json`, exit 0). [Inventory guard][q3-guard] · [Current-main pins][q3-pins]

```text
main b77be3c, tree b6ede1f32267325ca754826b81101f9da486bacb: 449/449 matched
Path A a006d81, tree 9a6ac29cc54cf9fbe5152a16959c68be4850a31d: 447/449 matched
Path B 6a6293a, tree b7c38bf1c99b5902909e32e5c422a2513ce8ef98: 447/449 matched
PR merge 987cfb2, tree b7c38bf1c99b5902909e32e5c422a2513ce8ef98: 447/449 matched
bessemer/index.html: expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html: expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

**Diagnosed-and-owned.** Round 20's closing stands against the unchanged trees. It says “The repository integration and CI owner owns the reviewed base reconciliation for both pins, preserving all exact source checks, and the base legacy assertion for A.” The overlay added by `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` pins the English pages before the changes sourced from `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. That change retains the relationship insert and resource links, revises the copy, and removes automatic sign-in and registration browser storage. Both candidate scopes exclude the overlay. A's scope also excludes the safety-test file, which still expects only the prior reader-link changes when it compares Bessemer's full source. An overlay edit here would expand either scope, and changing A's test expectation on its candidate would make it B in file scope. The integration and CI owner must review the base reconciliation for both exact pins and A's legacy assertion, preserve coverage of every protected path, refresh the chosen scope against the resulting base, and obtain green exact-tree registration and outreach-isolation jobs. [Round 20 diagnosis][q3-r20] · [Overlay introduction][q3-pin-change] · [Registration source change][q3-registration-change] · [Path A legacy check][q3-legacy]

Path B reconstructs the full expected Bessemer page from the pinned production Git blob, applies the specific three reader-link edits and reviewed relationship-only registration edits, then compares the whole file. The existing test uses an in-memory PGlite database and source SQL, runs 22 baseline plus two Huntsville migrations, and checks transaction rollback, existing data and schema preservation, RLS, least-privilege grants, and a disabled draft campaign without a waiver or user grant. The isolated outreach workflow invokes the test through `npm test`. The focused local command is `npm run test:huntsville-safety --prefix tools/backend-tests`. The Netlify publish pipeline uses an explicit public file inventory. Round 19 recorded production-context builds with 511 files per path and `diff -qr` exit 0 across their published files. [Path B test][q3-b] · [CI workflow][q3-outreach-workflow] · [Site build][q3-site-build] · [Recorded builds][q3-r19]

#### Hosted frontend acceptance

**Archived immutable proof stands for both candidate form surfaces.** Fresh Netlify metadata returned `id=6b0c22ecd8ca064a7ef8eff5`, `state=ready`, `context=deploy-preview`, and `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The bundle's shorter host spelling omits the `e` in `8eff5`. All six `git diff --exit-code` comparisons of the three pages between A/B and the deployed commit, harness commit `168ea7a`, and current PR head `94f0ec3` exited 0. GitHub's archived Chromium log confirms hosted rendering and browser-isolated synthetic submissions. The harness intercepted writes and stubs the relationship insert and Auth calls. [Immutable deploy][q3-preview] · [Chromium log][q3-browser] · [Harness source][q3-harness]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

**One-pass hosted replay when needed.** R21-2 read `network_policy.mode=restricted`, `state=enforced`, `allowed_hosts=[]`, and only the `package_managers` preset. The resulting branch is **STILL EMPTY**. David owns publishing the corrected championlife allowlist. The following replay was prepared through the same-Cloud network boundary.

1. Match the candidate to the three forms in the target immutable deploy and the harness checkout `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. Reuse `6b0c22ecd8ca064a7ef8eff5` while they remain byte-identical. The six current comparisons all exited 0.
2. In a disposable directory, extract the three pages, the locked backend package, and the harness from `168ea7a`. Set its `const previewAlias = preview;` line so the preflight uses the immutable host. `node --check` exited 0. `npm ci --ignore-scripts` initially hit `ENOENT` writing the default home cache. Running with a scratch `--cache` resolved it and installed 56 packages. The locked Playwright launched Chromium and rendered in-memory HTML, exiting 0.
3. GET `https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/bessemer/` and require HTTP 200. At this boundary the fresh Cloud result was `curl: (56) CONNECT tunnel failed, response 403`, `http_code=000 http_connect=403`, exit 56.
4. Once that GET succeeds, run `CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs` from the prepared scratch checkout. Preserve method interception and stubbed writes. Record deploy ID, source commit/tree, and the three path-specific PASS lines. A changed page needs a matching immutable deployment before crediting a refreshed candidate. [Immutable deploy][q3-preview] · [Harness source][q3-harness]

#### Production-build hold

**The recorded squash-marker simulation still stands on both exact candidate trees.** The immutable Round 18 record reported the following, and the exact candidate and main trees were independently confirmed above. [Round 18 simulated hold][q3-hold] · [Netlify skip behavior][q3-skip]

```text
A tree=9a6ac29cc54cf9fbe5152a16959c68be4850a31d
B tree=b7c38bf1c99b5902909e32e5c422a2513ce8ef98
Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]
```

**Named record gap for the authenticated production-build control.** The fresh Netlify project read showed published deploy `6b0c4de11dd24fb07cc5c9ef`, `state=ready`. The deploy read confirmed `context=production`, `branch=main`, `build_id=6b0c4de11dd24fb07cc5c9ed`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=null` and `skipped=null`. The connector omits project build settings. A Cloud request to the Netlify site API returned `http_code=000 http_connect=403`, curl exit 56. David owns the authenticated project readback or equivalent skipped-production evidence, following the linked four steps. Verification at the eventual merge event remains required. [Current production deploy][q3-production] · [Four-step hold readback][q3-readback]

#### David's scope decision

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?

**PATH A.** The three registration pages record a relationship, keep account access separate, and retain resources. The immutable browser evidence and squash-marker simulation stand. Exact-tree CI, the two protected pins, the legacy Bessemer assertion and the authenticated hold readback remain open. Once those clear, a held squash puts the three source updates on main for the normal release path. The Path B candidate stays available for review.

**PATH B.** The same pages plus the existing safety-test update retain a whole-file assertion that future CI maintainers update for any later reviewed Bessemer source change. Both paths yield identical published files in the archived build comparison. The immutable browser evidence and squash-marker simulation stand. Exact-tree CI, the two protected pins and the authenticated hold readback remain open. Once those clear, a held squash puts both source and CI changes on main for the normal release path. The Path A candidate stays available for review.

The November 29, 05:39 CST merge authorization and 09:23 CST production-build hold authorization stand. David's word remains the only scope input. The held squash may execute on that word as soon as the documented technical and hold gates pass under those existing authorizations. The current task record contains no scope reply, and the GitHub discussion has one Netlify bot comment. PR #178 is open and unmerged. [PR discussion][q3-pr-discussion]

Reply **A** for the three pages or **B** for the three pages and the test.

- **A · NOT PROVEN for merge readiness.** David's `A` and authenticated hold readback, plus the repository integration and CI owner's reviewed reconciliation of both pins and the legacy Bessemer assertion and green CI on the refreshed exact three-file candidate, remain open.
- **B · NOT PROVEN for merge readiness.** David's `B` and authenticated hold readback, plus the repository integration and CI owner's reviewed reconciliation of both pins and green CI on the refreshed exact four-file candidate, remain open.

[q3-r20]: https://github.com/eaglevisiondigital/championlife/blob/7a238fcd72977a3166824d787aee26c04fb68092/docs/acceptance/round-20/r20-3-pr178-scope-paths.md
[q3-r19]: https://github.com/eaglevisiondigital/championlife/blob/1cacd5b53ea1d3b45c245c9ff3f69071725f3756/docs/acceptance/round-19/r19-3-pr178-scope-paths.md
[q3-r18]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md
[q3-old-evidence]: https://github.com/eaglevisiondigital/championlife/commit/16e0a6543d08af6c924c1603b331166c534fcbaa
[q3-files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[q3-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[q3-pr-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[q3-head]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[q3-a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[q3-b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[q3-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[q3-a-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[q3-a-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[q3-b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[q3-b-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[q3-historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[q3-pr-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[q3-guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[q3-pins]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[q3-pin-change]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[q3-registration-change]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[q3-legacy]: https://github.com/eaglevisiondigital/championlife/blob/a006d81b6843c9b9d677b463683350b768858fc1/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[q3-outreach-workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml#L20
[q3-site-build]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/site-build/build.mjs#L128
[q3-preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[q3-browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[q3-harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[q3-hold]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#production-build-hold
[q3-skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[q3-production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[q3-readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback
[q3-pr-discussion]: https://github.com/eaglevisiondigital/championlife/pull/178

### R21-4 Minden visitor close-out

[Published source][source-4]

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park with Living Word Minden. Archived hosted route and Self-signer checks are tied to the two current production deploys. The production campaign readback confirms both intake settings are enabled and zero campaign assignments are active. Live anonymous attendee, Parent and volunteer receipts remain open at the managed network boundary. [Champion Life production][q4-cl-deploy] · [SowGo production][q4-sg-deploy] · [Campaign project][q4-project]

#### Round 20 record

The opening verdict for the GitHub R20-4 head `ad1552eef459657ee106d411aeedae30d40ad748` reads as follows.

> Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park with Living Word Minden. The archived public routes and hosted Self warning still match the production deploys. A fresh production read confirms open attendee and volunteer intake, waiver v1, and zero effective campaign assignments. The live attendee/Parent and volunteer submissions remain open at the managed network boundary.

The same record states “The historical registration-closed cause remains unestablished” and “The fresh records show open intake, so this round made no corrective release or campaign change.” Its R19-4 quotation establishes a disconnected two-attendee Parent payload and mocked receipt, and an actual hosted Self warning archived in Round 18. R20-6 rows 32–34 carry the Parent receipt and isolation, original error and retry, and volunteer receipt, isolation and delivery. The additional R20-4 rows carry the anonymous visitor receipt and historical registration-closed cause. R21-1's direct owner-task read returned HTTP `403` with `Domain forbidden`. The original owner task's final wording remains a record gap for the owner, with the committed record quoted here. [R20-4][q4-r20-4] · [R20-6][q4-r20-6] · [R19-4][q4-r19-4]

David's firsthand case involved an adult registering himself and a covered child with Signer Relationship set to Self. The available record shows the same Parent or Legal guardian guidance as the archived synthetic case below. The error itself and any result after switching to Parent remain missing from the original session record. Round 2's `P0001 Registration unavailable` came from deliberately disabled pre-activation intake. The later intermittent symptom lacks its own error, origin/config response and served revision. [City activation history][q4-waiver] · [R18-4][q4-r18-4] · [R20-4][q4-r20-4]

#### Standing hosted evidence on the current releases

Netlify project lookups returned `state=current` and `currentDeploy.state=ready`. Deploy detail returned `context=production`, `branch=main` and the source commits below. GitHub `refs/heads/main` for SowGo returned the same source commit. On Champion Life, `git diff --exit-code` from the published source to `b77be3c225f3abd687abb73a84e48e574ee6f977` returned `0` for the registration and volunteer HTML, their three JavaScript files, and both submit-function directories. [Champion Life main][q4-main] · [SowGo main][q4-sg-source]

| Project | Current ready production deploy | Source commit |
| --- | --- | --- |
| Champion Life `2b2af9ba-7001-4e96-9aef-44f012cc4397` | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` [Deploy][q4-cl-deploy] |
| SowGo `690f7d62-e122-4c3e-8bb9-617f81b29847` | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` [Deploy][q4-sg-deploy] |

The GitHub connector fetched job `141611227629` for the standing rendered route evidence. The same SowGo source's `_redirects` defines the two evergreen `302!` rules. [Public route log][q4-route-log] · [Published rules][q4-redirects]

| Visitor entry | Observed redirects and final status | Rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → `200` | `Event Registration` |
| `https://sowgo.org/go` | `302 Location: /minden/` → `https://sowgo.org/minden/` → `200` | `Family Fun Day` |
| `https://sowgo.org/minden/` | `200` | `Family Fun Day` |
| `https://championlifefwb.com/minden-serve` | `200` | `Minden Volunteer Application` |

The GitHub connector also fetched hosted Chromium job `142203494343`. Its registration route and config returned `200`, with `waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park`. It recorded “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” Its final line was `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`. The route and Self archives stand on the provider's readback of the same active deploys. [Hosted Self log][q4-self-log] · [Champion Life deploy][q4-cl-deploy] · [SowGo deploy][q4-sg-deploy]

#### Fresh production read-only evidence

Connected Supabase ran a read-only aggregate on production project `exdocjbmylgxssanymjk`, scoped by ID, tenant ID, tenant slug and campaign code. The assignment filter was `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())`. The separate public config RPC projection returned the installed waiver and controls. The Round 2 installation record establishes the Huntsville replication for that waiver. [Production project][q4-project] · [Assignment schema][q4-assignment] · [Waiver installation][q4-waiver]

```text
campaign_id=d26b8337-d215-42d3-ac3b-c771f7f07db7 tenant=sowgo tenant_id=d8c16880-d116-40d2-b851-522a0e510726 code=minden_la_2026
public_slug=minden-2026 status=registration_open effectively_open=true campaign_revision=4
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19
host_organization_id=e34d3d76-fdca-48fb-947a-962f133d9567 event_end=2026-12-19 20:00:00 UTC
total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]
event_name=FAMILY FUN DAY venue=Victory Park waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e waiver_version=1
waiver_required=true media_required=true media_initials_required=true structured_address=true emergency_phone_required=true
```

The assignment and event attachment were shared with R21-5. The attached host account and grant await both David inputs. [Standing grant preparation][q4-r20-5]

#### Managed boundary and preflight

R21-2 read `observations_current=true`, `mode=restricted`, `state=enforced`, `allowed_hosts=[]` and the `package_managers` preset in the current Cloud environment. R21-4 ran one GET probe for each route in the table above, the final registration form, the Turnstile script at `challenges.cloudflare.com`, and the Supabase REST root at `exdocjbmylgxssanymjk.supabase.co`. All seven returned the transport result below before an origin response, form initialization or submission.

```text
curl: (56) CONNECT tunnel failed, response 403
origin=000 proxy_connect=403
curl_exit=56
```

David owns publishing effective access for the R21-2 scope and the exact Minden visitor origins `sowgo.org`, `championlifefwb.com`, `challenges.cloudflare.com` and `exdocjbmylgxssanymjk.supabase.co`. `cdn.jsdelivr.net` is covered by the current preset. After access is effective, the Minden acceptance engineer owns the live evidence below. Project and deploy metadata and read-only SQL are independent control-plane evidence. [R21-2 Publish procedure][q4-r21-2]

Local preflight at `b77be3c225f3abd687abb73a84e48e574ee6f977` returned exit `0` for `node tools/backend-tests/outreach-registration.dom.mjs`, `node tools/backend-tests/outreach-registration-gateway.test.mjs`, `npm --prefix tools/backend-tests run test:volunteer`, and `node tools/backend-tests/outreach-sowgo-routing.dom.mjs`. The recorded outputs follow. [Test source][q4-tests]

```text
94 Phase C DOM checks passed
29 Phase C gateway checks passed
29 volunteer gateway and email checks passed
17 field parity and public form behavior checks passed
16 volunteer staff DOM/security checks passed
PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks
```

Read-only production reconciliation with unused synthetic sentinels completed below, confirming the query path is ready. Genuine receipt matching requires the accepted references from the ordered run. [Pinned reconciliation SQL A and C][q4-reconcile]

```text
parent_minden_rows=0 parent_other_campaign_rows=0 accepted_minden_rows=0 active_attending=0 matching_parent_signatures=0
volunteer_minden_rows=0 volunteer_other_campaign_rows=0 pending_minden_rows=0 receipt_provider_state=null
```

#### Ordered hosted run

1. After Publish, start a signed-out human browser on `https://sowgo.org/register`, `/go`, `/minden/` and `https://championlifefwb.com/minden-serve`. Capture status, redirect, final URL and heading from the route table, current deploy IDs, the registration config response and genuine Turnstile loads. Preserve the standing Self evidence. **R21 stopped at the first managed CONNECT in this step for each public route and dependency.** [Published route rules][q4-redirects] · [Hosted Self log][q4-self-log]
2. Use that public `/register` entry for one anonymous attendee/Parent household. Generate a fresh UTC `RUN_ID` in `YYYYMMDDTHHMMSSZ` format. Use Morgan Synthetic (38), Alex Synthetic (9), `r21-minden-parent-RUN_ID@example.test`, contact `+12025550100`, emergency `+12025550101`, and `100 Synthetic Avenue, Minden, LA 71055`. Verify the host, Victory Park, waiver v1 and distinct waiver, media and guardian controls. Mark both attending and covered. Set the minor to Child with guardian Parent, select Signer Relationship `Parent`, sign Morgan Synthetic, check both acknowledgments and the media permission, and enter `MS` for initials. Complete the genuine `outreach-registration` widget and submit once. Require HTTP `200`, `accepted=true`, `attendee_count=2`, an `R-…` receipt and `YOU’RE REGISTERED!`. This step is downstream of the step 1 boundary. [Public form source][q4-registration]
3. Run SQL A using the exact synthetic email and returned `R-…` reference. Require one SowGo/Minden `public` / `submitted` registration, two active attending rows, a single `parent` signature covering both on waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` v1, and zero matching rows in any other campaign. Reconcile an ambiguous response before a retry. The read-only path worked with sentinels. Actual comparison awaits the step 2 receipt. [Pinned SQL A][q4-reconcile]
4. The project email operator supplies an existing approved project-controlled `VOLUNTEER_TEST_MAILBOX` before any submission. Start at `/minden-serve` in a fresh signed-out context. Use `Riley` / `Synthetic-RUN_ID` and that mailbox. Select Yes to attending, No to RV experience and I will be driving myself. Complete the genuine `minden_volunteer` widget and submit once. Require HTTP `200`, `accepted=true`, `Application Received` and the `V-…` reference. SQL C must show one SowGo/Minden `pending` application and zero other-campaign matches. Capture provider state and actual delivery in the approved inbox. This step is downstream of the step 1 boundary and independently needs the approved inbox. [Pinned SQL C][q4-reconcile] · [Volunteer contract][q4-volunteer]
5. If a defect recurs, capture the exact origin/config status, safe error code, served asset revisions, relevant dependency state, current deploy IDs, and prior campaign settings before any correction. The November 29 08:52 CST release authority covers `/register`, `/go`, `/minden/`, intake form and restoration of this campaign's `registration_open` state. A correction under that authority records exact contents, resulting deploy ID or audited config revision, pre-release rollback state and a same-case proof. A wider correction goes to a review branch. Fresh production evidence shows open intake and supplies no diagnosis requiring a release this round. [Release and evidence baseline][q4-r18-4]

#### December 19 verdict

The carried verification cutoff for open engineering proofs is Friday, December 18, 2026 CST, before the December 19 event. [Round 20 cutoff][q4-r20-4]

| Path | Verdict | Evidence or exact remainder with clearing owner |
| --- | --- | --- |
| Evergreen registration, event and volunteer routes | GREEN | Fetched hosted render log, with both current production releases verified. |
| Open intake, Living Word Minden host, approved consent and waiver v1 | GREEN | Fresh production config and archived hosted render on the active release. |
| Self signer with a covered minor | GREEN | Exact archived hosted warning, retained data, focus and zero submit attempts on the active release. |
| Anonymous attendee acceptance and Minden isolation | NOT PROVEN | Diagnosed-and-owned. David publishes effective access. Minden acceptance engineer runs steps 1–3 and records accepted receipt plus exact Minden-only readback by December 18 CST. |
| Parent signer with a covered minor | NOT PROVEN | Diagnosed-and-owned at the same step 1 boundary. Minden acceptance engineer records the Parent signature and two covered attendees in step 3 by December 18 CST. |
| Original reported error and any Parent retry | NOT PROVEN | Named record gap. David or the original task owner recovers the error capture and retry result from the original session privately by December 18 CST if available. |
| Intermittent registration-closed cause | NOT PROVEN | Named record gap. The original session owner recovers the missing origin/config status, safe error and served revisions, or the Minden acceptance engineer captures those fields if the symptom recurs by December 18 CST. |
| Volunteer acceptance, Minden isolation and delivery | NOT PROVEN | Diagnosed-and-owned. David publishes access, the project email operator supplies the approved inbox, and the Minden acceptance engineer records the submit, SQL and actual delivery evidence by December 18 CST. |
| Host grant attachment | GREEN read-only | Exact tenant, host, event cutoff and zero active assignments verified in production. |
| Host account and grant | DAVID-STEP-ONLY | David and his family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`. Both inputs were requested November 30 at 16:24 CST. The host account and grant await both by December 18 CST if needed for the event. |

[q4-r20-4]: https://github.com/eaglevisiondigital/championlife/blob/ad1552eef459657ee106d411aeedae30d40ad748/docs/acceptance/round-20/r20-4-minden-closeout.md
[q4-r20-5]: https://github.com/eaglevisiondigital/championlife/blob/ce20a2095567e9bfa5446d1d6e5ef50ab7164d/docs/acceptance/round-20/r20-5-named-access.md
[q4-r20-6]: https://github.com/eaglevisiondigital/championlife/blob/3bb903510a88a05cd402e4179a5776353a90ce7b/docs/acceptance/round-20/r20-6-closeout-consolidation.md
[q4-r19-4]: https://github.com/eaglevisiondigital/championlife/blob/b02dee99c96662be9cb8511a93b8d7828b3f1e25/docs/acceptance/round-19/r19-4-minden-closeout.md
[q4-r18-4]: https://github.com/eaglevisiondigital/championlife/blob/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5/docs/acceptance/round-18/r18-4-minden-closeout.md
[q4-r21-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-2-hosted-acceptance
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

### R21-5 · Round 21 named Outreach access

[Published source][source-5]

November 30, 2026 · Champion Life main `b77be3c225f3abd687abb73a84e48e574ee6f977` at the start of this handoff. GitHub returned that SHA for `refs/heads/main`. The account labels match the published Round 20 record. Exact login identifiers and recipient receipts belong in the private access record.

#### Prior record

GitHub returned `ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d` for R20-5. Its per-account closing text is reproduced below. R21-1 separately recorded the access boundary for the Round 20 owner transcript. The task route returned HTTP 403 and `Domain forbidden`. The Round 20 owner or an authorized reviewer can recover the final transcript from the owner task record. [R20-5][q5-r20-5] · [R21-1][q5-r21-1]

| Account label | R20-5 closing text |
| --- | --- |
| Confirmed Outreach staff member | “**NOT PROVEN.** The Outreach access administrator recovers the canonical verified subject and approved scopes from the private access record. The holder supplies the approved picker, registration and check-in surfaces and an outside-scope denial after hosted access is effective. R20-2 owns the separate exact-main dashboard acceptance item.” |
| Huntsville lead | “**NOT PROVEN.** The authorized SowGo operator applies the reviewed Huntsville-only city-lead grant for its approved effective period and reads the audit. The holder supplies Huntsville registration and check-in totals and the Minden denial. R20-5 owns this single named recipient-session proof for the round.” |
| Existing Outreach manager | “**NOT PROVEN** for approved scope, audit and real session. The access administrator reconciles installed dual-organization access with the approved scope in the private record and recovers the attributable audit or performs the reviewed reconciliation. The holder supplies the approved picker and Outreach management surfaces.” |
| Requested Outreach manager | “**NOT PROVEN** for Auth, grant and real session. Production Auth Admin resolves or provisions the identity through the supported no-email method and verifies ownership privately. The authenticated `staff.manage` operator applies the reviewed SowGo directory link and Outreach permissions. The holder supplies the approved picker and management surfaces.” |

R19-5 stated, “Reviewed the prior access evidence and prepared the scoped Outreach grant shapes. Current recipient-session verification remains open. The managed preview route returned `curl: (56) CONNECT tunnel failed, response 403` and `http_code=000`. No accounts, grants, or assignments were changed.” R20-5 quotes the four R19-6 account rows and the R18-5 evidence behind them. [R19-5][q5-r19-5] · [R20-5][q5-r20-5]

R20-5 published local output of “94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).” Its other two local suite totals were “95 Phase C database/security checks passed” and “94 Phase C DOM checks passed”. [R20-5][q5-r20-5]

#### Round 21 reads and recipient sessions

The Supabase management connector reported Champion Life Platform `exdocjbmylgxssanymjk` as `ACTIVE_HEALTHY`. A read-only SELECT returned `sql_role=postgres, authenticated_actor=false, campaign_assignments_present=true, legacy_source_bridge_exists=false`. The connector has no production Auth Admin create-user operation. The audited staff editor requires an authenticated actor with `staff.manage` and a reviewed, verified account link. The city assignment also requires an attributable authorized operator. The application login uses `signInWithOtp` with `shouldCreateUser:true`. All reads in this handoff returned counts or scope and capability labels. No Auth, grant, invitation or assignment writes occurred. [Staff editor][q5-staff-editor] · [Sign-in source][q5-login] · [Auth Admin documentation][q5-auth-admin] · [Campaign assignments][q5-assignment]

R21-2 read the environment's effective restricted network policy with `state=enforced`, `allowed_hosts=[]` and the package managers preset. On **BRANCH STILL EMPTY**, R21-5 made one anonymous HEAD request to PR #181's immutable preview on `/outreach-login.html?next=%2Fstaff-outreach-registration.html`. This is the dry-run boundary for all four recipients. [R21-2][q5-r21-2] · [Preview request URL][q5-preview]

```text
curl: (56) CONNECT tunnel failed, response 403
http_code=000 connect_code=403
curl_exit=56
```

| Account label | Fresh attempt and readback | Recipient verdict and closing owner |
| --- | --- | --- |
| Confirmed Outreach staff member | Normalized name against Auth profile metadata, staff directory and active linked People returned `auth_candidates=0, confirmed=0, prior_sign_in=0`; zero attributable effective directory, permission, campaign grant or audit rows in Champion Life or SowGo. Exact login HEAD stopped at CONNECT 403. | **NOT PROVEN**, named access record gap and hosted boundary. The access administrator recovers the canonical verified subject and approved tenant and campaign scopes from the private access record. The holder supplies the approved picker, registration and check-in controls, and an outside-scope denial after hosted access is effective. |
| Huntsville lead | Exact supplied login returned `auth_candidates=1, confirmed=1, prior_sign_in=1, directory_revisions=[], dated_permission_rows=[], campaign_administrators=[], campaign_assignments=[], matching_campaign_audits=0`. Exact login HEAD stopped at CONNECT 403. | **NOT PROVEN**, diagnosed and owned. The authorized SowGo operator applies the reviewed Huntsville-only grant for its approved period and records its attributable audit. The holder supplies Huntsville registration and check-in totals and Minden denial. R21-5 owns this round's single named recipient proof. R21-2 owns exact-main dashboard acceptance. |
| Existing Outreach manager | Exact supplied login returned `auth_candidates=1, confirmed=1, prior_sign_in=1`. The read returned revision-1 directories, seven dated organization permission keys and campaign `manage` rows in each of `champion-life` and `sowgo`; one SowGo Huntsville `internal_team` assignment with five operations keys; `department_scoped_rows=0, active_account_links=0, matching_staff_audits=0, matching_campaign_audits=0`. Exact login HEAD stopped at CONNECT 403. | **NOT PROVEN** for approved scope, audit and recipient session, diagnosed and owned. The access administrator matches the installed access to the reviewed scope and recovers its audit or performs the reviewed reconciliation through an authorized operator. The holder supplies the approved picker and Outreach management controls. |
| Requested Outreach manager | Exact supplied login returned `auth_candidates=0, confirmed=0, prior_sign_in=0`; zero attributable effective directory, permission, campaign grant or audit rows in Champion Life or SowGo. Exact login HEAD stopped at CONNECT 403. | **NOT PROVEN**, diagnosed and owned. The Auth administrator resolves one verified subject or uses the supported no-email provisioning method and verifies ownership privately. The authorized `staff.manage` operator applies the reviewed staff link and permissions. The holder supplies the approved picker and management controls. |

The manager's seven dated keys in both organizations were `followup.manage`, `followup.read`, `outreach.manage`, `outreach.view`, `people.create`, `people.read` and `people.update`. The requested-manager pattern uses an active SowGo directory link, `outreach.view` and `outreach.manage`; the operator confirms whether the separately granted campaign `manage` row belongs to the approved scope. See the individual closing actions above. [R20-5 pattern][q5-r20-5] · [Staff editor][q5-staff-editor]

##### One-pass recipient verification

1. David publishes the corrected Cloud allowlist as packaged by R21-2. Repeat the anonymous HEAD probe once and record upstream HTTP. The hosted owner supplies the approved exact-main deploy ID and URL and verifies that its login and callback targets are approved for that origin. The pinned immutable PR #181 host is the transport probe. R21-2 owns the exact-main dashboard acceptance. [R21-2][q5-r21-2]
2. The named owner for each row closes the private identity, grant or audit remainder using the identifiers in the access record. For the Huntsville lead, use SowGo campaign `338d0b6c-596e-43ea-9878-5b9baeb8aa24`, role `outreach_coordinator`, and the five reviewed campaign keys under Bessemer below. Capture one confirmed identity match, the approved scope and effective period, and the attributable audit. [Campaign assignments][q5-assignment] · [R20-5][q5-r20-5]
3. In their own authorized session, each holder opens `/staff-outreach-registration.html` and the approved Outreach management workspace. Record the deploy ID, successful Auth return, picker options and rendered controls privately. The Huntsville lead supplies separate Huntsville registration and check-in totals and denial for direct Minden navigation to `d26b8337-d215-42d3-ac3b-c771f7f07db7`, with zero disclosed rows or totals. The staff member uses the approved picker set and an unassigned campaign. The managers confirm the approved organization picker and management controls and use a campaign outside the approved scope to verify denial. [Staff workspace][q5-staff-ui]

#### Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

**PROVEN** for role shape. Two active verified Huntsville assignments match the SowGo `outreach_coordinator` pattern. Apply that role only to the canonical SowGo Bessemer campaign `bessemer_al_2026` for its reviewed effective period with `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`. [Campaign assignments][q5-assignment]

**NOT PROVEN** for attachment and grant. A fresh production read reported `canonical_bessemer_campaigns=0, legacy_source_bridge_exists=false`. Outreach engineering owns releasing and accepting a compatible campaign mapping that preserves its legacy source. After mapping acceptance and receipt of the supplied email, the authorized operator resolves the verified subject, applies the reviewed single-campaign grant, and reads its one active assignment and audit. The holder then records Bessemer controls and Huntsville and Minden denial with zero disclosed rows or totals. [Bessemer candidate and preservation proof][q5-bessemer]

#### Minden host grant

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

**PROVEN** for both grant shapes and their attachment. Both roles attach only to SowGo campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, `minden_la_2026`, slug `minden-2026`. Their expiry is the event end of December 19, 2026 at 2 p.m. CST, or `2026-12-19T20:00:00Z`. Each role omits `registration.export`. R21-5 confirmed the event cutoff and linked host organization through the Supabase connector, matching the pinned manifest. R21-4 independently read `tenant_id=d8c16880-d116-40d2-b851-522a0e510726, host_organization_id=e34d3d76-fdca-48fb-947a-962f133d9567, status=registration_open, campaign_revision=4, total_assignments=0, active_effective_assignments=0, active_assignment_shapes=[]`. **DAVID-STEP-ONLY** for supplying the account email and selecting one scope. [R21-4][q5-r21-4] · [Pinned Minden manifest][q5-manifest] · [Campaign assignments][q5-assignment]

1. Record the supplied email and David's role choice privately. Re-read the exact SowGo campaign, linked host and event end. The production Auth administrator resolves one verified subject or uses the approved no-email creation path and verifies ownership privately.
2. The independent authorized SowGo approver confirms their own effective campaign `manage` and organization `staff.manage` and records the approval privately.
3. Use SowGo commit `e778cf0a999be530a1648a45c8cb8217e719fdb7` and the already reviewed replay correction in the isolated operator copy. Set the private manifest's `approvedActorId` and exactly one assignment's `userId`, `role`, `capabilities`, `expiresAt` and `reason`. Generate the transaction with `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>`. The authorized operator reviews the exact tenant, campaign, subject, role, capabilities and expiry, then applies it. Outreach engineering owns adoption of the replay correction in the operator copy. The archived cause is the original `42702 column reference "capabilities" is ambiguous` on identical replay. [Generator][q5-generator] · [Replay correction][q5-replay] · [Prior synthetic replay evidence][q5-r20-5]
4. Read back one active Minden assignment with the exact keys and expiry, one attributable `registration.access_changed` audit, and zero cross-campaign or tenant-wide additions. The holder's authorized session supplies the Minden picker and role-specific controls and confirms direct Huntsville denial with zero disclosed rows or totals.

#### Repository visibility

GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [GitHub repository metadata](https://api.github.com/repos/eaglevisiondigital/championlife)

R19-5 issued that line, R20-5 quoted it, and the current GitHub repository metadata returned `visibility=public`. [R19-5][q5-r19-5] · [R20-5][q5-r20-5]

#### Round 21 local preflight

Ran all three existing suites at the verified starting main with Node 22.23.5. All exited 0. The database and browser-DOM fixtures were local.

```text
$ node tools/backend-tests/outreach-staff-session.dom.mjs
94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).
$ node tools/backend-tests/outreach-registration.test.mjs
PASS campaign A cannot access B 2
PASS view does not imply export
95 Phase C database/security checks passed
$ node tools/backend-tests/outreach-registration.dom.mjs
PASS 403 clears protected content
PASS session expiry clears household
94 Phase C DOM checks passed
```

[q5-r19-5]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md
[q5-r20-5]: https://github.com/eaglevisiondigital/championlife/blob/ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d/docs/acceptance/round-20/r20-5-named-access.md
[q5-r21-1]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-1-round20-establishment
[q5-r21-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-2-hosted-acceptance
[q5-r21-4]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-4-minden-closeout
[q5-staff-editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20260928172557_people_staff_v1.sql#L319
[q5-login]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/outreach-login.html#L169
[q5-staff-ui]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/assets/js/outreach-registration-staff.js
[q5-auth-admin]: https://supabase.com/docs/reference/javascript/auth-admin-createuser
[q5-preview]: https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/outreach-login.html?next=%2Fstaff-outreach-registration.html
[q5-assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[q5-bessemer]: https://github.com/eaglevisiondigital/championlife/blob/7e408d78b88d983d3558aa5ade8f5787de5e4009/docs/BESSEMER-PRODUCTION-RELEASE-CANDIDATE.md#bessemer-mapping-and-preservation-proof
[q5-manifest]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/config/outreach/minden-2026.json
[q5-generator]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/manage.mjs
[q5-replay]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch

### R21-6 · Round 21 closeout and consolidation

[Published source][source-6]

#### Leadership export finding

The current main reporting blob is `c27c640a9098bc2053f0066731052f1868fec5c0`. Round 18 diagnosed the leadership export defect on a disconnected synthetic fixture. Its correction at `5a5ce77aff2c7302c44559ff85d761579a549682` resolves to blob `69ff4f049ba04140ae0e36fe2218871d8292ef80`. The corrected pastor view fixes its report selection to summary and projects the export to fund, aggregate amounts and period metadata. **Diagnosed-and-fixed on the reviewed branch**. The Platform preview owner still owns the isolated build and the fixture owner still owns the approved scoped fixture. [Diagnosis and correction][q6-r18] · [Correction commit][q6-roddy-fix] · [Main][q6-main]

#### Published Round 20 starting record

The Round 20 branch `codex/r20-6-closeout-consolidation` resolves to `3bb903510a88a05cd402e4179a5776353a90ce7b`. The published record includes both final statements, all 48 open items, the full retained and rebuilt ZIP hashes, and the four-step and six-step Netlify procedures. The original owner transcript and exact finish time remain an owner record gap. R21-1 received `HTTP/2 403`, `server: envoy`, body `Domain forbidden` from the owner task route. [Round 20 consolidation][q6-r20-6] · [R21-1][q6-r21-1]

> **Partner final hosted acceptance statement.** The R19 result stands. PP08–PP18 remain individually NOT PROVEN hosted. GitHub resolves `dev/partner-platform-20261129` to `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, descended from `6c5b1f2c`. The connector returned `workflow_runs:[]` for the exact source. The established Supabase result `{"error":{"name":"NotFoundException","message":"Project not found"}}` / `INVALID_ARGUMENT` was limited to the prior connector identity. The prior diagnosis and its ownership stand. The Supabase organization owner confirms an eligible isolated project with migration `20261129160458`; the Partner preview owner supplies a ready immutable deploy of the pinned source. The acceptance engineer closes each row after those inputs and the David item (f) network step. The archived 17 pass, 0 fail, 0 skip result remains disconnected fixture evidence. PP08 and PP15 historical hosted baselines remain attached to their original source. [Pinned source and cases][q6-partner-cases] · [Prior diagnosis and receipts][q6-r18]

> **Roddy final hosted closeout.** Dashboard rendering, giving by fund, period comparisons, fund totals, summary export and each of the five authorization decisions remain individually NOT PROVEN hosted. The Round 18 disconnected fixture verified $205 with Main $140, Youth $30, Kids $20 and Outreach $15. Its 129 database/security checks and 292 DOM/accessibility checks stand for the local corrected source. Netlify freshly reports `6ad1c90586423e355100bf83` as `ready`, `branch-deploy`, `published_at=null`, source `764da6988eff29ffcb56564e0ba890c431b2932f`. This is the earlier branch deployment with a different fixture. The hosted closing actions below use the reviewed correction. [Round 18 receipts][q6-r18] · [Correction][q6-roddy-fix] · [Prior immutable deployment][q6-roddy-deploy]

> The archive was recovered in the current workspace from its published Git object and checked against GitHub main `b77be3c225f3abd687abb73a84e48e574ee6f977`. The original and retained ZIP and deterministic original-source rebuild are byte-identical at 1,637,959 bytes. The retained artifact full SHA-256 is **`4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`**. A deterministic rebuild at current main produced **`750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`**. [Original ZIP][q6-original] · [Retained ZIP][q6-archive] · [Pinned deterministic builder][q6-builder] · [Main][q6-main]

The earlier statements above refer to the Round 20 packs and evidence. The authorized connector diagnosis on record is `{"error":{"name":"NotFoundException","message":"Project not found"}}` / `INVALID_ARGUMENT` for its prior identity. The Supabase organization owner owns confirming a current eligible isolated Partner project and the migration receipt for `20261129160458`. Its lifecycle remains unverified. [Round 20 statements and package record][q6-r20-6]

#### Hosted boundary

R21-2 read live enforced environment state, `mode=restricted`, `state=enforced`, `allowed_hosts=[]`, `presets=["package_managers"]`; none of the supplied hosts was effective. Its exact immutable control request returned `HTTP/1.1 403 Forbidden`, `server: envoy`, and `curl: (56) CONNECT tunnel failed, response 403`, exit 56. **BRANCH STILL EMPTY.** David item (f) supplies the Publish step. Partner and leadership preflights stop at their safe source-bound endpoint and backend binding checkpoints, as documented below. [R21-2 runtime and live boundary evidence][q6-r21-2]

#### Partner Platform PP08–PP18

Fresh GitHub ref `dev/partner-platform-20261129` resolves to `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`. Netlify project search for `partner-platform` returned `[]`. The exact-main clean branch build returned `{"files":511,"context":"branch-deploy","backend":"blocked"}`. The Partner and leadership route files were absent from that output, and the target configuration contains no named Partner or Roddy pin. This is the app binding boundary. [Pinned Partner source][q6-partner-cases] · [Target configuration][q6-targets] · [Site build][q6-site-build]

For disconnected readiness, checked the pinned tree via `git archive`, used the repository's pinned dependencies and HLS.js 1.6.13, and ran the documented local suites with Chromium.

```text
PARTNER_TEST_CHROMIUM=/usr/bin/chromium PARTNER_TEST_HLS=<local HLS.js 1.6.13> node --test tools/backend-tests/partner-platform-preview.test.mjs tools/backend-tests/partner-platform-preview.dom.mjs
tests 17
pass 17
fail 0
skipped 0
```

**Partner final hosted acceptance statement.** PP08–PP18 each remain **NOT PROVEN** on the approved hosted source. Historical PP08 and PP15 hosted baselines retain their original source provenance. Each closing item below is diagnosed-and-owned, pending the common Publish and isolated app, backend and fixture binding. [Published prior statement and historical receipts][q6-r20-6] · [Case definitions][q6-partner-cases]

1. Partner preview owner binds ready immutable deploy ID and route `/tools/partner-platform-preview/?tenant=<fixture-slug>` to `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`. Supabase organization owner supplies the eligible isolated project and migration `20261129160458`; collect the app and `/auth/v1/health` upstream statuses after exact hosts are effective. **Dry run stopped here.** The observed provider inventory supplied no eligible app/backend pair, the local branch build omitted the route, and R21-2's managed immutable control was denied at CONNECT.
2. Fixture owner binds synthetic tenants A and B, both members and partners area IDs per tenant, designated local tag IDs and same-name distinct foreign tags, confirmed tagged, untagged, dual-linked and staff sessions, private bucket `partner-platform-preview-private`, expected PDF/MP4/HLS digests, disposable course/event/registration IDs, and pre-run state. Use existing secure routes for session inputs. Preserve role labels, expected digests and aggregate counts.
3. Acceptance engineer runs the cases below on the approved app route, records timestamp, deploy ID, source, positive and negative controls and sanitized outcomes, and has the fixture owner restore authorized reversible state. Record restoration receipts and compare counts. [Case definitions][q6-partner-cases]

| Case | Hosted verdict | Closing owner and receipt |
| --- | --- | --- |
| PP08 private storage | NOT PROVEN | Preview operator and acceptance engineer record anonymous access denial and authorized PDF/MP4 controls matching the fixture digests. |
| PP09 designated areas | NOT PROVEN | Acceptance engineer records tagged A opening its own members and partners areas and published rows, then repeats for tagged B. |
| PP10 required tags | NOT PROVEN | Acceptance engineer records each untagged linked fixture's denial and its local-tag positive controls on both designated areas. |
| PP11 reciprocal isolation | NOT PROVEN | Acceptance engineer records A-to-A and B-to-B allow, and A-to-B and B-to-A deny for members and partners with the same-name distinct tags. |
| PP12 staff versus participant | NOT PROVEN | Acceptance engineer records staff management draft access, untagged staff participant denial and tagged participant control. |
| PP13 scoped content | NOT PROVEN | Preview operator and acceptance engineer record authorized file digest matches and untagged and foreign-tenant denials for those fixture objects. |
| PP14 tag removal | NOT PROVEN | Fixture owner and acceptance engineer record same-session access before removal, denial on the next protected request, signed-URL behavior for the measured lifetime, and restored allowed state. |
| PP15 linked identity revocation | NOT PROVEN | Fixture owner and acceptance engineer record same-session revocation, synthetic authorization denial and positive restoration control. |
| PP16 publishing | NOT PROVEN | Fixture owner and acceptance engineer record draft visibility, publication, scoped course and media controls in both tenants, then restoration. |
| PP17 event registration | NOT PROVEN | Preview operator and acceptance engineer record two synthetic attempts, one stable relationship and unchanged synthetic Auth count. |
| PP18 areas and workflows | NOT PROVEN | Preview operator and acceptance engineer record both tenant designations and tag rules, disabled financial workflows and unchanged workflow counts. |

#### Roddy leadership dashboard

Netlify freshly returned `6ad1c90586423e355100bf83` as `state=ready`, `context=branch-deploy`, `published_at=null`, source `764da6988eff29ffcb56564e0ba890c431b2932f`. This is the historical different-source fixture. The exact-main clean branch build omitted `staff-giving-pastor.html` and an eligible corrected deployment ID remains unbound. GitHub freshly confirms the correction blob at `5a5ce77aff2c7302c44559ff85d761579a549682`. [Historical provider record][q6-roddy-deploy] · [Reviewed correction][q6-roddy-fix]

Fresh disconnected JSDOM checks used the corrected source and reports-only session fixture, with Main 14,000, Youth 3,000, Kids 2,000 and Outreach 1,500 cents and an empty synthetic comparison baseline. The fixture exercised the standard route and an alternate report query. Output was totals only.

```text
PASS ordinary route scoped dashboard, canonical four-fund totals, period comparison, and eight-column summary CSV reconciled gross=20500 net=20500
PASS alternate query scoped dashboard, canonical four-fund totals, period comparison, and eight-column summary CSV reconciled gross=20500 net=20500
```

**Roddy final hosted closeout.** Dashboard rendering, giving by fund, period comparisons, fund totals, summary export and all five authorization decisions each remain **NOT PROVEN** on an eligible hosted build. The archived correction recorded 129 local database/security and 292 DOM/accessibility checks. The canonical fixture is $205 total, Main $140, Youth $30, Kids $20 and Outreach $15. [Prior canonical and authorization receipts][q6-r18] · [Pinned local denial checks][q6-roddy-local]

1. Platform preview owner binds a ready immutable isolated deployment ID/URL for `5a5ce77aff2c7302c44559ff85d761579a549682`, report asset `69ff4f049ba04140ae0e36fe2218871d8292ef80`, route `/staff-giving-pastor.html` and approved isolated backend ref. Record upstream dashboard and `/auth/v1/health` statuses after exact hosts are effective. **Dry run stopped here.** The clean build omitted the route and the currently identified historical deploy uses an ineligible source and fixture. R21-2's managed control ended at CONNECT.
2. Fixture owner binds the approved reports-only synthetic session, disposable organization, canonical ledger, selected period and authorized matching-period baseline. Acceptance engineer records dashboard render, all four fund rows, 20,500 cents total, the two periods, comparison amounts, difference and percent.
3. Record eight summary export fields (Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units), Net (Minor Units)), four aggregate fund tuples and both money-column sums of 20,500 cents. Confirm export remains available under the alternate report query.
4. Acceptance engineer uses the five existing authorized permission cases against the same scoped session and disposable fixture. Keep codes and authorization reasons only. Stop on any unexpected grant and confirm approved fixture state. Prior disconnected expected evidence is `42501 Donor finance permission required` for donor and refund detail, `42501 Finance access denied` for refund mutation and merchant configuration, and `42501 Access denied` for staff administration. Each hosted receipt is pending. [Pinned local denial checks][q6-roddy-local]

| Scope or authorization decision | Hosted verdict | Closing owner and receipt |
| --- | --- | --- |
| Leadership dashboard rendering | NOT PROVEN | Platform preview owner binds corrected build and fixture. Acceptance engineer records scoped render. |
| Giving by fund | NOT PROVEN | Fixture owner binds the canonical ledger. Acceptance engineer records the four fund rows. |
| Period comparisons | NOT PROVEN | Fixture owner supplies the canonical baseline. Acceptance engineer records the period and comparison. |
| Fund totals | NOT PROVEN | Acceptance engineer reconciles the four fund amounts to 20,500 cents in the hosted session. |
| Summary export | NOT PROVEN | Acceptance engineer records the approved aggregate fields and reconciles both money columns to 20,500 cents. |
| Donor-detail protection | NOT PROVEN | Acceptance engineer records hosted `42501` and scope receipt. |
| Refund-detail protection | NOT PROVEN | Acceptance engineer records hosted `42501` and scope receipt. |
| Refund-mutation protection | NOT PROVEN | Acceptance engineer records hosted `42501` using the approved disposable fixture and unchanged state. |
| Merchant-configuration protection | NOT PROVEN | Acceptance engineer records hosted `42501` and scope receipt. |
| Staff-administration protection | NOT PROVEN | Acceptance engineer records hosted `42501` using the approved disposable fixture and unchanged state. |

#### Netlify archive and provider reads

Recovered the retained and original ZIPs from their Git objects. Rebuilt the archive twice using the pinned builder, first at the retained source `c50b2eafa66a0de36b643efdb0c263828c6d60e1` and then at current main `b77be3c225f3abd687abb73a84e48e574ee6f977`. The original, retained and pinned-source rebuild are byte-identical. All four ZIPs are 1,637,959 bytes. [Retained ZIP][q6-archive] · [Original ZIP][q6-original] · [Pinned deterministic builder][q6-builder] · [Main][q6-main]

| Archive | Full SHA-256 |
| --- | --- |
| Original, retained and deterministic original-source rebuild | `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601` |
| Deterministic current-main rebuild | `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60` |

```text
retained: CRC=ok entry_count=18 unique=true ordered=true payload_hashes=17 isolation_headers=ok
current main: CRC=ok entry_count=18 unique=true ordered=true payload_hashes=17 isolation_headers=ok
matched=17 changed=1 missing=0 added=0 exact_main_git_blobs=13
```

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

Six image entries matched, identified by filename in the inventory. The only differing ZIP entry is `source-manifest.json`, and its only differing value is `source`. The current package record is set to the full current-main SHA `b77be3c225f3abd687abb73a84e48e574ee6f977`. Both ZIPs carry disabled form submission, disabled backend connections, null client backend config and indexing denial. The retained ZIP's immutable provenance remains the source for the isolated draft upload. [Retained artifact][q6-archive] · [Main][q6-main]

| Site | Current published deploy readback | Scoped provider readback |
| --- | --- | --- |
| Champion Life `2b2af9ba-7001-4e96-9aef-44f012cc4397` | `current`, `ready`, `6b0c4de11dd24fb07cc5c9ef` | Production `main`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=null`, `skipped=null`. [Netlify][q6-championlife] |
| SowGo `690f7d62-e122-4c3e-8bb9-617f81b29847` | `current`, `ready`, `6b0c4e1365298161d49aa47d` | Production `main`, source `e778cf0a999be530a1648a45c8cb8217e719fdb7`. [Netlify][q6-sowgo] |
| Isolated acceptance `d0881861-fcf6-4b7a-99ce-57802983f986` | `currentDeploy:{}` and project branch alias `6b0e2efa62cfb692af4b3b36` | Site-scoped deploy readback for the current alias returned `Failed to fetch API: 404` / `INVALID_ARGUMENT`. No Ready draft receipt observed. [Netlify][q6-isolated] |

The provider project connector exposes current deployment metadata. It omits the effective production-only build control, and the scoped current production record gives only null lock and skip fields. The authenticated settings or exact skip receipt remains a named Netlify owner record in item (b).

#### Round 21 verdict table

The table scores current delivery obligations. Readback and preparation rows cite evidence for those specific tasks. The corresponding hosted acceptance rows record the status of the live proof. The separate inherited crosswalk maps each Round 20 open row without scoring it a second time. The six David steps have their own classification.

| ID | Current Round 21 item | Verdict | Evidence or exact closing owner and action |
| --- | --- | --- | --- |
| R21-1.01 | GitHub main, integration, PRs #178–181 and six Round 20 heads | PROVEN | Fresh remote readback resolves all six and the existing merge commits. No additional main commit. [R21-1][q6-r21-1] |
| R21-1.02 | R20-2 branch contents, #178 head identity and timeline | PROVEN | R20-2 holds two commits. #178 head `94f0ec3` removed the harness and the separate `16e0a65` added scope evidence. Current #178 four-file diff is Path B. [R21-1][q6-r21-1] |
| R21-1.03 | PR #181 immutable preview and historic candidate checks | PROVEN | Ready preview `6b0d6b934ca9d250a75ceb0c` at `a5b87829`; succeeded isolation, native upgrade, integration, headers and redirects, neutral Pages changed. [R21-1][q6-r21-1] |
| R21-1.04 | Round 20 verbatim published handoff outcomes | PROVEN | Published docs for R20-2–6, individual outcomes, statement text and receipts copied against their Git objects. [R21-1][q6-r21-1] |
| R21-1.05 | Round 20 verdicts, 44 inherited dispositions and six David positions | PROVEN | Published `30 PROVEN / 48 NOT PROVEN / 6 DAVID-STEP-ONLY`; confirms 44 inherited and four additional open rows. [R21-1][q6-r21-1] |
| R21-1.06 | Original owner final and exact finish time | NOT PROVEN | Named record gap. One owner-route read returned `HTTP/2 403`, body `Domain forbidden`. The original task owner supplies the final, approval excerpts and finish record privately. [R21-1][q6-r21-1] |
| R21-1.07 | Round 18 numeric David ID crosswalk | NOT PROVEN | Named record gap. DT or the original owner supplies the original numbered table or transcript with the ID-to-position key. [R21-1][q6-r21-1] |
| R21-1.08 | Exact current-main green check receipt | NOT PROVEN | Named record gap. Exact head returned `statuses:[]`, `workflow_runs:[]`, `total_count:0`. GitHub CI owner recovers the exact-head green receipt. [Exact check-runs][q6-main-checks] · [R21-1][q6-r21-1] |
| R21-2.01 | Fresh allowlist branch determination | PROVEN | Current enforced `allowed_hosts=[]`; exact immutable control CONNECT 403, exit 56. Still empty on final exposed-state read. [R21-2][q6-r21-2] |
| R21-2.02 | Historical source-bound PR #181 hosted dashboard and reciprocal fixture scope | PROVEN | Archived Chromium job `142202455640`, deploy `6b0d6b934ca9d250a75ceb0c`, signed-out gate, two denials and positive cross-city control. [R21-2][q6-r21-2] |
| R21-2.03 | Exact-main ordered replay and boundary preflight | PROVEN | Two syntax checks exit 0, Chromium startup exit 0 and local registration DOM 94 pass. [R21-2][q6-r21-2] |
| R21-2.04 | Post-merge main signed-out gate and dashboard rendering | NOT PROVEN | Diagnosed-and-owned. Preview owner binds ready exact-main origin; after item (f), acceptance engineer captures gate and live renders. [R21-2][q6-r21-2] |
| R21-2.05 | Post-merge main reciprocal isolation, cross-city control and separate check-in | NOT PROVEN | Diagnosed-and-owned. Preview and fixture owners supply source-bound deployment and scoped fixtures. Acceptance engineer records both denials and positive controls after item (f). [R21-2][q6-r21-2] |
| R21-2.06 | Exact-main Outreach staff recipient dashboard | NOT PROVEN | Diagnosed-and-owned. Outreach access administrator recovers subject and approved scope. Preview owner and David clear binding and egress, then the authorized holder verifies the dashboard and exclusion. [R21-2][q6-r21-2] · [R21-5][q6-r21-5] |
| R21-2.07 | Exact-main Minden recipient dashboard | NOT PROVEN | Diagnosed-and-owned. Preview owner binds exact main. R21-4 closes visitor proof, R21-5 closes authorized grant after item (e), David Publishes item (f) and authorized holder supplies rendering and isolation receipts. [R21-2][q6-r21-2] |
| R21-2.08 | Hosted backlog ownership sweep | PROVEN | R20 inherited staff-session and the two exact-main obligations mapped. Huntsville named recipient proof is owned once by R21-5. [R21-2][q6-r21-2] |
| R21-2.09 | Round 19 raw host probe and ordered pack | NOT PROVEN | Named record gap. Original task owner supplies underlying R19-2 transcript or evidence attachments. [R21-2][q6-r21-2] |
| R21-2.10 | Historical approval-to-enforcement audit | NOT PROVEN | Named record gap. Cloud operator and original owner supply provider audit and confirmation/policy application receipts. [R21-2][q6-r21-2] |
| R21-3.01 | PR head and exact Path A scope candidate | PROVEN | PR's current four-file scope verified; exact three-page candidate `a006d81b6843c9b9d677b463683350b768858fc1` resolves on GitHub. [R21-3][q6-r21-3] |
| R21-3.02 | Exact Path B scope candidate and test | PROVEN | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`, same three pages plus full-source test with CI duties. [R21-3][q6-r21-3] |
| R21-3.03 | Protected Bessemer diagnosis and Huntsville pin evidence | PROVEN | Diagnosed-and-owned. Main `449/449`; A and B `447/449`. Legacy Bessemer expected `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f`, actual `7351ff55988644cf4fd53c9ce30375c211e55dc1`. Repository integration/CI owner owns reviewed base pin reconciliation and A's legacy whole-page assertion. [R21-3][q6-r21-3] |
| R21-3.04 | Path A protected inventory | NOT PROVEN | Diagnosed-and-owned. Repository integration/CI owner reconciles both protected pins and updates legacy Bessemer exact-source assertion with the reviewed baseline, preserving the guard. [R21-3][q6-r21-3] |
| R21-3.05 | Path B protected inventory | NOT PROVEN | Diagnosed-and-owned. Repository integration/CI owner reconciles both protected pins. [R21-3][q6-r21-3] |
| R21-3.06 | Path A exact-tree CI | NOT PROVEN | Diagnosed-and-owned. Jobs `142204883005` and `142204883020` are failure. Repository integration/CI owner runs exact refreshed candidate after reconciliation. [R21-3][q6-r21-3] |
| R21-3.07 | Path B exact-tree CI | NOT PROVEN | Diagnosed-and-owned. Jobs `142204882552` and `142204883057` are failure. Repository integration/CI owner runs exact four-file candidate after reconciliation. [R21-3][q6-r21-3] |
| R21-3.08 | Archived Path A frontend proof and fresh replay preflight | PROVEN | Job `141367651942` ties identical three page blobs to ready immutable deploy `6b0c22ecd8ca064a7ef8eff5`. Local checks passed. [R21-3][q6-r21-3] |
| R21-3.09 | Archived Path B frontend proof and publication parity | PROVEN | Same page blobs and hosted job; 511 public files identical in archived A/B builds. [R21-3][q6-r21-3] |
| R21-3.10 | Fresh hosted replay on the scoped pages | NOT PROVEN | Diagnosed-and-owned. Current CONNECT boundary blocks live replay. David Publishes and acceptance engineer runs the bound immutable replay and records the route outcomes. [R21-3][q6-r21-3] |
| R21-3.11 | A/B squash marker simulation | PROVEN | Both exact candidate trees and archived `[skip netlify]` simulation verified; owner readback is David item (b). [R21-3][q6-r21-3] |
| R21-3.12 | Path A merge readiness | NOT PROVEN | Diagnosed-and-owned. Review both pins and the legacy assertion, obtain green exact-tree CI, and clear David items (a) and (b). [R21-3][q6-r21-3] |
| R21-3.13 | Path B merge readiness | NOT PROVEN | Diagnosed-and-owned. Review both pins, obtain green exact-tree CI, and clear David items (a) and (b). [R21-3][q6-r21-3] |
| R21-3.14 | Reissued decision and verified merge status | PROVEN | Reissued with exact reply words. Task lacks A/B; PR `state=open, merged=false`. Three registration pages differ from main. [R21-3][q6-r21-3] · [PR #178][q6-pr178] |
| R21-4.01 | Evergreen attendee, event and volunteer routing | PROVEN | Archived hosted job `141611227629` at standing production releases. [R21-4][q6-r21-4] |
| R21-4.02 | Open intake, consent, Minden host and waiver v1 | PROVEN | Fresh `registration_open`, effective attendee and volunteer flags; waiver `2402b492`. [R21-4][q6-r21-4] |
| R21-4.03 | Hosted Self guidance with covered minor | PROVEN | Archived job `142203494343` at standing release shows focused guidance and retained inputs with zero submit attempts. [R21-4][q6-r21-4] |
| R21-4.04 | Genuine signed-out attendee receipt and Minden isolation | NOT PROVEN | Diagnosed-and-owned. Minden engineer runs signed-out one-pass proof with effective case origins and item (f) by December 18 CST. [R21-4][q6-r21-4] |
| R21-4.05 | Parent signature and two covered attendees | NOT PROVEN | Diagnosed-and-owned. Minden engineer captures genuine Parent receipt, signature and two Minden-only records by December 18 CST. [R21-4][q6-r21-4] |
| R21-4.06 | Original reported error and any Parent retry | NOT PROVEN | Named record gap. Original session owner or David supplies the firsthand capture and any retry result privately. [R21-4][q6-r21-4] |
| R21-4.07 | Historical intermittent registration-closed cause | NOT PROVEN | Named record gap. Original session owner recovers origin/config and served asset state. Minden engineer captures the same fields if the symptom recurs. [R21-4][q6-r21-4] |
| R21-4.08 | Genuine volunteer receipt, isolation and delivery | NOT PROVEN | Diagnosed-and-owned. Project email operator supplies approved inbox; Minden engineer closes receipt, persistence and actual delivery by December 18 CST after egress clears. [R21-4][q6-r21-4] |
| R21-4.09 | Host attachment and assignment readback | PROVEN | Campaign `d26b8337`, zero total and active effective assignments, shapes `[]`. [R21-4][q6-r21-4] |
| R21-4.10 | Local intake preflight and December 19 cutoff package | PROVEN | Preflight 94/29 registration, 29/17/16 volunteer and 129 routing, exit 0. Day-before cutoff and ordered hosted replay recorded. [R21-4][q6-r21-4] |
| R21-5.01 | Four account and scoped permission readbacks | PROVEN | Fresh authorized aggregate SELECT and one exact login HEAD boundary CONNECT 403. Account-specific hosted verdicts below. [R21-5][q6-r21-5] |
| R21-5.02 | Confirmed Outreach staff member's approved grant and real session | NOT PROVEN | Named access record gap. Aggregate `0/0/0` Auth and zero attributable grant or audit. Access administrator recovers canonical subject and approved scope; holder supplies real session. [R21-5][q6-r21-5] |
| R21-5.03 | Huntsville lead grant and real session | NOT PROVEN | Diagnosed-and-owned. Aggregate `1/1/1` Auth, zero grant and audit. Authorized SowGo operator applies reviewed grant; holder records Huntsville and Minden denial. [R21-5][q6-r21-5] |
| R21-5.04 | Existing manager approved scope, audit and real session | NOT PROVEN | Diagnosed-and-owned. Installed dual-organization roles and Huntsville internal team, zero links or audits. Access administrator reconciles; holder verifies. [R21-5][q6-r21-5] |
| R21-5.05 | Requested manager grant and real session | NOT PROVEN | Diagnosed-and-owned. Aggregate `0/0/0` and no attributable scope. Auth Admin confirms private ownership, authorized staff operator applies reviewed permission and holder verifies. [R21-5][q6-r21-5] |
| R21-5.06 | Bessemer city-lead shape | PROVEN | Two active Huntsville pattern assignments verify city-only five-key coordinator shape. [R21-5][q6-r21-5] |
| R21-5.07 | Bessemer canonical target, grant and receipt | NOT PROVEN | Diagnosed-and-owned. Canonical campaign count zero and no legacy bridge; Outreach engineering releases reviewed compatible mapping, operator applies grant after item (d), then holder verifies. [R21-5][q6-r21-5] |
| R21-5.08 | Both Minden host grant shapes and operator package | PROVEN | Pinned campaign, zero assignments, event cutoff, two scope manifests and adoption path confirmed. [R21-5][q6-r21-5] |
| R21-5.09 | Hosted adoption of Minden operator replay correction | NOT PROVEN | Diagnosed-and-owned. Outreach engineering adopts pinned replay fix in the operator copy. Authorized operator records scoped assignment and audit after item (e). [R21-5][q6-r21-5] |
| R21-5.10 | Repository visibility statement | PROVEN | R19-5 issued the public statement, R20-5 quoted it, current GitHub `visibility=public`. [R21-5][q6-r21-5] |
| R21-5.11 | Local access preflight | PROVEN | 94, 95 and 94 synthetic assertions, three exit 0. [R21-5][q6-r21-5] |
| R21-6.01 | Partner pinned source, local readiness and boundary pack | PROVEN | Current GitHub build, local `17 pass / 0 fail / 0 skipped`, clean publish omit and project search `[]`. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.02 | Partner app, approved backend and fixture binding | NOT PROVEN | Diagnosed-and-owned. Preview owner supplies immutable exact source, Supabase owner supplies qualified isolated project and migration, and fixture owner supplies authorized synthetic controls. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.03 | PP08 private storage | NOT PROVEN | Diagnosed-and-owned. Preview operator and acceptance engineer record anonymous access denial and authorized PDF/MP4 controls matching the fixture digests. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.04 | PP09 designated areas | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer records tagged A opening its own members and partners areas and published rows, then repeats for tagged B. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.05 | PP10 required tags | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer records each untagged linked fixture's denial and its local-tag positive controls on both designated areas. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.06 | PP11 reciprocal isolation | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer records A-to-A and B-to-B allow, and A-to-B and B-to-A deny for members and partners with the same-name distinct tags. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.07 | PP12 staff versus participant | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer records staff management draft access, untagged staff participant denial and tagged participant control. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.08 | PP13 scoped content | NOT PROVEN | Diagnosed-and-owned. Preview operator and acceptance engineer record authorized file digest matches and untagged and foreign-tenant denials for those fixture objects. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.09 | PP14 tag removal | NOT PROVEN | Diagnosed-and-owned. Fixture owner and acceptance engineer record same-session access before removal, denial on the next protected request, signed-URL behavior for the measured lifetime, and restored allowed state. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.10 | PP15 linked identity revocation | NOT PROVEN | Diagnosed-and-owned. Fixture owner and acceptance engineer record same-session revocation, synthetic authorization denial and positive restoration control. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.11 | PP16 publishing | NOT PROVEN | Diagnosed-and-owned. Fixture owner and acceptance engineer record draft visibility, publication, scoped course and media controls in both tenants, then restoration. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.12 | PP17 event registration | NOT PROVEN | Diagnosed-and-owned. Preview operator and acceptance engineer record two synthetic attempts, one stable relationship and unchanged synthetic Auth count. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.13 | PP18 areas and workflows | NOT PROVEN | Diagnosed-and-owned. Preview operator and acceptance engineer record both tenant designations and tag rules, disabled financial workflows and unchanged workflow counts. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.14 | Partner final hosted acceptance statement issued | PROVEN | Every PP08–PP18 case is explicitly graded with owner and exact receipt. [Partner statement](#partner-platform-pp08pp18) |
| R21-6.15 | Roddy reviewed export correction and canonical local replay | PROVEN | Corrected blob `69ff4f049ba04140ae0e36fe2218871d8292ef80`; both canonical routes PASS, 20,500 cents each money column. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.16 | Roddy app, approved backend and canonical fixture binding | NOT PROVEN | Diagnosed-and-owned. Preview owner binds exact corrected source and backend, fixture owner supplies canonical scoped session. Older deploy is different source. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.17 | Leadership dashboard rendering | NOT PROVEN | Diagnosed-and-owned. Platform preview owner binds corrected build and fixture. Acceptance engineer records scoped render. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.18 | Giving by fund | NOT PROVEN | Diagnosed-and-owned. Fixture owner binds the canonical ledger. Acceptance engineer records the four fund rows. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.19 | Period comparisons | NOT PROVEN | Diagnosed-and-owned. Fixture owner supplies the canonical baseline. Acceptance engineer records the period and comparison. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.20 | Fund totals | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer reconciles the four fund amounts to 20,500 cents in the hosted session. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.21 | Summary export | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer records the approved aggregate fields and reconciles both money columns to 20,500 cents. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.22 | Donor-detail protection | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer records hosted `42501` and scope receipt. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.23 | Refund-detail protection | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer records hosted `42501` and scope receipt. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.24 | Refund-mutation protection | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer records hosted `42501` using the approved disposable fixture and unchanged state. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.25 | Merchant-configuration protection | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer records hosted `42501` and scope receipt. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.26 | Staff-administration protection | NOT PROVEN | Diagnosed-and-owned. Acceptance engineer records hosted `42501` using the approved disposable fixture and unchanged state. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.27 | Roddy final hosted closeout statement issued | PROVEN | Five scope and five denial cases individually graded with owners and receipts. [Roddy statement](#roddy-leadership-dashboard) |
| R21-6.28 | Netlify archive identity, file audit and exact-main source manifest | PROVEN | Full double SHA receipt, 18 CRC-verified entries, 17 matched, one source-only change, zero missing or added, 13/13 main Git objects. [Archive record](#netlify-archive-and-provider-reads) |
| R21-6.29 | Netlify provider reads and two prepared owner procedures | PROVEN | Both production records current/ready, isolated alias returned 404, and four-step hold and six-step draft procedures restaged. [Archive record](#netlify-archive-and-provider-reads) · [David list](#david-list) |
| R21-6.30 | Full current verdict, inherited crosswalk and owner action continuity | PROVEN | All 48 inherited rows appear below, plus six David positions in prior order. [Crosswalk](#round-20-not-proven-crosswalk) |
| R21-6.31 | Final main, PR #178 and production readback | PROVEN | Exact main and PR unchanged, two current/ready production deploy records, checks evidence and the exact-main green gap reported. [Final readback](#final-readback) |
| D(a) | PR #178 A/B scope reply | DAVID-STEP-ONLY | [Scope decision](#a-pr-178-scope) |
| D(b) | Netlify authenticated production hold readback | DAVID-STEP-ONLY | [Four-step hold readback](#b-production-build-hold-readback) |
| D(c) | Netlify authenticated isolated draft and Ready receipt | DAVID-STEP-ONLY | [Six-step isolated draft](#c-isolated-netlify-draft-upload) |
| D(d) | Pastor Chris login/Auth email | DAVID-STEP-ONLY | [Bessemer city lead](#d-bessemer-city-lead) |
| D(e) | Waller email and Minden host scope | DAVID-STEP-ONLY | [Minden host](#e-minden-host) |
| D(f) | Publish scoped custom allowlist | DAVID-STEP-ONLY | [Cloud allowlist](#f-managed-environment-allowlist-publish) |

#### Round 20 NOT PROVEN crosswalk

Round 20 published 30 PROVEN, 48 NOT PROVEN and 6 DAVID-STEP-ONLY. Its 48 NOT PROVEN rows comprise the 42 numbered inherited positions, two Round 19 exact-main additions, and four additional Round 20 rows. This crosswalk preserves those 48 individual obligations and assigns each its current disposition. Rows 29 and D(b) describe the same effective hold evidence and owner input. Rows 32 and R20-4 attendee overlap in the current one-pass submission and both remain listed. [Exact Round 20 table][q6-r20-6] · [R21-1 reconstruction][q6-r21-1]

| Round 20 row | Original obligation | Round 21 disposition and closing owner |
| --- | --- | --- |
| 1 | PP08 private storage | Diagnosed-and-owned. Preview operator and acceptance engineer capture isolated anonymous denial and approved PDF/MP4 digest match. R21-6.03. |
| 2 | PP09 designated areas | Diagnosed-and-owned. Acceptance engineer records tagged A and B opening their own members and partners views. R21-6.04. |
| 3 | PP10 required tags | Diagnosed-and-owned. Acceptance engineer records untagged denial and local-tag controls in both tenants and both areas. R21-6.05. |
| 4 | PP11 reciprocal isolation | Diagnosed-and-owned. Acceptance engineer records both own-tenant allows and both foreign-tenant denials for members and partners with same-name distinct tags. R21-6.06. |
| 5 | PP12 staff versus participant | Diagnosed-and-owned. Acceptance engineer records staff draft management and untagged participant denial with a tagged control. R21-6.07. |
| 6 | PP13 scoped content | Diagnosed-and-owned. Preview operator and acceptance engineer record authorized file digest and untagged/foreign-tenant denials. R21-6.08. |
| 7 | PP14 tag removal | Diagnosed-and-owned. Fixture owner and acceptance engineer record same-session revocation, previously issued link behavior and approved restoration. R21-6.09. |
| 8 | PP15 linked identity revocation | Diagnosed-and-owned. Fixture owner and acceptance engineer record same-session identity revocation, denial and positive restoration. R21-6.10. |
| 9 | PP16 publishing | Diagnosed-and-owned. Fixture owner and acceptance engineer record scoped draft, publish and restored fixture results in both tenants. R21-6.11. |
| 10 | PP17 event registration | Diagnosed-and-owned. Preview operator and acceptance engineer record two synthetic attempts, one relationship and unchanged Auth count. R21-6.12. |
| 11 | PP18 areas and workflows | Diagnosed-and-owned. Preview operator and acceptance engineer verify tenant designation and tags, disabled financial workflows and unchanged counts. R21-6.13. |
| 12 | Leadership dashboard rendering | Diagnosed-and-owned. Platform preview owner binds corrected isolated build; acceptance engineer captures scoped render. R21-6.17. |
| 13 | Leadership giving by fund | Diagnosed-and-owned. Fixture owner binds exact $205 ledger and acceptance engineer records four approved hosted rows. R21-6.18. |
| 14 | Leadership period comparisons | Diagnosed-and-owned. Fixture owner binds comparison period and acceptance engineer records hosted current, prior, delta and percent. R21-6.19. |
| 15 | Leadership fund totals | Diagnosed-and-owned. Acceptance engineer records exact hosted 20,500 cents and fund reconciliation. R21-6.20. |
| 16 | Leadership summary export | Diagnosed-and-owned. Reviewed branch correction stands. Preview owner binds that source and acceptance engineer captures hosted aggregate export and reconciles 20,500 cents per column. R21-6.21. |
| 17 | Leadership donor-detail protection | Diagnosed-and-owned. Acceptance engineer records hosted denial code and authorization reason. R21-6.22. |
| 18 | Leadership refund-detail protection | Diagnosed-and-owned. Acceptance engineer records hosted denial code and authorization reason. R21-6.23. |
| 19 | Leadership refund-mutation protection | Diagnosed-and-owned. Acceptance engineer records hosted denial and unchanged disposable test state. R21-6.24. |
| 20 | Leadership merchant-configuration protection | Diagnosed-and-owned. Acceptance engineer records hosted denial code and authorization reason. R21-6.25. |
| 21 | Leadership staff-administration protection | Diagnosed-and-owned. Acceptance engineer records hosted denial and unchanged disposable test state. R21-6.26. |
| 22 | Owner final and approval transcript | Named record gap. Original task owner supplies Round 20 private final, exact finish timestamp and approval record. Direct route returned domain 403. R21-1.06. |
| 23 | Historical approval-to-enforcement audit | Named record gap. Cloud operator and original task owner retrieve historic confirmation, apply and enforcement receipts. R21-2.10. |
| 24 | Post-merge authorized staff sessions | Diagnosed-and-owned. Preview owner binds exact main; access operator resolves approved scopes; holders verify Outreach and Minden rendering. R21-5 owns the single named Huntsville proof. R21-2.06–07 and R21-5.03. |
| 25 | Path A protected inventory | Diagnosed-and-owned. Both protected pins and the legacy assertion belong to repository integration/CI owner. R21-3.04. |
| 26 | Path B protected inventory | Diagnosed-and-owned. Both reviewed source pins belong to repository integration/CI owner. R21-3.05. |
| 27 | Path A exact green CI | Diagnosed-and-owned. Repository integration/CI owner runs refreshed exact A after approved baseline reconciliation. R21-3.06. |
| 28 | Path B exact green CI | Diagnosed-and-owned. Repository integration/CI owner runs refreshed exact B after approved baseline reconciliation. R21-3.07. |
| 29 | Current production hold | Named record gap with David-step-only action. Effective setting or matching skip receipt belongs to authenticated Netlify production settings/deploy list. D(b). |
| 30 | Path A merge readiness | Diagnosed-and-owned. Repository integration/CI owner closes pins, legacy assertion and green exact-tree CI; David supplies D(a) and D(b). R21-3.12. |
| 31 | Path B merge readiness | Diagnosed-and-owned. Repository integration/CI owner closes pins and green exact-tree CI; David supplies D(a) and D(b). R21-3.13. |
| 32 | Minden Parent receipt and campaign isolation | Diagnosed-and-owned. Minden engineer records one signed-out Parent receipt and two Minden-only attendees by December 18 CST after case origin access. R21-4.04–05. |
| 33 | Original Minden error and Parent retry | Named record gap. David or original session owner retrieves safe historical error capture and follow-up retry result from the firsthand session. R21-4.06. |
| 34 | Minden volunteer receipt, isolation and delivery | Diagnosed-and-owned. Project email operator supplies approved mailbox; Minden engineer records real isolated receipt, state and delivery by December 18 CST. R21-4.08. |
| 35 | Confirmed Outreach staff recipient | Named record gap and managed boundary. Access administrator recovers canonical subject and approved scope from access records, holder records live controls after binding and egress. R21-5.02. |
| 36 | Huntsville city lead grant and recipient | Diagnosed-and-owned. Authorized SowGo operator applies reviewed grant and audit, holder verifies Huntsville and Minden denial. R21-5.03. |
| 37 | Existing Outreach manager recipient | Diagnosed-and-owned. Access administrator reconciles installed scope and missing audit, holder verifies approved scope and controls. R21-5.04. |
| 38 | Requested Outreach manager grant and recipient | Diagnosed-and-owned. Auth Admin and staff operator close verified identity and reviewed link and permissions, holder verifies. R21-5.05. |
| 39 | Bessemer mapping and Minden operator replay adoption | Diagnosed-and-owned. Outreach engineering releases compatible mapping and adopts reviewed replay correction; approved operators record assignments and audits after D(d) and D(e). R21-5.07 and R21-5.09. |
| 40 | Partner hosted app, backend and fixture binding | Diagnosed-and-owned. Partner preview, Supabase organization and fixture owners supply source-bound ready app, backend and migration, and approved controls. R21-6.02. |
| 41 | Leadership hosted app, backend and fixture binding | Diagnosed-and-owned. Platform preview and fixture owners supply corrected immutable deploy, isolated backend and canonical reports-only fixture. R21-6.16. |
| 42 | Exact-main green checks | Named record gap. GitHub CI owner recovers green evidence for exact `b77be3c225f3abd687abb73a84e48e574ee6f977`. Current exact query returned zero check runs. R21-1.08. |
| R19-2 addition 1 | Exact-main hosted dashboard rendering | Diagnosed-and-owned. Platform preview owner binds exact main; acceptance engineer records signed-out gate and hosted renders after D(f). R21-2.04. |
| R19-2 addition 2 | Exact-main hosted reciprocal isolation | Diagnosed-and-owned. Preview/fixture owners bind deployment and scopes; acceptance engineer records both denials, separate check-in and cross-city positive controls. R21-2.05. |
| R20-1 addition | Exact numeric ID crosswalk for David's six positions | Named record gap. DT or original owner supplies indexed Round 18 table or transcript. R21-1.07. |
| R20-2 addition | Round 19 raw probe and ordered pack recovery | Named record gap. Original R19-2 task owner supplies the full probe logs and replay pack from private task attachments. R21-2.09. |
| R20-4 attendee addition | Genuine anonymous visitor receipt | Diagnosed-and-owned. Minden engineer completes the same signed-out approved replay as row 32 and records anonymous acceptance and campaign isolation. R21-4.04. |
| R20-4 historical addition | Historical intermittent registration-closed cause | Named record gap. Original session owner retrieves safe response, config and served asset revisions. Minden engineer captures those fields upon a genuine recurrence. R21-4.07. |

#### David list

All six Round 20 and Round 19 owner positions remain in their published order. The current managed allowlist read refreshes position (f). The supplied Round 18 labels `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31` and `R18-38` remain a named ID-to-position record gap with DT or the original task owner. [Round 20 positions][q6-r20-6] · [Round 19 positions][q6-r19] · [R21-1][q6-r21-1]

##### (a) PR #178 scope

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?

**PATH A.** The three registration pages record a relationship, keep account access separate, and retain resources. The immutable browser evidence and squash-marker simulation stand. Exact-tree CI, the two protected pins, the legacy Bessemer assertion and the authenticated hold readback remain open. Once those clear, a held squash puts the three source updates on main for the normal release path. The Path B candidate stays available for review.

**PATH B.** The same pages plus the existing safety-test update retain a whole-file assertion that future CI maintainers update for any later reviewed Bessemer source change. Both paths yield identical published files in the archived build comparison. The immutable browser evidence and squash-marker simulation stand. Exact-tree CI, the two protected pins and the authenticated hold readback remain open. Once those clear, a held squash puts both source and CI changes on main for the normal release path. The Path A candidate stays available for review.

The November 29, 05:39 CST merge authorization and 09:23 CST production-build hold authorization stand. David's word remains the only scope input. The held squash may execute on that word as soon as the documented technical and hold gates pass under those existing authorizations. The current task record contains no scope reply, and the GitHub discussion has one Netlify bot comment. PR #178 is open and unmerged. [PR #178][q6-pr178]

Reply **A** for the three pages or **B** for the three pages and the test.

- **A · NOT PROVEN for merge readiness.** David's `A` and authenticated hold readback, plus the repository integration and CI owner's reviewed reconciliation of both pins and the legacy Bessemer assertion and green CI on the refreshed exact three-file candidate, remain open.
- **B · NOT PROVEN for merge readiness.** David's `B` and authenticated hold readback, plus the repository integration and CI owner's reviewed reconciliation of both pins and green CI on the refreshed exact four-file candidate, remain open.

[R21-3 exact proof gates][q6-r21-3]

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
     --message "Round 21 registration acceptance retained c50b2eaf 4abee81f"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url` and `logs`. Confirm Ready and draft in Deploys and open the unique URL. If a receipt is missing, read the exact deploy error before retrying. [Isolated deploy list][q6-isolated]
6. Verify `/bessemer/`, `/huntsville/` and `/huntsville/es/` at desktop and mobile widths, both Huntsville language links, `X-Robots-Tag: noindex, nofollow` and CSP `connect-src 'none'`. If running the optional synthetic submission, confirm localized failure with zero Auth or registration requests. Record route evidence and the draft ID and retain draft status. [Prior upload package][q6-r18]

##### (d) Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

Supply it through the authorized private channel. The reviewed Bessemer city-lead shape is prepared, and Outreach engineering owns releasing the compatible campaign mapping. [R21-5][q6-r21-5]

##### (e) Minden host

David input needed: the Waller account email for Living Word Minden.

Supply it through the authorized private channel and choose one role.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

Both are limited to SowGo campaign `d26b8337`, omit export, and expire at the December 19, 2026 event end, 2 p.m. CST. Fresh production evidence shows zero assignments. The approved one-pass grant package is pinned in R21-5. [R21-4][q6-r21-4] · [R21-5][q6-r21-5]

##### (f) Managed environment allowlist Publish

**BRANCH STILL EMPTY.** R21-2 observed `mode=restricted`, `state=enforced`, `allowed_hosts=[]` and `presets=["package_managers"]`. The immutable PR #181 probe returned `HTTP/1.1 403 Forbidden` and `curl: (56) CONNECT tunnel failed, response 403`, exit 56. The closing exposed-state read showed the same restricted and enforced configuration, with `observations_current=true`, revision `1`. [R21-2][q6-r21-2]

1. Open **Settings → Codex Cloud → Environments** and select **championlife**.
2. In the restricted network settings, retain `package_managers` and set the custom allowlist to these exact hosts:
   - `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`
   - `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`
   - `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`
   - `sowgo.org`
3. Select **Publish** to enact the rules. **Save draft** retains the current enforced policy. The engineer reads back applied state and tests upstream status against the verified hosts. [R21-2 exact-host package][q6-r21-2] · [Canonical PR #178 deploy][q6-preview-178]

Publishing clears the common managed access gate. The preview and line owners supply the exact approved app, challenge and backend origins and scoped fixtures per pack.

The live giving switch is outside Round 21, with GiveHub live. David sent the written request to Will on November 30 from a mailbox DT cannot read and spoke with Will that day. Will confirmed the four processor labels and separate bank accounts, said NMI cannot split a single transaction across MIDs today, and is consulting solutions engineering. Will's written confirmation of tokenizing once and making one transaction per fund remains pending. David's secure key entry, a genuine sandbox run and reconciliation then follow in that order, with DT confirming any eventual switch with David.

#### Decided items

The November 29 05:39 CST full-authority grant, 20:44 CST conditional code merge approvals, 09:23 CST production-build hold authorization, 08:52 CST Minden release and corrective-surface authority, Huntsville attendee-terms replication default and 16:20 CST supplied login emails for the two outreach managers remain decided. PR #180 merged at `34b1bdce` in Round 12. PR #179's content merged through PR #181 at `b77be3c` in Round 18. [PR #180][q6-pr180] · [PR #181][q6-pr181] · [R21-1][q6-r21-1]

#### Final readback

GitHub main ends at `b77be3c225f3abd687abb73a84e48e574ee6f977`. The exact head reports `statuses:[]`, `workflow_runs:[]` and `total_count:0, check_runs:[]`. The verified historical PR #181 candidate checks and archived hosted proof are recorded under R21-1 and R21-2. PR #178 remains `state=open, merged=false` at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. A scoped `git diff --name-only` listed all three registration page paths, confirming the PR's registration changes have yet to land in main. Champion Life production is current and ready at `6b0c4de11dd24fb07cc5c9ef` and SowGo production is current and ready at `6b0c4e1365298161d49aa47d`. The round ran no release and no merge. [Main][q6-main] · [Exact check-runs][q6-main-checks] · [PR #178][q6-pr178] · [Champion Life deploy][q6-championlife] · [SowGo deploy][q6-sowgo]

| Handoff | Branch report SHA read back from GitHub | Evidence |
| --- | --- | --- |
| R21-1 | `9b1dad046f888f9c4df98013f499e307ee06fce6` | [Round 20 establishment][q6-r21-1] |
| R21-2 | `54d738f391bd55ce1c48287e9270cdfc536f2de7` | [SowGo hosted acceptance][q6-r21-2] |
| R21-3 | `3540f1aa30edb35f3f05753155cfa1bf79d41df1` | [PR #178 scope paths][q6-r21-3] |
| R21-4 | `d2c8e4ac247039fba303fe8d1965c7016703e4b2` | [Minden closeout][q6-r21-4] |
| R21-5 | `4a0e2acbbb4f7d44d6e2b10c41b6e1b0e87f39b2` | [Named access][q6-r21-5] |
| R21-6 | Current evidence file | [Closeout branch][q6-r21-6] |

Round 21 closed with **34 PROVEN, 50 NOT PROVEN and 6 DAVID-STEP-ONLY**. All 48 Round 20 open items have a current diagnosed owner or named record gap. Proven current work includes the published Round 20 establishment, fresh managed access diagnosis, scoped registration candidate records, standing Minden routes and intake, grant packages, the Partner and Roddy closing statements, and the exact-main archive verification. Pending hosted proof, candidate CI and protected inventory, and original records retain their exact owners. The six David positions remain in order.

[q6-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[q6-main-checks]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/b77be3c225f3abd687abb73a84e48e574ee6f977/check-runs
[q6-pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[q6-pr180]: https://github.com/eaglevisiondigital/championlife/pull/180
[q6-pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[q6-r18]: https://github.com/eaglevisiondigital/championlife/blob/cf5fdcd9f811e50f9fe5af872a795578d79f5833/docs/acceptance/round-18/r18-6-closeout-consolidation.md
[q6-r19]: https://github.com/eaglevisiondigital/championlife/blob/7d3ad114d10129b8c054d7d1be4b6844e1bccd68/docs/acceptance/round-19/r19-6-closeout-consolidation.md
[q6-r20-6]: https://github.com/eaglevisiondigital/championlife/blob/3bb903510a88a05cd402e4179a5776353a90ce7b/docs/acceptance/round-20/r20-6-closeout-consolidation.md
[q6-r21-1]: https://github.com/eaglevisiondigital/championlife/blob/9b1dad046f888f9c4df98013f499e307ee06fce6/docs/acceptance/round-21/r21-1-round20-establishment.md
[q6-r21-2]: https://github.com/eaglevisiondigital/championlife/blob/54d738f391bd55ce1c48287e9270cdfc536f2de7/docs/acceptance/round-21/r21-2-hosted-acceptance.md
[q6-r21-3]: https://github.com/eaglevisiondigital/championlife/blob/3540f1aa30edb35f3f05753155cfa1bf79d41df1/docs/acceptance/round-21/r21-3-pr178-scope-paths.md
[q6-r21-4]: https://github.com/eaglevisiondigital/championlife/blob/d2c8e4ac247039fba303fe8d1965c7016703e4b2/docs/acceptance/round-21/r21-4-minden-closeout.md
[q6-r21-5]: https://github.com/eaglevisiondigital/championlife/blob/4a0e2acbbb4f7d44d6e2b10c41b6e1b0e87f39b2/docs/acceptance/round-21/r21-5-named-access.md
[q6-r21-6]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-6-closeout-consolidation
[q6-partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[q6-roddy-fix]: https://github.com/eaglevisiondigital/championlife/commit/5a5ce77aff2c7302c44559ff85d761579a549682
[q6-roddy-local]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md
[q6-roddy-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83
[q6-targets]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/config/platform/acceptance-targets.json
[q6-site-build]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/site-build/build.mjs
[q6-original]: https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip
[q6-archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[q6-builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[q6-isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[q6-production-deploys]: https://app.netlify.com/projects/championlifechurch/deploys
[q6-production-config]: https://app.netlify.com/projects/championlifechurch/configuration/deploys
[q6-championlife]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[q6-sowgo]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[q6-preview-178]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[q6-cli]: https://github.com/netlify/cli/blob/v27.20.1/src/commands/deploy/index.ts

[source-1]: https://github.com/eaglevisiondigital/championlife/blob/9b1dad046f888f9c4df98013f499e307ee06fce6/docs/acceptance/round-21/r21-1-round20-establishment.md
[source-2]: https://github.com/eaglevisiondigital/championlife/blob/54d738f391bd55ce1c48287e9270cdfc536f2de7/docs/acceptance/round-21/r21-2-hosted-acceptance.md
[source-3]: https://github.com/eaglevisiondigital/championlife/blob/3540f1aa30edb35f3f05753155cfa1bf79d41df1/docs/acceptance/round-21/r21-3-pr178-scope-paths.md
[source-4]: https://github.com/eaglevisiondigital/championlife/blob/d2c8e4ac247039fba303fe8d1965c7016703e4b2/docs/acceptance/round-21/r21-4-minden-closeout.md
[source-5]: https://github.com/eaglevisiondigital/championlife/blob/4a0e2acbbb4f7d44d6e2b10c41b6e1b0e87f39b2/docs/acceptance/round-21/r21-5-named-access.md
[source-6]: https://github.com/eaglevisiondigital/championlife/blob/a7bfb0dd025df70a39efd2c5cf3123d9db8fbe46/docs/acceptance/round-21/r21-6-closeout-consolidation.md
[fresh-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[fresh-pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[fresh-pr178-files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[fresh-pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[fresh-pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[fresh-head178]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[fresh-scope-ref]: https://github.com/eaglevisiondigital/championlife/commit/16e0a6543d08af6c924c1603b331166c534fcbaa
[fresh-historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[fresh-candidate]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[fresh-bot]: https://github.com/eaglevisiondigital/championlife/pull/181#issuecomment-7278454191
[fresh-preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[fresh-championlife]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[fresh-sowgo]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[fresh-r18]: https://github.com/eaglevisiondigital/championlife/blob/cf5fdcd9f811e50f9fe5af872a795578d79f5833/docs/acceptance/round-18/r18-6-closeout-consolidation.md
