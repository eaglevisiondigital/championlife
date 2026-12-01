# Round 26 hosted acceptance and one-pass replay

**PARTIALLY EFFECTIVE.** The Cloud Environment admits the immutable PR #181 preview. The other three corrected destinations return CONNECT 403 before any origin response. The admitted deployment serves the PR head, while current GitHub main has a different revision. Zero hosted acceptance cases ran. The pack stages all 37 inherited hosted or binding obligations in their established order.

## Established Round 25 record

The published Round 25 pack at `6054f6fe70b2e46d4e510d5ce1089dd55deb328e` recorded the following determination.

> **BRANCH STILL EMPTY.** The task runtime reported an empty custom allowlist under its enforced restricted policy. All named host controls and available application route preflights stopped at proxy CONNECT `403`, with origin HTTP `000`. All 37 inherited hosted and binding obligations are staged. Exact-main, Partner and Roddy source bindings, approved synthetic controls and route prerequisites remain individually owned. Round 25 executed zero hosted acceptance cases.

Round 25's local preflight covered 94 registration DOM checks, 129 routing checks, a partner-only SowGo policy check and Chromium boot. It left the exact-main route and backend/Auth binding, approved recipient and fixture sessions, Minden challenge/readback, and Partner and Roddy app bindings open. Round 26 uses the public branch record for those facts. The original private owner final is a separate R26-1 evidence item. [Round 25 pack][r25-pack] · [Round 25 closeout][r25-close]

The Round 18 diagnosis records who owns the proxy cutoff.

> **DIAGNOSED-AND-OWNED.** The Cloud Environment's restricted policy is enforced with no application hosts, and Envoy rejects the destination at CONNECT before the origin responds. The Cloud Environment configuration owner owns the policy change and enforcement readback. The Cloud Environment platform operator owns the past confirmation-to-enforcement audit, which requires provider-side records for the earlier tasks.

The same proxy cutoff still applies to destinations absent from the active policy. The presence and successful probe of the PR #181 host changes the Round 25 determination. [Round 18 diagnosis][r18]

## Fresh host determination and dry run

The active Cloud runtime returned `observations_current=true`, `observed_phase="running"`, `connectivity="connected"` and the following policy.

```json
{"mode":"restricted","state":"enforced","allowed_hosts":["6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app"],"presets":["package_managers"]}
```

The four HEAD probes verified end-to-end transport independently of the configuration read. The table gives both proxy and origin responses. All failed probes returned `curl: (56) CONNECT tunnel failed, response 403` and exit 56. The provider-confirmed full PR #178 preview spelling is used below.

| Exact host | Effective | Proxy CONNECT | Origin HTTP |
| --- | --- | --- | --- |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | Present | 200 | 200 |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | Absent | 403 | 000 |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` | Absent | 403 | 000 |
| `sowgo.org` | Absent | 403 | 000 |

A separate managed GET pass tested the actual next routes without following redirects or submitting data. Eleven GETs ended before the origin, each with the same error, exit 56 and `http_connect=403 http_code=000`. Two returned `http_connect=200 http_code=200`, exit 0. The first response body contained the title “Registration & Check-In · Champion Life”.

| Host or bound control | GET paths | Result |
| --- | --- | --- |
| Admitted PR #181 immutable preview | `/staff-outreach-registration.html`, `/outreach-login.html?next=%2Fstaff-outreach-registration.html` | 200 CONNECT, 200 HTTP on both |
| PR #180 immutable preview | `/` | 403 CONNECT, 000 HTTP |
| PR #178 immutable preview | `/bessemer/`, `/huntsville/`, `/huntsville/es/` | 403 CONNECT, 000 HTTP on all three |
| `sowgo.org` | `/register`, `/go`, `/minden/` | 403 CONNECT, 000 HTTP on all three |
| `championlifefwb.com` | `/outreach-register.html?campaign=minden-2026`, `/minden-serve` | 403 CONNECT, 000 HTTP on both |
| `challenges.cloudflare.com` | `/turnstile/v0/api.js?render=explicit` | 403 CONNECT, 000 HTTP |
| Historical Minden backend `exdocjbmylgxssanymjk.supabase.co` | `/auth/v1/health` | 403 CONNECT, 000 HTTP |

This command reproduces the read-only dashboard preflight.

```sh
curl --disable --silent --show-error --max-time 12 --output /dev/null \
  --write-out 'http_connect=%{http_connect} http_code=%{http_code} time_total=%{time_total}\n' \
  'https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html'
