# Round 18 closeout and consolidation

## Lead finding. Roddy totals-only export

**Diagnosed-and-fixed on the handoff branch.** Post-merge main `b77be3c225f3abd687abb73a84e48e574ee6f977` still had the pre-correction report asset `c27c640a9098bc2053f0066731052f1868fec5c0`. On the canonical, disconnected $205 fixture the ordinary leadership export included the column names `Donors`, `Household` and `Last Gift`. The tested values were synthetic placeholders. The alternate report query also removed the summary export control. The source assembled summary CSV columns from all returned row keys and used the URL report selector to gate the pastor page's export. [Reviewed source correction][roddy-fix]

```text
FAIL ordinary dashboard: summary CSV header mismatch; non-scope columns=Donors|Household|Last Gift
FAIL alternate report query: summary export control missing
```

Reapplied the reviewed correction and focused regression on this handoff's branch at `5a5ce77aff2c7302c44559ff85d761579a549682`, verified through GitHub. The corrected asset blob is `69ff4f049ba04140ae0e36fe2218871d8292ef80`. The pastor view selects summary and the CSV explicitly selects fund, gross and net with period metadata. The tests ran in JSDOM and a disposable database, using synthetic fixtures. The preview release owner still needs the isolated ready artifact and fixture described below. [Branch correction][round18-roddy-fix]

```text
PASS ordinary dashboard: canonical dashboard funds and comparison, four summary CSV rows, gross=20500 net=20500
PASS alternate report query: canonical dashboard funds and comparison, four summary CSV rows, gross=20500 net=20500
129 GIV-2B database/security checks passed
PASS reports-only leadership export stays on summary with a donor report query
PASS leadership CSV contains only the fund totals columns and period metadata
292 GIV-2B DOM/accessibility checks passed
```

## Round 17 evidence and Round 18 route

R18-1 recovered the published Round 17 verdicts at `6a524780464d7bc2bdb50fbc12fbf0909e70c9cf`, counted 27 PROVEN and 44 NOT PROVEN with six separate David steps, and established all 43 dispositions of the Round 16 open items. The owner task CLI returned `403 Forbidden; ... body=Domain forbidden`. The owner final text and original approval events remain a named task-owner record gap. [R18-1 establishment][r18-1] · [Round 17 verdict and procedures][r17-6]

The published Partner statement reads “PP08–PP18 remain individually NOT PROVEN hosted on the pinned Partner build. PP08 and PP15 retain earlier hosted baselines, separate from the candidate acceptance. Current work reached the binding gate. After the owners resolve it, the managed environment owner records enforced exact-host egress and the acceptance engineer performs the case sequence.” The prior connected Supabase result was `{"error":{"name":"NotFoundException","message":"Project not found"}}` with `INVALID_ARGUMENT`, limited to the connector identity. Round 17 local results were 17 passed, 0 failed and 0 skipped. [Round 17 Partner statement][r17-partner] · [Historical connector diagnosis][partner-record]

The published Roddy statement reads “Dashboard rendering, giving by fund, period comparisons, fund totals, summary export and each of the five authorization decisions remain NOT PROVEN hosted on a corrected eligible build. The required fixture is $205 total, with Main $140, Youth $30, Kids $20 and Outreach $15. The dry-run stops at the absent accepted build and fixture binding.” Its older deploy `6ad1c90586423e355100bf83` had source `764da6988eff29ffcb56564e0ba890c431b2932f` with a different fixture. The reviewed correction's local results were 129 database/security and 292 DOM/accessibility checks. [Round 17 Roddy statement][r17-roddy] · [Review and fixture evidence][roddy-fix]

Round 17 recorded `archive_bytes=1637959`, `archive_sha256=4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`, `manifest_diff=source`, `matched=17 changed=1 missing=0 added=0`. The four-step build-hold readback and six-step draft upload were restaged, with the current build control unread and the retained archive awaiting the owner-session draft receipt. [Round 17 archive and David list][r17-6]

R18-2 established with current observations and executor policy that the Cloud Environment has `mode=restricted`, `state=enforced`, `allowed_hosts=[]`, `presets=["package_managers"]`. Its inherited proxy returned `HTTP/1.1 403 Forbidden`, `server: envoy`, `curl: (56) CONNECT tunnel failed, response 403`, `http_code=000 connect_code=403`. The approved GitHub Actions route supplied #181's exact immutable candidate `HTTP 200` and hosted browser evidence. This route can exercise an independently bound isolated target with the correct fixture and network access. It supplies no Partner or Roddy target or approved Auth sessions. [R18-2 diagnosis and CI receipts][r18-2] · [Hosted #181 job][hosted-181]

## Partner Platform PP08–PP18

The current GitHub build on `dev/partner-platform-20261129` is `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`. The earlier `6c5b1f2c` is an ancestor. The known historical Supabase ref `bkbmjisprwmkptywtmih` remains absent from the connector's twelve visible projects, with zero matches for the ref and zero Partner or Roddy named projects. This supports the prior connector-visibility diagnosis. It leaves current ownership and lifecycle unverified. Netlify project-name search `partner` returned `[]`. GitHub exact-source Actions `total_count=0`; no eligible immutable app metadata was identified in the connected records. The clean-input branch-deploy check from post-merge main ended at the app binding checkpoint below. The shared builder denies the historical ref and has no reviewed Partner branch pin. The Partner preview owner supplies the approved route and the Supabase organization owner supplies the isolated project mapping and migration receipt. [Pinned case definitions][partner-cases] · [Prior project diagnosis][partner-record] · [Current target configuration][targets]

```text
files=511 context=branch-deploy backend=blocked
leadership_route_present=false
partner_route_present=false
partner_branch_binding=None
roddy_branch_binding=None
historical_partner_ref_is_denied_by_shared_builder=true
```

Fresh disconnected Partner checks ran at `1d23f7e1` using committed PGlite/JSDOM suites and Chromium with HLS.js 1.6.13. These validate fixture readiness. [Pinned test suite][partner-tests]

```text
✔ PP11 local: same-name tags and dual links do not cross tenants
✔ local Chromium: preview opens PDF, MP4 and HLS, loads course and registers
✔ local Chromium: ordinary staff create, upload, edit lessons and publish for participants
✔ PP18 local: tenant designation and explicit tag policy; financial workflows inactive
ℹ tests 17
ℹ pass 17
ℹ fail 0
ℹ skipped 0
```

