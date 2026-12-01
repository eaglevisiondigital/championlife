# Round 24 hosted acceptance and one-pass replay

**BRANCH STILL EMPTY.** The active Champion Life environment reported `allowed_hosts=[]` under the enforced restricted policy. Managed HTTPS requests stopped at proxy CONNECT 403 with HTTP 000 from the origin. This agrees with Round 23. The staged pack preserves all 37 prior hosted and binding obligations. Independent deployment, fixture, access, and destination prerequisites remain open, and zero hosted acceptance cases ran this round.

## Prior decision and fresh read

The [Round 23 handoff][r23-2] concluded:

> **BRANCH STILL EMPTY.** The active Champion Life runtime returned an empty enforced custom allowlist. Fresh managed HTTPS requests failed at proxy CONNECT with 403 and no origin HTTP response. This matches the Round 22 determination. The exact-main source-bound preview is a separate open input. The hosted cases below are staged to the limits of the recorded inputs, with each stopping point and owner named.

Its final evidence was `observations_current=true`, `observed_phase="running"`, `observed_spec_revision="1"` and `{"mode":"restricted","state":"enforced","allowed_hosts":[],"presets":["package_managers"]}`. The final replay probe returned CONNECT 403 and HTTP 000, curl exit 56. The ordered pack and its 37 inherited rows are committed at `5f699896136b19776db7f9f9b68bbad2a057404f`. Round 23's locally verified `94 Phase C DOM checks passed` covered attendee and signer behavior, retry, and scoped staff workspace controls. Round 18 originally closed the network cause as diagnosed-and-owned by the configuration owner for effective enforcement and the provider operator for the historical audit. [Round 23 pack][r23-2] · [Round 18 diagnosis][r18]

At run start, the environment status returned `observations_current=true`, `observed_phase="running"`, `observed_spec_revision="1"` and identical source configuration and latest published version IDs. It returned:

```json
{"mode":"restricted","state":"enforced","allowed_hosts":[],"presets":["package_managers"]}
```

A managed GET pass at 10:36:16 p.m. CST, November 30, tested proxy enforcement on the actual route. The policy read reports configured memberships. The GET required the proxy to relay HTTPS traffic and received no upstream response.

