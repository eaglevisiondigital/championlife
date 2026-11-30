# R17-1 Round 16 establishment

## GitHub and Netlify readback

GitHub's advertised refs matched the supplied SHAs or prefixes. PR #181 is open, draft and mergeable to `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. GitHub advertises test-merge ref `f903b4fcc6ea66f0794dee67a2474eb773dc0eb0`. PR #178 is open, ready for review and mergeable on `main`. PR #179 closed and merged into the integration branch at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Its source branch has the full name recorded below. PR #180 is merged at the recorded `main` head, whose tracked `assets/js/nmi-giving-config.js` reads `window.CHAMPION_NMI_GIVING=null;`. [PR #181][pr181] · [PR #178][pr178] · [PR #179][pr179] · [PR #180][pr180]

| GitHub ref | SHA |
| --- | --- |
| `main` | `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` |
| `codex/sowgo-dashboard-verification-20261129` and PR #181 head | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` |
| `codex/registration-relationship-only-20261128` and PR #178 head | `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` |
| `codex/r2-7-sowgo-hosted-20261129` and PR #179 head | `1349171af7593e781c00103c93e356b3014b5b1a` |
| `codex/r16-1-round15-establishment` | [`71555c8d351dd96a99de9338837bd806f8de5053`][source1] |
| `codex/r16-2-pr179-completion` | [`38e19dcc29e252e58684429b47121eef2d3b9077`][source2] |
| `codex/r16-3-pr178-scope-paths` | [`f637ea9746a8c07ee075959865c2cac73473401b`][source3] |
| `codex/r16-4-minden-closeout` | [`fee24564c8ae6ad5383c70f5033dfb863043ac50`][source4] |
| `codex/r16-5-named-access` | [`f73016fef12dad9a97030b697d808d5cb5d11f66`][source5] |
| `codex/r16-6-closeout-consolidation` | [`01eb6182568e5c75330a1bccd85c29184dbfabd0`][source6] |


The GitHub Netlify bot ties PR #181 to deploy `6b0d6b934ca9d250a75ceb0c`. Netlify readback gave `state=ready`, `context=deploy-preview`, `review_id=181`, `published_at=null`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` and permalink `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. The permalink agrees with the bundle. The separate project read names production deploy `6b0c4de11dd24fb07cc5c9ef` as current and ready. Deploy detail returned `context=production`, `branch=main`, `published_at=2026-11-29T16:08:16.452Z` and `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`. This independently re-establishes the production result recorded by R16-1, R16-2 and R16-6. [GitHub Netlify notification][bot] · [PR #181 deploy][preview] · [Production deploy][production] · [R16-1][source1] · [R16-2][source2] · [R16-6][source6]

The exact-main GitHub connector read returned `statuses=[]` and `workflow_runs=[]`. The shell check-runs request stopped at `Tunnel connection failed: 403 Forbidden`. R16-2 and R16-6 independently recorded zero check runs at that exact main SHA. The historical ten-check claim remains a named record gap for the GitHub/CI owner to supply the original exact-SHA receipt. PR #178's readable GitHub data confirms a successful Isolated Outreach candidate and Netlify deploy status. R16-3 records its four successes and the neutral Pages changed check. [Main checks][main-checks] · [R16-3][source3] · [PR #178 checks][pr178-checks]

## Original owner record and permission card

**Named record gap.** The official Codex CLI task status read exited `1` with `403 Forbidden`, `content-type=text/plain` and `body=Domain forbidden`. The attachment and workspace did not contain the original final or approval card. No authorized task-history connector or already-connected task view was available. The Round 16 task owner can recover the final text, original approval card, and any uncommitted post-clearance results from authenticated task history and supply a private read-only export. The six GitHub documents establish the committed engineer record.

The supplied finish record says the in-task card was cleared from 13:48 to 13:50 CST on November 30 with the four historically scoped hosts, the exact PR #181 immutable host and the package-manager preset. The committed engineer record below gives an independent enforcement readback after the combined scoped request. Evidence sufficient to timestamp that readback against the distinct card clearance or show a later change in enforcement belongs to the owner record. [R16-2][source2] · [R16-6][source6]

## R16-2 verification routes

The published report records the prior November 29 approvals at 20:21 CST in Round 11 and 22:41 CST in Round 13, then the Round 14 four-host `INVALID_ARGUMENT` and “Could not verify the selected instance. No settings changed.” The Round 15 supplemental confirmation returned `INVALID_ARGUMENT` and “The confirmation did not complete. No settings changed.” R15-2 records `HTTP 000`, `curl_exit=56` and CONNECT 403 for the old PR #178 immutable preview after the supplied 12:35 CST approval. The sequence ends in the Round 16 results below. [R16-2 cross-round record][source2]

1. **Four historically scoped destinations.** Attempted through the combined five-host request. The baseline GET for each of the two prior immutable hosts, `sowgo.org` and `championlifefwb.com` returned `curl: (56) CONNECT tunnel failed, response 403` and `HTTP 000; CONNECT 403`. The request returned `INVALID_ARGUMENT` and “The confirmation did not complete. No settings changed.”
2. **Exact PR #181 immutable host.** Attempted as the fifth destination in the same request. The baseline GET to `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html` returned the same quoted output. The engineer's enforced readback showed both scopes unapplied. The separate owner-card transcript and any further test timed against its clearance remain the named owner record gap above.
3. **CI-hosted route.** The three Actions candidate jobs reran. Their definitions did not invoke the exact #181 hosted dashboard check. The previous hosted workflow triggers on PRs into the integration branch from `codex/r2-7-sowgo-hosted-20261129` and pins an older preview. PR #181 targets `main`. The closing state was green candidate CI with the hosted route open.
4. **Alternate sites serving the exact immutable build.** The deploy identity checks supplied no eligible alternate. The two historical preview IDs were mapped to earlier PR #180 and #178 builds, the latter's fresh lookup returning `INVALID_ARGUMENT`. The Champion Life and SowGo public hosts mapped to separate production deploys `6b0c4de11dd24fb07cc5c9ef` and `6b0c4e1365298161d49aa47d`. The matching mutable alias was outside the historical four. R16-2 left this route open. [R16-2 hosted routes][r16-2-routes]

R16-2 reported the following post-request readback.

