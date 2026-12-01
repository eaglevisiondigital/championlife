# R34-4 Minden closeout

## Round 33 record

GitHub resolved R33-4 to `53dc09ddac8cd9660e257be0dd386e7dd9d81651`. Its fix disposition reads “This branch adopts the refined implementation at `6a775965e82dfecc152af66fd2eb41429ed6b0a4` on main `b77be3c225f3abd687abb73a84e48e574ee6f977`. A tree comparison to the Round 31 and Round 32 implementation exited 0.” The same report says “The adopted implementation remains on the branch.” It quotes R32's disposition of the Round 26 follow-up: “Round 31's refined implementation at `54bb2577b0294479a9411ab57d5529bf4360db07` superseded it. Round 32 adopted that eleven-file source and test tree at `376f1a6ea114b017ebd8af833c6296d25880b472` from `b77be3c225f3abd687abb73a84e48e574ee6f977`.” The private owner transcript was unavailable. The committed report provides the per-proof and per-step record. [R33-4 report][r33] [R26-4 follow-up][r26]

R33-4 recorded “registration submit `ACTIVE` v4 and volunteer submit `ACTIVE` v3. The registration confirmation worker was absent.” It recorded one accepted public household with two active attendees and one acknowledged Parent waiver v1, one submission audit and one held submission event with “zero dispatch audits and zero dispatch events.” The operator's contemporaneous inbox check found no receipt. It recorded `registration_open`, both intakes enabled, waiver v1 and zero campaign and active assignments. Its protection check returned 445/449 matches. The report's six local test rows identify the exact adopted head, command outputs and the Chromium Self and intercepted Parent results. Its five staged steps identify the seven signed-out GET attempts that returned `origin=000 proxy_connect=403 exit=56`, the successful read-only selector rehearsals and the missing hosted observations. [R33-4 production, local and staged evidence][r33]

## Adopted code and release readback

