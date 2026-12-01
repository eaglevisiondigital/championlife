# Round 36 hosted acceptance and one-pass pack

**PARTIALLY EFFECTIVE. BRANCH STILL EMPTY for exact-main hosted acceptance.** One historical preview answered. Nine origins returned proxy CONNECT 403. The only answering deploy serves `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. GitHub main resolves to `b77be3c225f3abd687abb73a84e48e574ee6f977`. Zero qualifying exact-main hosted checks ran. This pack stages 40 obligations across seven positions. It retains all 39 Round 35 IDs and adds the explicit Minden assignments proof at position 4. The pack count and the Round 36 verdict register use different units. [Exact main][main] · [Round 35 pack][r35] · [Round 35 closeout][r35-6]

## Round 35 starting record

R35-2 concluded “**PARTIALLY EFFECTIVE. BRANCH STILL EMPTY for exact-main hosted acceptance.** The observed enforced custom allowlist has one host, the historical PR #181 preview. The other three original and six supplementary origins returned proxy CONNECT 403.” Its closing read documented “one CONNECT 200 / HTTP 200 (curl exit 0) and nine CONNECT 403 / HTTP 000 (curl exit 56).” Its first four table entries identify `sowgo.org` as the fourth original host. The pack was committed at `e8277f6fada7a682b6b5849af88d10e0b64cc901:docs/acceptance/round-35/r35-2-hosted-acceptance.md`. It carried 39 obligations. Its prerequisites table had one locally satisfied row (source and tools) and nine open rows, each with a clearing owner. R36-2 independently reread the runtime and the same ten origins before hosted attempts. [Round 35 determination, prerequisites and register][r35]

## Network and deploy evidence

The Cloud Environment status this round returned `observed_phase=running`, `connectivity=connected`, `observations_current=true`, and `spec_revision=observed_spec_revision=1`. Start and closing reads agreed. The custom hosts field and network mode read as follows.

```json
{"mode":"restricted","state":"enforced","allowed_hosts":["6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app"],"presets":["package_managers"]}
```

Of these ten acceptance origins, the effective host list contains the PR #181 immutable preview only. The fourth original origin and the separately named SowGo probe refer to the same `sowgo.org` host. All 20 route probes used ordinary HTTPS with TLS verification and the managed task proxy. A denied probe returned curl exit 56 with “CONNECT tunnel failed, response 403.” [Round 35 probe definitions][r35]

| Origin | Effective list | Proxy / origin result | Route probes |
| --- | --- | --- | --- |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | Listed | CONNECT 200 / HTTP 200 | `/`, `/staff-outreach-registration.html`, `/outreach-login.html?next=%2Fstaff-outreach-registration.html` |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | Absent | CONNECT 403 / HTTP 000 | `/` |
| `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` | Absent | CONNECT 403 / HTTP 000 | `/` (literal prior control) |
| `sowgo.org` | Absent | CONNECT 403 / HTTP 000 | `/`, `/register`, `/go`, `/minden/` |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` | Absent | CONNECT 403 / HTTP 000 | `/bessemer/`, `/huntsville/`, `/huntsville/es/` (canonical PR #178 preview) |
| `main--championlifechurch.netlify.app` | Absent | CONNECT 403 / HTTP 000 | Dashboard, ordinary login entry, `/staff-giving-pastor.html` |
| `championlifefwb.com` | Absent | CONNECT 403 / HTTP 000 | `/register`, `/minden-serve` |
| `challenges.cloudflare.com` | Absent | CONNECT 403 / HTTP 000 | `/` |
| Public Supabase Auth API origin from the prior pack | Absent | CONNECT 403 / HTTP 000 | `/auth/v1/health` |
| `supabase.com` | Absent | CONNECT 403 / HTTP 000 | `/dashboard` |

On the answering historical preview the dashboard GET returned a 2,758-byte document titled “Registration & Check-In · Champion Life.” Chromium 156.0.8078.79 with certificate verification enabled returned `page.goto: net::ERR_CERT_AUTHORITY_INVALID` at that route. The document retrieval proves HTTP transport. The current-main anonymous gate, rendered pickers, attendance totals, reciprocal city denial, cross-city positive, and distinct event-day check-in require a qualifying deploy and browser. [PR #181 preview][preview181] · [Dashboard harness][dashboard]

| Authenticated Netlify read | State and source |
| --- | --- |
| PR #181 immutable deploy `6b0d6b934ca9d250a75ceb0c` | `ready`, `context=deploy-preview`, source `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. This source differs from current main in 254 tracked paths. [Deploy][preview181] |
| Canonical PR #178 deploy `6b0c22ecd8ca064a7ef8eff5` | `ready`, `context=deploy-preview`, source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. [Deploy][preview178] |
| Current production deploy `6b0c4de11dd24fb07cc5c9ef` | `ready`, `context=production`, `branch=main`, `locked=true`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. [Deploy][production] |

**Diagnosed-and-owned.** The reported publish took effect for the single preview origin. The scope required for exact-main hosted acceptance did not take effect in this environment. The Cloud Environment network policy owner reconciles the published scope and enforced runtime for the still-denied applicable origins and records successful verified CONNECT receipts. The browser runtime owner corrects Chromium's managed trust and records a successful verified navigation. The Champion Life preview and Auth operators bind a Ready immutable current-main deploy and its ordinary callback. These are the actions required after the publish. [Round 18 operator assignment][r18]

## Prerequisites

| Input | Owner | State and clearing action |
| --- | --- | --- |
| Exact local source and tools | Acceptance engineering | Satisfied. At R35-2 HEAD the only tracked difference from `b77be3c225f3abd687abb73a84e48e574ee6f977` was the R35 evidence Markdown. Node v24.22.3 and the four local checks below passed. |
| Managed HTTPS and Chromium trust | Cloud Environment network policy and browser runtime owners | Open. Qualify applicable origins in the network table by verified CONNECT and browser navigation. |
| Current-main deploy and ordinary Auth callback | Champion Life preview and Auth operators | Open. Record the Ready immutable current-main source and successful same-origin Auth callback before holder proof. |
| SowGo scopes and fixtures | SowGo scope and approved fixture operators | Open. Bind the approved isolated backend and the Huntsville-only, Minden-only and cross-city synthetic sessions before recording aggregate or scope evidence. |
| Path B frontend | R36-3, repository integration, CI and preview operators | Open. Bind a Ready eligible deploy with the reviewed three-page blobs after R36-3's exact-head CI and protected-file disposition. |
| Minden route, attendee, volunteer and assignments | R36-4, corrective release, campaign and fixture operators | Open. Bind the reviewed correction, open event and waiver v1, genuine challenge, separate approved controlled fixtures and the authorized assignment target. |
| Minden received confirmation | R36-4, release, database, campaign, mail and fixture operators | Open. Bind the approved sender and event contacts, applied queue/worker/trigger/scheduler and controlled inbox. |
| Six real holder sessions | R36-5, access, Auth, grant and preview operators | Open. Bind each private canonical subject, effective scoped grant and audit, then complete the ordinary callback. Reuse each R36-5 login receipt for the R36-2 rendering check. |
| Partner PP08–PP18 | R36-6, Partner preview/Auth, backend and fixture operators | Open. Bind the immutable app and callback, approved isolated migration `20261129160458`, scoped A/B sessions, expected media digests and restoration baseline. |
| Leadership reports | R36-6, repository integration, Champion Life preview/Auth and finance fixture operators | Open. Admit the reviewed correction, qualify its deploy and callback, and bind the approved reports-only synthetic fixture and comparison expectations. |

The private acceptance record is the location for subject and fixture bindings, mailbox data, Auth and grant receipts, and evidence containing attendee or participant detail. Keep the pack's public receipt reference at the aggregate level.

## One-pass procedure and Round 36 dry-run boundaries

Execute positions 1–7 in order. For each capture the URL, deploy ID and exact source, role or fixture receipt, actual output and verdict. At the first unmet prerequisite, record its owning operator and evidence, then continue the next independent position. Use the same authorized scope for every positive and denied comparison. Run fixture mutations only within the isolated and approved target for that position.

1. **Source and transport.** Resolve `refs/heads/main`, compare the Ready immutable deploy source, then probe the dashboard, ordinary Auth callback and applicable routes through the managed proxy and verified Chromium. The fresh local baseline returned “94 Phase C DOM checks passed”, “95 Phase C database/security checks passed”, “PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks” and “PASS exact partner-only SowGo policy, retained configuration, CORS negatives and bounded shared gateway”. `node --check` exited zero for both `tools/backend-tests/sowgo-hosted-dashboard.browser.mjs` and `tools/backend-tests/outreach-login.browser.mjs`. The current-main alias returned CONNECT 403. The historical preview bound to pre-merge source and Chromium stopped at certificate verification. [Exact main][main] · [Dashboard harness][dashboard]
2. **Current-main SowGo anonymous gate, dashboard and scope.** Use `/staff-outreach-registration.html` signed out on the eligible deploy. Capture HTTP 200, “Sign In to Continue”, and zero campaign-picker and totals elements. Bind ordinary synthetic sessions for Huntsville campaign `031beee0-42a4-4000-8000-000000000001` and Minden campaign `031beee0-42a4-4000-8000-000000000002`. Capture each city-only picker, Huntsville counts 8/11/4/15, Minden counts 2/2/1/3, reciprocal `42501` with zero foreign headings and totals, cross-city picker and both positive renders, and separately displayed event-day check-in for each. Save each observed result with its source. The dashboard and ordinary callback preflight both stopped at CONNECT 403. The checked-in dashboard harness provides the fixture assertions and labels its substituted Auth adapter. A genuine session still needs ordinary Auth and approved fixture binding. [Dashboard assertions][dashboard] · [Prior fixture procedure][r35]
3. **Path B frontend.** Qualify canonical preview `6b0c22ecd8ca064a7ef8eff5` or reviewed successor. R36-3 verified candidate `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` and its equivalent test-merge tree. Its exact-head CI is unproven and pin disposition is diagnosed-and-owned. Repository integration and CI must clear the separately reviewed exact-source transition and run the full required checks before an eligible deploy can be bound. Capture HTTP 200, locale `en/en/es` and campaign `bessemer_al_2026/huntsville_al_2026/huntsville_al_2026` on `/bessemer/`, `/huntsville/`, `/huntsville/es/`, respectively. Candidate inline SHA-256 values are `f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9`, `c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5` and `63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e`. The reviewed intercepted registration procedure captures safe retry, the correct relationship payload, successful synthetic confirmation and resource links, and zero external, OTP or storage writes. All three GETs stopped at CONNECT 403. [Registration test][registration] · [R36-3][r36-3]
4. **Minden production go-live.** R36-4 owns live execution. Use campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` (`minden-2026`), waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` v1 and the reviewed corrective release. R36-4's correction `6262a93693b54d884185acd179c1a14a5b468d2a` reuses the R35-4 source tree. It remains unreleased with 445 of 449 protected paths matching. The production read returned `registration_open` revision 4, attendee and volunteer intake enabled, waiver v1, zero assignments, missing confirmation worker and zero configured receipt contacts of four. SowGo, Champion Life intake, challenge and backend HTTP preflights stopped at CONNECT 403. The R36-4 verdict identifies step (3), production pre-registration, as the first live failure. [Minden selectors and procedure][minden] · [R36-4][r36-4]

   - **R23-4.04** Read the production campaign's registration-open state. Verify the signed-out `/register`, `/go` and `/minden/` path, venue, host, waiver and genuine challenge placement.
   - **R23-4.05** Use the approved distinct adult and child with Parent, the controlled inbox and genuine `outreach-registration` challenge. Submit once. Require HTTP 200, one R-reference, two attendees, one covering Parent waiver-v1 signature, no foreign or Self-signed row, and selector A readback of the same reference.
   - **R27-4.CONFIRMATION** Find the received Champion Life message for that R-reference in the controlled inbox. Record sender, subject and arrival privately, then verify primary adult and contact, all attendees, event, Minden, Saturday December 19, 2026, Living Word Minden, the named host, and readable phone, printed and check-in views.
   - **R27-4.SIGNER-ERROR** Exercise the separate synthetic covered-child with Signer Relationship Self. Capture the Section 7 inline error, field highlight, focus and scroll, kept values and zero invalid POSTs or selector B rows.
   - **R36-4.06** Record the production Minden assignment count and whether the empty state reflects zero assignments or a failing surface. Verify the live assignment list and authorized scoped controls with the approved production role receipt from R36-4 or R36-5. If the test path has an authorized operator and fixture, create one test registration or event assignment through the platform mechanism and capture campaign, actor, before/after readback and rendered state. Otherwise the authorized Auth administrator resolves the approved exact private subject and the authorized SowGo operator applies and audits the campaign-only assignment after that subject is verified. The step still needs proof of live read-side readiness.
   - **R23-4.08** Use the separate approved volunteer with controlled inbox at `/minden-serve` and genuine `minden_volunteer` challenge. Require one POST, HTTP 200, V-reference, a pending campaign-only selector C record and received acknowledgment.
5. **Named holders and post-login available scope.** Use `/outreach-login.html?next=%2Fstaff-outreach-registration.html` on the qualified current-main deploy. Require the private canonical subject, effective grant and audit, an ordinary callback, and an attributable rendered scope receipt. Reuse the four account receipts and the Bessemer and Minden positions from R36-5. Use the authorized private holder mappings for the R36-2 real-session remainders, including the confirmed Outreach holder, the Huntsville lead and the Minden host. Capture the corresponding registration, check-in or roster scope below. The main alias callback GET stopped at CONNECT 403 and R36-5 recorded zero of six eligible sessions. [R36-5 positions and ownership][r36-5]

   - **5.1 Confirmed Outreach holder.** Access administration recovers the missing canonical subject and intended scope. Capture authorized picker, registration and check-in, and unrelated campaign denial.
   - **5.2 Huntsville lead.** Access administration reconciles the verified historical subject to the current approved input and audited grant. R36-5 records the single login receipt. R36-2 uses it to capture Huntsville-only picker, registration and distinct check-in, and Minden denial.
   - **5.3 Existing Outreach manager.** Access administration supplies attributable scope and audit. Capture approved picker and workspace and unrelated campaign denial.
   - **5.4 Requested Outreach manager.** Auth and application operators bind the verified subject, reviewed installed role and audit. Capture SowGo workspace and unrelated tenant denial.
   - **5.5 Bessemer lead.** Use the approved campaign mapping, Auth subject and audited city grant. Capture Bessemer registration and check-in, with Huntsville and Minden denied.
   - **5.6 Minden host.** Use the verified subject and audited Minden assignment. Capture Minden-only read-only roster and summary, then denied export, corrections, writes, check-in and Huntsville.
6. **Partner PP08–PP18.** R36-6 owns execution. Qualify the immutable app and ordinary callback at reviewed commit `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, isolated migration `20261129160458`, reciprocal synthetic A/B sessions, expected fixture digests and restoration baseline. Run the ordered manifest from PP08 through PP18. Capture approved allow and deny controls and restoration results for fixture changes. The downloaded Git-source manifest parsed all 11 cases in order, PP08 through PP18. The first eligible app and callback GET awaits the Partner preview and Auth operators' binding. [Ordered manifest][partner] · [R35 Partner receipt expectations][r35-6-preview]
7. **Roddy leadership reports.** R36-6 owns acceptance. Qualify updated `/staff-giving-pastor.html` with reports bundle Git blob `251d2a3c06120e5b1faf0b4a5b25bf2ee65884d1`, approved backend and ordinary reports-only synthetic session. At the established main head the blob is `c27c640a9098bc2053f0066731052f1868fec5c0`. Use the approved synthetic ledger Main $140, Youth $30, Kids $20, Outreach $15. Capture Past 24 Hours, Today, Week, Month, Quarter, 6 Months, Year/YTD, Custom and Annual, each selected and prior bound and aggregate. Record card-only, combined cash/check and designated special-day totals against the approved comparison inputs. Confirm both totals-only exports, gross and net each 20,500 cents, denied operations and unchanged fixture. The reports alias preflight stopped at CONNECT 403. The finance fixture owner provides missing payment-method and special-day numeric expectations and period definitions. [Reviewed correction][finance] · [R35 reports receipt expectations][r35-6-preview]

## Obligation register

All 39 Round 35 IDs retain their positions. One new ID, `R36-4.06`, makes 40 obligations. No eligible hosted proof closed. The first unmet boundary for each position is recorded above and each receipt is listed below. [Round 35 register][r35]

| ID | Position | Evidence needed and first unmet boundary |
| --- | --- | --- |
| `R23-2.04` | 2 | Exact-main anonymous gate. Preview owner must bind the immutable source and callback. |
| `R23-2.05` | 2 | Reciprocal scoped controls, cross-city positive and separate check-in. Preview, Auth and fixture binding open. |
| `R23-2.06` | 5.1 | Confirmed Outreach holder, shared with `R23-5.02`. Auth subject, effective grant and exact-main callback. |
| `R23-2.07` | 5.6 | Minden host, shared with `R23-5.09`. Auth, audited grant and exact-main callback. |
| `R23-3.10` | 3 | Canonical Ready preview and all three form blobs bound. Three canonical GETs stopped at CONNECT 403. Cloud policy owner restores reachability. |
| `R27-4.SIGNER-ERROR` | 4 | Inline Self error, highlight, focus, scroll and zero POST. Reviewed Minden correction requires the scoped release. SowGo and Champion Life routes returned CONNECT 403. |
| `R23-4.04` | 4 | Anonymous visitor route and accepted campaign-only record. CONNECT 403 and approved intake/challenge open. |
| `R23-4.05` | 4 | Fresh synthetic Parent receipt with two covered attendees. Intake and challenge open. Historical Parent case remains separately credited. |
| `R27-4.CONFIRMATION` | 4 | Received same-reference confirmation, required household and event content. Corrective release and controlled mail delivery binding. |
| `R36-4.06` | 4 | Production assignments are readable and correctly scoped. Eligible live origin, authorized assignment target and R36-4/R36-5 operator receipt. |
| `R23-4.08` | 4 | Volunteer accepted receipt, controlled inbox and campaign-only persisted record. CONNECT 403 and approved challenge open. |
| `R23-5.02` | 5.1 | Confirmed Outreach scoped app surfaces and denied unrelated campaign. Subject, grant and callback open. R36-5. |
| `R23-5.03` | 5.2 | Huntsville-only registration/check-in and Minden denial. Canonical identity and effective grant/audit confirmation and exact-main callback open. R36-5 owns the single hosted receipt. R36-2 stages its hosted scope evidence. |
| `R23-5.04` | 5.3 | Existing manager's permitted picker/workspace and unrelated-scope denial. Intended-scope attribution, audit and callback open. R36-5. |
| `R23-5.05` | 5.4 | Requested manager's intended scope and denied unrelated tenant. Auth subject, grant and callback open. R36-5. |
| `R23-5.07` | 5.5 | Bessemer-only registration and check-in, Huntsville and Minden denied. Mapping, subject, grant and callback open. R36-5. |
| `R23-5.09` | 5.6 | Minden-only read-only roster and summary. Auth subject, audited assignment and callback open. R36-5. |
| `R23-6.02` | 6 | Exact Partner app, backend, migration and A/B fixtures to bind, owned by Partner preview, backend and fixture operators. |
| `R23-6.03` | 6 | PP08 private storage denial and authorized digest parity. Partner prerequisites. |
| `R23-6.04` | 6 | PP09 designated areas for authorized test tenants. Partner prerequisites. |
| `R23-6.05` | 6 | PP10 required tags, tagged positive and untagged denial. Partner prerequisites. |
| `R23-6.06` | 6 | PP11 reciprocal foreign-scope denial. Partner prerequisites. |
| `R23-6.07` | 6 | PP12 scoped staff and participant views. Partner prerequisites. |
| `R23-6.08` | 6 | PP13 scoped content and authorized fixture digests. Partner prerequisites. |
| `R23-6.09` | 6 | PP14 tag removal with before, after and restored access. Partner prerequisites. |
| `R23-6.10` | 6 | PP15 session scope after link removal and restoration. Partner prerequisites. |
| `R23-6.11` | 6 | PP16 scoped drafts and publishing, with fixture restored. Partner prerequisites. |
| `R23-6.12` | 6 | PP17 one durable synthetic event registration and unchanged Auth count. Partner prerequisites. |
| `R23-6.13` | 6 | PP18 area designation and disabled finance workflows with unchanged counts. Partner prerequisites. |
| `R23-6.16` | 7 | Corrected leadership app, isolated backend, canonical ledger, comparison baseline and genuine reports-only role to bind. Preview, Auth and finance fixture owners. |
| `R23-6.17` | 7 | Leadership dashboard render. Leadership prerequisites. |
| `R23-6.18` | 7 | Canonical giving by fund. Leadership prerequisites. |
| `R23-6.19` | 7 | Period comparisons against approved baseline. Leadership prerequisites. |
| `R23-6.20` | 7 | Fund totals reconcile to $205. Leadership prerequisites. |
| `R23-6.21` | 7 | Two summary exports with only Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units), Net (Minor Units) and approved aggregates. Leadership prerequisites. |
| `R23-6.22` | 7 | Donor-detail denial `42501`. Leadership prerequisites. |
| `R23-6.23` | 7 | Refund-detail denial `42501`. Leadership prerequisites. |
| `R23-6.24` | 7 | Refund mutation denial `42501`, with fixture preserved. Leadership prerequisites. |
| `R23-6.25` | 7 | Merchant configuration denial `42501`. Leadership prerequisites. |
| `R23-6.26` | 7 | Staff administration denial `42501`, with fixture preserved. Leadership prerequisites. |

## Handoff verdict

| Item | Verdict | Closing evidence and action |
| --- | --- | --- |
| Effective-state determination | **PROVEN** | Restricted and enforced with one answering historical origin and nine denied origins. Exact-main branch is still empty. Cloud network and browser owners clear per-origin transport and Chromium trust. |
| R27-2 exact-main post-merge hosted acceptance | **NOT PROVEN, diagnosed-and-owned** | Position 2 is staged. The preview and Auth operators bind the eligible current-main deploy and ordinary callback. The scope and fixture operators bind the approved synthetic sessions. |
| R27-2 hosted backlog execution | **NOT PROVEN, diagnosed-and-owned** | The position-specific boundaries above control execution. R36-3, R36-4, R36-5 and R36-6 retain their line-owned actions. |
| Real-session rendering and scope | **NOT PROVEN, diagnosed-and-owned or named record gap per holder** | Position 5 is staged, with a record gap for the canonical 5.1 private scope binding. R36-5 owns the login receipt. The preview, Auth and access operators clear remaining binding and grant prerequisites. |
| One-pass staging | **PROVEN** | 40 hosted obligations staged across seven positions, with source and expected evidence, named prerequisites and measured dry-run boundaries. |

[r35]: https://github.com/eaglevisiondigital/championlife/blob/e8277f6fada7a682b6b5849af88d10e0b64cc901/docs/acceptance/round-35/r35-2-hosted-acceptance.md
[r36-3]: https://github.com/eaglevisiondigital/championlife/blob/31312237544c0cea5770080cfbcd8b9404c3c466/docs/acceptance/round-36/r36-3-pr178-scope-paths.md
[r36-4]: https://github.com/eaglevisiondigital/championlife/blob/a33d376229f6c333357190378909613df7c0861d/docs/acceptance/round-36/r36-4-minden-go-live.md
[r36-5]: https://github.com/eaglevisiondigital/championlife/blob/29fd1426d00023c61743edbf63b234b7d10766df/docs/acceptance/round-36/r36-5-named-access.md#closing-verdicts-and-one-pass-hosted-pack
[r35-6]: https://github.com/eaglevisiondigital/championlife/blob/0e4e6bee6b6dffe091f0ac3da6da5b4d82b0cafd/docs/acceptance/round-35/r35-6-closeout-consolidation.md
[r35-6-preview]: https://github.com/eaglevisiondigital/championlife/blob/0e4e6bee6b6dffe091f0ac3da6da5b4d82b0cafd/docs/acceptance/round-35/r35-6-partner-roddy.md
[r18]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[preview178]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[dashboard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[registration]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[minden]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[partner]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[finance]: https://github.com/eaglevisiondigital/championlife/commit/3420267bca845cb9ffce0a522e5c7934104bfe6c