| Host | Custom / effective | Tested route |
| --- | --- | --- |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | absent / absent | `/` |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` | absent / absent | `/bessemer/`, `/huntsville/`, `/huntsville/es/` |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | absent / absent | `/staff-outreach-registration.html` and `/outreach-login.html?next=%2Fstaff-outreach-registration.html` |
| `sowgo.org` | absent / absent | `/register`, `/go` and `/minden/` |
| `championlifefwb.com` | absent / absent | `/outreach-register.html?campaign=minden-2026` and `/minden-serve` |
| `exdocjbmylgxssanymjk.supabase.co` | absent / absent | `/auth/v1/health` |
| `challenges.cloudflare.com` | absent / absent | `/` |

Every listed GET returned `curl: (56) CONNECT tunnel failed, response 403`, `http_connect=403 http_code=000` and `curl_exit=56`. The shorter PR #178 spelling in the attachment, `6b0c22ecd8ca064a7ef8ff5`, separately returned `INVALID_ARGUMENT` from Netlify and CONNECT 403 when probed. Netlify returned `ready`, `deploy-preview`, PR `178`, source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and the full spelling above. `cdn.jsdelivr.net` is effectively present through the package-manager preset. [Netlify PR #178][preview178]

## Exact source and historical hosted proof

GitHub returned main `b77be3c225f3abd687abb73a84e48e574ee6f977`, tree `b6ede1f32267325ca754826b81101f9da486bacb`. The current Champion Life production deploy `6b0c4de11dd24fb07cc5c9ef` is `ready` with source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The ready PR #181 immutable control `6b0d6b934ca9d250a75ceb0c` serves source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Site `d0881861-fcf6-4b7a-99ce-57802983f986` reports no published deploy ID. Its previously reviewed ready draft `6ad8c39b81aaa732917342d5` has `commit_ref=null` and `published_at=null`. The current project branch display `6b0e4eec4cfeacd87bebf804` returned `INVALID_ARGUMENT` on direct deploy lookup. The exact-main deployment binding is open with the preview owner. [GitHub main][main] · [Production][production] · [PR #181 provider][preview181] · [Isolated site][isolated]

Archived GitHub Actions job `142202455640` was retrieved fresh. It verifies the pre-squash PR #181 frontend with synthetic browser-supplied Auth and RPC, including these outputs:

```text
GET https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html HTTP 200 curl_exit=0
PASS hosted anonymous gate HTTP 200 and Sign In to Continue; no campaign list or totals
PASS hosted fixture renders Huntsville Outreach / City Hangout {"households":8,"adults":11,"minors":4,"attendees":15}
PASS hosted fixture direct link denied Huntsville-only staff Minden, Louisiana — December 19, 2026 42501
PASS hosted fixture renders Minden, Louisiana — December 19, 2026 {"households":2,"adults":2,"minors":1,"attendees":3}
PASS hosted fixture direct link denied Minden-only staff Huntsville Outreach / City Hangout 42501
PASS hosted fixture campaign picker cross-city staff ["Huntsville Outreach / City Hangout","Minden, Louisiana — December 19, 2026"]
```

The live exact-main rendering, reciprocal isolation, and real-session receipts still require the sources and sessions below. [Archived hosted job][hosted181]

## Replay prerequisites

Round 23's open replay-readiness row `R23-2.12` requires exact owner-supplied deployments and backend routes, approved fixture and user scopes, and effective destination access. The following are the per-owner current states. Store session material and any identifying receipts in the approved private record. Record public receipts with scoped roles, aggregate counts, result codes and opaque private evidence IDs. Stop each affected step at its named open input and proceed to the next independent position.

| Input | Owner | State and clearing action |
| --- | --- | --- |
| Runner, dependencies, harness source and input inventory | R24-2 acceptance engineer | Satisfied locally. Exact-main dashboard script blob `058e7a8a44a2f5b3e4d2f9414eb9c10aeabc44a2`, both browser harnesses syntax-checked, Playwright `1.62.1` and Chromium `156.0.8078.79` booted at `about:blank`. |
| Four corrected application hosts | David, Cloud Environment configuration owner | Open. Publish the four entries below and have R24-2 read enforced memberships and upstream HTTP. |
| Additional exact callback, challenge, app and backend hosts | Cloud Environment configuration owner with the applicable deployment/fixture owners | Open. Minden needs the three extra hosts in the probe table, which all returned CONNECT 403. Exact-main, Partner and Roddy need input-specific allowlist checks after owners supply bindings. |
| Current-main immutable deploy and approved Auth/backend callback | Champion Life preview owner | Open. Supply ready isolated immutable deploy ID, exact full main SHA and approved backend/callback origins. None of the reviewed provider targets serves this exact main. |
| PR #178 immutable form source and fixture harness | R24-3 acceptance engineer | Satisfied for the archived three-form scope after byte matching. Fresh replay remains behind CONNECT 403. Candidate corrections must repeat the three-form blob comparison before taking archival credit. |
| Minden campaign, active waiver and approved challenge | Minden outreach operator | Historical and local inputs identified. Before submission confirm tenant `d8c16880-d116-40d2-b851-522a0e510726`, campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` and waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` through source-bound public routes and current readback. Complete each genuine challenge through the ordinary form. |
| Minden approved volunteer inbox and restricted readback | Minden project mail and database operators | Open. Provide approved project-controlled `VOLUNTEER_TEST_MAILBOX` and exact-reference query A/C access through the private route. |
| Four recipient scopes and ordinary holder sessions | Production Auth/access administrators, SowGo scope operator and holders | Open by account. Use the role-specific clearing inputs in position 5 and keep authorization and receipt IDs private. |
| Bessemer and Minden role inputs | David, Outreach engineering and authorized scope operator | Open. David supplies city lead Auth identifier and Minden email/scope separately. Outreach engineering confirms canonical Bessemer city/campaign mapping and Minden replay adoption. Authorized operator links reviewed roles and audit to the verified subject. |
| Partner eligible app/backend and migration | Partner preview owner and Supabase organization owner | Open. Provide approval, isolated immutable exact source `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, app and Auth/backend origins, and receipt for migration `20261129160458`. |
| Partner synthetic controls | Partner fixture owner | Open. Supply tenant A/B IDs and slugs, own areas, tag/role fixtures, approved reversible states and media fixture identifiers/digests in the private route. |
| Roddy eligible app/backend and isolated reporting fixture | Champion Life preview owner and finance fixture owner | Open. Provide ready corrected-source deploy `5a5ce77aff2c7302c44559ff85d761579a549682`, report asset `69ff4f049ba04140ae0e36fe2218871d8292ef80`, approved isolated backend, reports-only synthetic session and current/prior canonical fixture ledger details. |

