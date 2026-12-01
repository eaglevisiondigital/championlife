# Round 34 hosted acceptance and one-pass pack

**PARTIALLY EFFECTIVE. BRANCH STILL EMPTY for exact-main hosted acceptance.** The environment admits the historical PR #181 preview. Its Netlify source is `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Current GitHub main is `b77be3c225f3abd687abb73a84e48e574ee6f977`. Zero qualifying exact-main hosted acceptance cases ran. The 39 obligations remain staged in the same seven positions. [Main][main] · [PR #181 deploy][preview181]

## Round 33 establishment

R33-2 concluded, “**PARTIALLY EFFECTIVE. BRANCH STILL EMPTY for acceptance on current main.** The enforced allowlist contains one origin, the immutable PR #181 deploy. It answers on pre-merge source. Three original origins and five additional origins returned CONNECT 403. All 39 obligations remain in their seven original positions. Zero qualifying hosted acceptance cases ran against current main.” GitHub resolves the R33-2 branch at `dc2ed2b20fa1d32dfe984fd662bf918161b20423`. The committed pack is `docs/acceptance/round-33/r33-2-hosted-acceptance.md`, and its fourth original origin is `sowgo.org`. It carried four local suites and both Chromium harness syntax checks. Its prerequisites included the exact-source deploy and ordinary callback, managed transport and browser trust, authorized fixtures and scoped holder sessions, genuine challenge, and mail receipt. Its 5.2 holder receipt was assigned to R33-5. [R33-2][r33] · [R33-5][r33-access] · [R34-1][r34-1]

R18-2 quoted `allowed_hosts=[]` and “curl: (56) CONNECT tunnel failed, response 403.” It diagnosed the effect of restricted policy at CONNECT and assigned the configuration and enforcement readback to the Cloud Environment configuration owner. Historical approval-to-enforcement event recovery was assigned to the Cloud Environment platform operator. Its archived Chromium job reported “PASS hosted anonymous gate HTTP 200 and Sign In to Continue; no campaign list or totals.” The historical synthetic city renders, reciprocal denials and picker ran with a substituted Auth adapter against the pre-merge preview. [R18-2 diagnosis][r18] · [Archived Chromium job][job181]

## Effective state and kept boundaries

The opening Cloud environment status read reported `observed_phase=running`, `connectivity=connected`, and the following network policy.

```json
{"mode":"restricted","state":"enforced","allowed_hosts":["6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app"],"presets":["package_managers"]}
```

The first four entries are the original probe set. The table records normal HTTPS GETs through the configured proxy. Each denied route returned curl exit `56` and “CONNECT tunnel failed, response 403.”

| Origin | Opening result | Route coverage |
| --- | --- | --- |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | `CONNECT 200 HTTP 200`, exit 0 | `/`, staff dashboard and ordinary login entry |
| `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` | `CONNECT 403 HTTP 000` | Historical control `/` |
| `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` | `CONNECT 403 HTTP 000` | Literal historical control `/` |
| `sowgo.org` | `CONNECT 403 HTTP 000` | `/`, `/register`, `/go`, `/minden/` |
| `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` | `CONNECT 403 HTTP 000` | Canonical `/bessemer/`, `/huntsville/`, `/huntsville/es/` |
| `main--championlifechurch.netlify.app` | `CONNECT 403 HTTP 000` | Staff dashboard, ordinary login entry and `/staff-giving-pastor.html` |
| `championlifefwb.com` | `CONNECT 403 HTTP 000` | `/register` and `/minden-serve` |
| `challenges.cloudflare.com` | `CONNECT 403 HTTP 000` | Public challenge origin `/` |
| `exdocjbmylgxssanymjk.supabase.co` | `CONNECT 403 HTTP 000` | Backend origin `/` |
| `supabase.com` | `CONNECT 403 HTTP 000` | Console entry `/dashboard`. R34-5 owns the production Auth Users route readback. |

