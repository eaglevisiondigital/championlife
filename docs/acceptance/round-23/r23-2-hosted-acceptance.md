# R23-2 · Effective allowlist and hosted acceptance pack

**BRANCH STILL EMPTY.** The active Champion Life runtime returned an empty enforced custom allowlist. Fresh managed HTTPS requests failed at proxy CONNECT with 403 and no origin HTTP response. This matches the Round 22 determination. The exact-main source-bound preview is a separate open input. The hosted cases below are staged to the limits of the recorded inputs, with each stopping point and owner named.

## Round 22 records

GitHub resolves `codex/r22-2-hosted-acceptance` to `cf9db10032471f09b5f5a8feb537d3e8dffebe45`. It contains an acceptance report and ordered replay. The report concluded:

> **BRANCH STILL EMPTY.** The conclusion agrees with R21-2. The method changed from HEAD to GET and both were refused at CONNECT. `HTTP 000` records the absence of an origin HTTP response. David owns the scoped Publish. The preview owner owns the independent exact-main deployment binding.

The artifact recorded the closing read at `2026-12-01T03:10:40Z` with `allowed_hosts=[]`, `state="enforced"`, and each scoped host absent from the complete effective list. It listed the exact-main anonymous gate and render, reciprocal isolation, Outreach recipient and Minden recipient proofs as open. The single Huntsville recipient receipt belonged to R22-5. The last report's exact-main replay is reused and revised below with the current host readback, the PR #178 frontend replay, the Minden and four-recipient checks, and the Partner and Roddy cases in one ordered pack. [R22-2 artifact][r22-2] · [R22 scope and disposition table][r22-6]

Round 18's original diagnosis says:

> **DIAGNOSED-AND-OWNED.** The Cloud Environment's restricted policy is enforced with no application hosts, and Envoy rejects the destination at CONNECT before the origin responds. The Cloud Environment configuration owner owns the policy change and enforcement readback. The Cloud Environment platform operator owns the past confirmation-to-enforcement audit, which requires provider-side records for the earlier tasks.

The original R19-2 owner still owns recovery of the missing raw host probe and pack from the private task record. The original task owner and Cloud platform operator own recovery of the historical confirmation and policy-application audit from provider records. [Round 18 diagnosis][r18-diagnosis] · [R19-2 artifact][r19-2]

## Fresh effective-state determination

Start returned `observations_current=true`, `observed_phase="running"`, `observed_spec_revision="1"` and:

```json
{"mode":"restricted","state":"enforced","allowed_hosts":[],"presets":["package_managers"]}
```

The source settings version matched the latest published version. The tool returned 144 complete effective hosts and 116 preset hosts. Membership of the relevant hosts was:

| Host | Custom | Effective | Managed traffic evidence |
| --- | --- | --- | --- |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | Absent | Absent | HEAD exit 56, CONNECT 403 / HTTP 000 |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` | Absent | Absent | HEAD exit 56, CONNECT 403 / HTTP 000 |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | Absent | Absent | HEAD and dashboard/login GET exit 56, CONNECT 403 / HTTP 000 |
| `sowgo.org` | Absent | Absent | HEAD and Minden route GETs exit 56, CONNECT 403 / HTTP 000 |
| `championlifefwb.com` | Absent | Absent | Minden attendee and volunteer GETs exit 56, CONNECT 403 / HTTP 000 |
| `exdocjbmylgxssanymjk.supabase.co` | Absent | Absent | Minden backend GET exit 56, CONNECT 403 / HTTP 000 |
| `challenges.cloudflare.com` | Absent | Absent | Turnstile GET exit 56, CONNECT 403 / HTTP 000 |
| `cdn.jsdelivr.net` | Absent | Present | Covered by `package_managers` |

The provider returned `state="ready"`, `context="deploy-preview"` and immutable permalink for PR #178 deploy ID `6b0c22ecd8ca064a7ef8eff5`. The bundle's `6b0c22ecd8ca064a7ef8ff5` omits an `e`, was absent from both policy lists, and the corresponding malformed destination HEAD also returned CONNECT 403. R22-2 records the provider's `INVALID_ARGUMENT` on that 23-character ID. Use the provider-confirmed spelling. [Netlify PR #178][preview178] · [R22-2 artifact][r22-2]

The settings tool read configured policy. This independent GET at 9:52:43 p.m. CST on November 30 exercised the live proxy and did not reach Netlify:

```text
GET https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html
curl: (56) CONNECT tunnel failed, response 403
http_connect=403 http_code=000
curl_exit=56
```

The same GET to `/outreach-login.html?next=%2Fstaff-outreach-registration.html` printed the same values. No login was attempted. A closing read appears at the end of this record.

## Exact-main binding and historical credit

GitHub main reads `b77be3c225f3abd687abb73a84e48e574ee6f977`, tree `b6ede1f32267325ca754826b81101f9da486bacb`. The current Netlify reads supplied:

| Platform target | Provider result |
| --- | --- |
| Champion Life production | `6b0c4de11dd24fb07cc5c9ef`, ready, production, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. [Netlify][production] |
| PR #181 immutable control | `6b0d6b934ca9d250a75ceb0c`, ready, deploy-preview, source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`, tree `709799b9b88ae55fe4c83df88e43f42751344101`. [Netlify][preview181] |
| PR #178 immutable preview | `6b0c22ecd8ca064a7ef8eff5`, ready, deploy-preview, source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. [Netlify][preview178] |
| PR #180 immutable preview | `6b0c8ebaae33973bf3155440`, ready, deploy-preview, source `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. [Netlify][preview180] |
| Isolated site `d0881861-fcf6-4b7a-99ce-57802983f986` | Ready deploy `6ad8c39b81aaa732917342d5`, deploy-preview `outreach-gate1`, `commit_ref=null`, `published_at=null`. The displayed branch-version ID `6b0e4465f8acae6afbf55516` returned 404 on direct and site-scoped deploy lookup. [Netlify][isolated] |

The exact-main deployment binding remains open. The preview owner records an isolated ready immutable deploy with a source binding to the exact current main, its ID and approved backend and callback origins. The prior deploy and main have different trees. [GitHub main][main] · [R22 inventory][r22-2]

Fresh GitHub Actions log retrieval for Round 18's job `142202455640` returned:

```text
GET https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html HTTP 200 curl_exit=0
PASS hosted anonymous gate HTTP 200 and Sign In to Continue; no campaign list or totals
PASS hosted fixture renders Huntsville Outreach / City Hangout {"households":8,"adults":11,"minors":4,"attendees":15}
PASS hosted fixture direct link denied Huntsville-only staff Minden, Louisiana — December 19, 2026 42501
PASS hosted fixture renders Minden, Louisiana — December 19, 2026 {"households":2,"adults":2,"minors":1,"attendees":3}
PASS hosted fixture direct link denied Minden-only staff Huntsville Outreach / City Hangout 42501
PASS hosted fixture campaign picker cross-city staff ["Huntsville Outreach / City Hangout","Minden, Louisiana — December 19, 2026"]
```

Credit applies to hosted frontend and assets on the pre-squash PR #181 deployment with browser-supplied synthetic Auth and RPC. Exact-main and real-recipient receipts remain open. [Archived job][hosted] · [Recovered acceptance][r22-2]

## One-pass hosted acceptance pack

Use the following sequence in one run. Record CST and UTC times, immutable deploy ID, full source SHA, route or action, identity fixture label, expected decision, observed outputs and separate closing owner wherever an input fails. Capture sanitized values and counts only. If a source or dependency is unavailable, record the gap and continue with independent steps. Keep authorization and session evidence in its private owner record.

### 1. Prepare the runner and verify transport

Use a clean checkout of exact main and `tools/backend-tests` locked dependencies. Syntax checks for `sowgo-hosted-dashboard.browser.mjs` and `sowgo-public-routes.browser.mjs` succeeded. Browser startup yielded `Playwright 1.62.1; Chromium 156.0.8078.79; URL about:blank`. `node outreach-registration.dom.mjs` exited 0 with `94 Phase C DOM checks passed`. The dashboard harness Git blob is `058e7a8a44a2f5b3e4d2f9414eb9c10aeabc44a2`. Before accepting any result, read effective memberships on the executing runtime and repeat one managed GET to the verified PR #181 control. Require origin status on each action's actual destinations, including the isolated backend, callback or challenge where that action uses them. The control reached CONNECT 403 in this dry run. [Dashboard harness][harness]