**Replay readiness verdict.** The catalog of all 37 known obligations is staged. Full execution immediately after the four-host Publish remains **NOT PROVEN**. Each additional owner input is independently tracked above. [Round 23 replay-readiness row][r23-6]

## Ordered one-pass execution

### 1. Read policy, verify the runner and verify transport

Use the exact main checkout specified above with locked `tools/backend-tests` dependencies and Chromium. Run `node --check` for `sowgo-hosted-dashboard.browser.mjs` and `sowgo-public-routes.browser.mjs`. Fresh local registration DOM output ended `94 Phase C DOM checks passed`, exit 0. Fresh routing output was `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks`. The SowGo policy check returned `PASS exact partner-only SowGo policy, retained configuration, CORS negatives and bounded shared gateway`. Both exited 0.

For the shared transport control run the following and record elapsed time, proxy code, upstream code, exit and verified hostname. Repeat against each approved position's application/backend, plus callback/challenge destinations when used.

```sh
url='https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html'
curl --disable --silent --show-error --max-time 12 --output /dev/null \
  --write-out 'http_connect=%{http_connect} http_code=%{http_code}\n' "$url"
```

The local dry run stopped at CONNECT 403 / HTTP 000, exit 56. A successfully connected upstream is required before collecting any hosted case output. Preserve approved fixture baselines before executing write-capable actions. [Pinned dashboard harness][harness]

### 2. Post-merge main dashboard

Bind the approved exact-main deploy and callback from the prerequisite table. GET `/staff-outreach-registration.html` and require origin HTTP 200. Use a temporary sibling copy of the pinned dashboard harness in `tools/backend-tests` with only its `hostedOrigin` literal set to the proven immutable origin. Save the one-line adjustment in the private receipt and run `CHROME_EXECUTABLE=/usr/bin/chromium node <temporary-harness>`. The fixture replaces the browser auth adapter for rendering checks and supplies synthetic RPC responses.

| Ordered case | Fixture and expected hosted evidence |
| --- | --- |
| Anonymous gate, `R23-2.04` | Fresh signed-out Chromium. Source-bound HTTP 200, “Sign In to Continue”, zero picker and totals. |
| Huntsville positive, Minden denied, `R23-2.05` | Synthetic `031beee0-42a4-4000-8000-000000000001`, only Huntsville in picker, totals 8/11/4/15, separate check-in, Minden direct route `42501` with zero campaign heading or totals. |
| Minden positive, Huntsville denied, `R23-2.05` | Synthetic `031beee0-42a4-4000-8000-000000000002`, only Minden in picker, totals 2/2/1/3, separate check-in, Huntsville direct route `42501` with zero campaign heading or totals. |
| Cross-city positive, `R23-2.05` | Both fixture IDs in picker, each exact total and separate check-in. |