The nine original and supplementary R33-2 origins kept their prior outcomes. The Auth console entry is an additional probe covering the existing position 5 prerequisite. For each denied host in this table, the Cloud Environment network policy owner reconciles the already published scoped environment configuration with the enforced destinations and supplies a successful CONNECT readback on the applicable route. The browser runtime owner restores the managed certificate trust. Chromium `156.0.8078.79` launched with verification enabled and reported `page.goto: net::ERR_CERT_AUTHORITY_INVALID` on the admitted PR #181 dashboard. The read-only curl GET of that historical dashboard returned the title “Registration & Check-In · Champion Life.” [R33 comparison][r33] · [R34-5][r34-5]

GitHub advertised main at `b77be3c225f3abd687abb73a84e48e574ee6f977`. The answering source and that SHA differ at 254 paths. Netlify authenticated deploy reads returned these source bindings.

| Deploy | Returned state | Returned source |
| --- | --- | --- |
| `6b0d6b934ca9d250a75ceb0c` | `ready`, `deploy-preview`, `review_id=181` | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` |
| `6b0c4de11dd24fb07cc5c9ef` | `ready`, `production`, branch `main`, `locked=true` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` |
| `6b0c22ecd8ca064a7ef8eff5` | `ready`, `deploy-preview`, `review_id=178` | `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` |