```text
observed_spec_revision=1
observations_current=true
mode=restricted
state=enforced
allowed_hosts=[]
presets=["package_managers"]
```

GitHub's current connector returns all three successful workflows and the successful Netlify status. The committed R16 tally is six successes, one neutral, zero failures. [R16-2 checks and output][source2] · [PR #181 checks][pr181-checks]

The GitHub connector accepted targeted reruns for all three candidate jobs and returned `success: true` for each request. The three [Actions checks][r16-2-checks] completed successfully in run attempt 3. Each Actions run advertises head `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`; each fresh log prints `HEAD is now at f903b4f Merge a5b87829c01e40ed2e0c8955ee72bc6d404d1a83 into 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`.

| Check | Run / job | Result |
| --- | --- | --- |
| Shared Platform Gate 0 native upgrade · native-upgrade | [46418739224 / 142118105852][r16-2-gate] | `completed / success`; “82 Gate 0 upgrade/regression checks passed” |
| Isolated Outreach candidate · isolation | [46418739197 / 142118127968][r16-2-outreach] | `completed / success`; “61 Huntsville registration checks passed”, “94 Phase C DOM checks passed”, “95 Phase C database/security checks passed” |
| NMI Friday integration candidate · integration | [46418739423 / 142118037258][r16-2-nmi] | `completed / success`; “61 Huntsville registration checks passed”, “66 minimal migration safety checks passed”, generated build, frozen suites, native concurrency, Deno and `git diff --check` |
| Redirect rules · championlifechurch | 141848110272 | `success`; “36 redirect rules processed” |
| Header rules · championlifechurch | 141848104185 | `success`; “6 header rules processed” |
| Pages changed · championlifechurch | 141848099578 | `neutral`; “All files already uploaded” |
| netlify/championlifechurch/deploy-preview | [Preview][r16-2-deploy] | `success` |

| Route | Endpoint exercised |
| --- | --- |
| Historically scoped preview 1 | `https://6b0c8ebaae33973bf3155440--championlifechurch.netlify.app/` |
| Historically scoped preview 2 | `https://6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app/` |
| Historically scoped SowGo site | `https://sowgo.org/` |
| Historically scoped Champion Life site | `https://championlifefwb.com/` |
| PR #181 immutable build | `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html` |

**Diagnosed and owned.** R16-2 records “Cloud Environment network-policy operator owns enforced exact-host egress. The hosted acceptance engineer owns the browser receipts after the dashboard GET reaches the origin.” It records the remainder as “The deployment frontend gate remains open. PR #181 is open and draft, the completion approval is unspent, and `main` still advertises `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`.” Its dry-run verified the exact detached source, Chromium and dependency loading but stopped at the authorized host boundary. [R16-2 verdict][r16-2-verdict]

## R16-3 PR #178 scope paths

The published record gives A at `codex/r14-3-pr178-path-a` / `c487842c3819117e67c7af639b25d7db69c2cb75` and B at `codex/r14-3-pr178-path-b` / `d6f4f104e86746b992710e1f417eda6d5a4ca13b`. Both candidate heads were on current main and each clean on `git diff --check`. The original PR carries B. Both candidates matched `447/449` protected paths with `bessemer/index.html` and `huntsville/index.html` flagged. Round 16 reported no candidate checks. Path A still needed a separate legacy Bessemer assertion fix after the two pin changes. Path B's corresponding diagnostic reached `66 minimal migration safety checks passed`. Both candidates share archived hosted Chromium passes for Bessemer, Huntsville and Huntsville Spanish whose changed page blobs matched. Both squash simulations confirmed the intended `[skip netlify]` message. Current authenticated build-control readback remained open with the project owner. [R16-3 proof and owners][source3]

### Published decision text

Should PR #178 carry only the three registration pages, or should it also carry the Huntsville safety-test update?

**Path A.** Squash the three relationship-only registration pages for Bessemer and Huntsville in English and Spanish. The archived hosted acceptance and squash message simulation stand. The repo integration/CI owner still needs to reconcile the two pins and legacy Bessemer assertion, then obtain candidate CI. The authenticated Netlify hold readback also stands open. Choosing A preserves the four-file candidate as an unmerged review record. The eventual held squash records the registration changes for the normal release path.

**Path B.** Squash the same three pages and the safety-test update already on PR #178. Future safety runs will allow the exact reviewed Bessemer registration changes and continue checking equality for all other Bessemer content. The test ships in neither public build. The archived hosted acceptance and squash message simulation stand. The repo integration/CI owner still needs to reconcile the two pins and obtain candidate CI, and the authenticated Netlify hold readback stands open. Choosing B preserves the three-file candidate as an unmerged review record.

The 05:39 merge authority and 09:23 production-build hold authorization stand. David's scope word is the only remaining scope decision. The authorized squash can proceed on that word without another approval round after the named technical gates clear.

Reply **A** for the three pages or **B** for the three pages and test.

## R16-4 Minden visitor proof

The archived GET-only Chromium output stands on Champion Life production deploy `6b0c4de11dd24fb07cc5c9ef` and SowGo deploy `6b0c4e1365298161d49aa47d`. The recorded status chains were `302, 200` for `/register`, `302, Location: /minden/, 200` for `/go`, and `200` for both `/minden/` and the volunteer form. Production readback showed `status=registration_open effectively_open=true campaign_revision=4`, both intake settings enabled, published waiver v1 `2402b492` and zero active/effective assignments for campaign `d26b8337`. The anonymous Parent, Self and volunteer live proofs stopped before origin response at `curl: (56) CONNECT tunnel failed, response 403`. R16-4 records no presently identified cause for the historical generic closed message and no production corrective release. David or the original visitor-session holder owns the missing final error capture and Parent retry result. The exact historical synthetic Self and Parent results and resulting proof table follow. [R16-4][source4] · [Archived route check][minden-route]

```text
PASS Minden Self plus minor shows actionable signer guidance and focuses the signer field
PASS Minden Self plus minor sends no request and preserves every entered field
PASS Minden correction to Parent sends one household for the pinned waiver with both attendees covered
PASS Minden Parent plus minor renders the confirmation from an accepted synthetic gateway response
98 Phase C DOM checks passed
```

The pre-event target from the prior Minden handoff is Friday, December 18, 2026, CST.

