# Round 27 hosted acceptance and one-pass replay

**PARTIALLY EFFECTIVE.** The Cloud Environment admitted the immutable PR #181 deploy and denied the other three required hosts at CONNECT. The full replay stays staged under the blocked branch. No current-main hosted acceptance case ran.

Round 26 concluded **PARTIALLY EFFECTIVE**, staged 37 obligations, and ran zero hosted acceptance cases. Its closing read showed the same custom host and the same proxy cutoff. Round 18 diagnosed the CONNECT denial as an enforced Cloud Environment allowlist boundary and assigned reconciliation and readback to the environment configuration owner. [Round 26 pack][r26-pack] · [Round 18 diagnosis][r18]

## Runtime determination

Opening and closing Cloud status reported `observations_current=true`, `observed_phase="running"`, `connectivity="connected"` and this policy.

```json
{"mode":"restricted","state":"enforced","allowed_hosts":["6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app"],"presets":["package_managers"]}
```

| Required host | Custom policy | Opening and closing CONNECT / HTTP |
| --- | --- | --- |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | Present | 200 / 200 |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | Absent | 403 / 000 |
| `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` | Absent | 403 / 000 |
| `sowgo.org` | Absent | 403 / 000 |

Each denied probe returned exit 56 and `curl: (56) CONNECT tunnel failed, response 403`. Opening root controls ran on all four hosts. Nine route-level GETs gave the following results. Closing GETs repeated one route per host with the same outcomes.

| Host or control | Requested routes | CONNECT / HTTP |
| --- | --- | --- |
| PR #181 immutable deploy | `/staff-outreach-registration.html`, `/outreach-login.html?next=%2Fstaff-outreach-registration.html` | 200 / 200 |
| PR #180 immutable deploy | `/` | 403 / 000 |
| PR #178 immutable deploy | `/bessemer/`, `/huntsville/`, `/huntsville/es/` | 403 / 000 |
| SowGo | `/register`, `/go`, `/minden/` | 403 / 000 |

**Diagnosed-and-owned.** The Cloud Environment configuration owner reconciles the three missing exact host entries against the active championlife runtime. The acceptance engineer verifies enforced membership and direct HTTPS replies. The two environment Publishes are recorded. Application owners supply the separate exact-main and isolated target bindings below.

GitHub main opened and closed at `b77be3c225f3abd687abb73a84e48e574ee6f977`. The historical Netlify receipt binds the accessible PR #181 preview to `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Archived job `142202455640` reported a signed-out gate, reciprocal synthetic scope denials, separate check-in, and a cross-city picker on that preview. Exact-main deployment, authoritative test backend and callback are still open. [Current main][main] · [Preview deploy][preview181] · [Archived job][hosted181]

## Prerequisites and owners

