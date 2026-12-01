# R21-1 · Round 20 establishment

All six Round 20 GitHub branches resolved to the expected commit prefixes and contained committed handoff records. The published tables reconcile to **30 PROVEN, 48 NOT PROVEN and 6 DAVID-STEP-ONLY**. Every one of the 44 Round 19 open items carries a disposition and owner. The authenticated owner task final and exact finish time remain a named record gap. [Published Round 20 consolidation][round20]

## Fresh GitHub and Netlify evidence

| GitHub ref | Full SHA read with `git ls-remote origin` | Published Round 20 document |
| --- | --- | --- |
| `main` | `b77be3c225f3abd687abb73a84e48e574ee6f977` | [Current main][main] |
| `codex/sowgo-dashboard-verification-20261129` | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` | [Integration head][integration] |
| `codex/r2-7-sowgo-hosted-20261129` | `1349171af7593e781c00103c93e356b3014b5b1a` | [PR #179 source head][sowgo-pr] |
| `codex/registration-relationship-only-20261128` | `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` | [PR #178 source head][registration-head] |
| `codex/r20-1-round19-establishment` | `454bdd603f60a61a8224e6c5450818a331ee15f1` | [Round 19 establishment][round20-1] |
| `codex/r20-2-hosted-acceptance` | `2874924be9d3d39399833ca017b46ada683b7f66` | [Hosted acceptance and ordered replay][round20-2] |
| `codex/r20-3-pr178-scope-paths` | `7a238fcd72977a3166824d787aee26c04fb68092` | [PR #178 scope paths][round20-3] |
| `codex/r20-4-minden-closeout` | `ad1552eef459657ee106d411aeedae30d40ad748` | [Minden closeout][round20-4] |
| `codex/r20-5-named-access` | `ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d` | [Named Outreach access][round20-5] |
| `codex/r20-6-closeout-consolidation` | `3bb903510a88a05cd402e4179a5776353a90ce7b` | [Closeout consolidation][round20] |
| `dev/partner-platform-20261129` | `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` | [Partner build][partner-build] |

The current main head is the November 30, 2026 3:41 p.m. CST PR #181 squash. No later commit appears on main, consistent with the published Round 20 no-merge readback. GitHub reports PR #181 `state=closed`, `merged=true`, `merged_at=2026-11-30T21:41:10Z`, `head_sha=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` and `merge_commit_sha=b77be3c225f3abd687abb73a84e48e574ee6f977`. PR #179 merged into the integration branch at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`; PR #180 merged into main at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. [PR #181][gp181] · [PR #179][gp179] · [PR #180][gp180] · [R20 finish][round20]

The exact main tree is `b6ede1f32267325ca754826b81101f9da486bacb`. The current GitHub connector reports `statuses:[]`, `workflow_runs:[]` and `total_count:0, check_runs:[]` for this exact commit. The PR #181 source reports six check runs, with successful isolation, native-upgrade, integration, header and redirect checks and neutral Pages changed. The historical merge-green count in the supplied record is distinct from both fresh check-run lists. Recovering a green exact-main receipt belongs to the CI owner. [Main check-runs][main-checks-fresh] · [Candidate check-runs][candidate-checks-fresh] · [Round 20 check evidence][round20-1]

PR #178 reports `state=open`, `merged=false`, `mergeable=true`, `draft=false`, head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` and test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7`. Fresh local `git merge-tree --write-tree b77be3c 94f0ec3` printed `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, the Round 20 Path B tree. GitHub lists `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. The bundle's description of the PR as three files differs from this readback. The current PR head has historical `netlify/championlifechurch/deploy-preview: success` plus four check runs: isolation, redirects and headers successful, and Pages changed neutral. The isolation job ran on the historical base `f451e09370471ae769e45d8ba6077e87d4d9e89c`. [PR #178][gp178] · [PR files][gp178-files] · [Head check-runs][gp178-checks] · [Historical isolation job][gp178-historical]

The current PR head is `Remove the one-time hosted acceptance harness`, parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. `git diff --shortstat 94f0ec3^ 94f0ec3` returned `2 files changed, 1 insertion(+), 127 deletions(-)`. The two paths are `tools/backend-tests/package.json` and deleted `tools/backend-tests/registration-preview-acceptance.mjs`. The scoped diff for all three forms between the head and its parent returned exit `0` with no changes. The published Round 18 record already identifies `94f0ec3` as the PR head. `16e0a6543d08af6c924c1603b331166c534fcbaa` is the Round 18 evidence-only commit on the separate scope branch with Path B candidate `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` as parent. The supplied Round 19 head-move explanation conflicts with that record. Round 19's reviewed Path B and the PR's current scope retain the same four substantive files. [PR head][registration-head] · [Round 18 evidence commit][scope-evidence] · [R20-3][round20-3]

The R20-2 branch is present with two commits after main. `07355bab6c665853005e28267e7a1d0afb01ce75` added the acceptance record and `2874924be9d3d39399833ca017b46ada683b7f66` corrected its immutable registration preview hostname. **BRANCH STILL EMPTY** in that record describes the enforced custom allowlist. The sweep wording's origin is a named clarification for the sweep recorder or original task owner. [R20-2 record][round20-2]

| Netlify readback | Result |
| --- | --- |
| PR #181 preview | `id=6b0d6b934ca9d250a75ceb0c`, `state=ready`, `context=deploy-preview`, `review_id=181`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. GitHub Netlify bot links this deploy ID and its PR alias. Netlify's `links.permalink` is `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. [Bot comment][netlify-bot] · [Provider deploy][fresh-preview] |
| Champion Life production | `current`, `ready`, `id=6b0c4de11dd24fb07cc5c9ef`, `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=null`, `skipped=null`. [Provider deploy][fresh-cl] |
| SowGo production | `current`, `ready`, `id=6b0c4e1365298161d49aa47d`, `context=production`, `branch=main`, `commit_ref=e778cf0a999be530a1648a45c8cb8217e719fdb7`. [Provider deploy][fresh-sg] |

## Owner final and record gaps

The existing owner task route for Round 20 `6b0e17cd-edac-83ea-8361-550eb07e502e`, requested once at 8:20:40 p.m. CST on November 30, returned:

```text
http_code=403 http_connect=200
HTTP/2 403
server: envoy
Domain forbidden
```

The supplied finish-level record is the source for the 6:41:52 p.m. CST submission, 12m 1s worked and six completed subagents. The exact finish time, verbatim owner-task final, any private per-handoff text, original tool receipts absent from GitHub and any differences between the owner final and published evidence belong to the original Round 20 task owner, who can supply the final and supporting passages privately. The supplied record also reports an unsubmitted composer draft. The draft remained unopened.

| Gap found during establishment | Closing owner and action |
| --- | --- |
| Historical approval-to-enforcement audit and Round 19 raw probe/pack | Cloud environment operator and original task owner supply the controller audit and the underlying Round 19 receipt. R21-2 owns the fresh state and hosted replay. |
| Exact numeric Round 18 David-item crosswalk | DT or the original task owner supplies the indexed Round 18 table or transcript containing `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31` and `R18-38`. Published records establish the six positions and their substance. |
| Historical Minden registration-closed error and Parent retry | David or the original session owner supplies the original error, configuration and served-state evidence. R21-4 owns the independent hosted attendee, Parent and volunteer receipts. |
| Private identity/grant linkage and real session results | Access administrator and authorized account holders supply the private canonical subject, scope and session evidence. R21-5 owns recipient verification with R21-2, with one Huntsville lead track. |
| Current exact-tree registration CI and production hold | R21-3 owns the two candidate proof tracks. The repository/CI integration owner owns protected baseline reconciliation and the Netlify project owner supplies the effective hold readback. |
| Partner and Roddy hosted evidence and isolated draft receipt | R21-6 owns verification. Preview and fixture owners supply the exact hosted app/backend bindings and synthetic fixtures. David supplies the authenticated draft-ready receipt. |

The historical excerpts and verdict rows below preserve the wording of the public handoff records. The time, scope and environment within each excerpt are those of Round 20.

## Round 20 hosted acceptance and custom allowlist

Published source and full receipts. [R20-2][round20-2]