| Path | Verdict | Evidence or closing action |
| --- | --- | --- |
| `/register`, `/go`, `/minden/`, volunteer form route | **GREEN** | Archived Chromium step 6 and both current Netlify deploys. |
| Campaign configuration, enabled settings, published waiver | **GREEN** | Production settings and public config RPC readback. |
| Anonymous attendee and Parent with a covered minor | **OPEN** | Cloud Environment owner or David's existing authorized browser clears egress. The Minden engineer records one accepted household and Minden-only production readback by December 18. |
| Self with a covered minor | **OPEN live** | Same browser owner clears egress. The Minden engineer records warning, focus, field retention and zero submit requests and records by December 18. David or the original session owner can supply the historical screenshot and Parent retry outcome. |
| Anonymous volunteer | **OPEN** | The browser owner clears egress. The project email operator supplies an approved controlled mailbox. The Minden engineer completes the genuine submission, pending-row and delivery checks by December 18. |
| Host grant attachment | **GREEN read-only** | Production query returned zero active/effective assignments for the specified campaign. |
| Host email and role | **DAVID-STEP-ONLY** | David and his family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`, by December 18 if needed for the event. |


## R16-5 named access and visibility

R16-5 reported `sql_role=postgres, authenticated_actor=false`, two matching confirmed Auth identities with a prior sign-in, and four open recipient-session receipts. Its published record uses role labels and says account-level evidence belongs to the owner task. In the supplied named-account order, the corresponding public role states are confirmed staff needing canonical identity and scope, verified Huntsville lead needing an audited campaign grant, existing Outreach manager needing scope and attributable audit reconciliation, and pending manager needing Auth provisioning and grant review. The pinned preview, production registration page, production login and Auth health tests returned `HTTP=000 CONNECT=403` and `curl_exit=56`. Only the authorized access operators and the respective account holders can close the grant and recipient-session receipts. The original task owner can recover the exact per-account text from the private final. [R16-5 role evidence][source5]

> David input needed: the login/Auth email for Pastor Chris (Bessemer).

R16-5 prepared both Minden campaign-only roles. `host_pastor` has `view` and `registration.view`. `local_coordinator` adds `registration.manage` and `checkin.manage`. Both omit export and expire December 19 at 2 p.m. CST. Its read-only assignment result was `registration_open`, `assignments=0`, `active_effective=0`, `active_shapes=[]`. The account email and David's scope choice were still outstanding. [R16-5][source5]

> GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record. [Repository metadata](https://api.github.com/repos/eaglevisiondigital/championlife)

## R16-6 Partner, Roddy and Netlify evidence

Both final hosted statements were issued. The committed consolidation reports a repeated Supabase management result `{"error":{"name":"NotFoundException","message":"Project not found"}}` and `error_code=INVALID_ARGUMENT`. Its project inventory had 12 entries and zero matching the historical ref. Its local branch build reported `files=511 context=branch-deploy backend=blocked`, `leadership_route_present=false` and `partner_route_present=false`. These receipts explain the separate project and deployment gaps carried in the statements. [R16-6][source6]

### Partner final hosted statement

**PP08–PP18 are individually NOT PROVEN hosted on Partner build `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`.** The common gate is diagnosed and owned. The Partner preview release owner identifies the accepted immutable app route and its isolated backend. The Supabase organization owner resolves the inaccessible historical project or records its authoritative isolated replacement, migration and secure fixture access. The managed environment owner enforces exact-host access after those destinations have been approved. The acceptance engineer records the cases with the fixture owner. [Earlier baseline and per-case definitions][r16-6-partner-record] · [Build][r16-6-partner-build]

1. Bind the accepted Partner app to build `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` and its confirmed isolated Supabase project. From the approved runner, make a credential-free app GET and a GET of `/auth/v1/health` at the approved backend. Record exact host, exit, CONNECT and final HTTP status. The Round 16 dry-run stopped here at the designated Netlify proxy boundary, and the historical backend had no usable management lookup. The missing Partner release and backend bindings prevent a more specific app-path attempt.
2. Verify migration `20261129160458`, the private flag for `partner-platform-preview-private`, and the expected route `/tools/partner-platform-preview/?tenant=<fixture-slug>`. Preview operators bind approved configuration and sessions through secure channels. Record immutable deploy, source and migration only.
3. Verify synthetic A and B tenant fixtures, selected area designations, same-name distinct tag IDs, linked Person controls, scoped sessions, sample media digests, course and event, and the restoration baseline. Use the committed case definitions and the approved fixture owner's disposable controls.
4. Run PP08–PP18 in order with normal fixture roles. Record case ID, UTC, immutable source, app outcome, status or sanitized counts and matched controls. Restore approved disposable state and record readback. [Complete one-pass source procedure][r16-6-r15-6]

| Hosted item | Verdict | Remaining receipt and owner |
| --- | --- | --- |
| PP08 private storage | NOT PROVEN | Preview operator and acceptance engineer capture public denials and matching authorized PDF and MP4 digests. |
| PP09 own designated area | NOT PROVEN | Acceptance engineer records both tagged tenants opening their own areas and published rows. |
| PP10 required tag | NOT PROVEN | Acceptance engineer records normal untagged denials for both tenants with tagged controls. |
| PP11 reciprocal isolation | NOT PROVEN | Acceptance engineer records A admitted to A and denied B, and B admitted to B and denied A, against distinct IDs for the same-name tags. |
| PP12 staff versus participant | NOT PROVEN | Acceptance engineer records staff draft access, participant denial for staff without the tag, and the tagged positive control. |
| PP13 scoped content | NOT PROVEN | Preview operator and acceptance engineer verify authorized file digests and matching foreign-tenant and untagged denials. |
| PP14 tag removal | NOT PROVEN | Fixture owner restores the disposable tag. Acceptance engineer records before, after and restored authorization in the same role. |
| PP15 linked identity revocation | NOT PROVEN | Fixture owner restores the disposable link. Acceptance engineer records in-session loss and recovery and the scoped participant control. |
| PP16 publishing | NOT PROVEN | Fixture owner and acceptance engineer verify draft publication and restore it, checking both tenants and reciprocal scoped media and course outcomes. |
| PP17 event registration | NOT PROVEN | Acceptance engineer records two normal submissions from the same fixture, and preview operator verifies one stable relationship and unchanged synthetic Auth count. |
| PP18 configured areas and workflows | NOT PROVEN | Acceptance engineer records both designations and tag rules, and preview operator confirms disabled workflow flags and unchanged baseline counts. |

### Roddy final hosted close-out

**The five canonical leadership scope items and five hosted authorization receipts are individually NOT PROVEN.** The Platform preview owner owns the corrected route manifest, dedicated isolated backend pin and ready immutable deploy. The preview Supabase owner owns the canonical fixture and the approved session. With those bindings and exact-host egress, the acceptance engineer owns each row. The historical local correction keeps summary output to totals and passed all five `42501` assertions. [Reviewed correction and exact local receipts][r16-6-roddy-fix]

1. Verify a ready unpublished deploy for `staff-giving-pastor.html` on site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, with reports blob `69ff4f049ba04140ae0e36fe2218871d8292ef80` and confirmed isolated backend. GET the route and `/auth/v1/health` from the approved runner. Record source, immutable ID, CONNECT and upstream HTTP status. Round 16 reached this boundary on both designated hosts and recorded `HTTP=000 CONNECT=403`; the separate deploy read established no eligible binding.
2. Verify the existing scoped synthetic session and selected period in the isolated preview. Verify the canonical ledger using aggregate evidence only: Main 14,000 cents, Youth 3,000, Kids 2,000 and Outreach 1,500, total 20,500. Record the hosted period comparison baseline supplied by the fixture owner.
3. Record the scoped dashboard route and date range, four fund amounts and $205 total, plus the displayed current, prior, difference and percentage.
4. Record the **Export summary CSV** headers and four aggregate rows. Verify gross and net each reconcile to 20,500 cents and record the safe headings only. Confirm totals-only output before retaining evidence.
5. Run the existing fixture's five authorized denial checks and record each code. Review authenticated route controls and scoped ledger decisions. Retain only denials, safe counts and aggregate data.
6. Attach the sanitized deployment, render, aggregate, export and denial receipts and issue an updated per-item verdict. [Full prior one-pass procedure][r16-6-r15-6]

| Hosted item | Verdict | Remaining receipt and owner |
| --- | --- | --- |
| Leadership dashboard rendering | NOT PROVEN | Platform preview owner supplies the corrected deployment and authorized binding. Acceptance engineer records the rendering. |
| Giving by fund | NOT PROVEN | Preview Supabase owner supplies the canonical scoped fixture. Acceptance engineer records four rendered amounts. |
| Period comparisons | NOT PROVEN | Preview Supabase owner supplies the bound period and baseline. Acceptance engineer records current, prior, difference and percentage. |
| Fund totals | NOT PROVEN | Acceptance engineer reconciles four scoped amounts to 20,500 cents. |
| Summary export | NOT PROVEN | Acceptance engineer records safe CSV headings and both aggregate columns reconciling to 20,500 cents. |
| Donor detail | NOT PROVEN | Acceptance engineer records hosted `42501` and verifies the restricted surface is absent. |
| Refund detail | NOT PROVEN | Acceptance engineer records hosted `42501`. |
| Refund mutation | NOT PROVEN | Acceptance engineer records hosted `42501` under the existing isolated fixture. |
| Merchant configuration | NOT PROVEN | Acceptance engineer records hosted `42501`. |
| Staff administration | NOT PROVEN | Acceptance engineer records hosted `42501` under the existing isolated fixture. |

### Published archive and build-hold readback

The original archive was recovered at `fd3261102dfd75b5c72e565b5765de9fc2e2185f` and the retained archive and pinned builder at `76f2361beed36d9629fabd8a5313cd0859802ad2`. The archive and the two generated comparison ZIPs stayed in scratch. The isolated site connector confirmed site `d0881861-fcf6-4b7a-99ce-57802983f986` and project `champion-life-unified-outreach-acceptance`. Its ready listing contained three earlier `outreach-gate1` previews at `6ad8c39b81aaa732917342d5`, `6ad6b1dfbccac2ea25475a8c` and `6ad6ad83fc1454524e287e5f`. The identifier `6b0dcdae82e2f3cf269ba44b` surfaced in project metadata and returned “Failed to fetch API: 404” on the site-scoped deploy read. The draft upload remains a David-session step. [Original archive][r16-6-round4-archive] · [Retained archive][r16-6-archive] · [Pinned builder][r16-6-zip-builder] · [Isolated project][r16-6-acceptance]

```text
current_main=34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
archive_bytes=1637959 full_sha256=4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601
round4_archive_and_pinned_builder_byte_identity=PASS
archive_integrity=PASS ordered_regular_entries=18 manifest_payload_hashes=17/17 main_git_blob_matches=13/13 isolated_controls=PASS
main_compare: matched=17 changed=1 missing=0 added=0 manifest_diff=source
```

| Ordered ZIP entry | Current-main rebuild comparison |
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
| `source-manifest.json` | changed, original source `c50b2eafa66a0de36b643efdb0c263828c6d60e1` to current main only |

## Production-build hold readback

The Netlify deployment connector read `6b0c4de11dd24fb07cc5c9ef` as `production`, `main`, `ready`, `locked=null`, `skipped=null`, at `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The project connector supplies deploy metadata and omits current build settings. The project owner's authenticated readback is the remaining evidence for the current production build control. [Production deploy][r16-6-production] · [Prior four-step record][r16-6-hold]