| Input | Owner | State |
| --- | --- | --- |
| Main checkout and locked runner | Acceptance engineer | Satisfied locally on the exact main SHA. |
| Required application transport | Cloud Environment configuration owner | Partial, with three exact absent hosts above. Verify the scoped policy and origin response. |
| Current-main ready deploy, approved backend and callback | Champion Life preview owner and Auth operator | Open. Provide a ready immutable origin, deployed SHA, approved backend and allowed callback. |
| Dashboard fixture subjects | SowGo scope and fixture owner | Open for the approved isolated backend. Bind Huntsville-only, Minden-only and cross-city synthetic controls. |
| PR #178 three forms and replay harness | R27-3 and preview owner | Historical receipt for the three byte-matched form assets. Fresh exact preview reads stop at CONNECT 403. Bind any revised form source before replay. |
| Minden campaign and waiver | Minden outreach operator | Campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e`, and December 19, 2026 event identified. Authorized operator verifies current source, configuration and enrollment before execution. |
| Minden application, challenge and receipt | Minden acceptance engineer, database operator and mail operator | SowGo route stops at CONNECT 403. Approved corrected intake and activation, challenge, send worker/provider, exact-reference query access, and controlled attendee and volunteer inboxes remain required. |
| Holder subject, scope and approved login | Auth administrator, authorized scope operator and each holder | Open. R27-5 owns all six real-session receipts. Complete operator audit and use holder-owned sessions. |
| Partner app, approved backend and migration | Partner preview owner and Supabase organization owner | Open. Supply exact ready isolated origin, approved backend/callback and installed migration `20261129160458`. The earlier connector reported `NotFoundException: Project not found` / `INVALID_ARGUMENT`. |
| Partner disposable synthetic fixtures | Partner fixture owner | Open. Supply A/B member and partner controls, fixture digests and baseline/restoration identifiers through the approved channel. |
| Leadership finance app, approved backend and reports-only fixture | Champion Life preview owner and finance fixture owner | Open. Supply exact corrected isolated app, approved backend and canonical reports-only fixture. |

## Ordered replay

1. Resolve deploy and source, then verify routes. Use the locked `tools/backend-tests` dependencies and Chromium. Verify the intended source, approved backend and fixture bindings before each position. Run the managed HTTPS GET controls above and record CONNECT and HTTP. Stop each position at its first unmet prerequisite. On exact main, `outreach-registration.dom.mjs` reported `94 Phase C DOM checks passed`, `outreach-sowgo-routing.dom.mjs` reported `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks`, and `outreach-sowgo-policy.test.mjs` reported `PASS exact partner-only SowGo policy, retained configuration, CORS negatives and bounded shared gateway`. Both hosted harnesses passed `node --check`. Playwright launched Chromium 156.0.8078.79 to `about:blank`.

2. Run exact-main dashboard acceptance. On the approved main preview, open `/staff-outreach-registration.html` in a fresh context. Require HTTP 200, the sign-in gate, and zero rendered picker campaigns or aggregates when signed out. Use the scoped synthetic controls in the archived dashboard harness and approved isolated backend to verify Huntsville sees only Huntsville with counts 8 households, 11 adults, 4 minors, and 15 attendees. Minden sees only Minden with 2 households, 2 adults, 1 minor, and 3 attendees. Verify the reciprocal denials, separate check-ins, and both campaigns for cross-city staff. The exact-main deploy and callback are the first boundary. [Pinned dashboard harness][dashboard-harness] · [Round 26 steps][r26-pack]

3. Replay the PR #178 registration forms. The accepted archive uses immutable deploy `6b0c22ecd8ca064a7ef8eff5`, source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`, and the three form blobs previously matched to Path B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. Verify the three form blobs remain identical on the eligible candidate or bind a matching preview. In a scratch checkout use the existing Playwright fixture and source `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. Require 200 en/en/es responses with the expected campaign, synthetic error/retry and relationship-only stub output, confirmation/resource links, zero real writes, and zero OTP or browser storage calls. All three fresh GETs stopped at CONNECT 403. [Pinned replay][r26-pack] · [Archived frontend job][hosted178]

4. Run Minden visitor, validation, registration, received-email and volunteer proofs in order. Use R27-4's verified intake source and an approved controlled inbox. Establish the redirect and production bindings, `/register` to the Minden form, `/go` to `/minden/`, direct `/minden/`, and the published Minden volunteer route. Require the Living Word Minden host, approved consent and matching waiver. In a fresh anonymous context, exercise a synthetic covered minor with Self selected. Require Section 7 Signer Relationship to carry the visible inline error and `aria-invalid`, receive focus and scroll into view, with no submit POST. Keep the guidance banner. Correct to Parent, use the approved genuine challenge, and submit the synthetic pair once. Require an R-reference, two attendees, the accepted view, and query A to show one matching accepted Minden record, zero other campaigns, two attending and one Parent signature. Open the received confirmation in the controlled inbox and match the R-reference, Champion Life sender, primary adult name and contact, each attendee name, Living Word Minden, Minden and December 19, 2026. Retain a check-in-ready mobile or print result with personal fields private. In a separate session complete the volunteer form and challenge. Require a V-reference, accepted view, query C with one matching pending Minden row and zero other campaigns, and controlled mail delivery. Any recurring intake closure evidence stays with the operator. The first SowGo route probe stops at CONNECT 403. The hosted release and approved proof inputs remain open. [Prior site, challenge and query bindings][r26-minden]

5. R27-5 owns each holder receipt. Use the verified exact-main login then the dashboard in holder-owned sessions. Receipts 5.1 through 5.6 are confirmed Outreach staff, Huntsville lead, existing manager, requested manager, Bessemer lead, and Minden host, respectively. The six scopes and proof expectations follow the pinned role matrix. The Huntsville lead's reciprocal scope belongs to this position once. Record canonical Auth, effective scope and audited grant as required for each position, plus available controls and ordinary access denials. The Minden host should see the scoped read-only roster and summary with unrelated, write, export and check-in access denied. Current R27-5 aggregate evidence confirms zero Minden assignments, zero canonical Bessemer attachment, and `authenticated_actor=false`. No exact-main holder session started. [Pinned role matrix][r26-grants]

6. Run Partner PP08–PP18 on the ready isolated source `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` and verified migration `20261129160458`. Use the fixture owner's distinct A/B designation and tag controls in both Members and Partners directions through ordinary scoped user workflows. The expected outcomes are private file protection and authorized digest parity (PP08), designated area access (PP09), required tags (PP10), reciprocal foreign denial (PP11), scoped staff and participant views (PP12), scoped content (PP13), tagged access removal (PP14), session scope after link removal (PP15), draft and publishing scope (PP16), one stable synthetic event registration (PP17), and disabled financial workflows with unchanged counts (PP18). Audit restoration through the fixture owner. The deploy, approved backend and fixture binding stop the first eligible GET. [Exact case definitions][partner-cases] · [Prior per-case staging][r26-partner]

7. Run leadership finance acceptance on a deployment of corrected source `1a8d49e8428008d0d91c1dc94ab73b349f4c77dc` or a verified source carrying report asset `251d2a3c06120e5b1faf0b4a5b25bf2ee65884d1`. Use the approved reports-only session, `/staff-giving-pastor.html`, and canonical fixture. Capture dashboard rendering, giving by fund (Main $140, Youth $30, Kids $20, Outreach $15), period comparisons, total 20,500 cents, and the approved four-row summary export. Both export controls must emit exactly Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units), and Net (Minor Units), with 20,500 cents in each aggregate. Require the five ordinary `42501` denials for donor detail, refund detail, refund mutation, merchant configuration and staff administration. Record only aggregate output and fixture-state comparison. Corrected source deploy, approved backend and canonical fixture binding stop the first eligible GET. [Correction][roddy-fix] · [Prior per-case staging][r26-partner]

## Obligation register

All 37 inherited IDs and their order within each prior group remain. Position 4 adds the inline validation and received-confirmation obligations. Position 5 transfers the two single-owner holder receipts to R27-5. Positions 6 and 7 retain the same evidence criteria. The freshly probed routes appear above. Exact-main, Partner and leadership endpoints still need the prerequisite bindings before they can be probed.

| Obligation | Position | Proof or first boundary |
| --- | --- | --- |
| `R23-2.04` | 2 | Signed-out gate/render. Exact-main deploy and approved callback unavailable. |
| `R23-2.05` | 2 | Reciprocal scoped controls, cross-city positive and separate check-in. Exact-main deploy/backend and synthetic scope binding unavailable. |
| `R23-2.06` | 5 | Confirmed Outreach holder, once under R27-5. Auth subject and exact-main callback open. |
| `R23-2.07` | 5 | Minden holder, once under R27-5. Verified Auth, audited grant and exact-main callback open. |
| `R23-3.10` | 3 | Pinned three-form GETs end at CONNECT 403. |
| `R27-4.SIGNER-ERROR` | 4 | Covered-minor Self case, inline field highlight/message, scroll and focus, zero submit POST. Corrected intake binding and SowGo transport open. |
| `R23-4.04` | 4 | Signed-out attendee and campaign-only query. SowGo route CONNECT 403 and approved intake binding open. |
| `R23-4.05` | 4 | Synthetic Parent receipt and two covered attendees. Shares the attendee submission and boundary. |
| `R27-4.CONFIRMATION` | 4 | Received check-in confirmation for the same fresh Parent reference, Champion Life sender and required event and family fields. Corrected intake, approved provider and controlled inbox open. |
| `R23-4.08` | 4 | Volunteer acceptance, campaign-only query and inbox receipt. SowGo route CONNECT 403 and controlled inbox open. |
| `R23-5.02` | 5 | Confirmed Outreach subject/grant and real session. Account binding and exact-main callback open. |
| `R23-5.03` | 5 | Huntsville-only audited grant and holder receipt, once under R27-5. Effective grant and exact-main callback open. |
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

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[r18]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[r26-pack]: https://github.com/eaglevisiondigital/championlife/blob/f8d6704d877fbb010ab7de10dfab9c59f88aa5ae/docs/acceptance/round-26/r26-2-hosted-acceptance.md
[r26-minden]: https://github.com/eaglevisiondigital/championlife/blob/8b34ce47e232d00f7dad50bba0de0d6d79a96c79/docs/acceptance/round-26/r26-4-minden-closeout.md
[r26-grants]: https://github.com/eaglevisiondigital/championlife/blob/5106490da8be2224993ef05612cec13a8d9ccfcb/docs/acceptance/round-26/r26-5-named-access.md#one-pass-hosted-pack-position-5
[r26-partner]: https://github.com/eaglevisiondigital/championlife/blob/c8046a7c7c218cd4bf81a0ed28b675a1ec835b2f/docs/acceptance/round-26/r26-6-partner-roddy-hosted-pack.md
[preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[hosted181]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[hosted178]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[dashboard-harness]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[roddy-fix]: https://github.com/eaglevisiondigital/championlife/commit/1a8d49e8428008d0d91c1dc94ab73b349f4c77dc