**Partner final hosted acceptance statement.** PP08–PP18 each remain NOT PROVEN hosted at `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`. The binding, approved fixtures and owners below apply to every receipt. PP08 and PP15 have historical hosted baselines. [Round 17 statement][r17-partner] · [Case definitions][partner-cases]

1. The Partner preview owner supplies the immutable deployment ID, URL and match to `1d23f7e1`; the Supabase organization owner supplies the current authorized isolated project or branch ref and applied migration `20261129160458`. A Shared Platform build owner supplies a reviewed dedicated pin if the run uses Gate 0. The managed environment owner supplies enforced exact-host access for the owner-verified app and backend when using Cloud Environment. An approved repo CI operator can use GitHub Actions if the same exact binding and secure scoped fixtures exist. Record both app and `/auth/v1/health` upstream statuses. **Dry-run boundary.** Current Netlify inventory, pinned app source and post-merge build read produced no eligible immutable app/backend pair, so even a CI-transport probe has no approved destination here. [Historical route record][partner-record]
2. The preview operator checks `/tools/partner-platform-preview/?tenant=<fixture-slug>` and the private bucket `partner-platform-preview-private`. The fixture owner binds tagged, untagged and dual-linked A/B sample accounts, tenant and members/partners area IDs, same-name distinct tag IDs, A staff, approved PDF/MP4/HLS digests, course/event fixture IDs and restoration baseline through the existing secure route. Record only fixture labels and matched controls in receipts. [Case definitions][partner-cases]
3. The acceptance engineer runs all cases below in order on normal approved preview surfaces. Record UTC timestamp, app SHA and deploy ID, hosted status, sanitized count or digest, positive and negative controls. Verify member and partner area admission and denial in both tenant directions. The fixture owner restores approved reversible synthetic state, with post-run scope and count readback. [Case definitions][partner-cases]

| Case | Hosted verdict | Diagnosed-and-owned finishing evidence |
| --- | --- | --- |
| PP08 private storage | NOT PROVEN | Preview operator and acceptance engineer record public denial and authorized PDF/MP4 digest matches. |
| PP09 own designated area | NOT PROVEN | Acceptance engineer records each tagged tenant opening its own members and partners areas and published rows. |
| PP10 required tag | NOT PROVEN | Acceptance engineer records both tenants' normal untagged denials and tagged controls. |
| PP11 reciprocal isolation | NOT PROVEN | Acceptance engineer records A-to-A and B-to-B successes and both cross-tenant denials in members and partners under same-name distinct tags. |
| PP12 staff versus participant | NOT PROVEN | Acceptance engineer records draft access for staff, participant denial for untagged staff and the tagged control. |
| PP13 scoped content | NOT PROVEN | Preview operator and acceptance engineer match authorized media digests and confirm cross-tenant and untagged denials. |
| PP14 tag removal | NOT PROVEN | Fixture owner restores the synthetic tag and acceptance engineer records same-session access before, during and after the change. |
| PP15 linked identity revocation | NOT PROVEN | Fixture owner restores the disposable link and acceptance engineer records same-session loss and recovery and a scoped participant control. |
| PP16 publishing | NOT PROVEN | Fixture owner and acceptance engineer record draft, published and restored states across both tenants and scoped course/media checks. |
| PP17 event registration | NOT PROVEN | Acceptance engineer and preview operator record two synthetic submissions, one stable relationship and unchanged synthetic Auth count. |
| PP18 configured areas and workflows | NOT PROVEN | Acceptance engineer records both designations and tag rules. Preview operator records disabled workflows and unchanged control totals. |

## Roddy leadership dashboard

The fresh Netlify read of `6ad1c90586423e355100bf83` gave `state=ready`, `context=branch-deploy`, `published_at=null`, source `764da6988eff29ffcb56564e0ba890c431b2932f`. Its reporting blob is `aa0f5381782829523ce33d3e9f93d399f270e01b`. Netlify project-name search `roddy` returned `[]`, and the GitHub Actions lookup on the current demo branch head returned no run. The current branch build above has no leadership route or reviewed isolated backend pin. The corrected handoff branch supplies a tested source commitment. The Platform preview owner owns a dedicated isolated route and configuration for that artifact, and the preview fixture owner owns the canonical scoped session. [Historical deployment][roddy-deploy] · [Correction][round18-roddy-fix] · [Target configuration][targets]

**Roddy final hosted closeout.** The five scope items and five authorization decisions are individually NOT PROVEN hosted on a corrected eligible build. The canonical fixture is Main $140, Youth $30, Kids $20, Outreach $15, total $205. The branch correction and fresh local fixture receipts stand as recorded above. [Round 17 statement][r17-roddy] · [Branch correction][round18-roddy-fix]

1. The Platform preview owner attaches the ready immutable preview to the reviewed corrected artifact `5a5ce77aff2c7302c44559ff85d761579a549682`, artifact blob `69ff4f049ba04140ae0e36fe2218871d8292ef80`, `/staff-giving-pastor.html`, and the approved isolated Supabase project ref. Record `ready`, pilot preview context, no publication, exact deployment SHA and route inventory. On the approved runner, record upstream HTTP results for the leadership route and `/auth/v1/health`, keeping exact-host access restricted to the verified app and backend. **Dry-run boundary.** The known historical deploy is ineligible and the current branch-build manifest excluded the route. The connected records supply no eligible current app, approved ref or fixture, so the repo CI transport has no exact authorized target here. [Historical deployment][roddy-deploy] · [Current correction][round18-roddy-fix]
2. The fixture owner binds normal reports-only synthetic Auth, disposable organization, canonical ledger, selected period and the approved comparison baseline. The acceptance engineer records the dashboard and the fund rows in cents. Record current, prior, difference and percentage for the fixture-defined period. Keep the session material in the secure route. [Canonical fixture][roddy-fix]
3. Retain only aggregate evidence for the summary export. Its eight columns are Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units) and Net (Minor Units). Record the four tuples and exact sum of each money column `20500`, plus control availability when an alternate report query is present. [Reviewed local evidence][roddy-fix]
4. The acceptance engineer uses existing approved denial cases from the same synthetic reports-only session on the isolated preview. Keep each `42501` code and authorization reason only. Use the existing disposable no-change target when a check calls a restricted mutation, and stop without collecting any row contents if a permission unexpectedly succeeds. Restore any permitted fixture state under the fixture owner's approval. [Prior procedure][roddy-fix]

