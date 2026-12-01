# R20-2 · SowGo dashboard hosted acceptance

**BRANCH STILL EMPTY**, unchanged from Round 19. The managed runtime has no custom host rules, and a live request to the PR #181 immutable preview received proxy CONNECT 403. The historical preview browser receipt stands. Exact-main hosted rendering, reciprocal city fixture rendering and recipient-session checks remain open on the named gates below. [Round 19 closeout][r19-6] · [Main][main] · [Hosted preview job][hosted]

## Opening record

R19-2's committed disposition reads: “Round 18's hosted Chromium job exercised the PR preview with synthetic browser fixtures. Round 19 reached an outbound connection boundary before loading the application, so hosted acceptance of the current main build remains unverified.” R19-6 adds “Round 19 selected BRANCH STILL EMPTY. The ordinary preview request ended at the managed access boundary.” Its verdict row records “Current enforced custom host list empty and live preview request denied by managed transport,” and the pack row records “Node syntax exit 0 and local Chromium 156 launched. The ordinary preview request stopped at the transport boundary.” The published five-line R19-2 record omits the exact host-list/probe output and the pack text. The Round 19 task owner can supply its final transcript and evidence attachments privately. [R19-2][r19-2] · [R19-6][r19-6]

R18-2 recorded that “The managed runner's exact dashboard GET returned `HTTP/1.1 403 Forbidden`, `server: envoy`, `curl: (56) CONNECT tunnel failed, response 403`, `http_code=000 connect_code=403`. The separately provisioned repo CI job reached the same immutable URL with `HTTP 200 curl_exit=0`.” The R18 diagnosis pins the running policy to restricted mode and an enforced custom host list of zero. Its historical approval-to-enforcement audit remains with the Cloud Environment operator and original task owner, who can reconcile request, application and proxy controller events. The preview reached by Round 18 CI needs no replacement receipt. [R18-2][r18-2] · [Diagnosis][r18-diagnosis]

## Effective state and live probe

The managed environment status on November 30, 2026 (CST) returned current observations, running phase, connected transport and revision 1. These are the policy fields and the result of exact-value lookups in the reported expanded list:

```text
observations_current=true
observed_phase="running"
connectivity="connected"
observed_spec_revision="1"
network_policy.mode="restricted"
network_policy.state="enforced"
network_policy.presets=["package_managers"]
network_policy.allowed_hosts=[]
```