```sh
url='https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/staff-outreach-registration.html'
curl --disable --silent --show-error --max-time 12 --output /dev/null \
  --write-out 'http_connect=%{http_connect} http_code=%{http_code}\n' "$url"
```

### 2. SowGo dashboard on source-bound main

Obtain the preview owner's exact-main immutable HTTPS origin and approved Auth/backend binding from the preceding provider checkpoint. GET `/staff-outreach-registration.html` on that origin, expecting 200. For the synthetic frontend checks, save a temporary sibling copy of the pinned dashboard harness in `tools/backend-tests`, replace only `hostedOrigin` with the verified origin without trailing slash, and run `CHROME_EXECUTABLE=/usr/bin/chromium node <temporary-harness>`. Retain the one-line diff and stdout.

| Case in order | Inputs | Expected evidence |
| --- | --- | --- |
| Signed-out gate | Clean browser context, dashboard route | HTTP 200, “Sign In to Continue”, zero picker and totals. |
| Huntsville positive and Minden denial | Huntsville-only synthetic fixture `031beee0-42a4-4000-8000-000000000001` | Huntsville-only picker and `8/11/4/15` households/adults/minors/attendees, separate check-in panel, then fixture Minden denial `42501`, “Registration Access Unavailable” and zero foreign headings or totals. |
| Minden positive and Huntsville denial | Minden-only synthetic fixture `031beee0-42a4-4000-8000-000000000002` | Minden-only picker and `2/2/1/3`, separate check-in panel, then fixture Huntsville denial `42501`, unavailable message and zero foreign headings or totals. |
| Cross-city positive control | Synthetic fixture containing the two campaign IDs above | Both picker entries and correct totals for each, with separate check-in on each. |

The preview-owner input was absent in the reviewed provider targets. The equivalent route on the PR #181 control reached proxy CONNECT 403 and HTTP 000. These are two separate stopping points. [GitHub main][main] · [Dashboard harness][harness]

### 3. PR #178 scoped frontend replay