| Scope or denial | Hosted verdict | Diagnosed-and-owned finishing evidence |
| --- | --- | --- |
| Leadership dashboard rendering | NOT PROVEN | Platform preview owner supplies corrected build and isolated binding. Acceptance engineer records scoped render. |
| Giving by fund | NOT PROVEN | Fixture owner supplies canonical fixture and acceptance engineer records all four fund rows. |
| Period comparisons | NOT PROVEN | Fixture owner supplies period and baseline and acceptance engineer records values and percentage. |
| Fund totals | NOT PROVEN | Acceptance engineer records four-fund and 20,500-cent reconciliation. |
| Summary export | NOT PROVEN | Acceptance engineer records safe headers and both money columns reconciled to 20,500 cents. |
| Donor detail | NOT PROVEN | Acceptance engineer records hosted `42501` denial and absence from displayed scope. |
| Refund detail | NOT PROVEN | Acceptance engineer records hosted `42501` denial. |
| Refund mutation | NOT PROVEN | Acceptance engineer records hosted `42501` denial using the approved disposable fixture. |
| Merchant configuration | NOT PROVEN | Acceptance engineer records hosted `42501` denial. |
| Staff administration | NOT PROVEN | Acceptance engineer records hosted `42501` denial using the approved disposable fixture. |

The pinned R14 local fixture recorded `42501 Donor finance permission required` for donor and refund detail, `42501 Finance access denied` for refund mutation and merchant configuration, and `42501 Access denied` for staff administration. Hosted denial receipts remain individually open. [Pinned local receipts][roddy-fix]

## Netlify package against post-merge main

Fresh verification recovered the original ZIP from `fd3261102dfd75b5c72e565b5765de9fc2e2185f`, the retained ZIP and builder from `76f2361beed36d9629fabd8a5313cd0859802ad2`, rebuilt at pinned source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, and independently compared every entry to a rebuild at current post-merge main. Both rebuilt ZIP manifests agree with all payload entries. Both copies have disabled connection and form submission, disabled indexing and a null backend config. The retained original is the designated upload artifact. The independently generated comparison archive is separate. [Original ZIP][origin-archive] · [Retained ZIP][archive] · [Pinned builder][zip-builder]

```text
current_main=b77be3c225f3abd687abb73a84e48e574ee6f977
archive_bytes=1637959
archive_sha256=4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601
post_merge_comparison_sha256=750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60
original_retained_pinned=BYTE_IDENTICAL
archive_integrity=PASS ordered_regular_entries=18/18
manifest_payload_hashes=17/17 both isolated_controls=PASS
main_git_blob_matches=13/13
manifest_diff=source
matched=17 changed=1 missing=0 added=0
```

| Entry | Post-merge main rebuild |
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
| `source-manifest.json` | changed, only `source` from `c50b2eafa66a0de36b643efdb0c263828c6d60e1` to `b77be3c225f3abd687abb73a84e48e574ee6f977` |

Netlify identifies the isolated draft site as `champion-life-unified-outreach-acceptance`, ID `d0881861-fcf6-4b7a-99ce-57802983f986`. Its ready listing returned the three older `outreach-gate1` previews `6ad8c39b81aaa732917342d5`, `6ad6b1dfbccac2ea25475a8c` and `6ad6ad83fc1454524e287e5f`, with no matching retained ZIP draft or currently published deploy. The branch URL from site metadata includes `6b0dec71ed13e72381813251`. Both site-specific and unscoped deploy ID reads returned `INVALID_ARGUMENT` for that string. A site URL alone cannot establish a retained ZIP draft. The owner-session upload and ready receipt stay in David item (c). [Isolated project][isolated]

Netlify independently reports production `6b0c4de11dd24fb07cc5c9ef` as `current`, `ready`, `production`, branch `main`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The project read omits the current build control and the live deploy had `locked=null`, `skipped=null`. The production-build hold readback remains a project-owner capability and is restaged in David item (b). [Production deploy][production] · [Production project settings][production-config]

## Round 18 per-item verdict

The two hosted case tables above are part of this verdict. Each contains its own assessed item and finishing owner. The following rows grade the remaining handoff deliverables and distinct proof obligations. David-step-only entries are outside the engineer counts. All NOT PROVEN rows are either diagnosed-and-owned or a named record gap, with owning capability and closing evidence given on the row or in the cited handoff.