## Published Round 16 verdicts

The three published verdict tables count to **22 PROVEN, 43 NOT PROVEN and six DAVID-STEP-ONLY**. Of the 43 open items, 21 are the eleven Partner and ten Roddy rows above. The other 22 are in the table below. These are the exact names, states and owners in the public R16-6 record. [R16-6 verdicts][r16-6-table]

Each open remainder uses a named record gap or a diagnosed and owned boundary. Partner PP08–PP18 and all ten Roddy rows appear individually in the two hosted tables above.

| Handoff item | Verdict | Evidence or owned remainder |
| --- | --- | --- |
| R16-1 main, integration, PRs, Round 15 refs and production | PROVEN | GitHub and Netlify readbacks recover all seven Round 15 branches, including previously missing R15-7 at `b9eadfa0ae860f19baf1aa1f3d1537deb40746c5`. [R16-1][r16-6-r16-1] |
| R16-1 six supplied Round 15 finish prefixes | NOT PROVEN | Named record gap. GitHub returned HTTP 422 for six prefixes. The Round 15 owner or sweep author supplies the source sweep or full Git SHAs. [R16-1][r16-6-r16-1] |
| R16-1 Round 15 owner task final and original permission card | NOT PROVEN | Named record gap. Official CLI returned `403` and `Domain forbidden`; the Round 15 workspace owner can export the owner record privately. [R16-1][r16-6-r16-1] |
| R16-1 R15-2 CI target, exact closing and PR #181 immutable preview | PROVEN | Published job receipts show CI scope and source. Netlify verifies deploy `6b0d6b934ca9d250a75ceb0c`. [R16-1][r16-6-r16-1] |
| R16-1 Round 15 exact-main 10-check, R15-3 10/10 and R15-4 fresh-CI 3/3 tallies | NOT PROVEN | Named record gaps. The original task owner supplies the uncompressed logs and exact targets, with GitHub or Netlify check owners for the exact-main check receipt. [R16-1][r16-6-r16-1] |
| R16-1 published per-item establishment and David list | PROVEN | GitHub readback `71555c8d351dd96a99de9338837bd806f8de5053` publishes the source gaps and 120 Round 15 items, including six David-only entries. [R16-1][r16-6-r16-1] |
| R16-2 PR #181 description, exact immutable candidate and clean simulation | PROVEN | GitHub confirms `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` to current main; simulation matches GitHub merge ref `f903b4fcc6ea66f0794dee67a2474eb773dc0eb0`. Netlify confirms candidate deploy `6b0d6b934ca9d250a75ceb0c`. [R16-2][r16-6-r16-2] |
| R16-2 fresh exact-head candidate CI | PROVEN | All three refreshed jobs succeeded in attempt 3: Gate 0 `142118105852`, Outreach `142118127968`, NMI `142118037258`. Green candidate jobs cover local CI actions. [R16-2][r16-6-r16-2] |
| R16-2 qualified alternate hosted route | NOT PROVEN | Diagnosed and owned. Original hosted CI uses a different trigger and old preview. The four older hosts map to different builds. Acceptance engineer uses the exact-deploy pack when the approved runner reaches the origin. [R16-2][r16-6-r16-2] |
| R16-2 hosted dashboard and reciprocal city isolation | NOT PROVEN | Diagnosed and owned. The exact scoped request returned `INVALID_ARGUMENT`. Observed enforcement retains zero custom hosts, and the pinned dashboard GET stops before origin at CONNECT 403. The managed environment owner applies the scope in the owner UI, then the acceptance engineer runs scoped browser cases. [R16-2][r16-6-r16-2] |
| R16-2 #179 completion merge via PR #181 | NOT PROVEN | Hosted acceptance remains open. PR #181 remains open and draft. The approved completion can resume once the gate passes and current base/head checks stand. [R16-2][r16-6-r16-2] |
| R16-2 dry-run pack and real-session coordination | PROVEN | Exact candidate pack prepared; dry-run checked detached source, browser and dependency imports. R16-5 owns the sole Huntsville lead session attempt. [R16-2][r16-6-r16-2] · [R16-5][r16-6-r16-5] |
| R16-2 carried recipient and Minden staff sessions | NOT PROVEN | Diagnosed and owned. R16-5 owns the verified login path after the approved grant, egress and recipient session clear. The post-merge staff scope receipts remain with the acceptance engineer. [R16-2][r16-6-r16-2] |
| R16-3 Paths A and B source scopes and protected inventory run | PROVEN | Candidate A `c487842c3819117e67c7af639b25d7db69c2cb75` and B `d6f4f104e86746b992710e1f417eda6d5a4ca13b` resolve, with exact three- and four-file scopes. [R16-3][r16-6-r16-3] |
| R16-3 Path A protected inventory clear and green candidate CI | NOT PROVEN | Both paths match 447 of 449 paths and candidate checks are empty. Repository integration/CI owner reconciles two pins, preserves Path A's three-file scope via the base legacy Bessemer assertion, and runs CI. [R16-3][r16-6-r16-3] |
| R16-3 Path B protected inventory clear and green candidate CI | NOT PROVEN | Repository integration/CI owner reconciles the two pins through the base and runs CI on the refreshed candidate. [R16-3][r16-6-r16-3] |
| R16-3 Path A hosted frontend and squash message proof | PROVEN | Three archived hosted synthetic route passes with all three deployed page blobs byte-identical. Held squash simulation binds the A tree. [R16-3][r16-6-r16-3] |
| R16-3 Path B hosted frontend, squash message and added test scope | PROVEN | Same three hosted byte-matched pages and held squash simulation; both local 511-file public builds match identically. [R16-3][r16-6-r16-3] |
| R16-3 Path A merge-readiness | NOT PROVEN | Diagnosed and owned. Repository integration/CI owner owes the two pins, separate legacy assertion and green candidate CI. David's scope choice and Netlify hold readback remain. [R16-3][r16-6-r16-3] |
| R16-3 Path B merge-readiness | NOT PROVEN | Diagnosed and owned. Repository integration/CI owner owes the two pins and green candidate CI. David's scope choice and Netlify hold readback remain. [R16-3][r16-6-r16-3] |
| R16-3 final A/B decision package | PROVEN | Published at `f637ea9746a8c07ee075959865c2cac73473401b`. [R16-3 decision][r16-6-r16-3] |
| R16-4 public Minden `/register`, `/go`, `/minden/` and intake routes | PROVEN | Archived Chromium job `141611227629` and rendered route headings stand on current deploy IDs `6b0c4de11dd24fb07cc5c9ef` and `6b0c4e1365298161d49aa47d`. [R16-4][r16-6-r16-4] |
| R16-4 Minden intake config, waiver, campaign assignments | PROVEN | Campaign `d26b8337`, open attendee and volunteer intake, waiver v1 `2402b492`, and zero active assignments read live. [R16-4][r16-6-r16-4] |
| R16-4 Minden live attendee Parent submission and one-campaign isolation | NOT PROVEN | Diagnosed and owned. Managed environment operator owns egress to the approved public route. The Minden acceptance engineer owes anonymous submit and transaction-level campaign reconciliation by December 18 CST. [R16-4][r16-6-r16-4] |
| R16-4 Minden live Self signer guidance | NOT PROVEN | Diagnosed and owned. Managed network egress and the Minden engineer's live synthetic Self-to-Parent test are due December 18 CST. The historical screenshot of the final error and result of any personal retry remain owner-record gaps. [R16-4][r16-6-r16-4] |
| R16-4 Minden live volunteer submission and one-campaign isolation | NOT PROVEN | Diagnosed and owned. Managed environment operator owes the route; the Minden owner provides a controlled synthetic receipt mailbox before the acceptance engineer executes and reconciles by December 18 CST. [R16-4][r16-6-r16-4] |
| R16-4 one-pass pack and deadline | PROVEN | The December 19 report assigns closing owners and timing, with dry-run and regression receipts. [R16-4][r16-6-r16-4] |
| R16-5 confirmed Outreach staff recipient sign-in | NOT PROVEN | Named record gap and owned transport. Authorized Outreach administrator resolves canonical Auth identity and campaign scope, then holder runs the real session when routing clears. [R16-5][r16-6-r16-5] |
| R16-5 Huntsville lead effective grant and recipient sign-in | NOT PROVEN | Diagnosed and owned. Authorized SowGo operator applies existing verified identity's scoped grant; R16-5 owns the sole recorded login-path attempt, stopped at CONNECT 403. [R16-5][r16-6-r16-5] |
| R16-5 existing Outreach manager recipient sign-in and verified scope | NOT PROVEN | Diagnosed and owned. Existing manager's installed scope and audit require reconciliation by the Outreach access administrator, then private holder sign-in on a reachable route. [R16-5][r16-6-r16-5] |
| R16-5 pending Outreach manager effective grant and recipient sign-in | NOT PROVEN | Named record gap. Production Auth administrator owns authorized provisioning and verified identity, then `staff.manage` operator and recipient complete grant and session readback. [R16-5][r16-6-r16-5] |
| R16-5 Bessemer city lead and Minden host grant packages | PROVEN | Huntsville role pattern, Minden zero active assignments and both packaged campaign-only roles. Live SQL and 95 security checks are quoted at `f73016fef12dad9a97030b697d808d5cb5d11f66`. [R16-5][r16-6-r16-5] |
| R16-5 Bessemer campaign bridge and Minden audited replay adoption | NOT PROVEN | Diagnosed and owned. Outreach engineering owns the reviewed Bessemer mapping for the legacy source and adoption of the existing replay patch for the Minden assignment tool. [R16-5][r16-6-r16-5] |
| R16-5 repo visibility | PROVEN | GitHub metadata reports public and resolves the earlier private panel record. [R16-5][r16-6-r16-5] |
| R16-6 prior statements, Partner and Roddy one-pass packs | PROVEN | Round 15 exact records recovered, and current transport, configuration and local build evidence quoted above. [R15-6][r16-6-r15-6] |
| R16-6 Partner accepted deploy and isolated project/fixtures | NOT PROVEN | Named record gap. Preview owner supplies immutable route, Supabase organization owner supplies authoritative migrated project and fixture access, and environment owner enforces its approved hosts. [Partner project record][r16-6-partner-record] |
| R16-6 Partner final statement | PROVEN | Issued above with all eleven hosted receipts open and individually owned. [Partner cases][r16-6-partner-cases] |
| R16-6 Roddy corrected immutable deployment and canonical scoped fixture | NOT PROVEN | Named record gap. Platform preview owner supplies corrected build, route and isolated pin, Supabase owner supplies scoped fixture and period, environment owner enforces egress. [Roddy correction][r16-6-roddy-fix] |
| R16-6 Roddy final statement | PROVEN | Issued above with all five hosted scope items and five authorization receipts individually open and owned. [Roddy correction][r16-6-roddy-fix] |
| R16-6 original archive, full hash, and every entry compared to current main | PROVEN | Recovered 1,637,959 bytes. Original matched the retained ZIP and pinned rebuild. Against current main, 17 entries matched and one changed only in manifest source SHA. [Retained archive][r16-6-archive] |
| R16-6 current isolated Netlify target and draft preparation | PROVEN | Site `d0881861-fcf6-4b7a-99ce-57802983f986` verified and exact six-step package re-staged below. [Isolated project][r16-6-acceptance] |
| R16-6 current production deployment and four-step hold package | PROVEN | Current deploy `6b0c4de11dd24fb07cc5c9ef`, commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. Configuration readback remains David-only and is re-staged below. [Production][r16-6-production] |
| R16-6 per-item verdicts, named gap ownership and David list | PROVEN | Consolidated in this record and backed by the five pinned source records and this handoff's receipts. |
| R16-6 current main exact-SHA green check receipt | NOT PROVEN | Named record gap. GitHub showed zero check runs, statuses and workflow runs. The GitHub/CI owner supplies the exact-SHA receipt if retained. [Main check runs][r16-6-main-checks] |
| (a) PR #178 scope word | DAVID-STEP-ONLY | Reply A or B using the verified decision package below. [R16-3][r16-6-r16-3] |
| (b) Netlify build-hold readback | DAVID-STEP-ONLY | Authenticated project owner records settings or exact historical skip receipts using four steps below. |
| (c) Netlify isolated draft upload | DAVID-STEP-ONLY | David's authenticated Netlify session executes the staged six-step upload below. |
| (d) Bessemer city lead's login/Auth email | DAVID-STEP-ONLY | David provides the login privately. [R16-5][r16-6-r16-5] |
| (e) Living Word Minden host email and role choice | DAVID-STEP-ONLY | David and family supply the email privately. David chooses `host_pastor` or `local_coordinator`. [R16-5][r16-6-r16-5] |
| (f) Exact preview egress confirmation | DAVID-STEP-ONLY | The exact five-host request received `INVALID_ARGUMENT` and changed no settings. The managed environment owner applies the scope in the owner UI and records enforcement using the steps below. [R16-2][r16-6-r16-2] |