> **BRANCH STILL EMPTY**, unchanged from Round 19. The managed runtime has no custom host rules, and a live request to the PR #181 immutable preview received proxy CONNECT 403. The historical preview browser receipt stands. Exact-main hosted rendering, reciprocal city fixture rendering and recipient-session checks remain open on the named gates below. [Round 19 closeout][quoted-r20-2-r19-6] · [Main][quoted-r20-2-main] · [Hosted preview job][quoted-r20-2-hosted]
>
> ## Opening record
>
> R19-2's committed disposition reads: “Round 18's hosted Chromium job exercised the PR preview with synthetic browser fixtures. Round 19 reached an outbound connection boundary before loading the application, so hosted acceptance of the current main build remains unverified.” R19-6 adds “Round 19 selected BRANCH STILL EMPTY. The ordinary preview request ended at the managed access boundary.” Its verdict row records “Current enforced custom host list empty and live preview request denied by managed transport,” and the pack row records “Node syntax exit 0 and local Chromium 156 launched. The ordinary preview request stopped at the transport boundary.” The published five-line R19-2 record omits the exact host-list/probe output and the pack text. The Round 19 task owner can supply its final transcript and evidence attachments privately. [R19-2][quoted-r20-2-r19-2] · [R19-6][quoted-r20-2-r19-6]
>
> R18-2 recorded that “The managed runner's exact dashboard GET returned `HTTP/1.1 403 Forbidden`, `server: envoy`, `curl: (56) CONNECT tunnel failed, response 403`, `http_code=000 connect_code=403`. The separately provisioned repo CI job reached the same immutable URL with `HTTP 200 curl_exit=0`.” The R18 diagnosis pins the running policy to restricted mode and an enforced custom host list of zero. Its historical approval-to-enforcement audit remains with the Cloud Environment operator and original task owner, who can reconcile request, application and proxy controller events. The preview reached by Round 18 CI needs no replacement receipt. [R18-2][quoted-r20-2-r18-2] · [Diagnosis][quoted-r20-2-r18-diagnosis]
>
> ## Effective state and live probe
>
> The managed environment status on November 30, 2026 (CST) returned current observations, running phase, connected transport and revision 1. These are the policy fields and the result of exact-value lookups in the reported expanded list:
>
> ```text
> observations_current=true
> observed_phase="running"
> connectivity="connected"
> observed_spec_revision="1"
> network_policy.mode="restricted"
> network_policy.state="enforced"
> network_policy.presets=["package_managers"]
> network_policy.allowed_hosts=[]
> ```
>
> | Corrected hostname | Custom list | Expanded effective list |
> | --- | --- | --- |
> | `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | Absent | Absent |
> | `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` (bundle spelling) | Absent | Absent |
> | `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` (Netlify-verified) | Absent | Absent |
> | `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | Absent | Absent |
> | `sowgo.org` | Absent | Absent |
>
> At 6:43:09 p.m. CST, the shell performed a read-only HTTPS HEAD probe through the inherited proxy to the third host. The proxy refused CONNECT before an origin connection could be made. This exercises transport separately from the status settings read.
>
> ```text
> $ curl --head --show-error --silent --connect-timeout 8 --max-time 15 https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/
> HTTP/1.1 403 Forbidden
> server: envoy
> curl: (56) CONNECT tunnel failed, response 403
> curl exit 56
> ```
>
> The one-pass pack below stops at its first hosted transport step. The diagnosed clearing action belongs to David, who can Publish the corrected custom allowlist. The preview owner must also identify an isolated target whose provider readback matches the current `main` SHA before exact-main checks can execute.
>
> ## GitHub, deploy and historical browser evidence
>
> GitHub `git ls-remote` returned `b77be3c225f3abd687abb73a84e48e574ee6f977 refs/heads/main`. The checkout returned tree `b6ede1f32267325ca754826b81101f9da486bacb`, matching the previously tested squash candidate. The combined-status connector returned `statuses:[]` and its pull-request workflow list returned `workflow_runs:[]` for this exact SHA. Earlier green checks remain attached to their own candidate revisions. The merge added the dashboard and public-route browser harnesses and CI workflow, and modified the Huntsville test. [Main][quoted-r20-2-main] · [PR #181][quoted-r20-2-pr181] · [Round 18 candidate record][quoted-r20-2-r18-2]
>
> | Netlify target read | Provider result |
> | --- | --- |
> | PR #181 immutable `6b0d6b934ca9d250a75ceb0c` | `state=ready`, `context=deploy-preview`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [Deploy][quoted-r20-2-preview] |
> | Prior PR #180 `6b0c8ebaae33973bf3155440` | `state=ready`, `context=deploy-preview`, `commit_ref=dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. [Deploy][quoted-r20-2-preview-180] |
> | Bundle spelling `6b0c22ecd8ca064a7ef8ff5` | Fresh unscoped and site-scoped deploy lookups returned `INVALID_ARGUMENT`; R18-2 recorded an earlier `Failed to fetch API: 404`. The 23-character bundle value omits the `e` after `8`. [R18-2][quoted-r20-2-r18-2] |
> | PR #178 immutable `6b0c22ecd8ca064a7ef8eff5` | Fresh unscoped lookup returned `id=6b0c22ecd8ca064a7ef8eff5`, `state=ready`, `context=deploy-preview`, `review_id=178`, `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. R20-3 and its archived Chromium job establish this same deploy. [Deploy][quoted-r20-2-preview-178] · [R20-3][quoted-r20-2-r20-3] · [Archived job][quoted-r20-2-hosted-178] |
> | Champion Life project production | `current`, `ready`, deploy `6b0c4de11dd24fb07cc5c9ef` at `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. [Deployment][quoted-r20-2-cl-prod] |
> | SowGo project production | `current`, `ready`, deploy `6b0c4e1365298161d49aa47d` at `e778cf0a999be530a1648a45c8cb8217e719fdb7`. [Deployment][quoted-r20-2-sowgo-prod] |
>
> GitHub Actions job `142202455640` returned these archived browser receipts for Netlify deploy `6b0d6b934ca9d250a75ceb0c`. The hosted app and assets served from the preview while the harness substituted a synthetic Auth/RPC adapter in each browser context. [Job output][quoted-r20-2-hosted] · [Harness][quoted-r20-2-harness]
>
> ```text
> GET https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html HTTP 200 curl_exit=0
> PASS hosted anonymous gate HTTP 200 and Sign In to Continue; no campaign list or totals
> PASS hosted fixture campaign picker Huntsville-only staff ["Huntsville Outreach / City Hangout"]
> PASS hosted fixture renders Huntsville Outreach / City Hangout {"households":8,"adults":11,"minors":4,"attendees":15}
> PASS hosted fixture direct link denied Huntsville-only staff Minden, Louisiana — December 19, 2026 42501
> PASS hosted fixture campaign picker Minden-only staff ["Minden, Louisiana — December 19, 2026"]
> PASS hosted fixture renders Minden, Louisiana — December 19, 2026 {"households":2,"adults":2,"minors":1,"attendees":3}
> PASS hosted fixture direct link denied Minden-only staff Huntsville Outreach / City Hangout 42501
> PASS hosted fixture campaign picker cross-city staff ["Huntsville Outreach / City Hangout","Minden, Louisiana — December 19, 2026"]
> PASS hosted fixture renders Huntsville Outreach / City Hangout {"households":8,"adults":11,"minors":4,"attendees":15}
> PASS hosted fixture renders Minden, Louisiana — December 19, 2026 {"households":2,"adults":2,"minors":1,"attendees":3}
> ```
>
> ## Ordered exact-main replay pack
>
> 1. **Verify source and preflight.** Pin the evidence to `eaglevisiondigital/championlife` `main` at `b77be3c225f3abd687abb73a84e48e574ee6f977` and tree `b6ede1f32267325ca754826b81101f9da486bacb`. Re-read the remote ref before executing the hosted run and record any later revision separately. Use Node, the locked Playwright dependency under `tools/backend-tests` and `/usr/bin/chromium`. Round 20 dry-run receipts: `node --check tools/backend-tests/sowgo-hosted-dashboard.browser.mjs` exit 0, `node --check tools/backend-tests/sowgo-public-routes.browser.mjs` exit 0, `Chromium preflight 156.0.8078.79 about:blank`, exit 0.
> 2. **Resolve hosted identity.** Use the target supplied by the preview owner. Read the isolated deployment ID, immutable origin, provider `state=ready`, branch and `commit_ref=b77be3c225f3abd687abb73a84e48e574ee6f977`. Re-use an existing eligible preview when available. The reviewed deploy IDs above supply no exact-main endpoint. The preview owner supplies an eligible exact-main isolated deploy and its immutable hostname through the existing release process. Rebind only the `hostedOrigin` constant in a temporary copy of `tools/backend-tests/sowgo-hosted-dashboard.browser.mjs` within its package. Preserve the assertions and record the harness path/SHA, target and one-line substitution. The checked-in workflow filters to an old PR and its harness pins a historical preview. [Workflow][quoted-r20-2-workflow] · [Harness][quoted-r20-2-harness]
> 3. **Verify managed transport.** Re-read `network_policy.state` and `network_policy.allowed_hosts` after Publish. Use the inherited proxy and verified TLS. Probe the authorized hosted target at `/staff-outreach-registration.html`; record HTTP status, `http_connect` and exit status. Expect origin HTTP 200. This is the first hosted boundary step. The Round 20 dry-run against the approved reference host ended here on `CONNECT 403`, exit 56 as quoted above. Carry the target-identity gap in step 2 independently. No later hosted case ran.
> 4. **Execute the hosted browser fixtures.** Run `CHROME_EXECUTABLE=/usr/bin/chromium node <prepared-harness>` against the commit-bound origin. Record the Netlify ID, exact main SHA and the following outputs in one receipt. The anonymous gate shows `Sign In to Continue` with no campaign picker or totals. The Huntsville synthetic campaign `031beee0-42a4-4000-8000-000000000001` renders household/adult/minor/attendee counts `8/11/4/15`; the Minden synthetic campaign `031beee0-42a4-4000-8000-000000000002` renders `2/2/1/3`. Each city-only fixture's picker exposes only its assigned city. Its opposite-city bookmarked route shows `Registration Access Unavailable`, receives fixture `42501`, and reveals neither that city's heading nor its attendance totals. The cross-city control displays both cities and their own totals. Each positive render also shows the separate check-in section. The fixture results evidence frontend behavior; dedicated authorized sessions supply backend-scope evidence. [Harness][quoted-r20-2-harness]
> 5. **Verify real staff sessions through the approved sign-in path.** Use recipient-operated sessions against the established build, with public receipts limited to role, campaign scope, visible features and denial result. For the Outreach staff recipient, the access administrator confirms the canonical subject and assigned scopes. The authorized holder signs in and records campaign picker, assigned city heading, totals and check-in, plus denial of any unassigned city with no data. For the Minden session, obtain the R20-4 visitor receipts and the R20-5 grant receipt on campaign `d26b8337` before testing. The authorized Minden holder verifies registration and volunteer workspace reconciliation, Minden-only data, and Huntsville denial. R20-5 owns the Huntsville lead recipient verification once, including the successful scoped rendering and opposite-city denial, subject to the same access and exact-main gates. [R18-2 named remainders][quoted-r20-2-r18-2] · [R19-5][quoted-r20-2-r19-5]
> 6. **Attach the evidence.** Store sanitized hosted outputs with origin, deploy ID, commit SHA and timestamp. Preserve the per-case record gaps until the required outputs arrive. Keep all credentials, identities and individual records in their authorized surfaces.
>
> ## Remainders and owners
>
> | Item | Verdict | Closing action |
> | --- | --- | --- |
> | Fresh effective-state determination | PROVEN | `allowed_hosts=[]`, restricted/enforced and preview CONNECT 403, unchanged from R19-6. |
> | Historical immutable preview dashboard and reciprocal fixtures | PROVEN | Exact deploy `6b0d6b934ca9d250a75ceb0c`, job `142202455640` and quoted fixture receipts. |
> | Exact-main hosted dashboard and anonymous gate | NOT PROVEN | Diagnosed-and-owned. David publishes the custom allowlist and the preview owner provides the commit-bound isolated target. Acceptance engineer runs pack steps 2–4. |
> | Exact-main hosted synthetic reciprocal city scope, cross-city control and separate check-in | NOT PROVEN | Diagnosed-and-owned. Same transport and binding gates. Acceptance engineer uses the existing named fixtures in pack step 4. |
> | Exact-main Outreach staff recipient session | NOT PROVEN | Diagnosed-and-owned. Scope and linked Auth subject require an authorized access administrator readback; recipient supplies a scoped session after the transport and binding gates. |
> | Exact-main Minden staff recipient session | NOT PROVEN | Diagnosed-and-owned. Minden visitor acceptance, grant inputs and authorized recipient session precede the isolated rendering and cross-city denial receipt. R20-4, R20-5 and the approved holder own those inputs. |
> | Exact-main Huntsville lead recipient session | NOT PROVEN | Single verification track owned by R20-5. This handoff made no separate attempt or grant. |
> | R19-6 hosted backlog ownership sweep | PROVEN | Rows 1–21 and 40–41 go to R20-6, rows 25–31 to R20-3, rows 32–34 to R20-4, rows 35–39 to R20-5. Row 24 and the two added exact-main dashboard cases above have explicit owners and this replay pack. Rows 22–23 are owner/platform transcript gaps and row 42 is a CI receipt gap, independent of hosted transport. [R19-6][quoted-r20-2-r19-6] |
> | Round 19 pack source and exact probe transcript | NOT PROVEN | Named record gap. Original task owner supplies the R19-2 output and ordered pack referenced by R19-6. |
> | Historical approval apply/audit | NOT PROVEN | Named record gap. The Cloud Environment operator and original task owner supply the historical application and enforcement-event records. |
>
> ## David item (f)
>
> 1. Open **Settings → Codex Cloud → Environments** and select the **championlife** environment.
> 2. In its restricted network settings, keep the `package_managers` preset and replace the custom allowlist with these exact hostnames:
>    - `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`
>    - `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`
>    - `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`
>    - `sowgo.org`
> 3. Select **Publish** to apply those settings. **Save draft** leaves the applied policy unchanged. The engineer can then read back the enforced host list and run the pack against the exact-main binding. The second host above uses the canonical Netlify deploy ID established in the target readback.
>

## Round 20 PR #178 scope, diagnosis and decision

Published source and full receipts. [R20-3][round20-3]

> GitHub returned `state=open`, `merged=false`, `draft=false`, and `mergeable=true` for #178. The GitHub remote returned `b77be3c225f3abd687abb73a84e48e574ee6f977` for main, `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` for the PR head, and `987cfb249799bb3e5e8b276457314d6b0ae2fce7` for the PR test merge. A fresh local `git merge-tree --write-tree b77be3c 94f0ec3` returned the test-merge tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, matching Path B. GitHub's changed-filenames response listed all four Path B paths. [GitHub PR files][quoted-r20-3-files] · [Main][quoted-r20-3-main] · [Test merge][quoted-r20-3-test-merge]
>
> The PR head is `Remove the one-time hosted acceptance harness`, with parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. It deletes the temporary harness, restores `tools/backend-tests/package.json`, and leaves all three form files byte-identical to its parent. The Round 18 GitHub record already identifies `94f0ec3` as the PR head. The referenced `16e0a6543d08af6c924c1603b331166c534fcbaa` is the Round 18 evidence commit on the scope handoff branch. These records correct the supplied summary's description of a Round 19 head move and its description of Path A as the current PR scope. [PR head][quoted-r20-3-head] · [Round 18 evidence commit][quoted-r20-3-old-evidence] · [Round 18 candidate record][quoted-r20-3-r18]
>
> | Path | Candidate SHA and Git tree | Exact diff from current main | Required current-main CI |
> | --- | --- | --- | --- |
> | A | `a006d81b6843c9b9d677b463683350b768858fc1`, tree `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`. `git diff --check` exit `0`. | `Path A · registration` **failure** [142204883005][quoted-r20-3-a-reg], `Path A · outreach-isolation` **failure** [142204883020][quoted-r20-3-a-iso]. |
> | B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`, tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | Same three pages plus `tools/backend-tests/huntsville-minimal-safety.test.mjs`. `git diff --check` exit `0`. | `Path B · registration` **failure** [142204882552][quoted-r20-3-b-reg], `Path B · outreach-isolation` **failure** [142204883057][quoted-r20-3-b-iso]. |
>
> Both candidates were fetched by full SHA from GitHub and remain reachable from the verified Round 18 branch. Its Path A commit is based directly on current main and Path B stacks the test change onto A. The four GitHub logs were read again and verified both the exact candidate SHA and the candidate tree. Both registration jobs printed `PASS private fields never stored in browser storage` and `PASS public form and confirmation no DOM console errors` before failing. Each of the four jobs returned the same guard failure. [Candidate A][quoted-r20-3-candidate-a] · [Candidate B][quoted-r20-3-candidate-b] · [Exact-tree workflow][quoted-r20-3-candidate-ci]
>
> ```text
> AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
> actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1',
> expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f',
> Process completed with exit code 1.
> ```
>
> The GitHub status connector returned `statuses: []` for each exact candidate and `netlify/championlifechurch/deploy-preview: success` for the PR branch head. The PR head's `Isolated Outreach candidate` workflow run `46269897326` completed with `isolation: success`. The job log identifies its actual checkout as `HEAD is now at 8f8c543 Merge 94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f into f451e09370471ae769e45d8ba6077e87d4d9e89c`. Its successful check applies to that historical base. [PR checks][quoted-r20-3-checks] · [Historical isolation job][quoted-r20-3-historical]
>
> ## Protected page diagnosis
>
> The prior diagnosis stands. R19-3 recorded the following closing and owner.
>
> > The repository integration and CI owner owns a reviewed base reconciliation of both protected page pins. The reconciliation must preserve exact source checks and all 449 protected paths. For the three-file option the base must also reconcile a separate legacy Bessemer assertion in `huntsville-minimal-safety.test.mjs`, which currently expects the original Bessemer source with only three reviewed reader-link changes. Either candidate must be refreshed after the base reconciliation and pass the exact-tree CI jobs. Editing the overlay in either candidate would add a file outside its defined scope.
>
> Fresh Git-tree comparison read all 449 pinned paths with the guard's current-main overlay precedence. Main and the deployed-file expectations remain stable across the PR #181 merge. Both candidates and the current PR test merge carry the same two changed protected pages. [Prior diagnosis][quoted-r20-3-r19] · [Inventory guard][quoted-r20-3-guard] · [Overlay][quoted-r20-3-overlay]
>
> ```text
> main b77be3c: Protected inventory 449/449 matched. Flagged 0/449.
> A a006d81: Protected inventory 447/449 matched. Flagged 2/449.
> B 6a6293a: Protected inventory 447/449 matched. Flagged 2/449.
> PR test merge 987cfb2: Protected inventory 447/449 matched. Flagged 2/449.
> bessemer/index.html expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
> huntsville/index.html expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
> PR #181 protected pages and overlay diff exit 0
> ```
>
> **Diagnosed and owned.** The overlay introduced by `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` pins the pre-registration English pages. The reviewed registration change originates in `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and reaches the two candidates through Path A. In Bessemer it updates the form and confirmation copy, retains the resources, and removes automated sign-in and registration-related browser storage. Huntsville English has the corresponding changes. Reconciling the inherited overlay inside either candidate would increase its approved file scope. The repository integration and CI owner owns the reviewed base reconciliation for both pins, preserving all exact source checks, and the base legacy assertion for A. After that, the same owner refreshes the exact candidate and obtains green registration and outreach-isolation CI. [Overlay commit][quoted-r20-3-pin-commit] · [Registration commit][quoted-r20-3-pages-commit] · [Legacy assertion][quoted-r20-3-legacy]
>
> Path B adjusts the existing safety test to build the complete expected Bessemer source from the pinned production Git blob, apply the precise reader-link and registration changes, and compare the entire file. The test also runs against local SQL and Git fixtures in PGlite, applying 22 baseline migrations and two Huntsville migrations to check transaction rollback, schema and data preservation, RLS, and least-privilege grants. Isolated Outreach CI calls it through `npm test`, and the local focused entry point is `npm run test:huntsville-safety`. The published site excludes the test. R19-3's production-context builds for both candidates returned `{"files":511,"context":"production","backend":"unchanged-production-default"}`, and `diff -qr` across the two output directories exited `0`. [Path B test diff][quoted-r20-3-candidate-b] · [CI workflow][quoted-r20-3-workflow] · [Recorded builds][quoted-r20-3-r19]
>
> ## Hosted frontend acceptance
>
> **PROVEN for the archived immutable frontend on both candidates.** Netlify returned `id=6b0c22ecd8ca064a7ef8eff5`, `state=ready`, `context=deploy-preview`, and `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. For each candidate, comparing the three registration files with the deploy source, the harness source `168ea7a43169c89ea6a1f6ebb413657779dae2aa`, and current PR head all produced `git diff --exit-code` exit `0`. The GitHub Chromium job was re-read and confirms the exact registered script, synthetic retry and success, expected relationship payload, preserved resource links, and the absence of OTP, storage, and external writes. The job stubbed Auth and insert calls in the browser. [Immutable deploy][quoted-r20-3-deploy] · [Chromium log][quoted-r20-3-browser]
>
> ```text
> PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
> PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
> PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
> ```
>
> **One-pass replay for a fresh hosted check.** Round 20's branch is `BRANCH STILL EMPTY`. David owns the Publish action in R20-2 for the corrected hosts. For any replay after a candidate changes, use a preview containing that candidate's exact form scripts.
>
> 1. Compare the three form paths on A and B with the deploy and harness commits above. Recover `tools/backend-tests/registration-preview-acceptance.mjs` from `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. Round 20's six Git comparisons and `node --check` on that file exited `0`. Chromium was available at `/usr/bin/chromium`.
> 2. From the target environment, obtain HTTP `200` for `/bessemer/` on `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`. Round 20 stopped here with `HTTP/1.1 403 Forbidden`, `curl: (56) CONNECT tunnel failed, response 403`, exit `56`. The archived proof remains applicable on unchanged files.
> 3. In a disposable checkout of the harness commit, install locked dependencies with `npm ci --ignore-scripts --prefix tools/backend-tests`. Change the single `const previewAlias = ...;` line to `const previewAlias = preview;` for this replay so its initial HTTP check uses the same immutable host as the three browser checks. The corrected allowlist names the immutable host. This one-line change passed `node --check` in Round 20. Run `CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs`. Capture deployment ID, exact commit/tree, and the three route-specific `PASS` lines shown above. Preserve its method interception and stubbed browser writes. [Harness source][quoted-r20-3-harness]
>
> ## Production-build hold
>
> The recorded simulation proved the planned hold marker on each exact candidate using this output. [Round 18 simulation][quoted-r20-3-hold] · [Netlify skip documentation][quoted-r20-3-skip]
>
> ```text
> A tree=9a6ac29cc54cf9fbe5152a16959c68be4850a31d
> B tree=b7c38bf1c99b5902909e32e5c422a2513ce8ef98
> Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]
> ```
>
> The fresh Netlify project read for `2b2af9ba-7001-4e96-9aef-44f012cc4397` reported `currentDeploy.id=6b0c4de11dd24fb07cc5c9ef`, `state=ready`. The deploy record reported `context=production`, `branch=main`, `build_id=6b0c4de11dd24fb07cc5c9ed`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `skipped=null`, and `locked=null`. The project connector exposes the published deploy and omits build settings. A shell read of the Netlify site API endpoint reached proxy `403 Forbidden`, curl exit `56`. **Named record gap.** David, as Netlify project owner, supplies the effective production-build control readback from the authenticated project settings or equivalent skipped-production evidence. The authenticated hold remains **NOT PROVEN** on both candidates. [Production deploy][quoted-r20-3-production] · [Four-step readback][quoted-r20-3-readback]
>
> ## David's scope decision
>
> Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?
>
> **PATH A.** The three pages record registration as a ministry relationship, keep account access separate, and retain the resource links. Archived hosted frontend acceptance and the squash-marker simulation stand. Both protected pins, the legacy Bessemer assertion, green exact-tree CI, and the authenticated production-build hold readback remain open. A held squash puts the source changes on main for the normal release path. The Path B candidate stays available for review.
>
> **PATH B.** The same three pages plus the existing safety-test update retain a full-source check for the reviewed Bessemer edits in future CI. Both paths produce the same 511 public files. Archived hosted frontend acceptance and the squash-marker simulation stand. Both protected pins, green exact-tree CI, and the authenticated production-build hold readback remain open. A held squash puts the source and CI changes on main for the normal release path. The Path A candidate stays available for review.
>
> The November 29 05:39 CST merge authorization and 09:23 CST production-build hold authorization stand. David's word is the only remaining scope input. The approved held squash can execute on his choice once the documented technical gates clear, using the existing authorization. The active task and PR discussion supplied no scope word at the merge check. GitHub's discussion contained one Netlify deploy-preview bot comment. PR #178 remains open and unmerged.
>
> Reply **A** for the three pages or **B** for the three pages and the test.
>
> - **A · NOT PROVEN for merge readiness.** David's `A` and authenticated hold readback, plus the CI owner's reviewed base reconciliation of both pins and the legacy Bessemer assertion and green CI on the refreshed exact three-file candidate, are required before execution.
> - **B · NOT PROVEN for merge readiness.** David's `B` and authenticated hold readback, plus the CI owner's reviewed base reconciliation of both pins and green CI on the refreshed exact four-file candidate, are required before execution.
>

## Round 20 Minden route, registration, signer and volunteer proof

Published source and full receipts. [R20-4][round20-4]

> ## Production and archived browser evidence
>
> Netlify project readback returned `current` / `ready` for both previously cited deploys. Deploy detail confirmed `context=production` and the source commit for each. GitHub returned SowGo `refs/heads/main` at `e778cf0a999be530a1648a45c8cb8217e719fdb7`. A scoped diff of the published Champion Life SHA to current main `b77be3c225f3abd687abb73a84e48e574ee6f977` printed no changed paths and `diff_exit=0`. The scoped inventory was `outreach-register.html`, `minden-serve.html`, `assets/js/outreach-registration-form.js`, `assets/js/outreach-registration-public.js`, `assets/js/minden-volunteer.js`, and the registration and volunteer submit function directories. [Champion Life deploy][quoted-r20-4-cl-deploy] · [SowGo deploy][quoted-r20-4-sg-deploy] · [SowGo main source][quoted-r20-4-sg-source] · [Champion Life main source][quoted-r20-4-main]
>
> | Project | Published deploy | Source SHA |
> | --- | --- | --- |
> | Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` |
> | SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` |
>
> The archived GitHub hosted Chromium log from job `141611227629` was reread. It contains the following exact redirects, final status and headings. The provider readback above ties the archive to the current releases. [Archived public route log][quoted-r20-4-route-log] · [Published redirect rules][quoted-r20-4-redirects]
>
> | Starting URL | Redirect chain and final status | Rendered heading |
> | --- | --- | --- |
> | `https://sowgo.org/register` | `302` → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → `200` | `Event Registration` |
> | `https://sowgo.org/go` | `302 Location: /minden/` → `https://sowgo.org/minden/` → `200` | `Family Fun Day` |
> | `https://sowgo.org/minden/` | `200` | `Family Fun Day` |
> | `https://championlifefwb.com/minden-serve` | `200` | `Minden Volunteer Application` |
>
> The R18 signed-out Chromium job `142203494343` logged the public form and config at HTTP `200`, `waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park`. For an adult plus a covered minor with Self selected, it logged “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” It logged `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`. This matches the actionable guidance in David's record. The fresh aggregate found `archived_self_rows=0` for that exact synthetic fixture. The separate reported error and a genuine Parent retry result remain unrecorded for the original session. [Hosted Self log][quoted-r20-4-self-log] · [R18-4][quoted-r20-4-r18-4]
>
> ## Fresh campaign and attachment readback
>
> The authorized Supabase connector ran an aggregate `SELECT` bound to `campaign_id=d26b8337-d215-42d3-ac3b-c771f7f07db7`, `tenant=sowgo`, `tenant_id=d8c16880-d116-40d2-b851-522a0e510726` and `code=minden_la_2026`. The assignment filter was `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())`. Only aggregate assignment shapes and campaign settings were returned. Shared with R20-5 for the grant package. [Production project][quoted-r20-4-project] · [Assignment schema][quoted-r20-4-assignment]
>
> ```text
> public_slug=minden-2026 status=registration_open effectively_open=true campaign_revision=4
> attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
> volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19
> total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]
> ```
>
> The same connector ran the public config RPC projection for `minden-2026`. Round 2's installation record establishes the approved Huntsville replication for this exact waiver. [Production project][quoted-r20-4-project] · [Round 2 installation record][quoted-r20-4-waiver]
>
> ```text
> event_name=FAMILY FUN DAY venue=Victory Park
> waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e waiver_version=1
> waiver_required=true media_required=true media_initials_required=true
> structured_address=true emergency_phone_required=true
> ```
>
> ## Boundary and one-pass hosted pack
>
> R20-2 concluded **BRANCH STILL EMPTY**. The running environment reported `mode=restricted`, `state=enforced` and `allowed_hosts=[]`. The R20-4 GET-only probes for `https://sowgo.org/register`, `/go`, `/minden/`, `https://championlifefwb.com/minden-serve`, `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` and `https://exdocjbmylgxssanymjk.supabase.co/rest/v1/` each yielded `curl: (56) CONNECT tunnel failed, response 403`, `origin=000 proxy_connect=403` and `curl_exit=56`. The checks stopped before origin contact and before form or widget initialization, with zero submissions. Publish of the effective network policy is David's clearing action. The Minden browser needs the four distinct origins above and `cdn.jsdelivr.net` from the package-manager preset. The R20-2 pack owns the shared environment Publish procedure. [R20-2 branch][quoted-r20-4-r20-2]
>
> The local preflight on current main exited `0` for the registration DOM and gateway suites, `npm --prefix tools/backend-tests run test:volunteer`, and the SowGo routing DOM suite. Relevant output follows. [Suite source][quoted-r20-4-tests]
>
> ```text
> 94 Phase C DOM checks passed
> 29 Phase C gateway checks passed
> 29 volunteer gateway and email checks passed
> 17 field parity and public form behavior checks passed
> 16 volunteer staff DOM/security checks passed
> PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks
> ```
>
> Production aggregate preflight against unused synthetic sentinels, plus the archived synthetic Self case, returned the following. Actual receipt reconciliation awaits the real submissions. The prior SQL templates A–C specify receipt and fixture matching across campaigns. [Reconciliation templates A–C][quoted-r20-4-reconcile]
>
> ```text
> parent_minden_rows=0 parent_other_campaign_rows=0 accepted_minden_rows=0
> active_attending=0 matching_parent_signatures=0 archived_self_rows=0
> volunteer_minden_rows=0 volunteer_other_campaign_rows=0 pending_minden_rows=0
> receipt_provider_state=null
> ```
>
> 1. After the effective access Publish, the Minden acceptance engineer opens a fresh, signed-out human browser on `https://sowgo.org/register`, `/go`, `/minden/` and `https://championlifefwb.com/minden-serve`. Capture live redirects, final URLs, status, headings, current deploy IDs, real configuration and genuine challenge loads. Round 20 stopped here at CONNECT 403. The route and Self archives stand on the published deploy readback above. Preserve the established Self proof rather than submitting that case again.
> 2. The Parent household also supplies the anonymous attendee acceptance. Use a fresh UTC `RUN_ID` of form `YYYYMMDDTHHMMSSZ`, Morgan Synthetic (38) and Alex Synthetic (9), `r20-minden-parent-RUN_ID@example.test`, reserved phones `+12025550100` and `+12025550101`, and `100 Synthetic Avenue, Minden, LA 71055`. Start from the public `/register` redirect. Verify Living Word Minden, Victory Park, waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` v1 and the explicit consent controls. Mark both attending and covered. Select Child with guardian Parent for the minor, Signer Relationship `Parent`, and signer Morgan Synthetic. Check both acknowledgments and media permission, with `MS` initials. Complete genuine `outreach-registration` verification and submit once. Record HTTP `200`, `accepted=true`, `attendee_count=2`, `R-…` receipt and “YOU’RE REGISTERED!”. The campaign and submit configuration requests remain downstream of step 1's network boundary.
> 3. Reconcile with query A in production `exdocjbmylgxssanymjk`, using the exact fixture and returned `R-…` reference. Require one `public` / `submitted` Minden registration in the SowGo tenant, two active attending rows, one acknowledged `parent` signature on the pinned waiver version covering the two attendees, and zero matches in any other campaign. An ambiguous response is reconciled before any retry. The read-only connector was preflighted. A real fixture/reference is the missing input for this comparison.
> 4. The project email operator identifies an existing approved project-controlled `VOLUNTEER_TEST_MAILBOX` before any further execution. Use `Riley` / `Synthetic-RUN_ID` and that inbox from the public volunteer form in a separate signed-out browser context. Choose Yes for attendance, No for RV experience and I will be driving myself. Complete genuine `minden_volunteer` verification and submit once. Record HTTP `200`, `accepted=true`, “Application Received” and the `V-…` reference. Query C must find one `pending` Minden application in the SowGo tenant and zero other-campaign matches. Capture the provider state and actual receipt delivery in the approved inbox. The form and challenge remain downstream of step 1's network boundary, and the approved inbox remains a distinct input. [Volunteer procedure][quoted-r20-4-volunteer]
> 5. If an actual defect appears, capture the origin/config status, safe error code, served asset revisions, current deployment IDs, and prior config revisions before changing anything. The existing November 29 08:52 CST authority covers `/register`, `/go`, `/minden/`, the intake form and the Minden-only `registration_open` restoration. A correction under that authority records the exact contents, new deploy or audited config revision, prior values needed for rollback, and the same-case proof. Any wider correction stays on a branch for review. The fresh records show open intake, so this round made no corrective release or campaign change. [Release baseline][quoted-r20-4-r18-4]
>
> ## December 19 verdict
>
> The prior Friday, December 18, 2026 CST verification checkpoint stands for open engineering proofs.
>
> | Path | Verdict | Evidence or clearing owner |
> | --- | --- | --- |
> | `/register`, `/go`, `/minden/`, volunteer page | GREEN | Archived rendered status and headings, tied to both current Netlify deploys. |
> | Intake status, Living Word Minden, approved consent and waiver v1 | GREEN | Fresh production config plus archived signed-out rendering for the standing deploys. |
> | Self signer with covered minor | GREEN | Hosted exact warning, retained controls and no submission. Fresh targeted read returns zero rows. |
> | Anonymous attendee receipt and isolation | NOT PROVEN | Diagnosed-and-owned. David publishes effective access. Minden acceptance engineer runs steps 1–3 and records the genuine receipt and Minden-only readback by December 18 CST. |
> | Parent signer with covered minor | NOT PROVEN | Diagnosed-and-owned at the same step 1 boundary. Minden acceptance engineer records the `parent` signature and two-attendee coverage with the shared attendee receipt by December 18 CST. |
> | Original reported error and any historical Parent retry | NOT PROVEN | Named record gap. The original session record should contain the error capture and retry outcome. David or the original task owner recovers them by December 18 CST if available. |
> | Historical intermittent registration-closed cause | NOT PROVEN | Named record gap. The original observation lacks its origin/config status, exact error and served asset/dependency state. The original session owner recovers the record, or the Minden acceptance engineer captures those details if it recurs by December 18 CST. |
> | Anonymous volunteer receipt, Minden isolation and delivery | NOT PROVEN | Diagnosed-and-owned. David publishes effective access, the project email operator supplies the approved inbox, and the Minden acceptance engineer records step 4 receipts and delivery by December 18 CST. |
> | Host grant attachment | GREEN read-only | Exact Minden/SowGo attachment confirmed with zero active/effective assignments and `[]` shapes. |
> | Host account and grant | DAVID-STEP-ONLY | David and family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`. The host account remains uncreated pending both inputs. David owns December 18 CST if access is needed at the event. |
>
> R20-4 made only a documentation commit. Production deploys and campaign configuration retain the readback states above. [Champion Life deploy][quoted-r20-4-cl-deploy] · [SowGo deploy][quoted-r20-4-sg-deploy]
>