| Item | Verdict | Evidence or exact remainder |
| --- | --- | --- |
| R18-1 start main, integration, #178/#179/#181 and six Round 17 refs | PROVEN | Six finish SHAs match. #179 full live branch is `codex/r2-7-sowgo-hosted-20261129`; #181 targets main. GitHub data and findings are pinned. [R18-1][r18-1] |
| R18-1 exact preview and current production deployment | PROVEN | #181 deploy `6b0d6b934ca9d250a75ceb0c`, current Champion Life `6b0c4de11dd24fb07cc5c9ef`. [R18-1][r18-1] |
| R18-1 owner final and approval transcript | NOT PROVEN | `403 Forbidden; ... body=Domain forbidden`. Codex task owner supplies original final, exact approval event transcript and corresponding run metadata privately. [R18-1][r18-1] |
| R18-1 four published R17-2 routes and exact candidate CI | PROVEN | Four committed route outcomes plus `native-upgrade`, `isolation`, `integration` from inspected run logs. [R18-1][r18-1] |
| R18-1 published R17-3 path proofs and decision | PROVEN | Pinned original candidates, protected inventory, archived hosted receipts and decision recovered. [R18-1][r18-1] |
| R18-1 published R17-4 proof and assignment outcomes | PROVEN | Committed route, Parent, Self, volunteer, historic caveats and assignment evidence recovered verbatim. [R18-1][r18-1] |
| R18-1 published R17-5 grant states, packages and visibility | PROVEN | Published role readback, settings preparation and public visibility line recovered. [R18-1][r18-1] |
| R18-1 published R17-6 verdict, statements, archive and David list | PROVEN | `27 PROVEN`, `44 NOT PROVEN`, six David-only and all `43` prior gaps accounted for. The 65-to-71 total change is traced across handoffs. [R18-1][r18-1] |
| R18-2 runtime diagnosis and provider boundary | PROVEN | Current-revision restricted/enforced readback, empty custom host list, startup rule match and envoy CONNECT 403. The diagnosis names the missing historical controls and owning action. [R18-2][r18-2] |
| R18-2 historical approval-to-enforcement audit | NOT PROVEN | Prior events are outside current runtime view. Cloud Environment platform operator compares task request IDs, event application and proxy controller revision with the authorized task owner. Current environment remains restricted. [R18-2 diagnosis][diagnosis] |
| R18-2 PR #181 code description, exact base/head and merge simulation | PROVEN | `a5b87829` against `34b1bdce` gives clean merge tree `b6ede1f3`, identical to GitHub test merge and final tree. [R18-2][r18-2] |
| R18-2 exact merging tree candidate CI | PROVEN | Exact tree `native-upgrade`, `isolation` and `integration` success. Preview status success, with the remaining Netlify informational check neutral. [R18-2][r18-2] |
| R18-2 scoped hosted CI and reciprocal dashboard isolation | PROVEN | Job `142202455640`, immutable preview response `200`, signed-out gate, both reciprocal synthetic `42501` denials, and cross-city control. [Hosted Chromium][hosted-181] |
| R18-2 exact-head one-pass pack | PROVEN | Pinned refs checked, dependencies installed and local browser preflight passed, then the hosted runner performed the acceptance. [R18-2][r18-2] |
| R18-2 conditional #179 merge through #181 | PROVEN | PR merged with expected-head guard. `b77be3c225f3abd687abb73a84e48e574ee6f977` contains all four intended paths, with matching tree and `[skip netlify]`. [PR #181][pr181] · [Main commit][main] |
| R18-2 post-merge Kelsea and Minden authorized sessions | NOT PROVEN | Kelsea canonical grant and authorized session remain with Outreach access admin and authorized holder. Minden staff scoped receipt follows visitor receipt closure and belongs to the authorized holder and acceptance engineer. Robert is owned once in R18-5. [R18-2][r18-2] · [R18-5][r18-5] |
| R18-3 refreshed A and B candidate scopes | PROVEN | GitHub resolves A `a006d81b6843c9b9d677b463683350b768858fc1` and B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`, based on post-merge main. B tree matches #178 test merge. [R18-3][r18-3] |
| R18-3 Path A protected inventory clear | NOT PROVEN | `447/449` matched. Integration/CI owner reconciles the reviewed Bessemer and Huntsville English pins and legacy exact-page assertion through the base. [R18-3][r18-3] |
| R18-3 Path B protected inventory clear | NOT PROVEN | `447/449` matched. Integration/CI owner reconciles the reviewed Bessemer and Huntsville English pins through the base. [R18-3][r18-3] |
| R18-3 Path A green exact CI | NOT PROVEN | Jobs `142204883005`, `142204883020` fail `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`. Integration/CI owner fixes matched pins and reruns exact clean candidate. [Scoped CI][ci-178] · [R18-3][r18-3] |
| R18-3 Path B green exact CI | NOT PROVEN | Jobs `142204882552`, `142204883057` fail the same protected Bessemer file assertion. Integration/CI owner fixes reviewed pins through base and reruns. [Scoped CI][ci-178] · [R18-3][r18-3] |
| R18-3 Path A hosted proof and held-squash simulation | PROVEN | Archived exact page receipt and refreshed file identity checks. Simulated `[skip netlify]` squash passes, with provider control separately open. [R18-3][r18-3] |
| R18-3 Path B hosted proof, held-squash simulation and test scope | PROVEN | Archived exact page receipt, identical 511 files with A, checked-in test scope and passing marker simulation. [R18-3][r18-3] |
| R18-3 current production hold evidence for A and B | NOT PROVEN | Netlify owner reads effective continuous deployment control or exact applicable skip receipts via the four-step David item (b). The local marker simulation passes for each path. [R18-3][r18-3] |
| R18-3 Path A merge-readiness | NOT PROVEN | Integration/CI owner and Netlify owner close exact CI, pins, old assertion and hold. David supplies A if chosen. [R18-3][r18-3] |
| R18-3 Path B merge-readiness | NOT PROVEN | Integration/CI owner and Netlify owner close exact CI, pins and hold. David supplies B if chosen. [R18-3][r18-3] |
| R18-3 single PR #178 scope decision package and pre-merge status | PROVEN | A/B packages state parts and consequences, preserve unchosen heads, and keep #178 open at `94f0ec3` with no merge. [R18-3 decision][decision-178] |
| R18-4 public visitor and volunteer routes | PROVEN | Archived job `141611227629` and current matching deploys, plus current job `142203494343` `/register` 302 to actual intake 200. [R18-4][r18-4] |
| R18-4 hosted Minden intake, consent and assignment attachment | PROVEN | Production `registration_open`, both paths enabled, waiver `2402b492` v1, zero effective assignments and shapes. Hosted form identifies Living Word Minden. [R18-4][r18-4] |
| R18-4 live Parent visitor accepted and one-campaign storage | NOT PROVEN | Authorized signed-out browser with real challenge, or exact admitted route, then Minden acceptance engineer confirms only `d26b8337`, by December 18 CST. [R18-4][r18-4] |
| R18-4 live Self warning with preserved entry | PROVEN | `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`, exact fixture production row counts zero. [Current browser job][minden-self] |
| R18-4 original separate error and Parent retry | NOT PROVEN | Missing original error and retry outcome belong to David or the original Minden session record. Fresh Self proof stands. Historical registration-closed cause remains a named record gap; reproduce only if observed with current origin/config status and served versions. [R18-4][r18-4] |
| R18-4 live volunteer submission, delivery and campaign isolation | NOT PROVEN | Authorized signed-out human browser with real challenge, project-controlled inbox from email operator, then Minden acceptance engineer proves one-campaign storage and receipt by December 18 CST. [R18-4][r18-4] |
| R18-4 one-pass Minden pack and December 19 readiness statement | PROVEN | Per-path owners, dry boundary results and December 18 CST completion target recorded for December 19. [R18-4][r18-4] |
| R18-5 Outreach staff recipient verification | NOT PROVEN | No current display-name match. Outreach access administrator recovers canonical private subject, approved scope and evidence; authorized holder provides recipient session. [R18-5][r18-5] |
| R18-5 Huntsville lead effective grant and recipient | NOT PROVEN | One verified Auth match and prior sign-in, zero effective grant/assignment/audit. Authorized SowGo operator records reviewed Huntsville-only grant and authorized holder supplies recipient evidence. R18-5 owns the single track. [R18-5][r18-5] |
| R18-5 existing Outreach manager recipient verification | NOT PROVEN | Confirmed Auth and installed scopes span two organizations, with missing approved scope and recipient proof. Access admin reconciles private approval and audit before authorized holder verification. [R18-5][r18-5] |
| R18-5 pending Outreach manager verified grant and recipient | NOT PROVEN | Exact login returned zero. Production Auth admin resolves no-contact identity provisioning, then `staff.manage` operator records scope and authorized holder verifies. [R18-5][r18-5] |
| R18-5 Bessemer grant shape and David input package | PROVEN | Shape grounded in two read-back Huntsville coordinator records and local synthetic fixture. [R18-5][r18-5] |
| R18-5 Minden host grant package and attachment | PROVEN | Two role shapes, permitted controls and event-expiry from source, zero assignment readback and current verified event end. [R18-5][r18-5] |
| R18-5 Bessemer mapping and Minden operator replay adoption | NOT PROVEN | Canonical Bessemer count `0`, source bridge `false`. Outreach engineering owns reviewed mapping and adoption of the locally checked Minden replay correction. [R18-5][r18-5] |
| R18-5 repo visibility | PROVEN | “GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.” Exact prior line and current metadata read. [R18-5][r18-5] |
| R18-6 Partner record and local readiness | PROVEN | Pinned R17 statement quoted, current Chromium/PGlite/JSDOM `17` passed, `0` failed, `0` skipped. [Cases and reports][partner-cases] |
| R18-6 eligible Partner app/backend/fixture binding | NOT PROVEN | Partner preview owner supplies accepted immutable route and Supabase organization owner supplies backend mapping, migration `20261129160458` and authorized fixture. [Binding diagnosis][partner-record] |
| R18-6 Partner current final statement and one-pass pack | PROVEN | Per-case hosted verdicts and finishing evidence are recorded above, with the dry binding boundary. [Partner source][partner-cases] |
| R18-6 Roddy totals-only correction and canonical readiness | PROVEN | Reproduced formatting and scope defect on `b77be3c`; branch correction `5a5ce77` passes both canonical $205 cases and 129 database/security plus 292 DOM/accessibility checks. [Correction][round18-roddy-fix] |
| R18-6 eligible Roddy app/backend/fixture binding | NOT PROVEN | Known Netlify deploy `6ad1c90586423e355100bf83` is a different build and fixture. Platform preview owner supplies corrected artifact and isolated configuration, then fixture owner supplies approved Auth and period. [Historical deploy][roddy-deploy] |
| R18-6 Roddy current final statement and one-pass pack | PROVEN | All five hosted scope and five denial receipts are individually graded and owned above, with the dry binding boundary. [Prior closeout][r17-roddy] |
| R18-6 post-merge archive file inventory and full hash | PROVEN | 18 entries, 17 matched and source-only manifest changed. Full 64-character retained hash and rebuild evidence above. [Retained ZIP][archive] |
| R18-6 isolated project and six-step draft package | PROVEN | `d0881861-fcf6-4b7a-99ce-57802983f986` verified, with retained hash and complete prescribed procedure below. Actual upload is David-only. [Isolated project][isolated] |
| R18-6 production deployment and four-step hold package | PROVEN | Current deploy `6b0c4de11dd24fb07cc5c9ef`, setting omitted, owner read procedure below. [Production deploy][production] |
| R18-6 prior 44 gaps, per-item verdict and complete David list | PROVEN | 44 individually reconciled below. Current scope list separates closed (f) from five carried David steps. [Original verdict][r17-6] |
| R18-6 exact final main green checks | NOT PROVEN | GitHub exact main checks `0`, combined `pending` with `0`, Actions `0`. GitHub/CI owner supplies exact new receipt. Separate historical ten-check claim for `34b1bdce` requires the exact-SHA original run record. [Final main checks][main-checks] · [R18-1][r18-1] |
| David (a) | DAVID-STEP-ONLY | PR #178 scope A or B. [Decision package][decision-178] |
| David (b) | DAVID-STEP-ONLY | Authenticated current production-build hold readback. [Settings][production-config] |
| David (c) | DAVID-STEP-ONLY | Authenticated isolated draft upload and its receipt. [Isolated site][isolated] |
| David (d) | DAVID-STEP-ONLY | Pastor Chris Bessemer login/Auth email. [R18-5][r18-5] |
| David (e) | DAVID-STEP-ONLY | Waller account email and Minden host scope choice. [R18-5][r18-5] |

David (f) is CLOSED for #181 with the verified hosted GitHub Actions receipt and has no remaining David action. Historical environment approval-to-enforcement audit remains with the platform operator in its separately named verdict. [R18-2][r18-2] · [Hosted job][hosted-181]

## All 44 Round 17 open items

The published Round 17 count was 27 PROVEN and 44 NOT PROVEN, plus six separate David steps. Each original NOT PROVEN item appears exactly once below in published order. Four close on new receipts, 36 carry with an owner and four remain named record gaps. The primary R18 item states and engineering counts above include separately defined fresh proofs. [Original Round 17 verdict][r17-6] · [R18-1 reconciliation][r18-1]

| # | Exact Round 17 item | Round 18 disposition |
| --- | --- | --- |
| 1 | PP08 private storage | Carried with owner. Preview operator and acceptance engineer capture private storage and authorized media receipts. [Partner statement](#partner-platform-pp08pp18) |
| 2 | PP09 own designated area | Carried with owner. Acceptance engineer proves each tagged tenant opens only its own members and partners areas. [Partner statement](#partner-platform-pp08pp18) |
| 3 | PP10 required tag | Carried with owner. Acceptance engineer records both local-tag positive controls and untagged denials. [Partner statement](#partner-platform-pp08pp18) |
| 4 | PP11 reciprocal isolation | Carried with owner. Acceptance engineer records same-name tag identifiers and A-to-A/B-to-B allow with both reciprocal denials. [Partner statement](#partner-platform-pp08pp18) |
| 5 | PP12 staff versus participant | Carried with owner. Acceptance engineer records staff draft permission, participant denial and tagged control. [Partner statement](#partner-platform-pp08pp18) |
| 6 | PP13 scoped content | Carried with owner. Preview operator and acceptance engineer capture digest matches and untagged and foreign-tenant denials. [Partner statement](#partner-platform-pp08pp18) |
| 7 | PP14 tag removal | Carried with owner. Fixture owner restores the synthetic tag and acceptance engineer records same-session loss and recovery. [Partner statement](#partner-platform-pp08pp18) |
| 8 | PP15 linked identity revocation | Carried with owner. Fixture owner restores the disposable identity link and acceptance engineer records same-session loss and recovery. [Partner statement](#partner-platform-pp08pp18) |
| 9 | PP16 publishing | Carried with owner. Fixture owner and acceptance engineer record scoped draft, publication and restoration receipts. [Partner statement](#partner-platform-pp08pp18) |
| 10 | PP17 event registration | Carried with owner. Acceptance engineer and preview operator record two requests, one relationship and unchanged Auth count. [Partner statement](#partner-platform-pp08pp18) |
| 11 | PP18 configured areas and workflows | Carried with owner. Acceptance engineer and preview operator record designated areas and disabled workflows with unchanged counts. [Partner statement](#partner-platform-pp08pp18) |
| 12 | Leadership dashboard rendering | Carried with owner. Platform preview owner and acceptance engineer supply a corrected build and scoped render. [Roddy statement](#roddy-leadership-dashboard) |
| 13 | Giving by fund | Carried with owner. Fixture owner and acceptance engineer supply canonical period and four fund rows. [Roddy statement](#roddy-leadership-dashboard) |
| 14 | Period comparisons | Carried with owner. Fixture owner and acceptance engineer provide comparison baseline, current value and percentage. [Roddy statement](#roddy-leadership-dashboard) |
| 15 | Fund totals | Carried with owner. Acceptance engineer verifies all four fund rows and 20,500 cents aggregate. [Roddy statement](#roddy-leadership-dashboard) |
| 16 | Summary export | Carried with owner. Acceptance engineer verifies the aggregate export on a corrected hosted build. The branch source defect is fixed. [Roddy statement](#roddy-leadership-dashboard) |
| 17 | Donor detail | Carried with owner. Acceptance engineer records hosted donor detail `42501` without row contents. [Roddy statement](#roddy-leadership-dashboard) |
| 18 | Refund detail | Carried with owner. Acceptance engineer records hosted refund detail `42501`. [Roddy statement](#roddy-leadership-dashboard) |
| 19 | Refund mutation | Carried with owner. Acceptance engineer records hosted refund mutation `42501` in the disposable fixture. [Roddy statement](#roddy-leadership-dashboard) |
| 20 | Merchant configuration | Carried with owner. Acceptance engineer records hosted merchant configuration `42501`. [Roddy statement](#roddy-leadership-dashboard) |
| 21 | Staff administration | Carried with owner. Acceptance engineer records hosted staff administration `42501` in the disposable fixture. [Roddy statement](#roddy-leadership-dashboard) |
| 22 | R17-1 owner task and original approval card | Record gap. Original task final and approval transcript return `403 Domain forbidden`; Codex task owner supplies them privately. [R18-1][r18-1] |
| 23 | R17-2 in-task approved destinations, including exact preview retest | Carried with owner. Managed runtime still advertises empty custom hosts and envoy CONNECT 403. Cloud Environment platform operator owns historical audit and any admitted exact-host configuration. PR #181 used the independent CI route. [Diagnosis][diagnosis] |
| 24 | R17-2 hosted CI alternative and same-build alternate host | Closed. GitHub Actions job `142202455640` reached exact preview `200` and ran the hosted pack. Alternate approved history did not match the build. [Hosted job][hosted-181] |
| 25 | R17-2 hosted dashboard and reciprocal city isolation | Closed. Same hosted job proves signed-out gate and both reciprocal synthetic `42501` outcomes with rendering assertions. [Hosted job][hosted-181] |
| 26 | R17-2 conditional #179 completion | Closed. GitHub #181 merged at `b77be3c225f3abd687abb73a84e48e574ee6f977` with matching tree and protected production deploy. [GitHub merge][pr181] |
| 27 | R17-2 post-merge scoped sessions | Carried with owner. R18-5 owns the Huntsville lead grant and the corresponding authorized session. Outreach access administrator and authorized holder own the Outreach staff grant and receipt. Minden acceptance engineer and authorized staff holder own the scoped receipt after the visitor proofs. [R18-2][r18-2] · [R18-5][r18-5] |
| 28 | R17-3 Path A protected inventory clear | Carried with owner. Repo integration owner resolves 2 of 449 flags and legacy Bessemer assertion without widening A. [R18-3][r18-3] |
| 29 | R17-3 Path B protected inventory clear | Carried with owner. Repo integration owner resolves 2 of 449 flags without widening B. [R18-3][r18-3] |
| 30 | R17-3 Path A candidate CI | Carried with owner. A jobs `142204883005` and `142204883020` diagnose stale Bessemer protection. Repo/CI owner reconciles pins and repeats exact A checks after correction. [Scoped CI][ci-178] |
| 31 | R17-3 Path B candidate CI | Carried with owner. B jobs `142204882552` and `142204883057` diagnose the same protection discrepancy. Repo/CI owner reconciles pins and repeats exact B checks after correction. [Scoped CI][ci-178] |
| 32 | R17-3 Path A merge-readiness | Carried with owner. Repo/CI resolves A technical gates, Netlify project owner supplies current hold, David supplies choice if A selected. [A/B decision][decision-178] |
| 33 | R17-3 Path B merge-readiness | Carried with owner. Repo/CI resolves B technical gates, Netlify project owner supplies current hold, David supplies choice if B selected. [A/B decision][decision-178] |
| 34 | R17-4 live Parent attendee receipt and campaign isolation | Carried with owner. Network-policy or authorized human browser operator supplies normal signed-out challenge path. Minden acceptance engineer records accepted synthetic receipt and campaign-only storage by December 18 CST. [R18-4][r18-4] |
| 35 | R17-4 live Self guidance and preserved entry | Closed. Current exact hosted Self check warns, focuses Signer Relationship, retains the form and makes zero registration submit attempts, with production count zero. Original error and retry remain separate record gaps. [Browser job][minden-self] · [R18-4][r18-4] |
| 36 | R17-4 live volunteer receipt and campaign isolation | Carried with owner. Authorized browser operator and project email operator supply normal challenge/browser route and controlled inbox. Minden acceptance engineer records accepted receipt and matching one-campaign write by December 18 CST. [R18-4][r18-4] |
| 37 | R17-5 Outreach staff recipient verification | Carried with owner. Outreach access administrator resolves canonical subject and approved role, then authorized holder supplies scoped receipt. [R18-5][r18-5] |
| 38 | R17-5 Huntsville city lead grant and recipient verification | Carried with owner. SowGo authorized operator records audited Huntsville-only access and the authorized holder supplies rendering. R18-5 owns the single Robert proof. [R18-5][r18-5] |
| 39 | R17-5 existing Outreach manager recipient verification | Carried with owner. Outreach access admin reconciles existing cross-organization role and audit with private approval, then holder supplies intended scope. [R18-5][r18-5] |
| 40 | R17-5 pending Outreach manager grant and recipient verification | Carried with owner. Production Auth administrator verifies or privately provisions identity. Authenticated `staff.manage` operator records accepted grant and holder supplies own session. [R18-5][r18-5] |
| 41 | R17-5 Bessemer campaign bridge and Minden reviewed replay adoption | Carried with owner. Outreach engineering fills reviewed Bessemer canonical campaign/source mapping and adopts checked Minden operator replay correction. [R18-5][r18-5] |
| 42 | R17-6 eligible Partner app, isolated backend and fixture | Record gap. Partner preview owner supplies accepted commit-bound artifact and route. Supabase organization owner supplies isolated ref, applied migration and authorized fixture. [Partner diagnosis][partner-record] |
| 43 | R17-6 corrected Roddy deploy, isolated backend and fixture | Record gap. Platform preview owner supplies ready corrected isolated artifact and backend pin. Fixture owner supplies scoped canonical Auth and comparison period. [Branch correction][round18-roddy-fix] |
| 44 | R17-6 exact-main current green totals | Record gap. GitHub/CI owner supplies historical 10-check receipt for `34b1bdce` and separate exact-current checks for `b77be3c`. Current reads return no checks. [R18-1][r18-1] · [Final main checks][main-checks] |

Three record gaps from Round 16's reconciliation rows 22 through 24 also remain visible. The Round 15 sweep owner supplies the original six finish SHAs or contemporaneous source sweep. The Round 15 task owner supplies its owner final and original permission card. The GitHub CI and prior task owners supply the original exact main ten-check, R15-3 ten-check and R15-4 three-job receipts. R18-1 records the available public alternatives and discrepancies for each. [Earlier record chain][r18-1]

## Complete David list

### (a) PR #178 scope

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update already on the PR?

**Path A.** Squash the Bessemer and Huntsville English and Spanish pages to record the registration relationship, keep account access separate and retain the resource links. The archived hosted proof and planned squash marker simulation stand. The two base pins, legacy Bessemer assertion, green exact-candidate CI and authenticated hold readback remain open. The held squash records the source changes for the normal release path. Choosing A keeps the refreshed Path B commit and historical Path B ref available for review.

**Path B.** Squash the same three pages and the safety-test update. Future CI allows the exact reviewed Bessemer registration edits and checks the rest of the page against the expected full source. Both paths build the same 511 public files. The archived hosted proof and planned squash marker simulation stand. The two base pins, green exact-candidate CI and authenticated hold readback remain open. Choosing B keeps the refreshed Path A commit and historical Path A ref available for review.

The November 29 05:39 CST merge authorization and 09:23 CST production-build hold authorization stand. David's reply is the remaining scope decision. The approved held squash can execute on that choice once the named technical gates clear, using the existing authorization.

Reply **A** for the three pages or **B** for the three pages and the test. [R18-3 decision][decision-178]

### (b) Production-build hold readback

1. In authenticated `championlifechurch`, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, filter Deploys to Production and record current deployment ID, exact source commit and live status. Current connector shows `6b0c4de11dd24fb07cc5c9ef`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. [Production deploys][production-deploys]
2. Open **Project configuration → Developer settings → Continuous deployment**. Record the production branch, Deploy Previews setting and current production-only build control in Build settings and Branches and deploy contexts. Record any missing field. [Production project settings][production-config]
3. If the control is unavailable, filter Deploys to Production and Unsuccessful. Inspect exact main candidates `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. Record a matching deployment URL, site context, full SHA and the exact skipped-for-`[skip netlify]` reason, or the absence of applicable entries. [Round 17 held readback][r17-6]
4. Return the settings or matching skip receipts with the live deployment line and whether the list shows a new production build. Report unreadable fields. [Production deploys][production-deploys]