## Published David list

The issued list contains exactly (a) through (f). R16-6 left them open. Its preview procedure records the engineer-side confirmation failure. Any additional owner-session receipt remains subject to the record access gap above. [R16-6 David list][r16-6-david]

### (a) PR #178 scope decision

Should PR #178 carry only the three registration pages, or should it also carry the Huntsville safety-test update?

**Path A.** Squash the three relationship-only registration pages for Bessemer and Huntsville in English and Spanish. The archived hosted acceptance and squash message simulation stand. The repo integration/CI owner still needs to reconcile the two pins and legacy Bessemer assertion, then obtain candidate CI. The authenticated Netlify hold readback also stands open. Choosing A preserves the four-file candidate as an unmerged review record. The eventual held squash records the registration changes for the normal release path.

**Path B.** Squash the same three pages and the safety-test update already on PR #178. Future safety runs will allow the exact reviewed Bessemer registration changes and continue checking equality for all other Bessemer content. The test ships in neither public build. The archived hosted acceptance and squash message simulation stand. The repo integration/CI owner still needs to reconcile the two pins and obtain candidate CI, and the authenticated Netlify hold readback stands open. Choosing B preserves the three-file candidate as an unmerged review record.

The 05:39 merge authority and 09:23 production-build hold authorization stand. David's scope word is the only remaining scope decision. The authorized squash can proceed on that word without another approval round after the named technical gates clear.

