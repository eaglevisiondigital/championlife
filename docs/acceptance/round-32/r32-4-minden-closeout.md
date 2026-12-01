# R32-4 Minden closeout

## Code and release state

Round 26 implemented confirmation and field validation at `8b34ce47e232d00f7dad50bba0de0d6d79a96c79`. Round 31's refined implementation at `54bb2577b0294479a9411ab57d5529bf4360db07` superseded it. Round 32 adopted that eleven-file source and test tree at `376f1a6ea114b017ebd8af833c6296d25880b472` from `b77be3c225f3abd687abb73a84e48e574ee6f977`. `git diff --exit-code 54bb2577b0294479a9411ab57d5529bf4360db07 376f1a6ea114b017ebd8af833c6296d25880b472` exited 0. [Round 31 record][r31]

Netlify identified the current Champion Life production deploy as `6b0c4de11dd24fb07cc5c9ef`, `ready`, `locked=true`, on main `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, published November 29 at 10:08 a.m. CST. This deployed source predates the candidate. The handoff made zero production writes, releases, intake submissions or email sends. [Current Champion Life deploy][deploy]

The unchanged protected inventory check exited 1 at `AssertionError [ERR_ASSERTION]: Protected production file: assets/css/outreach-registration.css`. Independent comparison covered all 449 protected paths and matched 445. These four intentional code changes require protected baseline review by the integration owner before the intake release owner can bind the corrective release and rollback reference. [Inventory check][inventory]

| Protected path | Expected Git blob | Candidate Git blob |
| --- | --- | --- |
| `assets/css/outreach-registration.css` | `6860c2fc46a40660ec5c8a8093e5444571a5bd40` | `e78bd68e7053855b3aa180b96cf8b282a6cb25ca` |
| `assets/js/outreach-registration-form.js` | `7bdd25824f46e209d8d695f209464ab836b36d5b` | `fac3e5b11b5d2f1b83db1816029c5c48b238a096` |
| `supabase/functions/outreach-registration-submit/gateway.mjs` | `d4b77fff5f98b2798c273b465211e29a2b2e0172` | `f521aa3292c591dbc8280c401b94f518b48756ee` |
| `supabase/functions/outreach-registration-submit/index.ts` | `5a3e794a9900bdcda06fadc68055a984c5e887da` | `3dacbbb0572b749d4865e3fbbf6168f15ac5be9f` |

## Confirmation receipt

The historical live Parent acceptance was reconfirmed from a read-only production aggregate. The submitted public household, two active attendees and the acknowledged Parent waiver v1 covering both were present. The submission had its audit and held event, with zero dispatch audit and event records. The earlier investigator reported the inbox and spam checked without a receipt. The candidate queues new accepted registrations transactionally. Existing registrations predate the queue and stay outside replay. [Round 31 evidence][r31]

Fresh production management and SQL reads returned registration submit `ACTIVE` v4, volunteer submit `ACTIVE` v3, and no registration confirmation function. The outbox, enqueue function, enqueue trigger, claim RPC and result RPC each returned `false`, and active matching schedules returned `0`. Resend reported the Champion Life sender domain `verified` with sending `enabled`. The four receipt contact fields, including the required host display setting, were absent. The release owner owns deploying the reviewed, campaign-scoped receipt code and connecting its schedule. The campaign and mail operators own setting the approved receipt contact configuration and binding an authorized controlled inbox for the first receipt proof. Candidate rendering uses submitted primary adult name, email and phone, all submitted attendee names, event name, city and civil date, host church, the configured host pastor, and a phone-readable and printable check-in reference. [Forward SQL][sql] · [Renderer][renderer]

## Local verification

| Check | Observed result on the adopted tree |
| --- | --- |
| `npm --prefix tools/backend-tests run test:registration-confirmation` | Exit 0, `tests 7`, `pass 7`, `fail 0`. Six JavaScript subtests plus the database test file containing eight passing PostgreSQL scenarios. The isolated checks covered the complete message, a once-only scoped queue, retry identity, the minimal public response and no historical backfill. |
| `node tools/backend-tests/outreach-registration.dom.mjs` | Exit 0, `107 Phase C DOM checks passed`. The local Self case produced a linked inline error in `7. Signature`, retained the form, focused and requested a centered scroll to the signer field, and made no submission. Parent correction cleared the error and rendered the receipt after a single intercepted submit. |
| Mobile Chromium at 390 × 750 with actual candidate HTML, style and script and intercepted service calls | Exit 0. Self moved from y=4990.58 to y=352.58–396.58 with 4638 px of scroll, a `solid 2px` outline, focus and `aria-invalid=true`. The linked alert was visible and read “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” Zero POSTs occurred for Self. Parent cleared the error, made one intercepted POST for two attendees, and rendered `YOU’RE REGISTERED!`. |
| Registration gateway and Huntsville DOM | Exit 0, `29 Phase C gateway checks passed`, eight acceptance key/mode combinations, two challenge negatives and `25 Huntsville DOM/calendar checks passed`. |
| Volunteer gateway and DOM | Exit 0, `29 volunteer gateway and email checks passed`, `17 field parity and public form behavior checks passed` and `16 volunteer staff DOM/security checks passed`. |
| Routing and build | Exit 0, `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks` and `PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection`. |

## Deployed acceptance boundary and order

The signed-out probe chain stopped on all seven GETs at `curl: (56) CONNECT tunnel failed, response 403` / `origin=000`. It covered `sowgo.org/register`, `sowgo.org/go`, `sowgo.org/minden/`, the Champion Life intake and volunteer pages, the challenge CDN and the campaign API. The cloud environment owner owns the effective host policy for these targets. The archived route job still shows `/register` and `/go` redirecting `302` to `200`, and the event and volunteer pages returning `200`. The archived Self job shows intake config `200`, waiver v1 and the Parent or Legal guardian warning on the older deployed code. [Archived route job][routejob] · [Archived Self job][selfjob]

The production read returned `registration_open`, attendee and volunteer intake enabled, waiver v1, zero campaign assignments, zero effective host pastor assignments and zero effective coordinator assignments. R32-5 independently read the same intake, waiver and assignment state. The intake and the named permission grants have separate acceptance conditions.

Read-only preflight of all three canonical reconciliation queries succeeded with unmatched synthetic sentinels. Query A returned zero Minden, foreign-campaign, accepted, attendee and matching-signature rows. Query B returned zero Self registrations. Query C returned zero Minden, foreign-campaign and pending application rows, with `receipt_provider_state=null`. [Canonical fixtures and verification queries][queries]

1. **Visitor route** `R23-4.04`. Check the three SowGo routes and both Champion Life forms from a signed-out browser. Record final headings, redirects, config, waiver v1 and challenge loading against the published deploy IDs. The route and build checks passed locally. All seven fresh GET probes stopped at the proxy.
2. **Corrected Self error** `R27-4.SIGNER-ERROR`. On the reviewed corrected intake use the staged synthetic household with one adult and one child, both covered, and select Self. Record the linked inline message, outline, focus, scroll, retained fields and zero registration attempts. The local checks passed. The integration owner and intake release owner own clearing the exact protected path review and publishing the bound corrective intake.
3. **Attendee acceptance** `R23-4.05`. Select Parent for the same synthetic household with a controlled inbox, complete the real challenge once, and capture HTTP 200, accepted status, two attendees and the check-in reference. Use scoped aggregate verification for one accepted household, two attendees, one Parent waiver v1 covering both and zero matches in other campaigns. The local gateway and PostgreSQL cases passed. The hosted action waits on the corrected intake, challenge and controlled inbox.
4. **Received confirmation** `R27-4.CONFIRMATION`. Verify the actual same-reference message from Champion Life in the controlled inbox. Check the subject, primary adult contact, every registered attendee by name, Family Fun Day, Minden, Saturday December 19, Living Word Minden, the host pastor and check-in presentation. The mail and campaign operators own the required inbox and host contact inputs. The release owner owns the receipt infrastructure. The local renderer passed.
5. **Volunteer acceptance and delivery** `R23-4.08`. Use the staged independent volunteer fixture with a controlled inbox and genuine volunteer challenge. Capture HTTP 200, an accepted V-reference, one scoped pending application, zero foreign campaign matches and the received confirmation. The local gateway and form checks passed. The hosted action waits on the allowed intake and challenge origins and controlled inbox.

## Verdict

| Item | State | Evidence or named closing action |
| --- | --- | --- |
| Fix line | PROVEN, code adoption | Exact refined source tree adopted at `376f1a6ea114b017ebd8af833c6296d25880b472`. |
| Received registration confirmation | NOT PROVEN, diagnosed-and-owned | Missing production receipt infrastructure and missing host display input. Release, campaign and mail operators own the actions above. Proof requires an actual received email. |
| Corrected signer error on deployed intake | NOT PROVEN, diagnosed-and-owned | Local Self proof passed. Integration and intake release owners own protected review and corrective deployment. The cloud environment owner owns clearing the intake origin. |
| Fresh hosted visitor route | NOT PROVEN, diagnosed-and-owned and staged | Archived GET evidence confirmed. The cloud environment owner owns clearing the signed-out GET targets for the fresh chain. |
| Fresh hosted attendee acceptance | NOT PROVEN, diagnosed-and-owned and staged | Local gateway and isolated transaction cases passed. The intake and mail owners bind the release, challenge and controlled mailbox. |
| Fresh hosted volunteer acceptance and delivery | NOT PROVEN, diagnosed-and-owned and staged | Local volunteer suite passed. The intake and mail owners bind the challenge and controlled mailbox. |
| Firsthand Parent acceptance and waiver | PROVEN | Fresh scoped aggregate confirms one public submission, two active attendees and an acknowledged Parent waiver v1 covering both. |
| Intermittent intake closure | NOT PROVEN, named record gap | The owner of the original session recovers its response, deploy binding and settings revision. If the behavior recurs, the Minden acceptance owner captures equivalent evidence. |

[r31]: https://github.com/eaglevisiondigital/championlife/blob/3c99f34dc89e9b036c62acb0eabb1c504e2712f9/docs/acceptance/round-31/r31-4-minden-closeout.md
[deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[inventory]: ../../../tools/backend-tests/nmi-integration-inventory.mjs
[sql]: ../../../supabase/release/outreach-registration-confirmations-forward.sql
[renderer]: ../../../supabase/functions/outreach-registration-submit/confirmation.mjs
[routejob]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629
[selfjob]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343
[queries]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