`8f03b6628a94b218a5c39c4743aa2606c703b4ec` on `codex/r34-4-minden-closeout` adopts the refined eleven-file implementation. `git diff --exit-code 6a775965e82dfecc152af66fd2eb41429ed6b0a4 HEAD` exited 0 at the adoption commit. Netlify project reads returned `current` and `ready` for Champion Life deploy `6b0c4de11dd24fb07cc5c9ef` and SowGo deploy `6b0c4e1365298161d49aa47d`. The deploy records identify Champion Life main `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, production `locked=true`, and SowGo main `e778cf0a999be530a1648a45c8cb8217e719fdb7`, production. These are the pre-release deployment baselines. Neither deploy's source includes this candidate. [Adopted source][candidate] [Champion Life deploy][cl] [SowGo deploy][sg]

The unchanged `node tools/backend-tests/nmi-integration-inventory.test.mjs` exited 1 at `Protected production file: assets/css/outreach-registration.css`. A separate exact Git blob comparison across all 449 entries returned `445/449 pins matched`. The integration owner owns verifying the four intentional changes against the approved intake and gateway source. The intake release owner then binds the verified assets, baseline and rollback reference to a corrective deploy of the named form. The Supabase release operator owns the separately reviewed database and worker release. [Protected inventory check][inventory]

| Protected file | Expected Git blob | Adopted Git blob |
| --- | --- | --- |
| `assets/css/outreach-registration.css` | `6860c2fc46a40660ec5c8a8093e5444571a5bd40` | `e78bd68e7053855b3aa180b96cf8b282a6cb25ca` |
| `assets/js/outreach-registration-form.js` | `7bdd25824f46e209d8d695f209464ab836b36d5b` | `fac3e5b11b5d2f1b83db1816029c5c48b238a096` |
| `supabase/functions/outreach-registration-submit/gateway.mjs` | `d4b77fff5f98b2798c273b465211e29a2b2e0172` | `f521aa3292c591dbc8280c401b94f518b48756ee` |
| `supabase/functions/outreach-registration-submit/index.ts` | `5a3e794a9900bdcda06fadc68055a984c5e887da` | `3dacbbb0572b749d4865e3fbbf6168f15ac5be9f` |

## Production confirmation and campaign

The Champion Life Platform production inventory returned `outreach-registration-submit ACTIVE v4` and `outreach-volunteer-submit ACTIVE v3`. `outreach-registration-confirmations` was absent. The read-only receipt inventory returned `outbox=false`, `enqueue_function=false`, `enqueue_trigger=false`, `claim_rpc=false`, `result_rpc=false` and `active_registration_confirmation_schedules=0`. The Resend sender domain `auth.championlifefwb.com` returned `Status: verified` and `Sending: enabled`. The Minden campaign returned `receipt_host_configured=false` and `configured_receipt_contacts=0` of four. Provider-domain verification establishes the sender-domain state. It does not establish live worker configuration or delivery. [Production project][supabase]

The approved reference case at `00:39:14 CST` on December 1 matched `matched_rows=1`, `public_submitted_rows=1`, `active_attendees=2`, `covering_parent_waivers=1`, `submission_audits=1`, `held_submission_events=1`, `dispatch_audits=0` and `dispatch_events=0`. This corroborates the operator's reported Parent success and the absence of recorded dispatch. The prior operator inbox check found no actual confirmation. The original Self run reported the error banner at Submit. The archived Self-signer check establishes blocking and guidance on the published release. Fresh hosted review of field-level behavior remained blocked this round. [Archived Self job][selfjob] [R33-4 reference record][r33]

The release SQL queues new Minden household receipts in the successful registration transaction, using the accepted registration and attendee snapshot. The gateway starts a background attempt after acceptance, the authenticated worker retries via the claim and result RPCs, and a stable outbound key preserves ambiguous provider retries. The plain-text and phone-readable HTML renderer identifies Champion Life as sender and includes the submitted adult name, email and phone, every attendee name, the event, city, local December 19 date, the host church, configured host pastor and the reference. It gives instructions to show the message on a phone or print it for check-in. The historical reference case predates the queue and the tested forward change leaves it untouched. The Supabase release operator owns applying the reviewed queue and RPCs, deploying the gateway and worker, and binding the authenticated schedule. The campaign operator owns setting the approved receipt contacts, and the mail operator owns binding the required server-side configuration and identifying the approved controlled inbox. The acceptance operator then takes a fresh staged case from receipt through actual inbox delivery. [Release SQL][sql] [Receipt sender and formatter][renderer]

The same campaign read returned `status=registration_open`, `attendee_intake=true`, `volunteer_intake=true`, `waiver_required=true`, `waiver_version=1`, `assignments=0`, and `effective_assignments=0`. R34-5 independently reported both effective role assignments at zero. The approved host and separate coordinator contact remain on the access record. No assignment disagreement surfaced. [R34-5 branch][r34-5]

## Fresh local checks on the adopted source

| Check | Output |
| --- | --- |
| `npm --prefix tools/backend-tests run test:registration-confirmation` | Exit 0, `tests 7`, `pass 7`, `fail 0`. Six JavaScript tests and eight passing isolated PostgreSQL cases reported as one test file. |
| `node tools/backend-tests/outreach-registration.dom.mjs` | Exit 0, `107 Phase C DOM checks passed`. |
| Local Chromium, actual page HTML, CSS and scripts, 390 × 750, synthetic campaign and intercepted network | The Self case retained the household and sent zero POSTs. The Section 7 Signer Relationship control gained focus, `aria-invalid=true` and a `solid` `2px` outline, and the page scrolled from y=4950 to y=4638, placing the control inside y=352.58–396.58. The linked, visible alert read “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” Changing to Parent cleared the invalid marker, sent one intercepted two-attendee POST and rendered “YOU’RE REGISTERED!”. |
| Gateway and Huntsville DOM | Exit 0, `29 Phase C gateway checks passed`, eight key/mode combinations, two expired or invalid challenge checks and `25 Huntsville DOM/calendar checks passed`. |
| `npm --prefix tools/backend-tests run test:volunteer` | Exit 0, `29 volunteer gateway and email checks passed`, `17 field parity and public form behavior checks passed`, `16 volunteer staff DOM/security checks passed`. |
| Routing and build | Exit 0, `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks` and `PASS site build`. |

## Hosted boundary and one-pass staging

R34-2 concluded partially effective, **BRANCH STILL EMPTY** for current hosted acceptance. This handoff independently ran seven GETs: `/register`, `/go` and `/minden/` on `sowgo.org`, the exact Minden attendee URL and `/minden-serve` on `championlifefwb.com`, the Turnstile script on `challenges.cloudflare.com`, and `/rest/v1/` on `exdocjbmylgxssanymjk.supabase.co`. Each returned `origin=000 proxy_connect=403 exit=22` under `curl -fsSL`. The Cloud Environment owner owns admitting those four required origins in this environment. The historical visitor route observation remains tied to its published deploys. [R34-2 branch][r34-2] [Archived route job][routejob]

The three pinned production selectors ran read-only against new unmatched synthetic sentinels. A returned `minden_rows=0 other_campaign_rows=0 accepted_minden_rows=0 active_attending=0 matching_parent_signatures=0`. B returned `self_fixture_registrations=0`. C returned `minden_rows=0 other_campaign_rows=0 pending_minden_rows=0 receipt_provider_state=null`. Their fixture inputs, positive expectations and reconciliation instructions remain pinned. [Canonical staged fixtures and selectors][queries]

1. **Visitor route, `R23-4.04`.** On the current published deploys follow the three signed-out SowGo routes through to the attendee form and open the volunteer form. Capture redirects, headings, live campaign configuration, waiver v1, and genuine challenge load. Local routing passed and the seven hosted GETs stopped at CONNECT.
2. **Self validation, `R27-4.SIGNER-ERROR`.** On the reviewed corrective form use the staged independent Self household with a covered child. Capture the visible linked alert, outline, focus, scroll, retained fields and zero POSTs. Require zero rows in selector B. Local Chromium and read-only selector preparation passed.
3. **Parent attendee, `R23-4.05`.** Use the staged adult and child with the approved controlled inbox and independent run ID. Complete the genuine challenge and submit once. Require HTTP 200, accepted, two attendees, an R-reference and the matching selector A results under Minden and zero foreign matches. Resolve ambiguity on the original exact fixture before retrying. The gateway, isolated database and read-only selector preparation passed.
4. **Confirmation, `R27-4.CONFIRMATION`.** Match the staged Parent case's actual delivered Champion Life inbox message by reference. Capture sender, subject, primary adult name/contact, complete attendee names, event/city/date, host and check-in presentation in the private owner record. The local renderer and retry checks passed. The worker, queue, contacts, secure binding and controlled inbox remain the production prerequisites.
5. **Volunteer, `R23-4.08`.** Use the independent staged synthetic volunteer and approved project inbox. Complete the genuine volunteer challenge and submit once. Require HTTP 200, accepted, a V-reference, one scoped pending application with zero foreign matches in selector C and the actual inbox message. The local gateway, form and read-only selector preparation passed.

## Verdict table

| Item | Verdict | Evidence or closing action |
| --- | --- | --- |
| Fix disposition | PROVEN for code adoption | `8f03b6628a94b218a5c39c4743aa2606c703b4ec` carries the exact Round 33 refined tree. The intake release owner can bind the verified assets after the integration owner clears the four protected changes. |
| Received confirmation | NOT PROVEN, diagnosed-and-owned | Production lacks the worker, queue and schedule, and the scoped reference returns zero dispatch audits/events. The Supabase, campaign and mail operators clear the named release and configuration prerequisites, and acceptance captures the actual same-reference inbox message. |
| Error highlighting on deployed intake | NOT PROVEN, diagnosed-and-owned and staged | Local mobile Chromium observed the required behavior. The integration and intake release owners clear the four protected changes and bind the corrected deploy, the Cloud Environment owner clears the named origins, and acceptance runs the Self case on that deploy. |
| Fresh hosted visitor route | NOT PROVEN, diagnosed-and-owned and staged | Seven fresh GETs stopped at CONNECT 403. The Cloud Environment owner admits the named origins and acceptance records the published redirects, configuration and challenge. |
| Fresh hosted attendee | NOT PROVEN, diagnosed-and-owned and staged | The intake release, mail and Cloud Environment owners bind the corrected intake, approved project inbox and named origins. Acceptance submits one staged Parent case and captures its scoped readback. |
| Fresh hosted volunteer | NOT PROVEN, diagnosed-and-owned and staged | The mail and Cloud Environment owners bind the approved inbox and origins, then acceptance captures the scoped application and delivery. |
| Firsthand Parent success and waiver | PROVEN | The operator's accepted live test and fresh scoped production aggregate agree on one public submitted household, two active attendees and one acknowledged Parent waiver v1 covering both. |
| Intermittent intake closure | NOT PROVEN, named record gap | The original session owner recovers the affected response, settings revision and deploy binding. On recurrence, acceptance captures those exact records for the campaign. |

All production reads were read-only. There were zero releases, configuration changes, assignment changes, hosted submissions or sends.

[r33]: https://github.com/eaglevisiondigital/championlife/blob/53dc09ddac8cd9660e257be0dd386e7dd9d81651/docs/acceptance/round-33/r33-4-minden-closeout.md
[r26]: https://github.com/eaglevisiondigital/championlife/commit/8b34ce47e232d00f7dad50bba0de0d6d79a96c79
[candidate]: https://github.com/eaglevisiondigital/championlife/commit/8f03b6628a94b218a5c39c4743aa2606c703b4ec
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[inventory]: ../../../tools/backend-tests/nmi-integration-inventory.mjs
[sql]: ../../../supabase/release/outreach-registration-confirmations-forward.sql
[renderer]: ../../../supabase/functions/outreach-registration-submit/confirmation.mjs
[supabase]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[r34-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r34-2-hosted-acceptance
[r34-5]: https://github.com/eaglevisiondigital/championlife/tree/codex/r34-5-named-access
[routejob]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629
[selfjob]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343
[queries]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