Dry-run boundary: no source-bound exact-main deployment returned from the provider reads. The approved PR #181 transport control separately stopped at CONNECT 403 before Chromium. The `R23-2.06` and `R23-2.07` holder receipts run once in position 5.

### 3. PR #178 scoped frontend replay

Use verified immutable PR #178 deploy `6b0c22ecd8ca064a7ef8eff5` with source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. Archived candidates A `a006d81b6843c9b9d677b463683350b768858fc1` and B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` match that deploy's three form blobs. Before using the standing receipt on a revised candidate, compare those same blobs to the deploy source and harness `168ea7a43169c89ea6a1f6ebb413657779dae2aa`.

In a scratch checkout of the harness source, replace only `const previewAlias = …` with `const previewAlias = preview;` to use the pinned immutable host. After verifying upstream routes, run `NODE_USE_ENV_PROXY=1 CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs`. The engine verifies English `/bessemer/`, English `/huntsville/` and Spanish `/huntsville/es/`. The existing harness supplies Synthetic Round Two, `synthetic@example.test`, `2025550123`, `learn_more` and consent. Capture HTTP 200, page language and script SHA, browser-stubbed relationship-only insert, error/safe retry, confirmation and resource links, and zero real writes, OTP or storage calls. Historical job `141367651942` supplies these three route PASS results on byte-matched forms. Fresh replay row `R23-3.10` remains staged. Its three fresh managed GETs stopped at CONNECT 403. [PR #178][preview178] · [Archived frontend job][hosted178]

### 4. Minden public intake and readback

Attendee and volunteer work precedes the named Minden grant. Use a fresh signed-out browser and verify both provider production bindings. `RUN_ID` is UTC `YYYYMMDDTHHMMSSZ`. Use the reviewed [synthetic readback][minden-sql] limited to one exact reference and approved synthetic address.

1. Confirm `https://sowgo.org/register` → 302 → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → 200 “Event Registration”, `https://sowgo.org/go` → 302 → `/minden/` → 200 “Family Fun Day”, `/minden/` → 200, and `https://championlifefwb.com/minden-serve` → 200 “Minden Volunteer Application”. Confirm genuine challenges, open intake, consent and the pinned waiver. Carry the historical Self warning and retained fields from job `142203494343`. Dry run stopped at CONNECT 403 on both app hosts.
2. `R23-4.04` and `R23-4.05` use one attendee submission to prove both cases. Use Morgan Synthetic (38), Alex Synthetic (9), `r24-minden-parent-RUN_ID@example.test`, `+12025550100` and `+12025550101`, and `100 Synthetic Avenue, Minden, LA 71055`. Adult and child attend, signer Morgan selects Parent, both covered, record the required acknowledgments and initials MS. Complete `outreach-registration` challenge and submit once. Require HTTP 200, `accepted=true`, 2 attendees, R-reference and confirmation. Query A on the pinned tenant/campaign/waiver must yield `1 Minden / 0 other / 1 accepted / 2 attending / 1 matching Parent signature`. Dry run stopped at CONNECT 403 to app, challenge and backend.
3. `R23-4.08` uses Riley Synthetic-RUN_ID and approved `VOLUNTEER_TEST_MAILBOX`. Choose Yes for attendance, No for RV experience and “I will be driving myself.” Complete `minden_volunteer` challenge and submit once. Require HTTP 200, `accepted=true`, “Application Received” and V-reference. Query C must yield `1 Minden / 0 other / 1 pending`, provider state and delivery in the project-controlled inbox. Dry run stopped at CONNECT 403 plus private mailbox binding.
4. If the historical open-intake symptom recurs, capture served revision, exact config, safe response code and deploy IDs before permitted action on the named Minden surface. R24-4 owns the historical incident record and any approved recovery. [Prior Minden replay][r23-4]

### 5. Named sessions and city grants

Use the exact-main immutable origin, forwarded callback, and `/outreach-login.html?next=%2Fstaff-outreach-registration.html` → `/staff-outreach-registration.html`. Each holder uses ordinary approved sign-in once after the operator verifies the relevant role and scope. Record origin status, deploy ID and source, Auth return, reviewed controls, unrelated campaign denial or zero counts, and private receipt ID. The known PR #181 immutable login control stopped at CONNECT 403 before sign-in. Access inputs below remain independently open. [Prior named-access contribution][r23-5]

| Ordered session | Input and expected hosted evidence |
| --- | --- |
| Confirmed Outreach staff, `R23-5.02` and `R23-2.06` | Outreach access admin supplies verified canonical subject plus authorized campaign scope. R24-5 owns the single recipient receipt for approved picker, registration and check-in controls, and absent unrelated campaign data. R24-2 consumes the private evidence ID. |
| Huntsville lead, `R23-5.03` | Authorized SowGo operator records reviewed subject with effective `outreach_coordinator` on `338d0b6c-596e-43ea-9878-5b9baeb8aa24`, permitted validity, audit and `view, registration.view, registration.manage, registration.export, checkin.manage`. R24-2 owns the sole sign-in receipt. It must show Huntsville picker, totals and registration/check-in, and Minden `d26b8337-d215-42d3-ac3b-c771f7f07db7` denied with zero rows/totals. R24-5 cross-references it. |
| Existing Outreach manager, `R23-5.04` | Access admin reconciles installed organization scopes and audit. R24-5 records authorized organization picker and Outreach management plus denied or empty unrelated scope. |
| Requested Outreach manager, `R23-5.05` | Production Auth administrator supplies sole verified subject. Authorized operator links approved SowGo directory and `outreach.view, outreach.manage` plus reviewed campaign scope. R24-5 records approved picker and management plus denied or empty unrelated scope. |
| Bessemer lead, `R23-5.07` | David supplies Auth email privately. Outreach engineering binds the canonical Bessemer mapping for `bessemer_al_2026`, whose canonical lookup returned zero, and the supported assignment pattern. R24-5 verifies the audited Bessemer-only grant and holder's approved controls with unrelated scope absent. |
| Minden operator and recipient, `R23-5.09` and `R23-2.07` | David supplies approved account and `host_pastor` or `local_coordinator` selection. Outreach engineering confirms operator replay adoption and approved campaign-only assignment on `d26b8337-d215-42d3-ac3b-c771f7f07db7`, linked host organization `e34d3d76-fdca-48fb-947a-962f133d9567`, expiring December 19 at 20:00 UTC. R24-5 records selected role and provider audit. R24-2 consumes the holder receipt for Minden-only picker and controls, Huntsville denied and zero unrelated rows. |

### 6. Partner Platform PP08–PP18

Bind approved isolated immutable preview and approved backend to source `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` and migration `20261129160458`. Use the case file `tools/partner-platform-preview/acceptance/PP08-PP18.json` and `/tools/partner-platform-preview/?tenant=<fixture-slug>`. Fixture owner supplies authorized tenant A/B controls, one `partner_platform` area each, original titles, separate same-name tag IDs, tagged/untagged/dual-linked sessions, scoped staff, disposable course/event, and private bucket `partner-platform-preview-private` with expected PDF/MP4/HLS digests. Preserve baseline counts. The fixture owner uses the supported designation control to run A Members/B Partners, then A Partners/B Members. In each pass use tagged residents and unrelated tenant controls. Restore both original titles and any changed fixture relationships and states, and read back scope and counts. [Pinned Partner cases][partner-cases] · [Prior lane-specific replay][r23-6-pack]

| Case | Required hosted output |
| --- | --- |
| PP08 | Anonymous listing absent, approved known private controls denied where expected, authorized PDF and MP4 exact digests. |
| PP09 | Both tenants' tagged users enter their own designated areas and see only their own published fixture rows in both passes. |
| PP10 | Untagged linked controls denied in both areas, with tagged same-tenant positive controls. |
| PP11 | Both own-tenant passes and reciprocal foreign denials under same-name distinct tags across both designations. Zero foreign rows. |
| PP12 | Scoped staff management shows draft. Untagged staff participant view denied, tagged participant allowed. |
| PP13 | Authorized scoped PDF/MP4/HLS exact digests. Untagged and foreign controls denied with protected content absent. |
| PP14 | Same synthetic session allows before tag withdrawal and denies next protected request after. Restore tag and recheck positive. Keep any scoped service URL private and record only outcome and lifetime where applicable. |
| PP15 | Existing synthetic session denied after approved test link revocation. Restore and recheck positive. |
| PP16 | Authorized draft, publish and restore controls with course and media in each tenant, and other-tenant denial. |
| PP17 | Two ordinary synthetic event attempts, one stable event relationship, unchanged synthetic Auth count. |
| PP18 | Both designations and local tag rules confirmed, financial workflows disabled, workflow counts unchanged. |

Dry-run boundary: approved app, migration, backend and private fixture IDs remain with their owners. The eligible endpoint cannot be constructed without them. Shared GET control stopped at CONNECT 403. The prior `NotFoundException: Project not found` / `INVALID_ARGUMENT` is scoped to the connector identity. Keep its diagnosis and require the Supabase organization owner to bind the approved project. R24-6 owns the eligibility receipt and PP08–PP18, with fixture restoration owned by the Partner fixture owner.

### 7. Roddy totals-only leadership dashboard

Use R24-6's corrected source `5a5ce77aff2c7302c44559ff85d761579a549682` and asset `69ff4f049ba04140ae0e36fe2218871d8292ef80`, an eligible immutable app bound to an approved isolated backend, and `/staff-giving-pastor.html`. The preview owner verifies route, app and backend source and origins. The reporting fixture owner provides reports-only synthetic session, canonical synthetic organization, four-fund ledger and the approved current/prior matching periods. Preflight the permitted app route and backend `/auth/v1/health`. Use the approved isolated test records for ordinary scope and denial controls. [Reviewed source][roddy-fix] · [Prior case matrix][r23-6-pack]

| Ordered receipt | Required hosted output |
| --- | --- |
| Leadership dashboard | Reports-only authenticated render and approved scope. |
| Giving by fund | Main $140, Youth $30, Kids $20, Outreach $15. |
| Comparison | Current and approved baseline bounds, totals, difference and percent match the fixture. |
| Fund totals | Independent aggregate of 20,500 cents. |
| Summary export | Ordinary and alternate approved query paths. Columns in order: Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units), Net (Minor Units). Four fund rows. Gross and net each sum to 20,500 cents. |
| Donor detail | `42501 Donor finance permission required`, protected content absent. |
| Refund detail | `42501 Donor finance permission required`. |
| Refund mutation | `42501 Finance access denied` with no disposable fixture change. |
| Merchant configuration | `42501 Finance access denied`. |
| Staff administration | `42501 Access denied` with no disposable fixture change. |