Reply **A** for the three pages or **B** for the three pages and test. [R16-3 decision and evidence][r16-6-r16-3]

### (b) Netlify production-build hold readback

1. Open Netlify project `championlifechurch`, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`. Filter Deploys to Production and record the live published deploy ID and commit SHA. [Production Deploys][r16-6-prod-deploys]
2. Open **Project configuration → Developer settings → Continuous deployment**. Record the production branch, Deploy Previews status, and the value of any production-only build-suppression control under Build settings and Branches and deploy contexts. If absent, record that. [Continuous deployment settings][r16-6-prod-config]
3. If the control is unavailable, filter Deploys to Production and Unsuccessful. Inspect main candidates `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. Record each matching deploy URL, context, full SHA and exact skipped-for-`[skip netlify]` reason, or the absence of applicable entries. [Prior procedure][r16-6-hold]
4. Return the project name, production branch, Deploy Previews status, and either the production-only control value or matching skip evidence. Include the production list showing the live deploy and whether a new production build appears. Identify any unreadable fields. [Production Deploys][r16-6-prod-deploys]

### (c) Isolated Netlify draft upload

1. Download the retained ZIP via GitHub's **Download raw file**. Run `npx --yes netlify-cli@27.20.1 status` with Node.js 22.13.0 or later. If needed, authenticate via `npx --yes netlify-cli@27.20.1 login` in David's session. [Retained ZIP][r16-6-archive]
2. Verify that the isolated project is `champion-life-unified-outreach-acceptance`, site `d0881861-fcf6-4b7a-99ce-57802983f986`. [Project Deploys][r16-6-acceptance]
3. In the download directory, verify the exact hash and unpack into a fresh directory.

   ```sh
   printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
     'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
   draft_dir="$(mktemp -d)" &&
   unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
   cd "$draft_dir"
   ```