```

**Diagnosed-and-owned.** The Cloud Environment configuration owner reconciles the three exact absent custom entries against the published championlife environment and the active runtime version. The acceptance engineer re-reads enforced membership and origin HTTP for those destinations. The relevant preview, app and backend owners confirm exact dependency origins before the configuration owner verifies their scoped access. The two reported environment Publishes are recorded. The current finding applies to this executing championlife runtime and its measured destinations.

## Source and historical receipts

GitHub main is `b77be3c225f3abd687abb73a84e48e574ee6f977`, tree `b6ede1f32267325ca754826b81101f9da486bacb`. Its merge subject ends in `[skip netlify]`. The following deployments were read from Netlify.

| Target | Deploy | State and source |
| --- | --- | --- |
| Champion Life published production | `6b0c4de11dd24fb07cc5c9ef` | `ready`, `locked=true`, main `c50b2eafa66a0de36b643efdb0c263828c6d60e1` |
| SowGo published production | `6b0c4e1365298161d49aa47d` | `ready`, `e778cf0a999be530a1648a45c8cb8217e719fdb7` |
| PR #181 immutable preview | `6b0d6b934ca9d250a75ceb0c` | `ready`, `deploy-preview`, review 181, `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` |
| PR #178 immutable preview | `6b0c22ecd8ca064a7ef8eff5` | `ready`, `deploy-preview`, review 178, `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` |
| Isolated acceptance site `d0881861-fcf6-4b7a-99ce-57802983f986` | Last ready shown `6ad8c39b81aaa732917342d5` | Historical passive Stage 0B draft. No returned ready deployment establishes current main and its approved backend binding. |

Fresh GitHub readback of archived Actions job `142202455640` confirmed the hosted browser proof for the pre-squash PR #181 revision. Its harness supplied synthetic Auth/RPC fixtures.

```text
PASS hosted anonymous gate HTTP 200 and Sign In to Continue; no campaign list or totals
PASS hosted fixture renders Huntsville Outreach / City Hangout {"households":8,"adults":11,"minors":4,"attendees":15}
PASS hosted fixture direct link denied Huntsville-only staff Minden, Louisiana — December 19, 2026 42501
PASS hosted fixture renders Minden, Louisiana — December 19, 2026 {"households":2,"adults":2,"minors":1,"attendees":3}
PASS hosted fixture direct link denied Minden-only staff Huntsville Outreach / City Hangout 42501
PASS hosted fixture campaign picker cross-city staff ["Huntsville Outreach / City Hangout","Minden, Louisiana — December 19, 2026"]
```

Fresh exact-main local preflight returned `94 Phase C DOM checks passed`, `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks` and `PASS exact partner-only SowGo policy, retained configuration, CORS negatives and bounded shared gateway`. The pinned dashboard, public routes and PR #178 harness syntax checks exited 0. Exact Path B's three HTML files matched the immutable PR #178 source using `git diff --exit-code`, exit 0. Playwright `1.62.1` with Chromium `156.0.8078.79` booted to `about:blank`. [Main][main] · [PR #181 deploy][preview181] · [Archived job][hosted181] · [PR #178 deploy][preview178] · [Isolated site][isolated]

## Replay prerequisites

Keep sessions, reset or magic links, fixture bindings supplied privately, and identifiable recipient records in their approved private routes. Publish only role, aggregate and denial receipts with opaque reference IDs. At each position, confirm source, approved backend and fixture first, then use the managed transport preflight before any application action. Skip independently unavailable steps at their listed boundary.

| Input | Closing owner | State and next action |
| --- | --- | --- |
| Locked runner and harnesses | R26-2 acceptance engineer | Satisfied locally on current main and the pinned PR #178 harness source. |
| Corrected application access | Cloud Environment configuration owner | Partial. PR #181 admitted. Three other corrected hosts and the additional confirmed Minden routes returned CONNECT 403. Reconcile exact names and effective membership. |
| Exact-main ready app and Auth/backend callback | Champion Life preview owner and Auth operator | Open. Supply isolated immutable deploy ID and verify the exact main SHA, approved backend and callback origin. Authenticate and route only on the verified origin. |
| Dashboard synthetic scope fixtures | SowGo scope/fixture owner | Frontend fixtures identified. Open for live approval, binding and fixture-scoped backend sessions to verify both reciprocal denials. |
| PR #178 form source and pinned harness | R26-3 | Archived source and three Path B form bytes verified. Open for transport to the exact preview. |
| Minden campaign and waiver | Minden outreach operator | Fresh management read reports open attendee v3 and volunteer v4, waiver v1 and zero current assignments. Live transport and a genuine browser challenge remain open. |
| Exact-reference readback and controlled volunteer inbox | Minden database and mail operators | Open. Provide private query A/C access and approved `VOLUNTEER_TEST_MAILBOX`. Require the returned synthetic reference before querying. |
| Recipient scopes, ordinary holder sign-in and audit | Production Auth administrator, SowGo scope operator and holder | Open by role below. No approved current-main Auth binding or real-holder receipt. |
| Bessemer and Minden grants | Outreach engineering, Production Auth administrator and authorized scope operator | Bessemer login identifier supplied privately, canonical Bessemer mapping and authorized subject pending. The Minden account identifier was supplied privately and `host_pastor` was selected. Verified Auth, role application and operator audit remain open. |
| Partner exact app, approved backend and migration | Partner preview owner and Supabase organization owner | Open. Supply ready isolated deploy on pinned source, approved Auth/backend and migration `20261129160458` with installed prerequisites. |
| Partner synthetic controls | Partner fixture owner | Open. Provide approved A/B controls and fixture identifiers, digests, state baselines and restoration path. |
| Roddy exact corrected app, reports-only backend and fixture | Champion Life preview owner and finance fixture owner | Open. Bind the exact corrected source and report asset, approved isolated backend, reports-only session and canonical period controls. |

## Ordered one-pass execution

### 1. Verify source and transport

Use the locked `tools/backend-tests` dependencies and pinned Chromium. Run `node --check` on `sowgo-hosted-dashboard.browser.mjs`, `sowgo-public-routes.browser.mjs` and the pinned PR #178 harness. Record origin and deployed revision for each position, then use the managed HEAD and exact GET preflights above. This round reached the older PR #181 artifact and stopped all other exact known route requests at CONNECT 403. The exact-main, Partner and Roddy target URLs require the prerequisite bindings.

### 2. Post-merge main dashboard

On the exact-current-main preview, GET `/staff-outreach-registration.html`, then set only the `hostedOrigin` literal in a temporary sibling of `tools/backend-tests/sowgo-hosted-dashboard.browser.mjs`. Run with `CHROME_EXECUTABLE=/usr/bin/chromium`. The harness renders synthetic browser data. The approved isolated backend/operator also verifies reciprocal authorization on independently bound fixture sessions using the standard application routes.

| Ordered case | Input and required receipt |
| --- | --- |
| Signed out | New Chromium context, HTTP 200, “Sign In to Continue”, zero campaign picker and totals. |
| Huntsville positive, Minden denied | Synthetic `031beee0-42a4-4000-8000-000000000001` sees Huntsville only, totals 8 households/11 adults/4 minors/15 attendees and separate check-in. Minden scoped request returns `42501` with zero campaign heading or totals. |
| Minden positive, Huntsville denied | Synthetic `031beee0-42a4-4000-8000-000000000002` sees Minden only, totals 2/2/1/3 and separate check-in. Huntsville scoped request returns `42501` with zero campaign heading or totals. |
| Cross-city positive | Both fixture IDs in the approved picker, exact aggregate counts and separate check-in for each. |

Dry run stopped at missing eligible deployment and callback. The PR #181 dashboard and login controls returned upstream 200 on their distinct source. Real holder receipts run once in position 5.

### 3. PR #178 scoped frontend replay

Verify the three form blobs for the candidate against preview source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. Current comparison against Path B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` exited 0. On immutable deploy `6b0c22ecd8ca064a7ef8eff5`, preflight `/bessemer/`, `/huntsville/` and `/huntsville/es/`. Use harness source `168ea7a43169c89ea6a1f6ebb413657779dae2aa`, changing only `const previewAlias = …` to `const previewAlias = preview;` in scratch. Run `NODE_USE_ENV_PROXY=1 CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs`. Use its Synthetic Round Two fixture, `synthetic@example.test`, `2025550123`, `learn_more` and consent. Record HTTP 200, language en/en/es, correct campaign and script digest, synthetic relationship-only insert, error/retry and confirmation/resource links, zero real writes, OTP or storage calls. Historical job `141367651942` covers the byte-matched forms. All three fresh route checks stopped at CONNECT 403. [R26-3 record][r26-3] · [Archived frontend job][hosted178]