Dry-run boundary: eligible corrected app, backend and private fixture binding remain with their respective owners. Shared GET control stopped at CONNECT 403. R24-6 owns all ten receipts. Reports and evidence must contain aggregate totals only.

## Prior obligations and round changes

The dispositions below map each of the 37 hosted and binding rows from Round 23 to its current execution position and stopping step. Every listed current hosted or binding verdict remains **NOT PROVEN**. The current run executed zero hosted acceptance cases.

| Round 23 obligation | Hosted receipt or binding | Position | Dry-run boundary |
| --- | --- | --- | --- |
| `R23-2.04` | Post-merge main signed-out gate and dashboard rendering | 2 | Exact-main immutable app/backend binding and managed GET to dashboard. PR #181 control CONNECT 403. |
| `R23-2.05` | Post-merge main reciprocal isolation, cross-city control and separate check-in | 2 | Exact-main immutable app/backend binding and managed GET to dashboard. PR #181 control CONNECT 403. |
| `R23-2.06` | Exact-main Outreach staff recipient dashboard | 5 | Exact-main login and approved recipient scope/receipt. PR #181 control CONNECT 403. |
| `R23-2.07` | Exact-main Minden recipient dashboard | 5 | Exact-main login and approved recipient scope/receipt. PR #181 control CONNECT 403. |
| `R23-3.10` | Fresh hosted replay on the scoped pages | 3 | Three immutable PR #178 route GETs at CONNECT 403. |
| `R23-4.04` | Genuine signed-out attendee receipt and Minden isolation | 4 | Signed-out route/challenge/backend preflight at CONNECT 403. |
| `R23-4.05` | Parent signature and two covered attendees | 4 | Signed-out route/challenge/backend preflight at CONNECT 403. |
| `R23-4.08` | Genuine volunteer receipt, isolation and delivery | 4 | Volunteer route/challenge/backend at CONNECT 403 and approved inbox open. |
| `R23-5.02` | Confirmed Outreach staff member's approved grant and real session | 5 | Recipient subject/scope prerequisites and exact-main Auth binding. Login control CONNECT 403. |
| `R23-5.03` | Huntsville lead grant and real session | 5 | Recipient subject/scope prerequisites and exact-main Auth binding. Login control CONNECT 403. |
| `R23-5.04` | Existing manager approved scope, audit and real session | 5 | Recipient subject/scope prerequisites and exact-main Auth binding. Login control CONNECT 403. |
| `R23-5.05` | Requested manager grant and real session | 5 | Recipient subject/scope prerequisites and exact-main Auth binding. Login control CONNECT 403. |
| `R23-5.07` | Bessemer canonical target, grant and receipt | 5 | Canonical city mapping and David-supplied Auth subject. Login control CONNECT 403. |
| `R23-5.09` | Hosted adoption of Minden operator replay correction | 5 | Approved Minden Auth subject, selected scope and operator replay. Login control CONNECT 403. |
| `R23-6.02` | Partner app, approved backend and fixture binding | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.03` | PP08 private storage | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.04` | PP09 designated areas | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.05` | PP10 required tags | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.06` | PP11 reciprocal isolation | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.07` | PP12 staff versus participant | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.08` | PP13 scoped content | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.09` | PP14 tag removal | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.10` | PP15 linked identity revocation | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.11` | PP16 publishing | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.12` | PP17 event registration | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.13` | PP18 areas and workflows | 6 | Eligible app/backend/migration and approved synthetic controls. Shared transport control CONNECT 403. |
| `R23-6.16` | Roddy app, approved backend and canonical fixture binding | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |
| `R23-6.17` | Leadership dashboard rendering | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |
| `R23-6.18` | Giving by fund | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |
| `R23-6.19` | Period comparisons | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |
| `R23-6.20` | Fund totals | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |
| `R23-6.21` | Summary export | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |
| `R23-6.22` | Donor-detail protection | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |
| `R23-6.23` | Refund-detail protection | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |
| `R23-6.24` | Refund-mutation protection | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |
| `R23-6.25` | Merchant-configuration protection | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |
| `R23-6.26` | Staff-administration protection | 7 | Eligible corrected app/backend and canonical reports-only fixture. Shared transport control CONNECT 403. |

The ordering and 37 inherited obligations are unchanged. The opening and closing policy reads, transport, provider deployment check, runner preflight and exact source comparison are fresh evidence. Position 3 keeps the three archived form route receipts and stages the distinct fresh replay. Position 4 uses this round's fixture prefix and retains both separate attendee/Parent obligations with a single legitimate submission. Position 5 assigns the single Huntsville lead receipt to R24-2 and leaves the other three recipient receipts with R24-5. Position 6 preserves both designation passes. Position 7 preserves the aggregate-only export fixture and each of the five denial cases. The full replay prerequisites are now in this pack rather than a separate open row, with each capability and owner named. Neither historical record gap is counted in the 37.

### Historical remainders

The original R19-2 raw probe and replay pack are missing from the public R19-2 record. Its original task owner must supply the verbatim cutoff output and staged record from the private R19-2 task. The prior approval-to-enforcement audit is missing in the Cloud provider/task history. The Cloud platform operator and original task owner must correlate the approval and effective policy events. Round 24’s transport evidence independently establishes the present policy. [Round 19 record][r19] · [Round 18 diagnosis][r18]

## David item (f) · Publish the scoped custom allowlist

1. Open **Settings → Codex Cloud → Environments** and select **championlife**.
2. Keep restricted networking and `package_managers`. Set the scoped custom allowlist to these provider-confirmed exact names:
   - `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`
   - `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`
   - `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`
   - `sowgo.org`
3. Select **Publish**, rather than **Save draft**. The acceptance engineer checks enforced membership for all four and upstream HTTP from the executing runtime, then executes each ready position in order.

The published four-host scope enables transport to those four destinations once effective. The explicitly owned app/backend/callback, Minden challenge and fixture prerequisites remain independent.

## Closure

At 10:40:47 p.m. CST on November 30 (2026-12-01 04:40:47 UTC), the closing read returned `observations_current=true`, `observed_phase="running"`, `observed_spec_revision="1"`, source and latest published version agreement, and `{"mode":"restricted","state":"enforced","allowed_hosts":[],"presets":["package_managers"]}`. All four host memberships remained absent. The exact PR #181 dashboard GET independently returned `curl: (56) CONNECT tunnel failed, response 403`, `http_connect=403 http_code=000`, exit 56. GitHub main remained `b77be3c225f3abd687abb73a84e48e574ee6f977`. **BRANCH STILL EMPTY.** Full exact-main and other hosted proofs remain open at the named boundaries.

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[r23-2]: https://github.com/eaglevisiondigital/championlife/blob/5f699896136b19776db7f9f9b68bbad2a057404f/docs/acceptance/round-23/r23-2-hosted-acceptance.md
[r23-4]: https://github.com/eaglevisiondigital/championlife/blob/c35997e3fc1aecc2f79b2d2c26f450546a557825/docs/acceptance/round-23/r23-4-minden-closeout.md#ordered-steps-for-the-one-pass-hosted-pack
[r23-5]: https://github.com/eaglevisiondigital/championlife/blob/3b986b268a7696cf87721d7f8a51e6b91a184d39/docs/acceptance/round-23/r23-5-named-access.md#one-pass-hosted-pack-contribution
[r23-6]: https://github.com/eaglevisiondigital/championlife/blob/ae9cb3517d75eef97b3aa425b148490b3c13febf/docs/acceptance/round-23/r23-6-closeout-consolidation.md
[r23-6-pack]: https://github.com/eaglevisiondigital/championlife/blob/ae9cb3517d75eef97b3aa425b148490b3c13febf/docs/acceptance/round-23/r23-6-partner-roddy-hosted-pack.md
[r19]: https://github.com/eaglevisiondigital/championlife/blob/5975cb8c7e2b502495fc6a25aea294ee846678e2/docs/acceptance/round-19/r19-2-hosted-acceptance.md
[r18]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[preview178]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[isolated]: https://app.netlify.com/sites/d0881861-fcf6-4b7a-99ce-57802983f986/deploys
[hosted181]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[hosted178]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[minden-sql]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[roddy-fix]: https://github.com/eaglevisiondigital/championlife/commit/5a5ce77aff2c7302c44559ff85d761579a549682