4. From that directory, explicitly upload as a draft.

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message "R13-8 registration acceptance 34b1bdce 4abee81f"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url` and `logs`. Confirm Ready and draft in Deploys and open the unique URL. If the CLI reports an error or lacks an ID, check Deploys for the exact message before retrying. [Project Deploys][r16-6-acceptance]
6. Open `/bessemer/`, `/huntsville/` and `/huntsville/es/` at desktop and mobile widths. Verify form renderings, both Huntsville language links, `X-Robots-Tag: noindex, nofollow` and `connect-src 'none'`. For an optional synthetic submit, capture the localized failure and zero Auth or registration requests. Record all route outcomes and the draft ID. Leave the deploy in draft. [Prior upload procedure][r16-6-upload]

### (d) Bessemer login input

David input needed: the login/Auth email for Pastor Chris (Bessemer).

### (e) Minden host grant inputs

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summaries.
- `local_coordinator` gives access to the Minden roster, corrections and event check-in.

Both options apply only to Minden campaign `d26b8337`, exclude export and expire at the event boundary, December 19 at 2 p.m. CST. The account email and one approved scope are both required.

### (f) Preview access

1. In the authenticated Cloud Environment owner UI, open the network settings for this running managed instance. Verify the selected task and retain `Restricted` plus the `package_managers` preset.
2. Apply the four previously approved destinations exactly: `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`, `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app`, `sowgo.org`, and `championlifefwb.com`. Include the separate exact-host grant for PR #181's immutable host `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. Capture the owner UI confirmation. If the owner UI has no editable scope for this instance, the Cloud Environment configuration owner supplies or enables that instance-level control.
3. Have the engineer re-read the same running environment. The expected state is current observations with a restricted, enforced policy listing all five hosts and `package_managers`. The observed state at the last read was revision 1, restricted and enforced with `allowed_hosts=[]` and `presets=["package_managers"]`.
4. Have the engineer record credential-free root GETs for the four historical hosts and the PR #181 exact dashboard URL. Capture final status, CONNECT, curl exit and rendering where reached. With confirmed origin reachability, run the R16-2 exact-head hosted synthetic browser pack. The Cloud Environment owner owns a continuing proxy block. A genuine upstream access response goes to the Netlify preview owner. [R16-2 hosted one-pass procedure][r16-6-r16-2]

Round 16 submitted the named five-host scope and retained `package_managers`. The confirmation returned `INVALID_ARGUMENT` with the exact message “The confirmation did not complete. No settings changed.” The post-request policy read returned current observations at revision 1, restricted and enforced, `allowed_hosts=[]`, and `presets=["package_managers"]`. The owner UI and enforced readback in steps 1–3 are the next route. Rerun the host probes once that readback changes. [R16-2 route receipts][r16-6-r16-2]

## Remaining R17-1 findings