### 4. Minden public intake, Parent case and volunteer

Use a signed-out browser, campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, tenant `d8c16880-d116-40d2-b851-522a0e510726`, waiver v1 `2402b492-ba03-48b2-ac34-ca45e6a9530e` and fresh UTC `RUN_ID` in `YYYYMMDDTHHMMSSZ` format. The event is Saturday, December 19, 2026. The Minden acceptance owner needs each receipt by December 18 CST.

1. Verify the two provider production bindings, then check `sowgo.org/register` → 302 → `championlifefwb.com/outreach-register.html?campaign=minden-2026` → 200 “Event Registration”. Check `sowgo.org/go` → 302 → `/minden/` → 200 “Family Fun Day”, direct `/minden/` → 200, and `championlifefwb.com/minden-serve` → 200 “Minden Volunteer Application”. Confirm the form names Living Word Minden, intake is open, and approved consent and waiver v1 are displayed. The prior Self receipt in job `142203494343` retains its source-bound credit. Fresh preflights stopped at CONNECT 403 on both app hosts.
2. Use one attendee submission for the visitor and Parent proofs. Use Morgan Synthetic (38), Alex Synthetic (9), `r26-minden-parent-RUN_ID@example.test`, `+12025550100`, `+12025550101` and fixture address `100 Synthetic Avenue, Minden, LA 71055`. Mark both attending and covered, choose Child and guardian Parent, sign Morgan Synthetic with relationship Parent, complete both acknowledgments, choose media consent and enter MS. Complete the genuine `outreach-registration` challenge and submit once. Require HTTP 200, `accepted=true`, attendee count 2, an R-reference and “YOU’RE REGISTERED!”. The authorized operator runs query A on that exact synthetic reference, requiring 1 Minden / 0 other / 1 accepted / 2 attending / 1 Parent signature. Fresh app, challenge and backend preflights stopped at CONNECT 403.
3. Use Riley Synthetic-RUN_ID and the approved `VOLUNTEER_TEST_MAILBOX`. Select Yes attendance, No RV experience and driving self. Complete the genuine `minden_volunteer` challenge and submit once. Require HTTP 200, `accepted=true`, “Application Received” and V-reference. Query C on that exact reference records 1 Minden / 0 other / 1 pending, provider delivery and controlled inbox receipt. The app, challenge and backend preflights stopped at CONNECT 403 and the controlled mailbox is open.
4. The original intake failure remains a historical evidence gap. On recurrence, R26-4 captures served origin, safe response, configuration and deployment revision before an authorized corrective action. R26-4 ran 469 local checks and two disconnected signer rehearsals. Exact-reference read-only sentinel queries A/B/C returned zero matches before any submission, as expected. [R26-4 record][r26-4] · [Exact-reference query notes][minden-sql]