## Round 20 named access, role shapes and visibility

Published source and full receipts. [R20-5][round20-5]

> ## Production readback and recipient sessions
>
> The connected Supabase project reported Champion Life Platform `exdocjbmylgxssanymjk`, `ACTIVE_HEALTHY`. Aggregate SELECTs returned `sql_role=postgres`, `authenticated_actor=false`, `workspace_context={"grants":[],"organizations":[]}` and `campaign_assignments_present=true`. The audited grant path requires an attributable `staff.manage` operator and a reviewed account link for staff organization grants. The available connector provides SQL reads and lacks the production Auth Admin create-user operation and authenticated staff operator context. The application login uses `signInWithOtp` with `shouldCreateUser:true`. The managed request stopped before login, with zero accounts, grants, invitations or assignment changes. [Audited staff editor][quoted-r20-5-staff-editor] · [Sign-in source][quoted-r20-5-login] · [Auth Admin no-email method][quoted-r20-5-auth-admin]
>
> R20-2 established **BRANCH STILL EMPTY** with enforced network policy `allowed_hosts: []`. At 6:45:53 p.m. CST, the R20-5 HEAD request to the immutable PR #181 host, path `/outreach-login.html?next=%2Fstaff-outreach-registration.html`, returned the following transport evidence. This first credential-free request is the dry-run boundary for all four recipients. [R20-2][quoted-r20-5-r20-2] · [PR #181 preview][quoted-r20-5-preview]
>
> ```text
> HTTP/1.1 403 Forbidden
> server: envoy
> http_code=000 connect_code=403
> curl_exit=56
> curl: (56) CONNECT tunnel failed, response 403
> ```
>
> | Account label | Round 20 attempt and readback | Real-session verdict and closing action |
> | --- | --- | --- |
> | Confirmed Outreach staff member | normalized name lookup across Auth profile, staff directory and active linked People returned `auth_candidates=0, confirmed=0, prior_sign_in=0` and zero attributable effective directory, permission or campaign rows. Login HEAD returned the shared CONNECT 403. | **NOT PROVEN.** The Outreach access administrator recovers the canonical verified subject and approved scopes from the private access record. The holder supplies the approved picker, registration and check-in surfaces and an outside-scope denial after hosted access is effective. R20-2 owns the separate exact-main dashboard acceptance item. |
> | Huntsville lead | Exact supplied login returned `auth_candidates=1, confirmed=1, prior_sign_in=1, directories=[], permissions=[], campaign_administrators=[], campaign_assignments=[], matching_campaign_audits=0`. Login HEAD returned the shared CONNECT 403. | **NOT PROVEN.** The authorized SowGo operator applies the reviewed Huntsville-only city-lead grant for its approved effective period and reads the audit. The holder supplies Huntsville registration and check-in totals and the Minden denial. R20-5 owns this single named recipient-session proof for the round. |
> | Existing Outreach manager | Exact supplied login returned `auth_candidates=1, confirmed=1, prior_sign_in=1`. Each of `champion-life` and `sowgo` has a revision-1 directory row, seven effective organization keys and campaign `manage`. SowGo Huntsville has one `internal_team` assignment with the five city operations keys. Readback returned `active_account_links=0, matching_staff_audits=0, matching_campaign_audits=0`. Login HEAD returned the shared CONNECT 403. | **NOT PROVEN** for approved scope, audit and real session. The access administrator reconciles installed dual-organization access with the approved scope in the private record and recovers the attributable audit or performs the reviewed reconciliation. The holder supplies the approved picker and Outreach management surfaces. |
> | Requested Outreach manager | Exact supplied login returned `auth_candidates=0, confirmed=0, prior_sign_in=0` and zero attributable effective grant rows. Login HEAD returned the shared CONNECT 403. | **NOT PROVEN** for Auth, grant and real session. Production Auth Admin resolves or provisions the identity through the supported no-email method and verifies ownership privately. The authenticated `staff.manage` operator applies the reviewed SowGo directory link and Outreach permissions. The holder supplies the approved picker and management surfaces. |
>
> The existing manager's seven effective organization keys in each tenant were `followup.manage`, `followup.read`, `outreach.manage`, `outreach.view`, `people.create`, `people.read` and `people.update`, with `scoped_key_count=0`. The requested-manager plan uses the reviewed active SowGo directory link, `outreach.view` and `outreach.manage`. The operator checks approval for the separate campaign `manage` row. The Huntsville lead plan uses `outreach_coordinator` on SowGo campaign `338d0b6c-596e-43ea-9878-5b9baeb8aa24`. Production returned two active verified assignments with that role and the five campaign keys `view`, `registration.view`, `registration.manage`, `registration.export`, and `checkin.manage`. The aggregate confirms the existing shape and the intended account's separate absence of a grant. [R15-5 grant pattern][quoted-r20-5-r15-5] · [Campaign assignment contract][quoted-r20-5-assignment]
>
> ### One-pass hosted verification
>
> 1. David publishes the corrected Cloud allowlist under the R20-2 package. Repeat the anonymous HEAD on the pinned diagnostic preview and record upstream HTTP status. For post-merge verification, the preview owner binds the intended hosted staff surface to exact main `b77be3c225f3abd687abb73a84e48e574ee6f977` and provides its deploy ID and URL, or identifies the approved production origin and records that build separately. Verify the login page and callback are on the approved Auth path for that origin. The pinned PR #181 preview identifies the transport probe.
> 2. Using the scoped readbacks above, the access operator resolves the missing identity, grant or audit for each row. Use the private access record and the reviewed operator role. Record one verified identity match, exactly the approved tenant and campaign permissions, the effective period where applicable, and the attributable audit. Keep identity references private.
> 3. Each authorized holder signs in through the approved origin in their own session and captures the Auth return, deploy ID, approved picker and rendered controls. Use `/staff-outreach-registration.html` and the authorized Outreach management workspace. Record separate registration and check-in totals where the role permits. For the Huntsville lead, use campaign `338d0b6c-596e-43ea-9878-5b9baeb8aa24` and record denial on direct Minden campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` navigation, with zero disclosed rows or totals. For the confirmed staff member, use their exact approved picker set and an unassigned campaign. For both managers, check the reviewed organization picker and Outreach management and use a campaign outside their approved scope to establish denial. Store receipts privately without credentials or personal record contents. [Registration workspace source][quoted-r20-5-staff-ui] · [Access pattern][quoted-r20-5-r18-5]
>
> ## Bessemer city lead
>
> David input needed: the login/Auth email for Pastor Chris (Bessemer).
>
> **PROVEN** for grant shape. Carry the reviewed Huntsville `outreach_coordinator` pattern onto the canonical SowGo Bessemer campaign `bessemer_al_2026` for its reviewed effective period. Exact campaign-only keys are `view`, `registration.view`, `registration.manage`, `registration.export`, and `checkin.manage`. Use the audited city-assignment path with one verified subject and campaign. Verify one assignment and its audit, then confirm the holder's own session renders Bessemer registration and check-in controls and denies Huntsville and Minden rows and totals. [Campaign capabilities][quoted-r20-5-assignment] · [R18-5][quoted-r20-5-r18-5]
>
> **NOT PROVEN** for target readiness. Fresh production SELECT returned `canonical_bessemer_campaigns=0, legacy_source_bridge_exists=false` for `public.outreach_campaign_sources`. Outreach engineering owns release and acceptance of a compatible campaign mapping that preserves the legacy source. After that and the supplied email, the authorized operator reads back the target, resolves the verified subject and applies the reviewed one-campaign grant. [Historical Bessemer candidate][quoted-r20-5-bessemer]
>
> ## Minden host grant package
>
> David input needed: the Waller account email for Living Word Minden.
>
> - `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
> - `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.
>
> **PROVEN** for shape and attachment. Both roles attach only to SowGo campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, `minden_la_2026`, slug `minden-2026`. Both use the campaign end of Saturday, December 19, 2026 at 2 p.m. CST as expiry and omit `registration.export`. R20-4 independently read `status=registration_open, effectively_open=true, revision=4, total_assignments=0, active_effective_assignments=0, active_assignment_shapes=[]`. The R20-5 readback agrees and recorded `eligible_sowgo_approvers=1` for the effective campaign `manage` plus organization `staff.manage` checks. David's two inputs remain prerequisites to the host account. [R20-4][quoted-r20-5-r20-4] · [Minden manifest][quoted-r20-5-manifest] · [Campaign assignment contract][quoted-r20-5-assignment]
>
> 1. Record the supplied Waller email and chosen role privately. Recheck the exact SowGo campaign, host and event end. The production Auth administrator resolves one verified subject or uses the approved no-email creation path and private ownership verification if needed.
> 2. The independent authorized SowGo approver verifies their own effective campaign `manage` and organization `staff.manage` and records the approval privately.
> 3. Pin SowGo at `e778cf0a999be530a1648a45c8cb8217e719fdb7` and apply the reviewed replay correction to the isolated operator copy. Set the private manifest's `approvedActorId` and exactly one assignment's `userId`, `role`, `capabilities`, `expiresAt` and `reason`. Generate the transaction using `node tools/city-lifecycle/manage.mjs assign <private-manifest.json>`, and verify the exact tenant, campaign, subject, role, capabilities and expiry before the authorized operator applies it. [Replay correction][quoted-r20-5-replay] · [Generator][quoted-r20-5-generator]
> 4. Read back one active effective Minden assignment, the exact keys and expiry, the attributable `registration.access_changed` audit and zero cross-campaign or tenant-wide additions. In the authorized holder's own session, capture the Minden picker, role-specific controls, and direct Huntsville denial with zero disclosed records or totals.
>
> The replay correction is the archived two-variable rename for the original `42702 column reference "capabilities" is ambiguous` on identical assignment replay. R20-5 applied it cleanly to the pinned isolated SowGo source. Fresh local execution used synthetic users and a disposable PGlite database with the Champion Life migrations. Outreach engineering owns production operator-copy adoption. [Archived replay finding][quoted-r20-5-r15-5] · [Patch][quoted-r20-5-replay]
>
> ```text
> Applied patch tools/city-lifecycle/assign.sql cleanly.
> PASS host_pastor ["view","registration.view"] one assignment, one audit, identical replay, differing replay refused, outside-campaign context denied (42501)
> PASS local_coordinator ["view","registration.view","registration.manage","checkin.manage"] one assignment, one audit, identical replay, differing replay refused, outside-campaign context denied (42501)
> PASS outreach_coordinator ["view","registration.view","registration.manage","registration.export","checkin.manage"] one assignment, one audit, identical replay, differing replay refused, outside-campaign context denied (42501)
> ```
>
> Local app preflight at the start main exited 0 on each suite. [Session suite][quoted-r20-5-session-suite] · [Registration DB suite][quoted-r20-5-db-suite] · [Registration DOM suite][quoted-r20-5-dom-suite]
>
> ```text
> $ node tools/backend-tests/outreach-staff-session.dom.mjs
> 94 Outreach staff session and account-switch assertions passed (synthetic identities; no hosted login).
> $ node tools/backend-tests/outreach-registration.test.mjs
> PASS campaign A cannot access B 2
> PASS view does not imply export
> 95 Phase C database/security checks passed
> $ node tools/backend-tests/outreach-registration.dom.mjs
> PASS 403 clears protected content
> PASS session expiry clears household
> 94 Phase C DOM checks passed
> ```
>
> ## Repository visibility
>
> > GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [GitHub repository metadata](https://api.github.com/repos/eaglevisiondigital/championlife)
>
> **PROVEN** by the published R19-5 line above. The current GitHub repository metadata also returned `visibility=public`. [R19-5][quoted-r20-5-r19-5]
>

## Round 20 issued final statements, verdict tables and David list

Published source and full receipts. [R20-6][round20]

Independent count of the quoted table cells gives 30 PROVEN, 48 NOT PROVEN and 6 DAVID-STEP-ONLY. The 48 consist of 44 retained Round 19 cases plus four new open items: the numeric David ID crosswalk, the raw Round 19 hosted pack and probe recovery, the current genuine anonymous visitor receipt and the historical intermittent registration-closed cause. The distinct visitor receipt row preserves its overlap with inherited row 32. Positions (a)–(f) map one-to-one to the same six owner actions, with the corrected immutable PR #178 host in position (f). The Round 20 draft and production procedures were re-staged and all six positions remained open. The numeric Round 18 ID mapping remains an explicit gap.

> ## Partner Platform PP08–PP18
>
> **Partner final hosted acceptance statement.** The R19 result stands. PP08–PP18 remain individually NOT PROVEN hosted. GitHub resolves `dev/partner-platform-20261129` to `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, descended from `6c5b1f2c`. The connector returned `workflow_runs:[]` for the exact source. The established Supabase result `{"error":{"name":"NotFoundException","message":"Project not found"}}` / `INVALID_ARGUMENT` was limited to the prior connector identity. The prior diagnosis and its ownership stand. The Supabase organization owner confirms an eligible isolated project with migration `20261129160458`; the Partner preview owner supplies a ready immutable deploy of the pinned source. The acceptance engineer closes each row after those inputs and the David item (f) network step. The archived 17 pass, 0 fail, 0 skip result remains disconnected fixture evidence. PP08 and PP15 historical hosted baselines remain attached to their original source. [Pinned source and cases][quoted-r20-6-partner-cases] · [Prior diagnosis and receipts][quoted-r20-6-r18]
>
> 1. Check the immutable deploy ID, URL, source `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, approved isolated Supabase project ref and migration `20261129160458`. Record deploy state and route inventory. With David's published exact-host access in force, confirm upstream HTTP responses for `/tools/partner-platform-preview/?tenant=<fixture-slug>` and the isolated backend `/auth/v1/health`. **Dry run stopped here.** The connector and clean build exposed no approved source-bound endpoint or backend to exercise. The known preview control ended at CONNECT 403.
> 2. The synthetic fixture owner binds tenant A and B, members and partners area IDs in each tenant, each local required tag ID and a same-name foreign tag, confirmed tagged, untagged, dual-linked, and staff sessions, private bucket `partner-platform-preview-private`, expected PDF/MP4/HLS digests, and disposable course, event and registration IDs. Capture sanitized role labels, counts and expected fixture digests.
> 3. Execute PP08 through PP18 in order with the isolated fixtures and published case definitions. Preserve timestamp, deploy ID, commit, positive control, negative control, and sanitized result per case. Check the members and partners areas in both tenant directions with normal authorized previews. Restore the disposable toggle and publishing fixtures after each approved mutation and record restoration. [Case definitions][quoted-r20-6-partner-cases]
>
> | Prior row | Case | Hosted verdict | Diagnosed-and-owned finishing evidence |
> | --- | --- | --- | --- |
> | 1 | PP08 private storage | NOT PROVEN | Preview operator and acceptance engineer record anonymous access denial and authorized PDF/MP4 controls matching the fixture digests. |
> | 2 | PP09 designated areas | NOT PROVEN | Acceptance engineer records tagged A opening its own members and partners areas and published rows, then repeats for tagged B. |
> | 3 | PP10 required tags | NOT PROVEN | Acceptance engineer records each untagged linked fixture's denial and its local-tag positive controls on both designated areas. |
> | 4 | PP11 reciprocal isolation | NOT PROVEN | Acceptance engineer records A-to-A and B-to-B allow, and A-to-B and B-to-A deny for members and partners with the same-name distinct tags. |
> | 5 | PP12 staff versus participant | NOT PROVEN | Acceptance engineer records staff management draft access, untagged staff participant denial and tagged participant control. |
> | 6 | PP13 scoped content | NOT PROVEN | Preview operator and acceptance engineer record authorized file digest matches and untagged and foreign-tenant denials for those fixture objects. |
> | 7 | PP14 tag removal | NOT PROVEN | Fixture owner and acceptance engineer record same-session access before removal, denial on the next protected request, signed-URL behavior for the measured lifetime, and restored allowed state. |
> | 8 | PP15 linked identity revocation | NOT PROVEN | Fixture owner and acceptance engineer record same-session revocation, synthetic authorization denial and positive restoration control. |
> | 9 | PP16 publishing | NOT PROVEN | Fixture owner and acceptance engineer record draft visibility, publication, scoped course and media controls in both tenants, then restoration. |
> | 10 | PP17 event registration | NOT PROVEN | Preview operator and acceptance engineer record two synthetic attempts, one stable relationship and unchanged synthetic Auth count. |
> | 11 | PP18 areas and workflows | NOT PROVEN | Preview operator and acceptance engineer record both tenant designations and tag rules, disabled financial workflows and unchanged workflow counts. |
>
> ## Roddy leadership dashboard
>
> **Roddy final hosted closeout.** Dashboard rendering, giving by fund, period comparisons, fund totals, summary export and each of the five authorization decisions remain individually NOT PROVEN hosted. The Round 18 disconnected fixture verified $205 with Main $140, Youth $30, Kids $20 and Outreach $15. Its 129 database/security checks and 292 DOM/accessibility checks stand for the local corrected source. Netlify freshly reports `6ad1c90586423e355100bf83` as `ready`, `branch-deploy`, `published_at=null`, source `764da6988eff29ffcb56564e0ba890c431b2932f`. This is the earlier branch deployment with a different fixture. The hosted closing actions below use the reviewed correction. [Round 18 receipts][quoted-r20-6-r18] · [Correction][quoted-r20-6-roddy-fix] · [Prior immutable deployment][quoted-r20-6-roddy-deploy]
>
> 1. Platform preview owner supplies the ready isolated deployment of `5a5ce77aff2c7302c44559ff85d761579a549682`, report asset `69ff4f049ba04140ae0e36fe2218871d8292ef80`, route `/staff-giving-pastor.html`, deployment ID/URL, and isolated backend ref. Check the route and the backend's `/auth/v1/health` once the exact hosts are accessible. **Dry run stopped here.** The clean build omitted the route and the known historical deployment returned CONNECT 403 in this environment.
> 2. The fixture owner binds a confirmed reports-only synthetic session, disposable organization, canonical ledger, selected period and comparison baseline through the established secure route. The acceptance engineer renders the leadership dashboard, captures fund totals in cents, and records current and prior totals, difference and percent. Capture Main 14,000, Youth 3,000, Kids 2,000, Outreach 1,500 and reconcile to 20,500.
> 3. Export the summary with eight fields: Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units) and Net (Minor Units). Record the four fund tuples and both column sums of 20,500, and confirm the control stays present under the alternate report query. Preserve aggregate evidence only.
> 4. From the same scoped synthetic session execute the five established permission checks against the disposable fixture. Capture status and reason only, stop if a restricted access is unexpectedly granted, and confirm fixture state after the checks. The pinned local fixture returned `42501 Donor finance permission required` for donor and refund detail, `42501 Finance access denied` for refund mutation and merchant configuration, and `42501 Access denied` for staff administration. Pending hosted checks each require their own code and authorization reason receipt. [Prior local checks][quoted-r20-6-roddy-local]
>
> | Prior row | Scope or authorization decision | Hosted verdict | Diagnosed-and-owned finishing evidence |
> | --- | --- | --- | --- |
> | 12 | Leadership dashboard rendering | NOT PROVEN | Platform preview owner binds corrected build and fixture. Acceptance engineer records scoped render. |
> | 13 | Giving by fund | NOT PROVEN | Fixture owner binds the canonical ledger. Acceptance engineer records the four fund rows. |
> | 14 | Period comparisons | NOT PROVEN | Fixture owner supplies the canonical baseline. Acceptance engineer records the period and comparison. |
> | 15 | Fund totals | NOT PROVEN | Acceptance engineer reconciles the four fund amounts to 20,500 cents in the hosted session. |
> | 16 | Summary export | NOT PROVEN | Acceptance engineer records the approved aggregate fields and reconciles both money columns to 20,500 cents. |
> | 17 | Donor-detail protection | NOT PROVEN | Acceptance engineer records hosted `42501` and scope receipt. |
> | 18 | Refund-detail protection | NOT PROVEN | Acceptance engineer records hosted `42501` and scope receipt. |
> | 19 | Refund-mutation protection | NOT PROVEN | Acceptance engineer records hosted `42501` using the approved disposable fixture and unchanged state. |
> | 20 | Merchant-configuration protection | NOT PROVEN | Acceptance engineer records hosted `42501` and scope receipt. |
> | 21 | Staff-administration protection | NOT PROVEN | Acceptance engineer records hosted `42501` using the approved disposable fixture and unchanged state. |
>
> ## Netlify archive and provider readbacks
>
> The archive was recovered in the current workspace from its published Git object and checked against GitHub main `b77be3c225f3abd687abb73a84e48e574ee6f977`. The original and retained ZIP and deterministic original-source rebuild are byte-identical at 1,637,959 bytes. The retained artifact full SHA-256 is **`4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`**. A deterministic rebuild at current main produced **`750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`**. [Original ZIP][quoted-r20-6-original] · [Retained ZIP][quoted-r20-6-archive] · [Pinned deterministic builder][quoted-r20-6-builder] · [Main][quoted-r20-6-main]
>
> ```text
> original ZIP = retained ZIP = deterministic original-source rebuild
> retained: CRC=ok unique=true ordered=true payload_hashes=17 source=c50b2eafa66a0de36b643efdb0c263828c6d60e1 isolation_headers=ok
> current main: CRC=ok unique=true ordered=true payload_hashes=17 source=b77be3c225f3abd687abb73a84e48e574ee6f977 isolation_headers=ok
> Current main Git object matches: 13/13
> Entry count: {'Matched': 17, 'Changed': 1, 'Missing': 0, 'Added': 0}
> ```
>
> | Archive entry | Retained versus exact-main rebuild |
> | --- | --- |
> | `_headers` | Matched |
> | `assets/css/styles-base-20260915.css` | Matched |
> | `assets/css/styles.css` | Matched |
> | `assets/images/bessemer-qr.svg` | Matched |
> | `assets/images/footer-raise-reign-reach.png` | Matched |
> | `assets/images/king-kind-cover.svg` | Matched |
> | `assets/images/lockliel-powered-logo.webp` | Matched |
> | `assets/images/logo-gold.png` | Matched |
> | `assets/images/sowgo-go-qr.svg` | Matched |
> | `assets/js/champion-life-auth.js` | Matched |
> | `assets/js/site.js` | Matched |
> | `assets/js/supabase-config.js` | Matched |
> | `bessemer/index.html` | Matched |
> | `huntsville/es/index.html` | Matched |
> | `huntsville/index.html` | Matched |
> | `index.html` | Matched |
> | `robots.txt` | Matched |
> | `source-manifest.json` | Changed |
>
> The changed manifest differs solely in the `source` value. The current-main package record is updated here to `b77be3c225f3abd687abb73a84e48e574ee6f977`. To reproduce the current-main package, run the linked builder with its `SOURCE` set to that full SHA, from a checkout containing that commit and with the builder under `docs/acceptance/r4-7/`. Both verified archives carry `connect-src 'none'`, `form-action 'none'`, a null client backend configuration, and disabled indexing. David's restaged upload procedure refers to the retained ZIP and its hash. [Pinned deterministic builder][quoted-r20-6-builder] · [Retained ZIP][quoted-r20-6-archive]
>
> | Managed site | Netlify project current deployment | Scoped deploy detail |
> | --- | --- | --- |
> | Champion Life `2b2af9ba-7001-4e96-9aef-44f012cc4397` | `current`, `ready`, `6b0c4de11dd24fb07cc5c9ef` | `production`, `main`, `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=null`, `skipped=null`. [Netlify][quoted-r20-6-championlife] |
> | SowGo `690f7d62-e122-4c3e-8bb9-617f81b29847` | `current`, `ready`, `6b0c4e1365298161d49aa47d` | `production`, `main`, `e778cf0a999be530a1648a45c8cb8217e719fdb7`. [Netlify][quoted-r20-6-sowgo] |
> | Isolated acceptance `d0881861-fcf6-4b7a-99ce-57802983f986` | `currentDeploy:{}`, branch alias `6b0e18864113fb25d7049b96` | Both site-scoped and unscoped lookups returned `Failed to fetch API: 404` / `INVALID_ARGUMENT`. David-only draft and ready receipt remain open. [Netlify][quoted-r20-6-isolated] |
>
> The project lookup exposes current deployments. The applicable build-control field is absent. David item (b) carries the authorized owner-session readback.
>
> ## Round 20 per-item verdict and Round 19 reconciliation
>
> R20-1 counted the published Round 19 record at **27 PROVEN, 44 NOT PROVEN and 6 DAVID-STEP-ONLY**. Round 19 carried all 42 numbered Round 18 open rows and added two named exact-main dashboard obligations. The 21 Partner and leadership rows in the tables above retain Round 19 positions 1–21. The next table covers positions 22–42 and the two exact-main additions, for all 44 inherited items. The additional Round 20 table grades new evidence and distinct delivery obligations. [Round 19 published verdict][quoted-r20-6-r19] · [R20-1 extraction and counting][quoted-r20-6-r20-1]
>
> | Round 19 item | Round 20 verdict | Closing form, evidence and owner |
> | --- | --- | --- |
> | 22 · Owner final and approval transcript | NOT PROVEN | Named record gap. R20-1 read the owner task URL and received `HTTP/2 403`, `server: envoy`, body `Domain forbidden`. Exact owner final and finish time, historic transcripts and approval excerpts belong to the original task. Its owner supplies them privately. [R20-1][quoted-r20-6-r20-1] |
> | 23 · Historical approval-to-enforcement audit | NOT PROVEN | Named record gap. The Cloud operator and original task owner recover historical approval and apply events from the original environment audit and task record. Current enforcement and CONNECT 403 prove the current boundary. [R20-1][quoted-r20-6-r20-1] · [R20-2][quoted-r20-6-r20-2] |
> | 24 · Post-merge authorized staff sessions | NOT PROVEN | Diagnosed-and-owned. The preview owner binds the exact-main deployment, and item (f) clears managed access. The access operator records approved subject and scope. The authorized holders then produce Outreach and Minden scoped rendering and reciprocal exclusion receipts. R20-5 owns the Huntsville lead proof once. [R20-2][quoted-r20-6-r20-2] · [R20-5][quoted-r20-6-r20-5] |
> | 25 · Path A protected inventory | NOT PROVEN | Diagnosed-and-owned. Exact A tree matches `447/449`, flags 2 English pages. Repo integration and CI owner reconciles reviewed base pins and legacy Bessemer assertion, preserving the full-source guard. [R20-3][quoted-r20-6-r20-3] |
> | 26 · Path B protected inventory | NOT PROVEN | Diagnosed-and-owned. Exact B tree matches `447/449`, flags 2 English pages. Repo integration and CI owner reconciles reviewed base pins, preserving the full-source guard. [R20-3][quoted-r20-6-r20-3] |
> | 27 · Path A exact green CI | NOT PROVEN | Diagnosed-and-owned. Jobs `142204883005` and `142204883020` failed the protected Bessemer SHA test. CI owner refreshes A against the reconciled base and records exact green registration and Outreach CI. [R20-3][quoted-r20-6-r20-3] |
> | 28 · Path B exact green CI | NOT PROVEN | Diagnosed-and-owned. Jobs `142204882552` and `142204883057` failed the same gate. CI owner refreshes B against the reconciled base and records exact green registration and Outreach CI. [R20-3][quoted-r20-6-r20-3] |
> | 29 · Current production hold | NOT PROVEN | Named record gap. Provider omitted build settings, with `locked=null, skipped=null` on current production. The hold receipt belongs in the authenticated production settings or exact skipped deployment records. David item (b) recovers it. [R20-3][quoted-r20-6-r20-3] |
> | 30 · Path A merge readiness | NOT PROVEN | Diagnosed-and-owned. Both base pins, legacy assertion and exact-tree CI remain with the repo/CI owner. Netlify owner supplies the hold proof. Decision item (a) carries the scope input. [R20-3][quoted-r20-6-r20-3] |
> | 31 · Path B merge readiness | NOT PROVEN | Diagnosed-and-owned. Both base pins and exact-tree CI remain with the repo/CI owner. Netlify owner supplies the hold proof. Decision item (a) carries the scope input. [R20-3][quoted-r20-6-r20-3] |
> | 32 · Minden Parent receipt and campaign isolation | NOT PROVEN | Diagnosed-and-owned. Browser GET ended at CONNECT 403. The Minden acceptance engineer must run signed-out attendee and Parent submit once, confirm waiver, two attendees and Minden-only persistence by December 18 CST after managed egress and the case-specific origins are effective. [R20-4][quoted-r20-6-r20-4] |
> | 33 · Original Minden error and Parent retry | NOT PROVEN | Named record gap. The firsthand session record should contain the original error and any retry result. David or the original task owner recovers the record privately. [R20-4][quoted-r20-6-r20-4] |
> | 34 · Minden volunteer receipt, isolation and delivery | NOT PROVEN | Diagnosed-and-owned. Browser GET ended at CONNECT 403. Project email operator supplies the approved inbox and the Minden acceptance engineer records the genuine receipt, campaign-only persistence and inbox delivery by December 18 CST. [R20-4][quoted-r20-6-r20-4] |
> | 35 · Confirmed Outreach staff recipient | NOT PROVEN | Diagnosed-and-owned. Aggregate found `auth_candidates=0` and no attributable scope. Access administrator recovers the canonical subject and scopes. Holder supplies approved surfaces and outside-scope denial after item (f) and deployment binding. [R20-5][quoted-r20-6-r20-5] |
> | 36 · Huntsville city lead grant and recipient | NOT PROVEN | Diagnosed-and-owned. Exact subject has `auth_candidates=1`, confirmed and previously signed in. Directory, grant and matching audit counts remain zero. Authorized SowGo operator applies reviewed grant, holder supplies Huntsville rendering and Minden denial. R20-5 owns this one track. [R20-5][quoted-r20-6-r20-5] |
> | 37 · Existing Outreach manager recipient | NOT PROVEN | Diagnosed-and-owned. Installed dual-organization access and Huntsville `internal_team` stand, with active link and grant audit counts zero. Access administrator reconciles approved scope and audit, then holder confirms approved scope. [R20-5][quoted-r20-6-r20-5] |
> | 38 · Requested Outreach manager grant and recipient | NOT PROVEN | Diagnosed-and-owned. Exact subject lookup and attributable grant counts are zero. Production Auth Admin resolves identity privately, authenticated `staff.manage` operator applies reviewed access, holder supplies recipient result. [R20-5][quoted-r20-6-r20-5] |
> | 39 · Bessemer mapping and Minden operator replay adoption | NOT PROVEN | Diagnosed-and-owned. `canonical_bessemer_campaigns=0, legacy_source_bridge_exists=false`. Outreach engineering releases reviewed compatible mapping. The local replay correction passed; the authorized operator owns adoption and hosted assignment/audit receipts after David's host inputs. [R20-5][quoted-r20-6-r20-5] |
> | 40 · Partner hosted app, backend and fixture binding | NOT PROVEN | Diagnosed-and-owned. Exact source resolves, but project search returned `[]` and local publish manifest omitted the route. Partner preview and Supabase organization owners supply ready exact deployment, eligible isolated project and migration receipt. Fixture owner binds the approved tenant controls. [Partner pack](#partner-platform-pp08pp18) |
> | 41 · Leadership hosted app, backend and fixture binding | NOT PROVEN | Diagnosed-and-owned. Older branch deploy has source `764da698…`, and the current local manifest omits the leadership route. Preview owner supplies ready corrected build, backend binding and route. Fixture owner supplies $205 ledger and scoped synthetic session. [Leadership pack](#roddy-leadership-dashboard) |
> | 42 · Exact-main green checks | NOT PROVEN | Named record gap. Exact main connector returns `statuses:[]` and `workflow_runs:[]`. GitHub CI owner recovers the exact-main green receipt with run references. Candidate tree and historical Chromium proof stand separately. [R20-1][quoted-r20-6-r20-1] |
> | R19-2 addition · Exact-main hosted dashboard rendering | NOT PROVEN | Diagnosed-and-owned. Managed preview probe gave CONNECT 403. Platform preview owner supplies immutable source-bound main endpoint. After item (f), acceptance engineer records exact-main signed-out gate and dashboard rendering. [R20-2][quoted-r20-6-r20-2] |
> | R19-2 addition · Exact-main hosted reciprocal isolation | NOT PROVEN | Diagnosed-and-owned. Platform preview and fixture owners supply the exact deployment and scoped fixtures after item (f). Acceptance engineer records both city denials, cross-city positive control and separate check-in. [R20-2][quoted-r20-6-r20-2] |
>
> | Handoff | Additional Round 20 item | Verdict | Evidence or named remainder |
> | --- | --- | --- | --- |
> | R20-1 | GitHub source refs and PR #181 and #178 states | PROVEN | Verified main, integration, PR #179 source, PR #180 merge, #181 merge, current #178 head and all six prior refs. [R20-1][quoted-r20-6-r20-1] |
> | R20-1 | PR #181 candidate check evidence and immutable preview | PROVEN | Candidate native-upgrade, isolation and integration jobs report `success`; Netlify reports candidate source `a5b87829…` and deploy `6b0d6b934ca9d250a75ceb0c` ready. [R20-1][quoted-r20-6-r20-1] |
> | R20-1 | PR #178 head explanation and timeline finding | PROVEN | `94f0ec3` removes the one-time harness; `16e0a65` adds a document on the evidence path. Round 18 already records `94f0ec3` as PR head. [R20-1][quoted-r20-6-r20-1] |
> | R20-1 | Published Round 19 R19-2 through R19-6 outcomes | PROVEN | Six remote reports recover the published determinations, per-line outcomes, package and issued closing statements. [R20-1][quoted-r20-6-r20-1] |
> | R20-1 | Published verdict inventory and owner positions | PROVEN | Counted 27/44/6 and reconciled all 42 Round 18 open positions. The published positional continuity is quoted individually. [R20-1][quoted-r20-6-r20-1] |
> | R20-1 | Exact numeric ID crosswalk for David's six positions | NOT PROVEN | Named record gap. The six R18 numeric IDs do not appear in the retrieved verdict tables. The corresponding original indexed table or transcript is with DT or the original task owner. [R20-1][quoted-r20-6-r20-1] |
> | R20-2 | Fresh effective-state determination and historical result comparison | PROVEN | Running environment `allowed_hosts=[]` with `restricted` and `enforced`, known-host HTTP CONNECT 403, exit 56. Same BRANCH STILL EMPTY as published R19. [R20-2][quoted-r20-6-r20-2] |
> | R20-2 | Historical #181 hosted dashboard and synthetic isolation | PROVEN | Archived Chromium job `142202455640` and immutable preview `6b0d6b934ca9d250a75ceb0c`; signed-out gate, separate counts, two `42501` controls and cross-city allow. [R20-2][quoted-r20-6-r20-2] |
> | R20-2 | Exact-main replay preflight, Publish package and backlog ownership | PROVEN | Two Node syntax checks and Chromium 156 startup exited 0; network probe reached CONNECT 403. Corrected immutable host is confirmed from ready Netlify metadata. [R20-2][quoted-r20-6-r20-2] |
> | R20-2 | Round 19 raw probe and ordered pack recovery | NOT PROVEN | Named record gap. Raw host-by-host probe and ordered pack are absent from the published R19-2 record. The original task owner supplies the cited outputs from R19-2's transcript. [R20-2][quoted-r20-6-r20-2] |
> | R20-3 | Protected Bessemer diagnosis closing | PROVEN | Diagnosed-and-owned. Exact Bessemer expected `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f`, actual `7351ff55988644cf4fd53c9ce30375c211e55dc1`. Overlay source `34b1bdce…`; registration change `aa33729…`; guard unchanged. [R20-3][quoted-r20-6-r20-3] |
> | R20-3 | Path A exact candidate and scope | PROVEN | Candidate `a006d81b6843c9b9d677b463683350b768858fc1` verifies the three page files. [R20-3][quoted-r20-6-r20-3] |
> | R20-3 | Path B exact candidate, test duty and production file parity | PROVEN | Candidate `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` adds the whole-page assertion and local SQL safety suite run by CI; both builds contain 511 identical public files. [R20-3][quoted-r20-6-r20-3] |
> | R20-3 | Path A archived hosted frontend proof and replay preflight | PROVEN | Archived Chromium job `141367651942` covers three pages on immutable deploy `6b0c22ecd8ca064a7ef8eff5`; exact file comparisons exit 0, stubbed Auth and writes. [R20-3][quoted-r20-6-r20-3] |
> | R20-3 | Path B archived hosted frontend proof and replay preflight | PROVEN | Same three page blobs and receipt; exact file comparisons exit 0. [R20-3][quoted-r20-6-r20-3] |
> | R20-3 | Path A and B simulated squash marker | PROVEN | Same approved held sequence produces scoped trees `9a6ac29c…` and `b7c38bf1…` with `[skip netlify]`. Effective hold remains row 29. [R20-3][quoted-r20-6-r20-3] |
> | R20-3 | Decision record and pre-merge outcome | PROVEN | Gated decision reissued. Scope input absent when checked; remote PR reports `state=open`, `merged=false`. [R20-3][quoted-r20-6-r20-3] |
> | R20-4 | Minden /register, /go, /minden/ and volunteer routes | PROVEN | Chromium job `141611227629` shows rendered route chain tied to the current published production source and subsequent scoped diff exit 0. [R20-4][quoted-r20-6-r20-4] |
> | R20-4 | Consent, waiver and current intake status | PROVEN | Fresh aggregate `registration_open`, `effectively_open=true`, both intake flags effective, waiver `2402b492` v1. [R20-4][quoted-r20-6-r20-4] |
> | R20-4 | Hosted Self guidance | PROVEN | Archived job `142203494343` shows focused guidance and preserved input with zero submit attempts. [R20-4][quoted-r20-6-r20-4] |
> | R20-4 | Genuine anonymous visitor receipt | NOT PROVEN | Diagnosed-and-owned. CONNECT 403 precedes the visitor page. Same live acceptance run and Minden owner as inherited row 32. [R20-4][quoted-r20-6-r20-4] |
> | R20-4 | Historical intermittent registration-closed cause | NOT PROVEN | Named record gap. The original error lacks origin/config status and served asset state. Original session owner supplies the record, or the Minden engineer captures those fields in a genuine recurrence. [R20-4][quoted-r20-6-r20-4] |
> | R20-4 | Host campaign attachment and December 19 closeout | PROVEN | Campaign `d26b8337` has zero active assignments and shapes `[]`; per-path closeout records December 18 CST and Saturday December 19, 2026. [R20-4][quoted-r20-6-r20-4] |
> | R20-4 | Local intake preflight | PROVEN | Quoted exit 0 for 94 and 29 registration, 29, 17 and 16 volunteer, and 129 routing assertions. Browser egress still requires the app, challenge and backend origins documented in the pack. [R20-4][quoted-r20-6-r20-4] |
> | R20-5 | Four-account authorized readback and login pack | PROVEN | Aggregate identity and scope readbacks, shared login `CONNECT 403` and ordered recipient steps are recorded. Rows 35–38 carry actual grant and login acceptance. [R20-5][quoted-r20-6-r20-5] |
> | R20-5 | Bessemer city lead grant shape | PROVEN | Existing `outreach_coordinator` city-only five-key pattern verified on Huntsville and staged for Bessemer. Target mapping and email remain separate gates. [R20-5][quoted-r20-6-r20-5] |
> | R20-5 | Minden host scope package and replay preflight | PROVEN | Both scopes, campaign attachment, expiry and operator path verified. Local replay shows one scoped assignment/audit, identical replay handling and outside-campaign denial. [R20-5][quoted-r20-6-r20-5] |
> | R20-5 | Repository visibility statement | PROVEN | R19-5 issued the one-line public visibility statement; fresh GitHub metadata returns `visibility=public`. [R20-5][quoted-r20-6-r20-5] |
> | R20-6 | Partner statement and dry-run pack | PROVEN | Pinned source, connected project search, failed transport and publish-manifest output establish the binding boundary. Every case has individual hosted status and owner. [Partner statement](#partner-platform-pp08pp18) |
> | R20-6 | Roddy statement, branch correction and dry-run pack | PROVEN | Corrected Git blob explicitly checked, prior local fixture and provider readback stand, and all scope/authorization owners named. [Leadership statement](#roddy-leadership-dashboard) |
> | R20-6 | Retained ZIP identity, file inventory and exact-main manifest | PROVEN | Full two SHA-256 values, two archive checks, 17/1/0/0 results and 13/13 current Git blobs recorded. [Package record](#netlify-archive-and-provider-readbacks) |
> | R20-6 | Netlify provider records and restaged procedures | PROVEN | Current project/deploy states, isolated lookup 404 and authenticated hold gap read back. Four-step and six-step procedures are below. [Package record](#netlify-archive-and-provider-readbacks) |
> | R20-6 | Round 19 reconciliation and complete David list | PROVEN | All 44 inherited obligations appear in the three inherited-case tables, with six separate David actions below. [R20-1][quoted-r20-6-r20-1] |
> | R20-6 | Finish main, PR #178 content and production | PROVEN | Remote ref, open PR and scoped Git comparison, plus current Netlify project and deploy records establish finish state. [Final readback](#final-readback) |
>
> | David position | Classification | Carry-forward |
> | --- | --- | --- |
> | (a) | DAVID-STEP-ONLY | PR #178 scope word. Same decision as Round 19. |
> | (b) | DAVID-STEP-ONLY | Netlify effective hold settings or exact skip record. Same readback as Round 19. |
> | (c) | DAVID-STEP-ONLY | Authenticated isolated draft upload and ready receipt. Same isolated site and verified retained artifact as Round 19. |
> | (d) | DAVID-STEP-ONLY | Pastor Chris login/Auth email. Same private input as Round 19. |
> | (e) | DAVID-STEP-ONLY | Waller account email and host scope choice. Same two prerequisites as Round 19. |
> | (f) | DAVID-STEP-ONLY | Publish the scoped custom allowlist. Same settings-level action as Round 19, with the canonical verified PR #178 deploy host. |
>
> The six published David positions carry forward in the same order. The bundle's labels `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31` and `R18-38` are absent from the public rounds' tables. The original task owner or DT can recover the ID-to-position key from the contemporaneous indexed record. Round 18's position (f) closed on the historical #181 hosted route. Round 19 reopened a managed environment Publish action, and R20-2 re-established it from current effective policy. [Round 19 positions][quoted-r20-6-r19] · [R20-1 ID gap][quoted-r20-6-r20-1] · [R20-2 Publish evidence][quoted-r20-6-r20-2]
>
> ## David list
>
> ### (a) PR #178 scope
> Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?
>
> **PATH A.** The three pages record registration as a ministry relationship, keep account access separate, and retain the resource links. Archived hosted frontend acceptance and the squash-marker simulation stand. Both protected pins, the legacy Bessemer assertion, green exact-tree CI, and the authenticated production-build hold readback remain open. A held squash puts the source changes on main for the normal release path. The Path B candidate stays available for review.
>
> **PATH B.** The same three pages plus the existing safety-test update retain a full-source check for the reviewed Bessemer edits in future CI. Both paths produce the same 511 public files. Archived hosted frontend acceptance and the squash-marker simulation stand. Both protected pins, green exact-tree CI, and the authenticated production-build hold readback remain open. A held squash puts the source and CI changes on main for the normal release path. The Path A candidate stays available for review.
>
> The November 29 05:39 CST merge authorization and 09:23 CST production-build hold authorization stand. David's word is the only remaining scope input. The approved held squash can execute on his choice once the documented technical gates clear, using the existing authorization. The active task and PR discussion supplied no scope word at the merge check. GitHub's discussion contained one Netlify deploy-preview bot comment. PR #178 remains open and unmerged.
>
> Reply **A** for the three pages or **B** for the three pages and the test.
>
> [R20-3 exact scope and proof gates][quoted-r20-6-r20-3]
>
> ### (b) Production-build hold readback
>
> 1. In authenticated `championlifechurch`, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, filter Deploys to Production and record current deployment ID, exact source commit and live status. Current connector shows `6b0c4de11dd24fb07cc5c9ef`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. [Production deploys][quoted-r20-6-production-deploys]
> 2. Open **Project configuration → Developer settings → Continuous deployment**. Record the production branch, Deploy Previews setting and current production-only build control in Build settings and Branches and deploy contexts. Record any missing field. [Production project settings][quoted-r20-6-production-config]
> 3. If the control is unavailable, filter Deploys to Production and Unsuccessful. Inspect exact main candidates `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. Record a matching deployment URL, site context, full SHA and the exact skipped-for-`[skip netlify]` reason, or the absence of applicable entries. [Round 18 procedure][quoted-r20-6-r18]
> 4. Return the settings or matching skip receipts with the live deployment line and whether the list shows a new production build. Report unreadable fields. [Production deploys][quoted-r20-6-production-deploys]
>
> ### (c) Isolated Netlify draft upload
>
> 1. In David's authenticated session, download the retained ZIP with GitHub **Download raw file**. With Node.js 22.13.0 or later, use `npx --yes netlify-cli@27.20.1 status` and that CLI's `login` if needed. [Retained ZIP][quoted-r20-6-archive]
> 2. Verify the isolated site `champion-life-unified-outreach-acceptance`, site `d0881861-fcf6-4b7a-99ce-57802983f986`. [Isolated project][quoted-r20-6-isolated]
> 3. From the download directory, verify the full retained hash and unpack into a fresh directory.
>
>    ```sh
>    printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
>      'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
>    draft_dir="$(mktemp -d)" &&
>    unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
>    cd "$draft_dir"
>    ```
>
> 4. From the unpacked directory, upload an explicit draft. The installed pinned CLI source registers the hidden `--draft` option and makes it conflict with `--prod` and `--prod-if-unlocked`. The deploy code sends the corresponding draft flag. R20 parsed CLI help and read the source without uploading. [Netlify CLI source][quoted-r20-6-cli]
>
>    ```sh
>    npx --yes netlify-cli@27.20.1 deploy \
>      --site d0881861-fcf6-4b7a-99ce-57802983f986 \
>      --dir . --no-build --draft --json \
>      --message "Round 20 registration acceptance retained c50b2eaf 4abee81f"
>    ```
>
> 5. Save `site_id`, `deploy_id`, `deploy_url` and `logs`. Confirm Ready and draft in Deploys and open the unique URL. If a receipt is missing, read the exact deploy error before retrying. [Isolated deploy list][quoted-r20-6-isolated]
> 6. Verify `/bessemer/`, `/huntsville/` and `/huntsville/es/` at desktop and mobile widths, both Huntsville language links, `X-Robots-Tag: noindex, nofollow` and CSP `connect-src 'none'`. If running the optional synthetic submission, confirm localized failure with zero Auth or registration requests. Record route evidence and the draft ID and retain draft status. [Prior upload package][quoted-r20-6-r18]
>
> ### (d) Bessemer city lead
>
> David input needed: the login/Auth email for Pastor Chris (Bessemer).
>
> Supply it through the authorized private channel. The reviewed city-lead shape is prepared. Outreach engineering owns the compatible canonical campaign mapping. [R20-5][quoted-r20-6-r20-5]
>
> ### (e) Minden host
>
> David input needed: the Waller account email for Living Word Minden.
>
> Use the authorized private channel and choose one scope.
>
> - `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
> - `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.
>
> Both apply to SowGo campaign `d26b8337` only, omit export, and expire Saturday, December 19, 2026 at 2 p.m. CST. Zero active assignments were confirmed. Host account and assignment depend on both private inputs and the authorized operator run. [R20-4][quoted-r20-6-r20-4] · [R20-5 scope and replay package][quoted-r20-6-r20-5]
>
> ### (f) Managed environment allowlist Publish
>
> **BRANCH STILL EMPTY.** R20-2 observed `mode=restricted`, `state=enforced`, `allowed_hosts=[]`; the immutable PR #181 probe returned `HTTP/1.1 403 Forbidden` and `curl: (56) CONNECT tunnel failed, response 403`, exit 56. The root readback confirmed the same effective state near finish. [R20-2][quoted-r20-6-r20-2]
>
> 1. Open **Settings → Codex Cloud → Environments** and select the **championlife** environment.
> 2. In its restricted network settings, keep the `package_managers` preset and replace the custom allowlist with these exact hostnames:
>    - `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`
>    - `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`
>    - `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`
>    - `sowgo.org`
> 3. Select **Publish** to apply those settings. **Save draft** leaves the existing enforced policy in place. The engineer reads back published policy and confirms upstream status on the verified hosts. The canonical second host includes the `e` in `…a7ef8eff5` and resolves to ready deploy source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. [R20-2 final exact-host pack][quoted-r20-6-r20-2] · [Canonical Netlify permalink][quoted-r20-6-preview-178]
>
> This Publish clears the common managed preview gate. The Minden browser pack also depends on the exact Champion Life, challenge and backend origins it documents. Partner and leadership acceptance additionally require approved app/backend bindings and scoped fixtures. [Minden replay origins][quoted-r20-6-r20-4] · [Partner pack](#partner-platform-pp08pp18) · [Leadership pack](#roddy-leadership-dashboard)
>
> The live giving switch remains outside Round 20, with GiveHub live. David sent Will the written request on November 30 from a mailbox DT cannot read and spoke with Will that day. Will confirmed the four processors' labels and separate bank accounts, said NMI cannot split one transaction across MIDs today, and is consulting solutions engineering. Written confirmation of tokenizing once and making one transaction per fund remains pending, followed in order by David's secure key entry, a genuine sandbox run and reconciliation, with DT confirming any eventual cutover with David.
>
> ## Decided items
>
> The November 29 decisions stand for the 05:39 CST full-authority grant, the 20:44 CST conditional code merges, the 09:23 CST production-build hold authorization, the 08:52 CST Minden production release and restricted corrective authority, the Huntsville attendee-term replication default, and the 16:20 CST supplied login emails for the two Outreach managers. PR #180 merged at `34b1bdce` in Round 12. The PR #179 content merged through PR #181 at `b77be3c` in Round 18. [PR #180][quoted-r20-6-pr180] · [PR #181][quoted-r20-6-pr181] · [R20-1 historical verification][quoted-r20-6-r20-1]
>
> ## Final readback
>
> GitHub `main` resolves to `b77be3c225f3abd687abb73a84e48e574ee6f977`. Exact-head connector evidence shows `statuses:[]` and `workflow_runs:[]`; the archived exact-head check-runs receipt has `total_count=0`. Historical successful checks and Chromium acceptance are tied to the tested PR #181 candidate tree. PR #178 is `state=open`, `merged=false`, at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. All three registration page paths differ between main and the current PR head, and the PR's registration content has yet to land on main. The two observed production project records both report `current` and `ready`: Champion Life `6b0c4de11dd24fb07cc5c9ef` and SowGo `6b0c4e1365298161d49aa47d`. [Main][quoted-r20-6-main] · [Exact checks][quoted-r20-6-main-checks] · [PR #178][quoted-r20-6-pr178] · [Champion Life deploy][quoted-r20-6-championlife] · [SowGo deploy][quoted-r20-6-sowgo]
>
> Round 20 closed with **30 PROVEN, 48 NOT PROVEN and 6 DAVID-STEP-ONLY** across the verdict rows above. All 44 published Round 19 open obligations have a named Round 20 disposition. Current evidence establishes the managed transport boundary, the protected-page mismatch, the Minden standing route and intake state, the staged access shapes, both hosted closeout statements and the exact-main Netlify archive comparison. The merge prerequisites, genuine hosted submission and scoped session receipts, Partner and leadership preview bindings, and original owner records retain the named closing owners.
>

[quoted-r20-2-cl-prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[quoted-r20-2-harness]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[quoted-r20-2-hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[quoted-r20-2-hosted-178]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[quoted-r20-2-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[quoted-r20-2-pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[quoted-r20-2-preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[quoted-r20-2-preview-178]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[quoted-r20-2-preview-180]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c8ebaae33973bf3155440
[quoted-r20-2-r18-2]: https://github.com/eaglevisiondigital/championlife/blob/2bcedec50ca3a8f1c17d0efeaa91d92484c6af5d/docs/acceptance/round-18/r18-2-pr179-completion.md
[quoted-r20-2-r18-diagnosis]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[quoted-r20-2-r19-2]: https://github.com/eaglevisiondigital/championlife/blob/5975cb8c7e2b502495fc6a25aea294ee846678e2/docs/acceptance/round-19/r19-2-hosted-acceptance.md
[quoted-r20-2-r19-5]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md
[quoted-r20-2-r19-6]: https://github.com/eaglevisiondigital/championlife/blob/7d3ad114d10129b8c054d7d1be4b6844e1bccd68/docs/acceptance/round-19/r19-6-closeout-consolidation.md
[quoted-r20-2-r20-3]: https://github.com/eaglevisiondigital/championlife/blob/b050af40bac7a438fc60e706dfcf4b77d329f61a/docs/acceptance/round-20/r20-3-pr178-scope-paths.md
[quoted-r20-2-sowgo-prod]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[quoted-r20-2-workflow]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/.github/workflows/sowgo-hosted-dashboard.yml
[quoted-r20-3-a-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[quoted-r20-3-a-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[quoted-r20-3-b-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[quoted-r20-3-b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[quoted-r20-3-browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[quoted-r20-3-candidate-a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[quoted-r20-3-candidate-b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[quoted-r20-3-candidate-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[quoted-r20-3-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[quoted-r20-3-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[quoted-r20-3-files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[quoted-r20-3-guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[quoted-r20-3-harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[quoted-r20-3-head]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[quoted-r20-3-historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[quoted-r20-3-hold]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#production-build-hold
[quoted-r20-3-legacy]: https://github.com/eaglevisiondigital/championlife/blob/a006d81b6843c9b9d677b463683350b768858fc1/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[quoted-r20-3-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[quoted-r20-3-old-evidence]: https://github.com/eaglevisiondigital/championlife/commit/16e0a6543d08af6c924c1603b331166c534fcbaa
[quoted-r20-3-overlay]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[quoted-r20-3-pages-commit]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[quoted-r20-3-pin-commit]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[quoted-r20-3-production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[quoted-r20-3-r18]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md
[quoted-r20-3-r19]: https://github.com/eaglevisiondigital/championlife/blob/1cacd5b53ea1d3b45c245c9ff3f69071725f3756/docs/acceptance/round-19/r19-3-pr178-scope-paths.md
[quoted-r20-3-readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback
[quoted-r20-3-skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[quoted-r20-3-test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[quoted-r20-3-workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml#L20
[quoted-r20-4-assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32-L39
[quoted-r20-4-cl-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[quoted-r20-4-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[quoted-r20-4-project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[quoted-r20-4-r18-4]: https://github.com/eaglevisiondigital/championlife/blob/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5/docs/acceptance/round-18/r18-4-minden-closeout.md
[quoted-r20-4-r20-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r20-2-hosted-acceptance
[quoted-r20-4-reconcile]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[quoted-r20-4-redirects]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/public/_redirects
[quoted-r20-4-route-log]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[quoted-r20-4-self-log]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343#step:5:1
[quoted-r20-4-sg-deploy]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[quoted-r20-4-sg-source]: https://github.com/eaglevisiondigital/sowgo/commit/e778cf0a999be530a1648a45c8cb8217e719fdb7
[quoted-r20-4-tests]: https://github.com/eaglevisiondigital/championlife/tree/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests
[quoted-r20-4-volunteer]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/MINDEN-VOLUNTEER-V1.md
[quoted-r20-4-waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[quoted-r20-5-assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[quoted-r20-5-auth-admin]: https://supabase.com/docs/reference/javascript/auth-admin-createuser
[quoted-r20-5-bessemer]: https://github.com/eaglevisiondigital/championlife/blob/7e408d78b88d983d3558aa5ade8f5787de5e4009/docs/BESSEMER-PRODUCTION-RELEASE-CANDIDATE.md#bessemer-mapping-and-preservation-proof
[quoted-r20-5-db-suite]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/outreach-registration.test.mjs
[quoted-r20-5-dom-suite]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/outreach-registration.dom.mjs
[quoted-r20-5-generator]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/manage.mjs
[quoted-r20-5-login]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/outreach-login.html#L169
[quoted-r20-5-manifest]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/config/outreach/minden-2026.json
[quoted-r20-5-preview]: https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/outreach-login.html?next=%2Fstaff-outreach-registration.html
[quoted-r20-5-r15-5]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-named-access.md
[quoted-r20-5-r18-5]: https://github.com/eaglevisiondigital/championlife/blob/72976136439568adac9bd8a61fd4a5d4f87f5ae5/docs/acceptance/round-18/r18-5-named-access.md
[quoted-r20-5-r19-5]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md
[quoted-r20-5-r20-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r20-2-hosted-acceptance
[quoted-r20-5-r20-4]: https://github.com/eaglevisiondigital/championlife/tree/codex/r20-4-minden-closeout
[quoted-r20-5-replay]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch
[quoted-r20-5-session-suite]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/outreach-staff-session.dom.mjs
[quoted-r20-5-staff-editor]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20260928172557_people_staff_v1.sql#L319
[quoted-r20-5-staff-ui]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/assets/js/outreach-registration-staff.js
[quoted-r20-6-archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[quoted-r20-6-builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[quoted-r20-6-championlife]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[quoted-r20-6-cli]: https://github.com/netlify/cli/blob/v27.20.1/src/commands/deploy/index.ts
[quoted-r20-6-isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[quoted-r20-6-main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[quoted-r20-6-main-checks]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977/checks
[quoted-r20-6-original]: https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip
[quoted-r20-6-partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[quoted-r20-6-pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[quoted-r20-6-pr180]: https://github.com/eaglevisiondigital/championlife/pull/180
[quoted-r20-6-pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[quoted-r20-6-preview-178]: https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app
[quoted-r20-6-production-config]: https://app.netlify.com/projects/championlifechurch/configuration/deploys
[quoted-r20-6-production-deploys]: https://app.netlify.com/projects/championlifechurch/deploys
[quoted-r20-6-r18]: https://github.com/eaglevisiondigital/championlife/blob/cf5fdcd9f811e50f9fe5af872a795578d79f5833/docs/acceptance/round-18/r18-6-closeout-consolidation.md
[quoted-r20-6-r19]: https://github.com/eaglevisiondigital/championlife/blob/7d3ad114d10129b8c054d7d1be4b6844e1bccd68/docs/acceptance/round-19/r19-6-closeout-consolidation.md
[quoted-r20-6-r20-1]: https://github.com/eaglevisiondigital/championlife/blob/454bdd603f60a61a8224e6c5450818a331ee15f1/docs/acceptance/round-20/r20-1-round19-establishment.md
[quoted-r20-6-r20-2]: https://github.com/eaglevisiondigital/championlife/blob/2874924be9d3d39399833ca017b46ada683b7f66/docs/acceptance/round-20/r20-2-hosted-acceptance.md
[quoted-r20-6-r20-3]: https://github.com/eaglevisiondigital/championlife/blob/7a238fcd72977a3166824d787aee26c04fb68092/docs/acceptance/round-20/r20-3-pr178-scope-paths.md
[quoted-r20-6-r20-4]: https://github.com/eaglevisiondigital/championlife/blob/ad1552eef459657ee106d411aeedae30d40ad748/docs/acceptance/round-20/r20-4-minden-closeout.md
[quoted-r20-6-r20-5]: https://github.com/eaglevisiondigital/championlife/blob/ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d/docs/acceptance/round-20/r20-5-named-access.md
[quoted-r20-6-roddy-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83
[quoted-r20-6-roddy-fix]: https://github.com/eaglevisiondigital/championlife/commit/5a5ce77aff2c7302c44559ff85d761579a549682
[quoted-r20-6-roddy-local]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md
[quoted-r20-6-sowgo]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[integration]: https://github.com/eaglevisiondigital/championlife/commit/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83
[sowgo-pr]: https://github.com/eaglevisiondigital/championlife/commit/1349171af7593e781c00103c93e356b3014b5b1a
[registration-head]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[partner-build]: https://github.com/eaglevisiondigital/championlife/commit/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c
[scope-evidence]: https://github.com/eaglevisiondigital/championlife/commit/16e0a6543d08af6c924c1603b331166c534fcbaa
[gp181]: https://github.com/eaglevisiondigital/championlife/pull/181
[gp180]: https://github.com/eaglevisiondigital/championlife/pull/180
[gp179]: https://github.com/eaglevisiondigital/championlife/pull/179
[gp178]: https://github.com/eaglevisiondigital/championlife/pull/178
[gp178-files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[gp178-checks]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f/check-runs
[gp178-historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[main-checks-fresh]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/b77be3c225f3abd687abb73a84e48e574ee6f977/check-runs
[candidate-checks-fresh]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/check-runs
[netlify-bot]: https://github.com/eaglevisiondigital/championlife/pull/181#issuecomment-7278454191
[fresh-preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[fresh-cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[fresh-sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[round20-1]: https://github.com/eaglevisiondigital/championlife/blob/454bdd603f60a61a8224e6c5450818a331ee15f1/docs/acceptance/round-20/r20-1-round19-establishment.md
[round20-2]: https://github.com/eaglevisiondigital/championlife/blob/2874924be9d3d39399833ca017b46ada683b7f66/docs/acceptance/round-20/r20-2-hosted-acceptance.md
[round20-3]: https://github.com/eaglevisiondigital/championlife/blob/7a238fcd72977a3166824d787aee26c04fb68092/docs/acceptance/round-20/r20-3-pr178-scope-paths.md
[round20-4]: https://github.com/eaglevisiondigital/championlife/blob/ad1552eef459657ee106d411aeedae30d40ad748/docs/acceptance/round-20/r20-4-minden-closeout.md
[round20-5]: https://github.com/eaglevisiondigital/championlife/blob/ce20a2095567e9bfa5446d1d6d5e5ef50ab7164d/docs/acceptance/round-20/r20-5-named-access.md
[round20]: https://github.com/eaglevisiondigital/championlife/blob/3bb903510a88a05cd402e4179a5776353a90ce7b/docs/acceptance/round-20/r20-6-closeout-consolidation.md
