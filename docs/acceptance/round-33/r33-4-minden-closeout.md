# R33-4 Minden closeout

## Recovered Round 32 record and current code

GitHub resolved the Round 32 branch to `1adfce977a82e9caf7b531b720a4f99d655e3eeb`. The record states: “Round 31's refined implementation at `54bb2577b0294479a9411ab57d5529bf4360db07` superseded it. Round 32 adopted that eleven-file source and test tree at `376f1a6ea114b017ebd8af833c6296d25880b472` from `b77be3c225f3abd687abb73a84e48e574ee6f977`.” It also records that “The handoff made zero production writes, releases, intake submissions or email sends” and that “The earlier investigator reported the inbox and spam checked without a receipt.” The prior per-step record and its local outputs are preserved in the pinned Round 32 report. The private Round 32 owner transcript was unavailable to the establishment handoff. Its owner can supply the specific missing excerpts through an authorized private route. [R32-4 record][r32] · [Round 26 implementation][r26]

This branch adopts the refined implementation at `6a775965e82dfecc152af66fd2eb41429ed6b0a4` on main `b77be3c225f3abd687abb73a84e48e574ee6f977`. A tree comparison to the Round 31 and Round 32 implementation exited 0. Current Netlify project reads showed Champion Life deploy `6b0c4de11dd24fb07cc5c9ef`, main `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, current, ready and locked, and SowGo deploy `6b0c4e1365298161d49aa47d`, main `e778cf0a999be530a1648a45c8cb8217e719fdb7`, current and ready. The adopted implementation remains on the branch. [Candidate][candidate] · [Champion Life deploy][cl] · [SowGo deploy][sg]

The unchanged protection check exited 1 with `AssertionError [ERR_ASSERTION]: Protected production file: assets/css/outreach-registration.css`. Comparing all 449 protected paths against the exact candidate tree independently found 445 matches. The integration owner owns reviewing these four deliberate differences against the approved source. The intake release owner can then bind the reviewed assets, their pre-release baseline and rollback reference to an authorized corrective deploy. [Protected inventory check][inventory]

| Protected file | Expected blob | Candidate blob |
| --- | --- | --- |
| `assets/css/outreach-registration.css` | `6860c2fc46a40660ec5c8a8093e5444571a5bd40` | `e78bd68e7053855b3aa180b96cf8b282a6cb25ca` |
| `assets/js/outreach-registration-form.js` | `7bdd25824f46e209d8d695f209464ab836b36d5b` | `fac3e5b11b5d2f1b83db1816029c5c48b238a096` |
| `supabase/functions/outreach-registration-submit/gateway.mjs` | `d4b77fff5f98b2798c273b465211e29a2b2e0172` | `f521aa3292c591dbc8280c401b94f518b48756ee` |
| `supabase/functions/outreach-registration-submit/index.ts` | `5a3e794a9900bdcda06fadc68055a984c5e887da` | `3dacbbb0572b749d4865e3fbbf6168f15ac5be9f` |

## Confirmation, intake and assignment readback

The production Supabase inventory returned registration submit `ACTIVE` v4 and volunteer submit `ACTIVE` v3. The registration confirmation worker was absent. The scoped receipt infrastructure read returned `outbox=false`, `enqueue_function=false`, `enqueue_trigger=false`, `claim_rpc=false`, `result_rpc=false` and `active_registration_confirmation_schedules=0`. Resend reported the Champion Life sender domain `verified` with sending `enabled`. The four receipt contact fields were absent, including the host pastor display name required in the receipt. The Supabase release operator owns deploying the reviewed queue, gateway and retry worker and binding its schedule. The campaign and mail operators own entering the approved receipt contacts through the campaign system, binding sender credentials privately and supplying the approved project inbox for the proof. [Candidate SQL][sql] · [Renderer][renderer]

The first-hand Parent registration matched one public submitted household, two active attending members and one acknowledged Parent waiver v1 covering both. The scoped aggregate returned one submission audit, one held submission event, zero dispatch audits and zero dispatch events. The contemporaneous inbox check in the prior record found no message. This establishes the accepted live Parent path and the missing recorded dispatch. The earlier request's accepted row predates the queue and is excluded from replay. The candidate adds a scoped outbox entry in the same transaction as a successful new Minden registration, a background attempt and a retry worker. Its renderer uses the submitted adult name, email and phone, every attendee's name, the event, Minden, December 19, 2026, the host church and the configured host pastor, with phone-readable and printable check-in instructions. [Original investigation][r26-report] · [Candidate SQL][sql] · [Renderer][renderer]

Current production reported `registration_open`, attendee and volunteer intake enabled, waiver v1 required, zero campaign assignments and zero active assignments. R33-5 independently read zero effective host and coordinator assignments. The approved host and separate coordinator contact designations remain recorded. The grants depend on the Auth and scope actions in R33-5. [R33-5 branch][r33-5]

## Fresh local results

| Check | Output at the adopted code commit |
| --- | --- |
| `npm --prefix tools/backend-tests run test:registration-confirmation` | Exit 0, `tests 7`, `pass 7`, `fail 0`. Six JavaScript tests and eight passing isolated PostgreSQL cases collected as one test file. The fixture covered complete message content, campaign scoping, a stable retry identity, historical registrations and minimal public responses. |
| `node tools/backend-tests/outreach-registration.dom.mjs` | Exit 0, `107 Phase C DOM checks passed`. |
| Local mobile Chromium, actual HTML, CSS and scripts at 390 × 750 with intercepted service calls | Self moved from y=4990.58 to y=352.58–396.58 after 4638 px of scroll. Section 7 Signer Relationship had a solid 2 px outline, focus and `aria-invalid=true`. Its linked visible alert read “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” The entered child stayed in the form. Self made zero POSTs. Changing to Parent cleared the field error and one intercepted POST for two covered attendees rendered “YOU’RE REGISTERED!”. |
| Registration gateway and Huntsville DOM | Exit 0, `29 Phase C gateway checks passed`, eight key/mode cases, two challenge negatives and `25 Huntsville DOM/calendar checks passed`. |
| `npm --prefix tools/backend-tests run test:volunteer` | Exit 0, `29 volunteer gateway and email checks passed`, `17 field parity and public form behavior checks passed` and `16 volunteer staff DOM/security checks passed`. |
| Routing and build | Exit 0, `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks` and `PASS site build`. |

## Hosted boundary and staged order

R33-2 determined that the environment is partially effective and remains **BRANCH STILL EMPTY** for current-main hosted acceptance. The sole reachable custom host is the pre-merge PR #181 preview. This handoff independently ran seven signed-out GETs for the Minden path. Each returned `curl: (56) CONNECT tunnel failed, response 403` with `origin=000 proxy_connect=403 exit=56`. The Cloud Environment owner owns clearing the effective origin entries for `sowgo.org`, `championlifefwb.com`, `challenges.cloudflare.com` and the named public campaign API host in the pinned procedure. The archived visitor route and older signer guard job remain bound to their production releases. This round reached no hosted origin on the Minden path. [R33-2 branch][r33-2] · [Archived route job][routejob] · [Archived Self job][selfjob]

The seven probes were `/register`, `/go` and `/minden/` on SowGo, the Champion Life Minden registration and volunteer pages, the Turnstile client and the campaign REST origin. Read-only production preflight with unmatched synthetic sentinels passed on the three pinned selectors. Query A returned zero Minden, foreign campaign, accepted, attendee and matching-signature rows. Query B returned zero Self registrations. Query C returned zero matching pending applications and `receipt_provider_state=null`. The synthetic inputs and selectors remain pinned for the staged pass. [Canonical fixtures and selectors][queries]

1. **Visitor route** `R23-4.04` — Bind the published deploy IDs in a signed-out browser. Run the three SowGo routes and the two Champion Life forms. Record redirects, final headings, working campaign config, waiver v1 and genuine challenge load. Fresh GETs stopped at CONNECT.
2. **Self validation** `R27-4.SIGNER-ERROR` — On the reviewed corrected intake, use the staged synthetic adult and child with both covered, an independent case ID, and Self in a mobile viewport. Require the visible linked Section 7 alert, outline, focus, scroll, retained fields and zero submits. Query B must show zero matching registrations. Local DOM, Chromium and selector preflight passed.
3. **Attendee** `R23-4.05` — Use the pinned synthetic household with the project inbox, choose Parent, complete the genuine challenge and submit once. Require HTTP 200, accepted, two attendees and an R-reference. Query A must show one scoped public submission, two active attending members, one Parent waiver v1 covering both and zero foreign campaign rows. Resolve ambiguous responses by exact reference before retrying. Local gateway, database and selector preflight passed.
4. **Received confirmation** `R27-4.CONFIRMATION` — Use the case from step 3 after the authorized release and receipt setup. Inspect the actual same-reference Champion Life message in the approved inbox. Verify the sender, subject, submitted adult contact, all attendee names, event, city, date, host church, host pastor and check-in presentation. Keep the actual receipt in the owner's private evidence record. Local renderer and retry checks passed.
5. **Volunteer** `R23-4.08` — Use the pinned independent synthetic volunteer fixture and approved inbox. Complete the genuine volunteer challenge and submit once. Require HTTP 200, accepted, a V-reference and actual inbox delivery. Query C must show one pending Minden application and zero foreign matches. Local form, gateway and selector preflight passed.

## Closing table

| Item | State | Recorded evidence or closing action |
| --- | --- | --- |
| Fix disposition | PROVEN for code adoption | `6a775965e82dfecc152af66fd2eb41429ed6b0a4` carries the exact refined tree. |
| Received confirmation | NOT PROVEN, diagnosed-and-owned | Production has no confirmation worker, queue or schedule. The Supabase release, campaign and mail operators own the staged configuration and controlled inbox. Minden acceptance captures the actual received message. |
| Error highlighting on deployed form | NOT PROVEN, diagnosed-and-owned | Local Chromium observed inline alert, outline, focus and scroll with zero Self POSTs. The integration and intake release owners clear protected review and bind the corrective deploy. Minden acceptance repeats the case on that deploy after the host is reachable. |
| Fresh hosted visitor route | NOT PROVEN, diagnosed-and-owned and staged | Fresh GETs stopped at CONNECT 403. The Cloud Environment owner clears the listed origins and Minden acceptance runs the route with deploy IDs. |
| Fresh hosted attendee | NOT PROVEN, diagnosed-and-owned and staged | The release and mail operators bind the corrected intake and approved inbox. The Cloud Environment owner clears the intake and challenge, and Minden acceptance runs the settled synthetic case and selector. |
| Fresh hosted volunteer | NOT PROVEN, diagnosed-and-owned and staged | The mail operator binds the controlled inbox, the Cloud Environment owner clears the volunteer and challenge hosts, and Minden acceptance captures the scoped application and actual receipt. |
| Firsthand Parent acceptance and waiver | PROVEN | The operator's live success and fresh production aggregate agree on one public submission with two attendees and one acknowledged Parent signature under waiver v1. The earlier Self warning remains supported by the archived evidence. |
| Intermittent intake closure | NOT PROVEN, named record gap | The original session owner recovers the response, settings revision and deploy binding. On recurrence, the Minden acceptance owner captures the equivalent scoped evidence. |

Production reads were read-only. This handoff made zero release, configuration, assignment, intake or mail writes.

[r32]: https://github.com/eaglevisiondigital/championlife/blob/1adfce977a82e9caf7b531b720a4f99d655e3eeb/docs/acceptance/round-32/r32-4-minden-closeout.md
[r26]: https://github.com/eaglevisiondigital/championlife/commit/8b34ce47e232d00f7dad50bba0de0d6d79a96c79
[r26-report]: https://github.com/eaglevisiondigital/championlife/blob/8b34ce47e232d00f7dad50bba0de0d6d79a96c79/docs/acceptance/round-26/r26-4-minden-closeout.md
[candidate]: https://github.com/eaglevisiondigital/championlife/commit/6a775965e82dfecc152af66fd2eb41429ed6b0a4
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[inventory]: ../../../tools/backend-tests/nmi-integration-inventory.mjs
[sql]: ../../../supabase/release/outreach-registration-confirmations-forward.sql
[renderer]: ../../../supabase/functions/outreach-registration-submit/confirmation.mjs
[r33-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r33-2-hosted-acceptance
[r33-5]: https://github.com/eaglevisiondigital/championlife/tree/codex/r33-5-named-access
[routejob]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629
[selfjob]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343
[queries]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