| Item | Verdict | Owner and closing action |
| --- | --- | --- |
| Public Round 16 establishment | PROVEN | GitHub supplies all six pinned sources, the entire 71-row public verdict and the six published David procedures. |
| Round 16 owner-task final, exact permission-card transcript and timing of any later readback | NOT PROVEN | The authorized Round 16 task owner supplies a private export of the final, approval and subsequent run state. The official status read returned `403 Forbidden` and `Domain forbidden`. |
| Exact-current-main historical ten-check receipt | NOT PROVEN | The GitHub/CI owner supplies the archived exact-SHA check record. Connector status and workflow reads returned no entries. |
| Any exact named-account results withheld from the public R16-5 evidence | NOT PROVEN | The task owner or Outreach access administrator supplies a role-scoped private readback. R17-5 handles the current recipient-session remainder. |
| Historical Minden personal error and Parent retry outcome | NOT PROVEN | David or the original visitor-session holder supplies the retained error and retry receipts. R17-4 handles the current synthetic visitor proofs. |
| Current PR #181 exact-host hosted proof and completion | NOT PROVEN in R16 | R17-2 owns the current acceptance path. The committed R16 owner was the Cloud Environment network-policy operator for egress and the hosted acceptance engineer after origin reachability. |

[source1]: https://github.com/eaglevisiondigital/championlife/blob/71555c8d351dd96a99de9338837bd806f8de5053/docs/acceptance/round-16/r16-1-round15-establishment.md
[source2]: https://github.com/eaglevisiondigital/championlife/blob/38e19dcc29e252e58684429b47121eef2d3b9077/docs/acceptance/round-16/r16-2-pr179-completion.md
[source3]: https://github.com/eaglevisiondigital/championlife/blob/f637ea9746a8c07ee075959865c2cac73473401b/docs/acceptance/round-16/r16-3-pr178-scope-paths.md
[source4]: https://github.com/eaglevisiondigital/championlife/blob/fee24564c8ae6ad5383c70f5033dfb863043ac50/docs/acceptance/round-16/r16-4-minden-closeout.md
[source5]: https://github.com/eaglevisiondigital/championlife/blob/f73016fef12dad9a97030b697d808d5cb5d11f66/docs/acceptance/round-16/r16-5-named-access.md
[source6]: https://github.com/eaglevisiondigital/championlife/blob/01eb6182568e5c75330a1bccd85c29184dbfabd0/docs/acceptance/round-16/r16-6-closeout-consolidation.md
[r16-2-checks]: https://github.com/eaglevisiondigital/championlife/pull/181/checks
[r16-2-gate]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/142118105852
[r16-2-outreach]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/142118127968
[r16-2-nmi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/142118037258
[r16-2-deploy]: https://app.netlify.com/sites/2b2af9ba-7001-4e96-9aef-44f012cc4397/deploys/6b0d6b934ca9d250a75ceb0c
[r16-6-partner-record]: https://github.com/eaglevisiondigital/championlife/blob/d518db35932fc90190b4b9932b43c6716675babd/tools/partner-platform-preview/acceptance/R14-HOSTED-ACCEPTANCE.md
[r16-6-partner-build]: https://github.com/eaglevisiondigital/championlife/tree/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview
[r16-6-r15-6]: https://github.com/eaglevisiondigital/championlife/blob/4e3ba9db7c8be967c06fbaac34e1305a3cf770ad/docs/acceptance/round-15/r15-6-partner-roddy-closeout.md
[r16-6-roddy-fix]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md
[r16-6-round4-archive]: https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip
[r16-6-archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[r16-6-zip-builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[r16-6-acceptance]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[r16-6-production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[r16-6-hold]: https://github.com/eaglevisiondigital/championlife/blob/4e3ba9db7c8be967c06fbaac34e1305a3cf770ad/docs/acceptance/round-15/r15-6-partner-roddy-closeout.md#david-item-b--production-build-hold-readback
[r16-6-r16-1]: https://github.com/eaglevisiondigital/championlife/blob/71555c8d351dd96a99de9338837bd806f8de5053/docs/acceptance/round-16/r16-1-round15-establishment.md
[r16-6-r16-2]: https://github.com/eaglevisiondigital/championlife/blob/38e19dcc29e252e58684429b47121eef2d3b9077/docs/acceptance/round-16/r16-2-pr179-completion.md
[r16-6-r16-5]: https://github.com/eaglevisiondigital/championlife/blob/f73016fef12dad9a97030b697d808d5cb5d11f66/docs/acceptance/round-16/r16-5-named-access.md
[r16-6-r16-3]: https://github.com/eaglevisiondigital/championlife/blob/f637ea9746a8c07ee075959865c2cac73473401b/docs/acceptance/round-16/r16-3-pr178-scope-paths.md
[r16-6-r16-4]: https://github.com/eaglevisiondigital/championlife/blob/fee24564c8ae6ad5383c70f5033dfb863043ac50/docs/acceptance/round-16/r16-4-minden-closeout.md
[r16-6-partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[r16-6-main-checks]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/checks
[r16-6-prod-deploys]: https://app.netlify.com/projects/championlifechurch/deploys
[r16-6-prod-config]: https://app.netlify.com/projects/championlifechurch/configuration/deploys
[r16-6-upload]: https://github.com/eaglevisiondigital/championlife/blob/4e3ba9db7c8be967c06fbaac34e1305a3cf770ad/docs/acceptance/round-15/r15-6-partner-roddy-closeout.md#david-item-c--isolated-registration-draft-upload
[pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[pr180]: https://github.com/eaglevisiondigital/championlife/pull/180
[pr181-checks]: https://github.com/eaglevisiondigital/championlife/pull/181/checks
[pr178-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[main-checks]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/checks
[bot]: https://github.com/eaglevisiondigital/championlife/pull/181#issuecomment-7278454191
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[r16-2-routes]: https://github.com/eaglevisiondigital/championlife/blob/38e19dcc29e252e58684429b47121eef2d3b9077/docs/acceptance/round-16/r16-2-pr179-completion.md#hosted-routes
[r16-2-verdict]: https://github.com/eaglevisiondigital/championlife/blob/38e19dcc29e252e58684429b47121eef2d3b9077/docs/acceptance/round-16/r16-2-pr179-completion.md#verdict-and-real-session-ownership
[minden-route]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[r16-6-table]: https://github.com/eaglevisiondigital/championlife/blob/01eb6182568e5c75330a1bccd85c29184dbfabd0/docs/acceptance/round-16/r16-6-closeout-consolidation.md#consolidated-verdict-table
[r16-6-david]: https://github.com/eaglevisiondigital/championlife/blob/01eb6182568e5c75330a1bccd85c29184dbfabd0/docs/acceptance/round-16/r16-6-closeout-consolidation.md#davids-open-items