### (c) Isolated Netlify draft upload

1. In David's authenticated session, download the retained ZIP with GitHub **Download raw file**. With Node.js 22.13.0 or later, use `npx --yes netlify-cli@27.20.1 status` and that CLI's `login` if needed. [Retained ZIP][archive]
2. Verify the isolated site `champion-life-unified-outreach-acceptance`, site `d0881861-fcf6-4b7a-99ce-57802983f986`. [Isolated project][isolated]
3. From the download directory verify the full hash and unpack into a fresh directory.

   ```sh
   printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
     'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
   draft_dir="$(mktemp -d)" &&
   unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
   cd "$draft_dir"
   ```

4. From the unpacked directory upload explicitly as a draft with the inspected CLI flags.

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message "Round 18 registration acceptance b77be3c 4abee81f"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url` and `logs`. Confirm Ready and draft in Deploys and open the unique URL. If a receipt is missing, read the exact deploy error before retrying. [Isolated deploy list][isolated]
6. Verify `/bessemer/`, `/huntsville/` and `/huntsville/es/` at desktop and mobile widths, both Huntsville language links, `X-Robots-Tag: noindex, nofollow` and CSP `connect-src 'none'`. If running the optional synthetic submission, confirm localized failure with zero Auth or registration requests. Record complete route evidence and the draft ID and retain draft status. [Prior upload package][r17-6]

### (d) Bessemer city lead

David input needed: the login/Auth email for Pastor Chris (Bessemer).

Use the authorized private channel. Outreach engineering separately owns the reviewed campaign/source mapping before the prepared `outreach_coordinator` grant can execute. [R18-5][r18-5]

### (e) Minden host

David input needed: the Waller account email for Living Word Minden.

Use the authorized private channel and choose one scope.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster access, registration corrections and event check-in through `view`, `registration.view`, `registration.manage` and `checkin.manage`.

Both apply to campaign `d26b8337` only and expire Saturday, December 19, 2026 at 2 p.m. CST. Both omit export. Current active assignments are zero and the authorized operator path remains staged pending the email, scope and reviewed replay adoption. [R18-5][r18-5] · [R18-4][r18-4]

The live giving switch stays outside the David list and GiveHub stays live. The supplied record says David sent Will the written request November 30 from a mailbox DT cannot read and spoke with Will the same day. Will confirmed the labeling and separate accounts for the four MIDs, said NMI cannot currently split a transaction across MIDs and is consulting solutions engineering. Written confirmation of tokenizing once and making one transaction per fund remains outstanding, followed in order by David's secure key entry, a genuine sandbox run and reconciliation with DT confirming any eventual cutover. [R18-1 standing record][r18-1] · [Disabled config on main][nmi-disabled]

## Decided items and closed former David item

The supplied decisions stand for the November 29 05:39 CST full-authority grant, 20:44 conditional code merges, 09:23 production-build hold, 08:52 Minden release and corrective authority, Huntsville attendee-terms replication default and November 29 16:20 manager login inputs. PR #180 merged into `34b1bdce` in Round 12. PR #179 content merged into `b77be3c` through PR #181 in Round 18 after the green candidate and hosted gates. PR #178 remains open with its scope and technical dependencies above. [PR #180][pr180] · [PR #181][pr181] · [R18-3][r18-3]

**Former item (f) CLOSED for #181.** The recorded enforced empty custom host list and managed CONNECT 403 explain the current managed boundary. The approved GitHub-hosted run gave an origin `200`, passed the scoped Chromium checks and enabled the conditional merge. The Cloud Environment platform operator owns the historical request/apply audit under R18-2's numbered procedure and verified exact-host configuration where an independent line needs the managed runner. [R18-2 diagnosis and owner steps][diagnosis] · [Hosted CI receipt][hosted-181]

## Final readback

Main resolves to `b77be3c225f3abd687abb73a84e48e574ee6f977`. The GitHub squash commit matches the green candidate tree `b6ede1f32267325ca754826b81101f9da486bacb` and contains the four expected #179 paths. Exact final SHA GitHub checks return `check_runs=[]`, `total_count=0`, combined status `pending` with `statuses=[]`, and Actions `workflow_runs=[]`. The exact-tree pre-merge jobs and isolated hosted job are separate passing receipts. Main's payment config remains `window.CHAMPION_NMI_GIVING=null;`. Champion Life Netlify production remains current and ready at `6b0c4de11dd24fb07cc5c9ef` (source `c50b2eaf`), and SowGo production at `6b0c4e1365298161d49aa47d` (source `e778cf0`). [Final main][main] · [Main checks][main-checks] · [R18-2][r18-2] · [Champion Life production][production] · [SowGo production][sowgo-production]

Round 18 closed with **32 PROVEN, 42 NOT PROVEN and 5 DAVID-STEP-ONLY**. The round completed the hosted #181 gate and exact-tree merge, proved Minden's hosted Self signer behavior, verified the archive and named access packages, and restored Roddy's totals-only export on its branch. The hosted Parent, volunteer and scoped staff sessions, #178's technical merge prerequisites, Partner and Roddy hosted bindings and individual receipts, approval audit and exact-main check receipt retain their named owners. All 44 prior gaps are reconciled. [Handoff records][r18-1] · [Merge evidence][r18-2] · [Scope paths][r18-3] · [Minden][r18-4] · [Named access][r18-5]

[r18-1]: https://github.com/eaglevisiondigital/championlife/blob/8d8ad64c437ea9abae82fd1543d998e66d1cc820/docs/acceptance/round-18/r18-1-round17-establishment.md
[r18-2]: https://github.com/eaglevisiondigital/championlife/blob/2bcedec50ca3a8f1c17d0efeaa91d92484c6af5d/docs/acceptance/round-18/r18-2-pr179-completion.md
[r18-3]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md
[decision-178]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#davids-scope-decision
[r18-4]: https://github.com/eaglevisiondigital/championlife/blob/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5/docs/acceptance/round-18/r18-4-minden-closeout.md
[r18-5]: https://github.com/eaglevisiondigital/championlife/blob/72976136439568adac9bd8a61fd4a5d4f87f5ae5/docs/acceptance/round-18/r18-5-named-access.md
[r17-6]: https://github.com/eaglevisiondigital/championlife/blob/6a524780464d7bc2bdb50fbc12fbf0909e70c9cf/docs/acceptance/round-17/r17-6-closeout-consolidation.md
[r17-partner]: https://github.com/eaglevisiondigital/championlife/blob/6a524780464d7bc2bdb50fbc12fbf0909e70c9cf/docs/acceptance/round-17/r17-6-closeout-consolidation.md#partner-platform-pp08pp18
[r17-roddy]: https://github.com/eaglevisiondigital/championlife/blob/6a524780464d7bc2bdb50fbc12fbf0909e70c9cf/docs/acceptance/round-17/r17-6-closeout-consolidation.md#roddy-leadership-dashboard
[diagnosis]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[hosted-181]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[ci-178]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[minden-self]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343
[partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[partner-record]: https://github.com/eaglevisiondigital/championlife/blob/d518db35932fc90190b4b9932b43c6716675babd/tools/partner-platform-preview/acceptance/R14-HOSTED-ACCEPTANCE.md
[partner-tests]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/backend-tests/partner-platform-preview.test.mjs
[targets]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/config/platform/acceptance-targets.json
[roddy-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83
[roddy-fix]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md
[round18-roddy-fix]: https://github.com/eaglevisiondigital/championlife/commit/5a5ce77aff2c7302c44559ff85d761579a549682
[origin-archive]: https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip
[archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[zip-builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[production-deploys]: https://app.netlify.com/projects/championlifechurch/deploys
[production-config]: https://app.netlify.com/projects/championlifechurch/configuration/deploys
[sowgo-production]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[pr180]: https://github.com/eaglevisiondigital/championlife/pull/180
[pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[main-checks]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/b77be3c225f3abd687abb73a84e48e574ee6f977/check-runs
[nmi-disabled]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/assets/js/nmi-giving-config.js