| Corrected hostname | Custom list | Expanded effective list |
| --- | --- | --- |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | Absent | Absent |
| `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` (bundle spelling) | Absent | Absent |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` (Netlify-verified) | Absent | Absent |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | Absent | Absent |
| `sowgo.org` | Absent | Absent |

At 6:43:09 p.m. CST, the shell performed a read-only HTTPS HEAD probe through the inherited proxy to the third host. The proxy refused CONNECT before an origin connection could be made. This exercises transport separately from the status settings read.

```text
$ curl --head --show-error --silent --connect-timeout 8 --max-time 15 https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/
HTTP/1.1 403 Forbidden
server: envoy
curl: (56) CONNECT tunnel failed, response 403
curl exit 56
```

The one-pass pack below stops at its first hosted transport step. The diagnosed clearing action belongs to David, who can Publish the corrected custom allowlist. The preview owner must also identify an isolated target whose provider readback matches the current `main` SHA before exact-main checks can execute.

## GitHub, deploy and historical browser evidence

GitHub `git ls-remote` returned `b77be3c225f3abd687abb73a84e48e574ee6f977 refs/heads/main`. The checkout returned tree `b6ede1f32267325ca754826b81101f9da486bacb`, matching the previously tested squash candidate. The combined-status connector returned `statuses:[]` and its pull-request workflow list returned `workflow_runs:[]` for this exact SHA. Earlier green checks remain attached to their own candidate revisions. The merge added the dashboard and public-route browser harnesses and CI workflow, and modified the Huntsville test. [Main][main] · [PR #181][pr181] · [Round 18 candidate record][r18-2]

| Netlify target read | Provider result |
| --- | --- |
| PR #181 immutable `6b0d6b934ca9d250a75ceb0c` | `state=ready`, `context=deploy-preview`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [Deploy][preview] |
| Prior PR #180 `6b0c8ebaae33973bf3155440` | `state=ready`, `context=deploy-preview`, `commit_ref=dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. [Deploy][preview-180] |
| Bundle spelling `6b0c22ecd8ca064a7ef8ff5` | Fresh unscoped and site-scoped deploy lookups returned `INVALID_ARGUMENT`; R18-2 recorded an earlier `Failed to fetch API: 404`. The 23-character bundle value omits the `e` after `8`. [R18-2][r18-2] |
| PR #178 immutable `6b0c22ecd8ca064a7ef8eff5` | Fresh unscoped lookup returned `id=6b0c22ecd8ca064a7ef8eff5`, `state=ready`, `context=deploy-preview`, `review_id=178`, `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. R20-3 and its archived Chromium job establish this same deploy. [Deploy][preview-178] · [R20-3][r20-3] · [Archived job][hosted-178] |
| Champion Life project production | `current`, `ready`, deploy `6b0c4de11dd24fb07cc5c9ef` at `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. [Deployment][cl-prod] |
| SowGo project production | `current`, `ready`, deploy `6b0c4e1365298161d49aa47d` at `e778cf0a999be530a1648a45c8cb8217e719fdb7`. [Deployment][sowgo-prod] |

GitHub Actions job `142202455640` returned these archived browser receipts for Netlify deploy `6b0d6b934ca9d250a75ceb0c`. The hosted app and assets served from the preview while the harness substituted a synthetic Auth/RPC adapter in each browser context. [Job output][hosted] · [Harness][harness]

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

## Ordered exact-main replay pack

1. **Verify source and preflight.** Pin the evidence to `eaglevisiondigital/championlife` `main` at `b77be3c225f3abd687abb73a84e48e574ee6f977` and tree `b6ede1f32267325ca754826b81101f9da486bacb`. Re-read the remote ref before executing the hosted run and record any later revision separately. Use Node, the locked Playwright dependency under `tools/backend-tests` and `/usr/bin/chromium`. Round 20 dry-run receipts: `node --check tools/backend-tests/sowgo-hosted-dashboard.browser.mjs` exit 0, `node --check tools/backend-tests/sowgo-public-routes.browser.mjs` exit 0, `Chromium preflight 156.0.8078.79 about:blank`, exit 0.
2. **Resolve hosted identity.** Use the target supplied by the preview owner. Read the isolated deployment ID, immutable origin, provider `state=ready`, branch and `commit_ref=b77be3c225f3abd687abb73a84e48e574ee6f977`. Re-use an existing eligible preview when available. The reviewed deploy IDs above supply no exact-main endpoint. The preview owner supplies an eligible exact-main isolated deploy and its immutable hostname through the existing release process. Rebind only the `hostedOrigin` constant in a temporary copy of `tools/backend-tests/sowgo-hosted-dashboard.browser.mjs` within its package. Preserve the assertions and record the harness path/SHA, target and one-line substitution. The checked-in workflow filters to an old PR and its harness pins a historical preview. [Workflow][workflow] · [Harness][harness]
3. **Verify managed transport.** Re-read `network_policy.state` and `network_policy.allowed_hosts` after Publish. Use the inherited proxy and verified TLS. Probe the authorized hosted target at `/staff-outreach-registration.html`; record HTTP status, `http_connect` and exit status. Expect origin HTTP 200. This is the first hosted boundary step. The Round 20 dry-run against the approved reference host ended here on `CONNECT 403`, exit 56 as quoted above. Carry the target-identity gap in step 2 independently. No later hosted case ran.
4. **Execute the hosted browser fixtures.** Run `CHROME_EXECUTABLE=/usr/bin/chromium node <prepared-harness>` against the commit-bound origin. Record the Netlify ID, exact main SHA and the following outputs in one receipt. The anonymous gate shows `Sign In to Continue` with no campaign picker or totals. The Huntsville synthetic campaign `031beee0-42a4-4000-8000-000000000001` renders household/adult/minor/attendee counts `8/11/4/15`; the Minden synthetic campaign `031beee0-42a4-4000-8000-000000000002` renders `2/2/1/3`. Each city-only fixture's picker exposes only its assigned city. Its opposite-city bookmarked route shows `Registration Access Unavailable`, receives fixture `42501`, and reveals neither that city's heading nor its attendance totals. The cross-city control displays both cities and their own totals. Each positive render also shows the separate check-in section. The fixture results evidence frontend behavior; dedicated authorized sessions supply backend-scope evidence. [Harness][harness]
5. **Verify real staff sessions through the approved sign-in path.** Use recipient-operated sessions against the established build, with public receipts limited to role, campaign scope, visible features and denial result. For the Outreach staff recipient, the access administrator confirms the canonical subject and assigned scopes. The authorized holder signs in and records campaign picker, assigned city heading, totals and check-in, plus denial of any unassigned city with no data. For the Minden session, obtain the R20-4 visitor receipts and the R20-5 grant receipt on campaign `d26b8337` before testing. The authorized Minden holder verifies registration and volunteer workspace reconciliation, Minden-only data, and Huntsville denial. R20-5 owns the Huntsville lead recipient verification once, including the successful scoped rendering and opposite-city denial, subject to the same access and exact-main gates. [R18-2 named remainders][r18-2] · [R19-5][r19-5]
6. **Attach the evidence.** Store sanitized hosted outputs with origin, deploy ID, commit SHA and timestamp. Preserve the per-case record gaps until the required outputs arrive. Keep all credentials, identities and individual records in their authorized surfaces.

## Remainders and owners

| Item | Verdict | Closing action |
| --- | --- | --- |
| Fresh effective-state determination | PROVEN | `allowed_hosts=[]`, restricted/enforced and preview CONNECT 403, unchanged from R19-6. |
| Historical immutable preview dashboard and reciprocal fixtures | PROVEN | Exact deploy `6b0d6b934ca9d250a75ceb0c`, job `142202455640` and quoted fixture receipts. |
| Exact-main hosted dashboard and anonymous gate | NOT PROVEN | Diagnosed-and-owned. David publishes the custom allowlist and the preview owner provides the commit-bound isolated target. Acceptance engineer runs pack steps 2–4. |
| Exact-main hosted synthetic reciprocal city scope, cross-city control and separate check-in | NOT PROVEN | Diagnosed-and-owned. Same transport and binding gates. Acceptance engineer uses the existing named fixtures in pack step 4. |
| Exact-main Outreach staff recipient session | NOT PROVEN | Diagnosed-and-owned. Scope and linked Auth subject require an authorized access administrator readback; recipient supplies a scoped session after the transport and binding gates. |
| Exact-main Minden staff recipient session | NOT PROVEN | Diagnosed-and-owned. Minden visitor acceptance, grant inputs and authorized recipient session precede the isolated rendering and cross-city denial receipt. R20-4, R20-5 and the approved holder own those inputs. |
| Exact-main Huntsville lead recipient session | NOT PROVEN | Single verification track owned by R20-5. This handoff made no separate attempt or grant. |
| R19-6 hosted backlog ownership sweep | PROVEN | Rows 1–21 and 40–41 go to R20-6, rows 25–31 to R20-3, rows 32–34 to R20-4, rows 35–39 to R20-5. Row 24 and the two added exact-main dashboard cases above have explicit owners and this replay pack. Rows 22–23 are owner/platform transcript gaps and row 42 is a CI receipt gap, independent of hosted transport. [R19-6][r19-6] |
| Round 19 pack source and exact probe transcript | NOT PROVEN | Named record gap. Original task owner supplies the R19-2 output and ordered pack referenced by R19-6. |
| Historical approval apply/audit | NOT PROVEN | Named record gap. The Cloud Environment operator and original task owner supply the historical application and enforcement-event records. |

## David item (f)

1. Open **Settings → Codex Cloud → Environments** and select the **championlife** environment.
2. In its restricted network settings, keep the `package_managers` preset and replace the custom allowlist with these exact hostnames:
   - `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`
   - `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`
   - `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`
   - `sowgo.org`
3. Select **Publish** to apply those settings. **Save draft** leaves the applied policy unchanged. The engineer can then read back the enforced host list and run the pack against the exact-main binding. The second host above uses the canonical Netlify deploy ID established in the target readback.

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[r18-2]: https://github.com/eaglevisiondigital/championlife/blob/2bcedec50ca3a8f1c17d0efeaa91d92484c6af5d/docs/acceptance/round-18/r18-2-pr179-completion.md
[r18-diagnosis]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[r19-2]: https://github.com/eaglevisiondigital/championlife/blob/5975cb8c7e2b502495fc6a25aea294ee846678e2/docs/acceptance/round-19/r19-2-hosted-acceptance.md
[r19-5]: https://github.com/eaglevisiondigital/championlife/blob/2ca8e619b32227e0c3d7fe36c8e83c78269111ce/docs/acceptance/round-19/r19-5-named-access.md
[r19-6]: https://github.com/eaglevisiondigital/championlife/blob/7d3ad114d10129b8c054d7d1be4b6844e1bccd68/docs/acceptance/round-19/r19-6-closeout-consolidation.md
[hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[harness]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/.github/workflows/sowgo-hosted-dashboard.yml
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[preview-180]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c8ebaae33973bf3155440
[cl-prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sowgo-prod]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[preview-178]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[r20-3]: https://github.com/eaglevisiondigital/championlife/blob/b050af40bac7a438fc60e706dfcf4b77d329f61a/docs/acceptance/round-20/r20-3-pr178-scope-paths.md
[hosted-178]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