The R23-3 agent owns the project proofs. Use the provider-confirmed immutable `6b0c22ecd8ca064a7ef8eff5`, source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. For prior candidates A `a006d81b6843c9b9d677b463683350b768858fc1` and B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`, compare `bessemer/index.html`, `huntsville/index.html` and `huntsville/es/index.html` with that deploy source and harness source `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. For any refreshed candidate, require the same three form bytes before using the archived or replayed acceptance. Fresh replay uses the locked harness source and `tools/backend-tests/registration-preview-acceptance.mjs`, preserving its stubbed writes and OTP interception. Set `const previewAlias = preview;` in the scratch harness to lead with the immutable host. GET `/bessemer/` and require origin 200 before `CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs`. Expect PASS for `/bessemer/` in English, `/huntsville/` in English and `/huntsville/es/` in Spanish, with injected failure and safe retry, relationship only, confirmation and resource links, and zero external writes, OTP or storage. The R23-3 scratch harness syntax and Chromium preflights passed, and the compared full form blobs matched. The fresh route probe returned CONNECT 403 / HTTP 000, exit 56. Job `141367651942` on run `46269716500` supplies the earlier three route passes. [Netlify PR #178][preview178] · [Archived job][hosted178] · [R23-3 replay][r23-3]

### 4. Minden public paths and scoped readback

R23-4 owns these proofs for Saturday, December 19, 2026. Its dry run reached seven GETs with `origin=000 proxy_connect=403`, exit 56. Local checks exited 0 with registration `94/29`, volunteer `29/17/16` and routing `129`. Read-only queries A and C ran with unused synthetic sentinels and returned all zero counts, with volunteer provider state null. Use production readback and the reviewed SQL cases. [R22-4 route and SQL record][r22-4] · [Pinned readback SQL][minden-readback] · [R23-4 replay][r23-4]

1. In a clean signed-out browser record `https://sowgo.org/register` → 302 → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → 200 “Event Registration”; `https://sowgo.org/go` → 302 → `/minden/` → 200 “Family Fun Day”; `/minden/` → 200; and `https://championlifefwb.com/minden-serve` → 200 “Minden Volunteer Application”. Verify the current production deploy and source bindings for the two projects, genuine challenge, open intake, consent controls and waiver v1 `2402b492-ba03-48b2-ac34-ca45e6a9530e`. Carry the standing hosted Self warning from job `142203494343`, whose matching case demonstrated retained fields and no submission.
2. Record `RUN_ID` as UTC `YYYYMMDDTHHMMSSZ`. On the signed-out attendee route use Morgan Synthetic (38), Alex Synthetic (9), `r23-minden-parent-RUN_ID@example.test`, `+12025550100` for contact, `+12025550101` for emergency, and `100 Synthetic Avenue, Minden, LA 71055`. Record Child/guardian Parent, both attending and covered, signer Morgan with Parent relationship, both acknowledgments and media initials MS. Complete the genuine `outreach-registration` challenge and submit once. Require HTTP 200, `accepted=true`, `attendee_count=2`, a reference and the rendered confirmation. Owner runs pinned query A limited to the reference and synthetic email on campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, tenant `d8c16880-d116-40d2-b851-522a0e510726`, waiver v1. Expect `minden_rows=1 other_campaign_rows=0 accepted_minden_rows=1 active_attending=2 matching_parent_signatures=1`.
3. At `/minden-serve` use the approved project-controlled `VOLUNTEER_TEST_MAILBOX`, obtained privately from the project email operator, and Riley Synthetic-RUN_ID. Choose Yes for attendance, No for RV experience, and “I will be driving myself.” Complete genuine `minden_volunteer` challenge and submit once. Require HTTP 200, `accepted=true`, “Application Received” and a reference. Owner runs pinned query C limited to that reference and fixture, expecting Minden/other/pending counts `1/0/1`, provider state and delivery in the approved inbox.
4. If a historical intake symptom recurs, preserve the origin, configuration status, safe response code, served revisions, pre-change state and deploy IDs before any action. R23-4 owns corrections on approved Minden surfaces and rollback/readback records. The old incident's original safe response and config capture remain with the original session owner.

### 5. Recipients and city grants

R23-5 owns the sole sign-in and scope receipt for each of the four confirmed recipients. R23-2 consumes the subset applicable to exact-main dashboard acceptance through private receipt IDs. Use the exact-main registered Auth callback for `/outreach-login.html?next=%2Fstaff-outreach-registration.html`. Each recipient uses ordinary authorized sign-in after the access operator confirms approved subject/grant/audit privately. Prove the listed controls and a denied or empty unrelated campaign. A protected receipt records exact-main source and immutable deploy, sanitized authorized scope and absence of unrelated data. The known PR #181 immutable login route reached CONNECT 403 / HTTP 000 before sign-in. R23-5 verified local `94/95/94` and aggregate historical Auth matches `0/1/1/0`.

| Case in order | Pre-sign-in clearing step | Expected hosted receipt |
| --- | --- | --- |
| R23-5 confirmed Outreach staff | Authorized access administrator recovers canonical subject and approved scopes. | Approved picker, registration and check-in, unrelated campaign denied/empty. |
| R23-5 Huntsville lead | Authorized SowGo operator records verified subject, `outreach_coordinator` assignment on `338d0b6c-596e-43ea-9878-5b9baeb8aa24`, approved validity and `view, registration.view, registration.manage, registration.export, checkin.manage`, with audit. | Huntsville picker, registration and check-in. Minden `d26b8337-d215-42d3-ac3b-c771f7f07db7` denied with no rows or totals. R23-5 owns the single receipt. |
| R23-5 existing Outreach manager | Access administrator reconciles installed two-organization scopes and audit. | Approved organization picker and Outreach management, unrelated scope denied. |
| R23-5 requested Outreach manager | Auth administrator resolves verified subject through a supported setup; authorized staff operator links the SowGo directory and approved `outreach.view, outreach.manage`, and confirms campaign manage scope. | Approved picker and Outreach management, unrelated scope denied. |
| Bessemer city lead | Outreach engineering establishes canonical campaign and supported legacy mapping. Authorized operator applies the prepared roles-only pattern after David's item (d). | Audited Bessemer-only grant and holder's approved dashboard controls, unrelated scope denied. |
| Minden grant and exact-main dashboard | Outreach engineering adopts the approved replay on its operator copy. After David's item (e), authorized operator records the selected campaign-only shape and audit on `d26b8337-d215-42d3-ac3b-c771f7f07db7`. R23-4 supplies independent public proofs. | Holder records Minden picker and selected role controls with Huntsville denied and zero unrelated rows or totals. R23-2 consumes the grant and rendering receipts. |

The Bessemer canonical migration or mapping, private approval records and Minden host decision are independent from transport. The public runbook uses role identifiers. [R22-5 access inventory][r22-5] · [R23-5 recipient pack][r23-5]

### 6. Partner Platform PP08–PP18

Use the exact pinned source `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, `tools/partner-platform-preview/acceptance/PP08-PP18.json`, approved isolated immutable deploy and `/tools/partner-platform-preview/?tenant=<fixture-slug>`. The Supabase organization owner supplies the isolated project binding and migration `20261129160458` receipt. The fixture owner supplies approved synthetic tenants A/B with one `partner_platform` area per organization, its area ID and original title, tenant-local same-name tags, tagged, untagged, dual-linked and staff sessions, private bucket `partner-platform-preview-private`, and disposable course, event and PDF/MP4/HLS fixtures with expected digests. Record prior fixture state and counts. Use ordinary signed-in controls on the approved synthetic fixtures. App/backend deployment binding and managed-proxy transport are independent gates. [Pinned Partner cases][partner-cases] · [R22-6 Partner statement][r22-6]

1. Run the cases in table order on the approved isolated preview. For the designation-sensitive controls, the fixture owner sets A to Members and B to Partners through the supported `set_partner_platform_designation` action. Record both own-tenant positive controls, both untagged controls and reciprocal foreign denials under distinct same-name tags.
2. The fixture owner swaps the labels so A is Partners and B is Members. Repeat the designation-sensitive controls so each tenant is exercised under both supported labels, with both reciprocal directions in each pass. Preserve the independent staff management control.
3. The fixture owner restores and verifies the original area titles, any changed fixture assignments, links and publication states. Re-read both tenant controls and compare pre-test and restored counts. Capture only sanitized outcomes.

| Case | Hosted evidence expected |
| --- | --- |
| PP08 | Anonymous private object denied. Authorized fixture retrieval returns approved PDF/MP4 hashes. |
| PP09 | In each pass, tagged A and tagged B each open their assigned own area and see its published rows. |
| PP10 | Untagged linked fixtures denied in both areas, with own-tag positive controls. |
| PP11 | A-to-A and B-to-B allowed, A-to-B and B-to-A denied in each pass under distinct same-name tags; zero foreign fixture rows. |
| PP12 | Authorized staff sees management draft, and untagged staff is denied participant view, with tagged participant control. |
| PP13 | Authorized fixture matches digests, while untagged and foreign control are denied. |
| PP14 | Same synthetic session allows before tag withdrawal, denies the next protected request after withdrawal, and restores positive state. Confirm the pinned app issues no bearer URLs. If an approved service control issues a scoped URL, record status and measured lifetime only. |
| PP15 | Same synthetic session denies following approved identity revocation, then allows after fixture restoration. |
| PP16 | Scoped draft -> publish -> restore with course and media controls in A and B. |
| PP17 | Two ordinary synthetic event attempts yield a single relationship and unchanged synthetic Auth count. |
| PP18 | Both tenants' area designations and local tag rules checked, with financial workflows disabled and workflow counts unchanged. |

Previous connector output `NotFoundException: Project not found` / `INVALID_ARGUMENT` was scoped to its connector identity. Platform and project owners supply their separate bindings, then R23-6 records receipts after transport opens. Fresh R23-6 preflight returned `tests 17 / pass 17 / fail 0 / skipped 0`. Netlify project-name search returned `[]`, the authorized Supabase inventory contained no Partner match, and the local branch build omitted the Partner route. The shared corrected-host control gave CONNECT 403.

### 7. Roddy approved leadership dashboard

Use source `5a5ce77aff2c7302c44559ff85d761579a549682`, reporting blob `69ff4f049ba04140ae0e36fe2218871d8292ef80`, and `/staff-giving-pastor.html` on a source-bound isolated immutable deployment. The historical ready deploy `6ad1c90586423e355100bf83` is a different source and fixture. The preview and fixture owners supply the approved isolated backend, reports-only synthetic sign-in, canonical synthetic organization and prior comparison baseline. Record app and backend health before running these cases. The shared control gave CONNECT 403. Fresh R23-6 provider and build checks found no exact-source app/backend binding. Its local main preview build returned `files=511 context=branch-deploy backend=blocked` and omitted the leadership route. [Roddy hosted statement and fixture][r22-6]

1. Record reports-only dashboard render and approved scope.
2. Confirm giving by fund yields Main $140, Youth $30, Kids $20 and Outreach $15.
3. Record this period, the fixture's prior period, difference and percent.
4. Reconcile the four funds to 20,500 minor units ($205).
5. Record ordinary and alternate report query exports with eight headers: Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units), Net (Minor Units). Confirm each money column sums to 20,500 and the output contains aggregate fields only.
6. Use the approved isolated fixture's existing five denial checks for donor detail, refund detail, refund mutation, merchant configuration and staff administration. Expect `42501 Donor finance permission required` twice, `42501 Finance access denied` twice and `42501 Access denied` once. Capture allowed state unchanged and sanitized response codes. Do not substitute a production or user account.

## Backlog accounting and owners

| R22 open or standing item | R23 disposition |
| --- | --- |
| R22-2.04 · Exact-main anonymous gate and render | NOT PROVEN, staged in position 2. David owns the scoped Publish. Preview owner records exact-main isolated deployment binding. Acceptance engineer records origin and synthetic dashboard outputs. |
| R22-2.05 · Exact-main reciprocal isolation, cross-city and check-in | NOT PROVEN, staged in position 2. Same transport and preview owners. Acceptance engineer records the two fixture denials, control and separate check-in. |
| R22-2.06 · Outreach recipient dashboard | NOT PROVEN, staged in position 5. Access administrator supplies canonical subject and audit; R23-5 obtains the sole holder receipt. Exact-main preview owner and network gates apply. |
| R22-2.07 · Minden recipient dashboard | NOT PROVEN, staged in positions 4 and 5. R23-4 completes public proofs, R23-5 stages grant after David's inputs and holder provides scope receipt on verified exact main. |
| R22-2.09 · Original Round 19 raw probe and pack | NOT PROVEN, historical record gap owned by original R19-2 task owner. |
| R22-2.10 · Historical approval-to-enforcement audit | NOT PROVEN, historical record gap owned by Cloud platform operator and original task owner. |
| R22-3.10 · Fresh PR #178 forms | NOT PROVEN, staged in position 3. |
| R22-4.04 / .05 / .08 · Minden attendee, Parent and volunteer | NOT PROVEN, staged in position 4. |
| R22-5.02–.05 / .07 / .09 · Recipients, Bessemer and Minden operator workflow | NOT PROVEN, staged in position 5. |
| R22-6.02–.13 · Partner inputs and cases | NOT PROVEN, staged in position 6. |
| R22-6.16–.26 · Roddy inputs and cases | NOT PROVEN, staged in position 7. |

The audited crosswalk above names 37 inherited hosted or hosted-binding verdict rows staged across positions 2–7, counting by R22 verdict IDs: 4 dashboard, 1 scoped frontend, 3 public Minden, 6 recipient/grant, 12 Partner and 11 Roddy. The two historical records are separately carried. Each staged case identifies current inputs and evidence. The complete live run awaits the runtime boundary and the explicit owner bindings in the ordered pack. [R22 full inventory][r22-6]

## David item (f) · Publish the scoped custom allowlist

1. Open **Settings → Codex Cloud → Environments** and select **championlife**.
2. Keep restricted networking and `package_managers`. Set the scoped custom allowlist to these exact corrected hosts:
   - `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`
   - `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`
   - `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`
   - `sowgo.org`
3. Select **Publish**. A saved draft leaves the old effective policy in force. The acceptance engineer reads the enforced memberships and verifies upstream HTTP over fresh managed connections.

The complete Minden workflow also requires effective access to `championlifefwb.com`, `exdocjbmylgxssanymjk.supabase.co` and `challenges.cloudflare.com`, each independently denied in the dry run. The exact-main preview, Partner and Roddy each require their owner-verified immutable app and backend/callback hostnames to be reachable from the executing runtime. Publishing the four corrected hosts clears the four recorded destinations once effective. It does not create or source-bind any deploy, or make those separate destinations reachable. Owners of each isolated deployment and fixture supply the named inputs before their pack positions can run.

## Closing readback

At 9:56:50 p.m. CST the environment again reported `observations_current=true`, `observed_phase="running"`, `observed_spec_revision="1"`, a matching source and latest published version, and the same policy:

```json
{"mode":"restricted","state":"enforced","allowed_hosts":[],"presets":["package_managers"]}
```

The control GET ended with `curl: (56) CONNECT tunnel failed, response 403`, `http_connect=403 http_code=000`, `curl_exit=56`. GitHub main still returned `b77be3c225f3abd687abb73a84e48e574ee6f977`. **BRANCH STILL EMPTY.** At 10:01:51 p.m. CST, the staging update read the same current policy, observed revision and source/published agreement. A fresh GET again recorded CONNECT 403 / HTTP 000, exit 56. Fresh hosted case executions were zero. The historical PR #181 result and the local dry-run outputs are independently attributed above.

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[r22-2]: https://github.com/eaglevisiondigital/championlife/blob/cf9db10032471f09b5f5a8feb537d3e8dffebe45/docs/acceptance/round-22/r22-2-hosted-acceptance.md
[r22-4]: https://github.com/eaglevisiondigital/championlife/blob/f370db784c059328ce26cf4278219cb4266d6ca2/docs/acceptance/round-22/r22-4-minden-closeout.md
[r22-5]: https://github.com/eaglevisiondigital/championlife/blob/6b7e2cb7ae26bf931338a83d4a153b5cfb3dd0d9/docs/acceptance/round-22/r22-5-named-access.md
[r22-6]: https://github.com/eaglevisiondigital/championlife/blob/14d15e2699be581dabe5292c3b0f29e1c7c13366/docs/acceptance/round-22/r22-6-closeout-consolidation.md
[r19-2]: https://github.com/eaglevisiondigital/championlife/blob/5975cb8c7e2b502495fc6a25aea294ee846678e2/docs/acceptance/round-19/r19-2-hosted-acceptance.md
[r18-diagnosis]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[preview178]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[preview180]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c8ebaae33973bf3155440
[preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[isolated]: https://app.netlify.com/sites/d0881861-fcf6-4b7a-99ce-57802983f986/deploys
[hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[hosted178]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[minden-readback]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[r23-5]: https://github.com/eaglevisiondigital/championlife/blob/3b986b268a7696cf87721d7f8a51e6b91a184d39/docs/acceptance/round-23/r23-5-named-access.md#one-pass-hosted-pack-contribution
[r23-3]: https://github.com/eaglevisiondigital/championlife/blob/992d2d66cc1819af2d9e6fbf4662070d595a6c6e/docs/acceptance/round-23/r23-3-pr178-scope-paths.md#hosted-form-evidence-and-replay-boundary
[r23-4]: https://github.com/eaglevisiondigital/championlife/blob/c35997e3fc1aecc2f79b2d2c26f450546a557825/docs/acceptance/round-23/r23-4-minden-closeout.md#ordered-steps-for-the-one-pass-hosted-pack