### 5. Recipient-owned authenticated sessions and city grants

Use the verified exact-main preview and approved callback. A verified holder opens their own private session through `/outreach-login.html?next=%2Fstaff-outreach-registration.html` and reaches `/staff-outreach-registration.html`. Collect scoped evidence with origin HTTP, deploy ID, source, approved callbacks and controls, and unrelated denials with zero protected rows. The accessible PR #181 login control served the earlier revision. No current-main session started.

| Ordered receipt and engineer | Clearing input and required evidence |
| --- | --- |
| 5.1 Confirmed Outreach staff, R26-2 | Fresh authorized lookup found no canonical Auth subject. Access administrator resolves the verified subject and scope, authorized operator records role/tenant/campaign audit, then holder verifies approved picker, registration/check-in and unrelated denial. |
| 5.2 Huntsville lead, R26-2 | Verified Auth subject present, effective grant absent in the handoff readback. Authorized SowGo operator records scoped `outreach_coordinator` on `338d0b6c-596e-43ea-9878-5b9baeb8aa24` with `view,registration.view,registration.manage,registration.export,checkin.manage`. Holder verifies Huntsville picker, totals, registration/check-in and Minden denial. |
| 5.3 Existing Outreach manager, R26-5 | Access administrator reconciles approval and audit against installed dual-tenant directory/Outreach access and Huntsville internal-team role. Holder verifies approved pickers and management and unrelated denial. |
| 5.4 Requested Outreach manager, R26-5 | Auth lookup zero. Auth administrator verifies a canonical subject through supported private provisioning and scope operator audits reviewed SowGo link and `outreach.view`/`outreach.manage`. Holder verifies SowGo controls and unrelated tenant denial. |
| 5.5 Bessemer lead, R26-5 | Login identifier supplied privately, Auth and canonical `bessemer_al_2026` lookups zero. Outreach engineer establishes approved Bessemer mapping and authorized scope operator applies reviewed city-only role after Auth. Holder verifies Bessemer controls and both Huntsville and Minden denied. |
| 5.6 Minden future host, R26-5 grant and receipt, R26-2 consumes | The account identifier is supplied privately and the selected role is `host_pastor`. The separately named person is the local coordinator contact. The current operator read found zero Auth candidates, verified subjects, assignments or audits for the host and lacked an authenticated actor. Outreach engineering verifies operator replay adoption. The Production Auth administrator provisions the verified host subject through the approved no-email path. An authenticated authorized SowGo operator applies `view` and `registration.view` only, on `d26b8337-d215-42d3-ac3b-c771f7f07db7`, linked host organization `e34d3d76-fdca-48fb-947a-962f133d9567`, through December 19 at 2 p.m. CST, and records audit. Holder verifies the Minden-only picker and read-only roster/summary, denial of export, corrections, check-in and Huntsville access, and zero unrelated rows. |