The preview operator must supply the Ready immutable deploy ID and receipt for current main. The Auth operator must bind its ordinary same-origin callback. [Main][main] · [PR #181 deploy][preview181] · [Published deploy][published] · [Canonical registration deploy][preview178]

At 07:09:48 CST on December 1, 2026, the Cloud status read `observations_current=true` and `spec_revision=observed_spec_revision=1` with the same enforced policy. Ten fresh route checks returned one CONNECT 200 / HTTP 200 and nine CONNECT 403 / HTTP 000, matching the host-by-host outcomes above. The backend check used `/auth/v1/health` and the Auth console check used `/dashboard/project/exdocjbmylgxssanymjk/auth/users`. GitHub still advertised the same main SHA. Exact-main acceptance remains **BRANCH STILL EMPTY** with partial reachability.

## Prerequisites and clearing owners

| Input | Owner | State and clearing action |
| --- | --- | --- |
| Exact source and local tools | Acceptance engineer | Satisfied at main `b77be3c225f3abd687abb73a84e48e574ee6f977`, with Node `v24.22.3`, both harnesses parsing and Chromium launched. |
| Managed HTTPS and browser trust | Cloud network policy and browser runtime owners | Open. Qualify the named routes and browser trust, with each result recorded. |
| Dashboard deploy and Auth route | Champion Life preview and Auth operators | Open. Bind a Ready immutable current-main deploy and ordinary callback. |
| SowGo synthetic roles | SowGo scope and fixture operators | Open. Bind the approved isolated backend and authorized Huntsville-only, Minden-only and cross-city fixtures. |
| Path B accepted frontend | Registration integration and preview operators | Open. Close exact candidate CI and reviewed pin scope via R34-3. Bind the approved candidate frontend to a Ready reachable preview or the authorized successor. |
| Minden attendee and volunteer intake | Corrective release, campaign and fixture operators | Open. Bind the reviewed Minden correction, published waiver v1, open campaign and approved controlled fixture and challenge. |
| Minden receipt delivery | Corrective release, database, mail, campaign and fixture operators | Open. Bind the supported sender, consent-gated worker/trigger/outbox and scheduling path, campaign metadata and controlled inbox. R34-4 owns the received-message evidence. |
| Six genuine holder sessions | R34-5, Outreach access, Auth, grant and preview operators | Open. Bind the canonical subject, approved attributable scope and genuine callback session for each role. R34-5 owns the sole 5.2 holder receipt. |
| Partner PP08–PP18 | Partner preview/Auth, backend and fixture operators | Open. Supply the immutable app and callback, isolated migration `20261129160458`, approved reciprocal A/B fixtures and restoration baseline. |
| Leadership reports | Repository integration, Champion Life preview/Auth and finance fixture operators | Open. Admit the reviewed correction, qualify the reports-only deployment and callback, and supply the canonical ledger plus approved numeric payment-method and special-day expectations with period bounds. |

## One-pass execution and observed boundaries

Run positions 1–7 in order. Check the named source, transport and authorized fixture before each dependent action. Stop a position at its first unmet prerequisite and continue to the next independent position. Record actual receipts, identity bindings and test contact values in the authorized private record. Use a scoped approved fixture and a controlled inbox for state-changing proof steps.

1. **Exact source and transport.** Resolve GitHub main and compare the Ready immutable deploy's commit to it. Verify the applicable HTTPS route with the configured proxy and open it with standard Chromium certificate verification. The Round 34 local runs exited 0 with “94 Phase C DOM checks passed,” “95 Phase C database/security checks passed,” “PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks” and “PASS exact partner-only SowGo policy, retained configuration, CORS negatives and bounded shared gateway.” `node --check` passed for both dashboard and outreach login browser harnesses. The current-main alias returned CONNECT 403 and the admitted historical browser navigation stopped at `net::ERR_CERT_AUTHORITY_INVALID`.
2. **SowGo exact-main anonymous gate and scope.** Open `/staff-outreach-registration.html` on the Ready exact-main deploy signed out. Capture HTTP 200 and “Sign In to Continue,” with zero visible picker or attendance totals. Bind the approved Huntsville synthetic campaign `031beee0-42a4-4000-8000-000000000001` and Minden synthetic campaign `031beee0-42a4-4000-8000-000000000002` on the authorized isolated backend. Verify single-city pickers, Huntsville counts 8/11/4/15 and Minden counts 2/2/1/3, reciprocal scoped denial with zero totals, cross-city positive and distinct event-day check-in. Use allowed ordinary synthetic Auth sessions and record server and rendered results. Real Outreach and Huntsville holder outcomes run only at 5.1 and 5.2 with R34-5. The main alias dashboard and `/outreach-login.html?next=%2Fstaff-outreach-registration.html` both returned CONNECT 403. Exact-main deploy and approved scoped sessions remain unbound. [Reviewed dashboard harness][dashboard]
3. **Path B registration frontend.** Qualify deploy `6b0c22ecd8ca064a7ef8eff5` or an eligible successor carrying the forms reviewed on candidate `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. Capture HTTP 200 on `/bessemer/`, `/huntsville/`, `/huntsville/es/` in order, locales en/en/es, and campaigns `bessemer_al_2026`, `huntsville_al_2026`, `huntsville_al_2026`. Expected inline SHA-256 values are `f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9`, `c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5` and `63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e`. Run the reviewed synthetic browser procedure, capturing a retriable error, correct relationship payload, confirmation and resource links, and zero OTP, storage or external writes. Rebind to the exact reviewed source after any authorized merge. All three canonical GETs returned CONNECT 403. Registration integration and CI retain the protected-file gates. [Registration harness][registration] · [Archived Chromium job][job178] · [R34-3][r34-3]
4. **Minden visitor, signer, attendee, confirmation and volunteer.** Qualify the corrective source after the four protected source differences recorded by R34-4 are reviewed. Bind the approved candidate from R34-4, locally adopted at `8f03b6628a94b218a5c39c4743aa2606c703b4ec`, and campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` (`minden-2026`) with waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` version 1. Verify that `/register`, `/go` and `/minden/` reach the open signed-out intake with correct host, venue and waiver. Use the approved synthetic adult and child fixture with child coverage and set the signer to Self. Capture the inline error, highlight, focus, scroll, retained values and zero invalid POSTs. Correct to Parent, complete the genuine `outreach-registration` challenge and submit once. Require HTTP 200 and one R-reference, two attendees, one Parent signature, waiver v1 and zero unrelated-campaign or Self-signed rows. Inspect the approved controlled inbox for an actual received Champion Life check-in message matched to that reference. Record the primary adult, contact, each attendee, Minden, Saturday December 19, 2026, Living Word Minden, host Pastor Trey Waller and phone/print presentation in the private receipt. Separately use the approved synthetic volunteer and controlled inbox at `/minden-serve`. Complete the genuine `minden_volunteer` challenge. Require one HTTP 200 V-reference, one pending campaign-only record and an actual received acknowledgment. Route, challenge and backend preflights all returned CONNECT 403. R34-4 observed the 2 px outline, focus, scroll, retained household, and zero invalid POSTs locally. Its production inventory found no confirmation worker, outbox, trigger, claim or result and zero active confirmation schedules. Release, backend and mail operators clear those named prerequisites. [Approved fixture and readback procedures][minden] · [R34-4][r34-4]
5. **Named holders, authorized grants and scope.** Bind each holder's approved subject and audited grant from R34-5 and use `/outreach-login.html?next=%2Fstaff-outreach-registration.html` on the same eligible deploy. Stage 5.1 confirmed Outreach staff with picker, registration, check-in and unrelated campaign denied. Stage 5.2 Huntsville lead with Huntsville picker and distinct registration and check-in, with Minden denied. Stage 5.3 existing manager with approved workspace and unrelated scope denied. Stage 5.4 requested manager with SowGo workspace and unrelated tenant denied. Stage 5.5 authorized Bessemer lead with Bessemer registration and check-in and Huntsville and Minden denied. Stage 5.6 Minden host with Minden-only read-only roster and summary, no export, corrections, writes or check-in, and Huntsville denied. Capture 6 separately attributed ordinary hosted receipts with deploy/source and scoped rendered evidence in the private record. R34-5 owns all six and holds 5.1 as a private binding record gap. Other roles retain their distinct subject and scope operator actions. The ordinary main alias Auth entry returned CONNECT 403. The approved source and callback are unbound and 0/6 holder receipts qualified. [R34-5][r34-5]
6. **Partner PP08–PP18.** Use the immutable app and Auth callback matched to `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, isolated backend at migration `20261129160458`, and controlled reciprocal A/B synthetic sessions and restoration baseline. Run the reviewed manifest in order, record each case's scope, authorized render or deny, digest/count parity and fixture restoration as applicable. GitHub confirmed the branch SHA and local preflight resolved all ordered IDs PP08 through PP18. No eligible app/fixture binding was available for the first qualifying app and callback GET. [Partner manifest][partner] · [R34-6][r34-6]
7. **Roddy leadership reports.** Qualify the corrected deploy and approved backend for `/staff-giving-pastor.html` with export blob `251d2a3c06120e5b1faf0b4a5b25bf2ee65884d1`, reports-only synthetic session and ledger of Main $140, Youth $30, Kids $20, Outreach $15. Verify period controls and selected/prior bounds, card-only, combined cash/check, designated special-day values, net and gross 20,500 cents, both totals-only exports and approved denied actions with unchanged fixture. Exact-main blob `c27c640a9098bc2053f0066731052f1868fec5c0` differs from the reviewed correction. Reports GET returned CONNECT 403. Finance fixture owner recovers the approved numeric expected results for the payment-method and special-day cases. [Reviewed correction][finance] · [R34-6][r34-6]

## Obligation register and delta

The 39 Round 33 IDs and seven original positions are retained. Zero obligations were added, removed or moved. Fresh Round 34 evidence updates source, transport and browser boundaries at positions 1–5 and 7, supports the canonical Path B source receipt at 3, adds the Auth console preflight to position 5, and revalidates the Partner manifest and Roddy asset bindings at 6–7. R34-4 owns the Minden candidate and receipt bindings. R34-5 owns all six holder receipts. R34-6 owns Partner and Roddy closing statements. All entries below remain **NOT PROVEN** for hosted acceptance and have the corresponding position's clearing owner and action above.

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
| `R23-4.08` | 4 | Volunteer accepted receipt, controlled inbox and campaign-only persisted record. CONNECT 403 and approved challenge open. |
| `R23-5.02` | 5.1 | Confirmed Outreach scoped app surfaces and denied unrelated campaign. Subject, grant and callback open. R34-5. |
| `R23-5.03` | 5.2 | Huntsville-only registration/check-in and Minden denial. Canonical identity and effective grant/audit confirmation and exact-main callback open. R34-5 owns the single hosted receipt. R34-2 stages its hosted scope evidence. |
| `R23-5.04` | 5.3 | Existing manager's permitted picker/workspace and unrelated-scope denial. Intended-scope attribution, audit and callback open. R34-5. |
| `R23-5.05` | 5.4 | Requested manager's intended scope and denied unrelated tenant. Auth subject, grant and callback open. R34-5. |
| `R23-5.07` | 5.5 | Bessemer-only registration and check-in, Huntsville and Minden denied. Mapping, subject, grant and callback open. R34-5. |
| `R23-5.09` | 5.6 | Minden-only read-only roster and summary. Auth subject, audited assignment and callback open. R34-5. |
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

| Item | Verdict | Closing form |
| --- | --- | --- |
| Effective-state determination | PROVEN | Partial policy and transport, with the reachable historical preview identified separately from exact-main acceptance. |
| R27-2 exact-main post-merge hosted acceptance | NOT PROVEN | **Diagnosed-and-owned.** Position 2. The preview and Auth operators bind the immutable exact-main source and callback. The Cloud and fixture operators clear transport, trust and authorized synthetic session prerequisites. |
| R27-2 hosted backlog execution | NOT PROVEN | **Diagnosed-and-owned.** Positions 2–7. Cloud policy and browser owners clear per-host transport and certificate trust. The remaining line owners bind the named source, Auth, fixture, release and inbox inputs described above. |
| Real-session remainders | NOT PROVEN | Positions 5.1, 5.2 and 5.6 retain the specific R34-5 record gap or operator-owned actions. R34-5 is the sole owner of the Huntsville holder receipt. |
| One-pass staging | PROVEN | 39 retained obligations in seven positions. Each preflight result, named prerequisite, owner and required evidence is stated above. |

[r33]: https://github.com/eaglevisiondigital/championlife/blob/dc2ed2b20fa1d32dfe984fd662bf918161b20423/docs/acceptance/round-33/r33-2-hosted-acceptance.md
[r33-access]: https://github.com/eaglevisiondigital/championlife/blob/acf0653cc321cfbced8d9413fa8cdd56159a4ba3/docs/acceptance/round-33/r33-5-named-access.md
[r18]: https://github.com/eaglevisiondigital/championlife/blob/489adc4f4fc951b1ed2cb3af33f777c5583e8eb1/docs/acceptance/round-18/r18-2-network-diagnosis.md
[r34-1]: https://github.com/eaglevisiondigital/championlife/tree/codex/r34-1-round33-establishment
[r34-3]: https://github.com/eaglevisiondigital/championlife/tree/codex/r34-3-pr178-scope-paths
[r34-4]: https://github.com/eaglevisiondigital/championlife/tree/codex/r34-4-minden-closeout
[r34-5]: https://github.com/eaglevisiondigital/championlife/tree/codex/r34-5-named-access
[r34-6]: https://github.com/eaglevisiondigital/championlife/tree/codex/r34-6-closeout-consolidation
[job181]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519039670/job/142202455640
[job178]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[published]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[preview178]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[dashboard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/sowgo-hosted-dashboard.browser.mjs
[registration]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[minden]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[partner]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[finance]: https://github.com/eaglevisiondigital/championlife/commit/3420267bca845cb9ffce0a522e5c7934104bfe6c