Positions 5.1 and 5.2 each have one hosted session owner. R26-5 owns the grant and readiness work for those roles.

### 6. Partner Platform PP08–PP18

The expected app source is `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, migration `20261129160458` and case file `tools/partner-platform-preview/acceptance/PP08-PP18.json`. Preview and Supabase organization owners bind the ready isolated immutable origin and approved project's installation receipts. GET `/tools/partner-platform-preview/?tenant=<fixture-slug>` and `/auth/v1/health` on the approved hosts. Use the Partner fixture owner's authorized organization and area IDs, distinct same-name tenant tags, tagged/untagged/dual-linked/staff sessions, disposable course/event and private storage digests. Capture the baseline and restore fixtures and titles afterward. For reciprocal controls use A Members/B Partners, then A Partners/B Members, with own-tenant allows and foreign denials in each pass.

| Case | Required receipt |
| --- | --- |
| PP08 | Anonymous listing absent, protected fixture denied, authorized PDF/MP4 digests match. |
| PP09 | A and B tagged users enter their own designated areas and see only their own published fixture rows in both passes. |
| PP10 | Both untagged linked controls denied, same-tenant tagged controls allowed. |
| PP11 | Own-tenant allow and both reciprocal foreign denials under distinct same-name tags, zero foreign rows. |
| PP12 | Approved staff management sees draft, untagged staff participant view denied, tagged participant allowed. |
| PP13 | Authorized PDF/MP4/HLS digests match, untagged/foreign fixture requests denied. |
| PP14 | Same-session success before authorized tag withdrawal, denial on next protected request, positive after restoration. Keep private service URLs private. |
| PP15 | Authorized link revocation denies existing synthetic session on the next protected request, restoration returns the positive control. |
| PP16 | Scoped draft, publish and restoration for approved test course/media in both tenants, foreign denial. |
| PP17 | Two ordinary synthetic event attempts, one stable relationship, unchanged synthetic Auth count. |
| PP18 | Both designations and tag policies confirmed, financial workflows disabled, workflow counts unchanged. |

All cases are R26-6 hosted receipts. R26-6 repeated the exact-source local suite, including Chromium, with 17 passing checks. The exact app and backend/fixture inputs stopped the first eligible target request. The prior `NotFoundException: Project not found` / `INVALID_ARGUMENT` pertains to the prior connector identity. The Supabase organization owner supplies the eligible approved project and migration/installation receipts. [Pinned Partner cases][partner-cases] · [Round 25 Partner and Roddy pack][r25-partner]

### 7. Roddy totals-only dashboard

Use isolated corrected source `5a5ce77aff2c7302c44559ff85d761579a549682`, report asset `69ff4f049ba04140ae0e36fe2218871d8292ef80`, `/staff-giving-pastor.html` and approved backend `/auth/v1/health`. The preview owner verifies exact source and routes. The finance fixture owner supplies an approved reports-only synthetic session and a private disposable organization and current/prior periods. Verify the canonical fixture and approved denials through ordinary scope, collecting aggregate evidence only.

| Scope or denial | Required receipt |
| --- | --- |
| Dashboard | Reports-only session renders Leadership Finance. |
| Giving by fund | Main $140, Youth $30, Kids $20, Outreach $15. |
| Period comparisons | Current and approved baseline bounds, totals, difference and percent match the fixture. |
| Fund totals | Four approved totals independently sum to 20,500 cents. |
| Summary export | Ordinary and approved alternate query both return exactly Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units), Net (Minor Units), four fund rows and gross/net sums of 20,500 cents. |
| Donor detail | `42501 Donor finance permission required`, protected content absent. |
| Refund detail | `42501 Donor finance permission required`. |
| Refund mutation | `42501 Finance access denied`, approved fixture state unchanged. |
| Merchant configuration | `42501 Finance access denied`. |
| Staff administration | `42501 Access denied`, approved fixture state unchanged. |

All cases are R26-6 hosted receipts. The first eligible GET stopped at the missing exact corrected app, approved backend and fixture binding. The prior corrected-source local result was 129 database/security and 292 DOM/accessibility checks. [Reviewed report correction][roddy-fix] · [Round 25 Partner and Roddy pack][r25-partner]

## Inherited obligations

All 37 hosted or binding IDs below retain their Round 25 execution positions and an open hosted or binding verdict. The catalog and dry run are established, while immediate execution readiness remains open at the prerequisite owners above. The comparison returned `rows=37 unique=37 missing=0 added=0 position_drift=0 undefined_links=0`.

| Round 23 obligation | Position | Round 26 receipt or dry-run boundary |
| --- | --- | --- |
| `R23-2.04` | 2 | Signed-out gate/render. Exact-main deploy and approved callback unavailable. |
| `R23-2.05` | 2 | Reciprocal scoped controls, cross-city positive and separate check-in. Exact-main deploy/backend and synthetic scope binding unavailable. |
| `R23-2.06` | 5 | Confirmed Outreach recipient. Auth subject and exact-main callback open. |
| `R23-2.07` | 5 | Minden recipient. Account/scope supplied. Verified Auth, audited grant and exact-main callback open. |
| `R23-3.10` | 3 | Pinned three-form GETs end at CONNECT 403. |
| `R23-4.04` | 4 | Signed-out attendee and Minden isolation. App/challenge/backend CONNECT 403. |
| `R23-4.05` | 4 | Parent signature and two covered attendees. Same approved fixture and transport boundary as attendee. |
| `R23-4.08` | 4 | Volunteer acceptance, isolation and inbox. App/challenge/backend CONNECT 403 and controlled inbox open. |
| `R23-5.02` | 5 | Confirmed Outreach subject/grant and real session. Account binding and exact-main callback open. |
| `R23-5.03` | 5 | Huntsville-only audited grant and real session. Effective grant and exact-main callback open. |
| `R23-5.04` | 5 | Existing manager role reconciliation, audit and real session. Scope/audit and exact-main callback open. |
| `R23-5.05` | 5 | Requested manager verified Auth and audited scope, then real session. Auth/grant and exact-main callback open. |
| `R23-5.07` | 5 | Bessemer target, grant and receipt. Private login supplied, canonical mapping, Auth subject, grant and exact-main callback open. |
| `R23-5.09` | 5 | Minden operator replay adoption and grant. Account/scope supplied. Verified Auth, replay adoption, audited grant and exact-main callback open. |
| `R23-6.02` | 6 | Partner exact app/backend, migration and fixture binding. Owners have not supplied eligible target. |
| `R23-6.03` | 6 | PP08 private storage, at Partner binding. |
| `R23-6.04` | 6 | PP09 designated areas, at Partner binding. |
| `R23-6.05` | 6 | PP10 required tags, at Partner binding. |
| `R23-6.06` | 6 | PP11 reciprocal isolation, at Partner binding. |
| `R23-6.07` | 6 | PP12 staff and participant controls, at Partner binding. |
| `R23-6.08` | 6 | PP13 scoped content, at Partner binding. |
| `R23-6.09` | 6 | PP14 tag removal, at Partner binding. |
| `R23-6.10` | 6 | PP15 link revocation, at Partner binding. |
| `R23-6.11` | 6 | PP16 publishing, at Partner binding. |
| `R23-6.12` | 6 | PP17 event registration, at Partner binding. |
| `R23-6.13` | 6 | PP18 areas and workflows, at Partner binding. |
| `R23-6.16` | 7 | Roddy corrected app, approved backend and canonical fixture binding. Owners have not supplied eligible target. |
| `R23-6.17` | 7 | Leadership dashboard, at Roddy binding. |
| `R23-6.18` | 7 | Giving by fund, at Roddy binding. |
| `R23-6.19` | 7 | Period comparisons, at Roddy binding. |
| `R23-6.20` | 7 | Fund totals, at Roddy binding. |
| `R23-6.21` | 7 | Summary export, at Roddy binding. |
| `R23-6.22` | 7 | Donor-detail denial, at Roddy binding. |
| `R23-6.23` | 7 | Refund-detail denial, at Roddy binding. |
| `R23-6.24` | 7 | Refund-mutation denial, at Roddy binding. |
| `R23-6.25` | 7 | Merchant configuration denial, at Roddy binding. |
| `R23-6.26` | 7 | Staff administration denial, at Roddy binding. |

**Round 25 changes.** All 37 entries retained their position. The transport evidence changed for the PR #181 preview routes. Position 3 re-verifies the provider spelling and archive form compatibility. Position 4 refreshes the synthetic run identifier and incorporates the current Minden campaign/assignment readback. Position 5 now gives R26-2 sole ownership of the two dashboard holder sessions and records the supplied Bessemer login identifier and Minden host inputs. Positions 6 and 7 carry forward the exact source, synthetic controls, baseline and per-case receipts, with target bindings tracked independently. The original R19-2 raw probe and pack and the historical approval-to-enforcement audit remain record gaps. Their owners are the original R19-2 task owner and Cloud platform operator respectively. [Round 19 record][r19] · [Round 18 diagnosis][r18]

## Closing readback

At 12:36 a.m. CST on December 1, 2026, a fresh status read returned running, connected and enforced with current observations, source version matching the latest published version, and the same single custom hostname. Fresh GETs repeated 200 CONNECT/200 HTTP at the PR #181 dashboard and 403 CONNECT/000 HTTP with exit 56 at the PR #180, PR #178 and SowGo controls. GitHub main still resolved to `b77be3c225f3abd687abb73a84e48e574ee6f977`. The partial policy, source bindings and owners above remain the closing boundaries. The read-only probe and management receipts are recorded separately from the zero hosted acceptance cases.

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[r25-pack]: https://github.com/eaglevisiondigital/championlife/blob/6054f6fe70b2e46d4e510d5ce1089dd55deb328e/docs/acceptance/round-25/r25-2-hosted-acceptance.md
[r25-close]: https://github.com/eaglevisiondigital/championlife/blob/07828a19babee799a9bc93a0ce38a5d334720292/docs/acceptance/round-25/r25-6-closeout-consolidation.md
[r25-partner]: https://github.com/eaglevisiondigital/championlife/blob/07828a19babee799a9bc93a0ce38a5d334720292/docs/acceptance/round-25/r25-6-partner-roddy-hosted-pack.md
[r26-3]: https://github.com/eaglevisiondigital/championlife/blob/bf5ae028993f5a6cb2c8a9ac1535e13f361022ac/docs/acceptance/round-26/r26-3-pr178-scope-paths.md
[r26-4]: https://github.com/eaglevisiondigital/championlife/blob/eddc0f17e49f9c493b39d1aeff3cab82b7573a67/docs/acceptance/round-26/r26-4-minden-closeout.md#one-pass-pack-contribution
[r18]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[r19]: https://github.com/eaglevisiondigital/championlife/blob/5975cb8c7e2b502495fc6a25aea294ee846678e2/docs/acceptance/round-19/r19-2-hosted-acceptance.md
[preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[preview178]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[isolated]: https://app.netlify.com/sites/d0881861-fcf6-4b7a-99ce-57802983f986/deploys
[hosted181]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[hosted178]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[minden-sql]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[roddy-fix]: https://github.com/eaglevisiondigital/championlife/commit/5a5ce77aff2c7302c44559ff85d761579a549682
