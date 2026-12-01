# R31-4 Minden closeout

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park in Minden, Louisiana, with Living Word Church of Minden as host. Both fixes are present on `codex/r31-4-minden-closeout` at `54bb2577b0294479a9411ab57d5529bf4360db07`. The corrected intake and a received confirmation remain unproven on a deployed surface.

## Round 30 record and candidate

The recovered Round 30 report says:

> The R30-4 candidate carries those eleven source and test files byte for byte. It adds a transactional queue for new Minden registrations and scoped receipt rendering, along with inline registration errors. The earlier accepted Parent registration predates the queue.

Round 30 ran the candidate at `7dc9841e17acc27aa6feb064dfdf49dc77b1c679` on main `b77be3c225f3abd687abb73a84e48e574ee6f977`. Its confirmation command recorded six JavaScript subtests and eight in-process PostgreSQL scenarios. Its DOM command recorded `107 Phase C DOM checks passed`. Its local mobile Chromium run showed a 2 px outline, focus, scroll and the linked Section 7 message with zero intercepted registration POSTs for Self. Parent correction produced one intercepted POST. It recorded the archived public route and original Self evidence, open intake and waiver v1, zero effective campaign assignments, absence of production receipt infrastructure, and seven fresh GETs stopped at CONNECT 403. Round 30 closed with zero live submissions, sends, assignment changes and releases. Its staged procedure identifies the route, release, Self, Parent, inbox and volunteer boundaries separately. [Exact R30-4 report and six staged steps][round30]

Round 26 implemented the fixes at `8b34ce47e232d00f7dad50bba0de0d6d79a96c79` and recorded 105 local DOM checks. Round 27 changed only its report relative to Round 26. Round 28 refined the form and confirmation rendering, forward SQL and tests. Round 29 adopted the refined source on the present main base. Round 30 carried the eleven changed files from Round 29 unchanged. This handoff cherry-picked the Round 30 code commit and `git diff --exit-code 7dc9841e17acc27aa6feb064dfdf49dc77b1c679 54bb2577b0294479a9411ab57d5529bf4360db07` exited 0. [Round 26 implementation][round26] · [Round 27][round27] · [Round 28][round28] · [Round 29][round29] · [Round 31 candidate][candidate]

Netlify project and deploy reads show the same published baselines. Champion Life production on `main` is current, ready and locked at deploy `6b0c4de11dd24fb07cc5c9ef`, commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. SowGo is current and ready on `main` at deploy `6b0c4e1365298161d49aa47d`, commit `e778cf0a999be530a1648a45c8cb8217e719fdb7`. Neither serves this candidate. No Round 31 release or production write was performed. [Champion Life deploy][cl] · [SowGo deploy][sg]

## Confirmation delivery diagnosis

The historical Parent registration at 12:39:14 a.m. CST on December 1 was checked again by campaign and one-second timestamp window using production aggregates. It has one public `submitted` household, two active attending members, one acknowledged Parent signature covering both under waiver v1, one `registration.submitted` audit and one held `outreach.registration.submitted` event. Neither dispatch audit nor dispatch event exists for that submission. The original operator record reports no email received when the inbox and spam were checked. [Original receipt investigation][round26]

Supabase management readback shows `outreach-registration-submit` `ACTIVE` v4 and `outreach-volunteer-submit` `ACTIVE` v3. Production lacks the registration receipt outbox, enqueue trigger, claim and result RPCs, confirmation Edge Function and any active named registration-confirmation schedule. Resend returned `Status: verified` and `Sending: enabled` for `auth.championlifefwb.com`. That verifies the sender domain. The deployed registration gateway has no working dispatch path. [Production platform][supabase]

The candidate inserts a private outbox entry from the acceptance event for the scoped Minden campaign in the same transaction. The Minden gateway starts a background attempt after acceptance, and the scheduled worker can claim retries with a stable provider idempotency key. It freezes contact, attendee and event details and preserves the minimal public acceptance response. The renderer produces plain text and responsive HTML with the submitted primary adult name, email and telephone, every registered attendee's name, event, city, date, host church and instructions to show the reference on a phone or print the email. It adds the host pastor only when the campaign supplies the name. Production lacks `registration_receipt.host_pastor`, `host_pastor_email`, `local_coordinator` and `local_coordinator_email`. The required host pastor would therefore be absent from a real receipt on the current configuration. The project release and mail operators own binding the approved campaign contact values and the authenticated worker. The project mail operator owns confirming a controlled inbox before a fresh synthetic acceptance. [Forward SQL][sql] · [Renderer and worker][renderer]

## Actual local test output and release boundary

| Check | Output on the Round 31 candidate |
| --- | --- |
| `npm --prefix tools/backend-tests run test:registration-confirmation` | Exit 0, six passing JavaScript subtests and eight passing in-process PostgreSQL scenarios. Node's runner counted seven passing top-level tests because it counted the database test file once. The database output confirms no historical backfill, exactly one scoped outbox entry with both names, stable retry key and payload, and no dispatch from another campaign or invalid signer case. |
| `node tools/backend-tests/outreach-registration.dom.mjs` | Exit 0, `107 Phase C DOM checks passed`. |
| Mobile Chromium 390 × 750 using real local HTML, CSS and JavaScript and intercepted integration calls | Section 7 Signer Relationship moved from y=4990.58 to y=352.58–396.58, with viewport scroll 4638 px. A solid 2 px outline displayed, the signer select had focus, the linked inline alert and duplicate submit-area guidance were visible, input was retained and POST count was 0. The alert read “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” Parent cleared the field error, sent one intercepted POST with two covered attendees and rendered the synthetic check-in receipt. |
| Registration gateway, Huntsville DOM, volunteer gateway and DOM, route and build | 29 Phase C gateway checks, 8 exact key/mode combinations, 2 challenge negatives, 25 Huntsville DOM/calendar checks, 29 volunteer gateway/email checks, 17 volunteer public form checks, 16 volunteer staff checks, 129 routing checks and site build passed. |
| `node tools/backend-tests/nmi-integration.test.mjs` | Exit 1 at `AssertionError [ERR_ASSERTION]: Protected production file: assets/css/outreach-registration.css`. Inventory comparison matched 445 of 449. |

| Protected path | Expected Git blob | Candidate Git blob |
| --- | --- | --- |
| `assets/css/outreach-registration.css` | `6860c2fc46a40660ec5c8a8093e5444571a5bd40` | `e78bd68e7053855b3aa180b96cf8b282a6cb25ca` |
| `assets/js/outreach-registration-form.js` | `7bdd25824f46e209d8d695f209464ab836b36d5b` | `fac3e5b11b5d2f1b83db1816029c5c48b238a096` |
| `supabase/functions/outreach-registration-submit/gateway.mjs` | `d4b77fff5f98b2798c273b465211e29a2b2e0172` | `f521aa3292c591dbc8280c401b94f518b48756ee` |
| `supabase/functions/outreach-registration-submit/index.ts` | `5a3e794a9900bdcda06fadc68055a984c5e887da` | `3dacbbb0572b749d4865e3fbbf6168f15ac5be9f` |

The first pair supplies the corrected field markup and styling. The second pair adds and configures the registration delivery hook. The integration owner owns the protected-baseline review of the four intended changes while preserving the guard. The Minden intake release owner then binds the reviewed assets and pre-release rollback reference to the authorized corrective surface. The Supabase and mail release owners separately own production SQL, gateway, worker, campaign settings, authorized secrets and schedule. [Protection test][inventory]

## Position 4 hosted acceptance

R31-2 observed a partially effective network with only the PR #181 pre-merge preview admitted. In this handoff, all seven signed-out GETs returned `curl: (56) CONNECT tunnel failed, response 403`, `origin=000`, `proxy_connect=403`.

- `https://sowgo.org/register`, `https://sowgo.org/go`, `https://sowgo.org/minden/`
- `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`, `https://championlifefwb.com/minden-serve`
- `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`
- `https://exdocjbmylgxssanymjk.supabase.co`

GitHub returned the archived route and Self logs again in this round. The route job shows `/register` redirecting 302 to the Champion Life Minden intake and final 200, `/go` redirecting 302 to `/minden/` and final 200, and direct event and volunteer pages 200. The original hosted Self job shows config 200, waiver v1, the quoted Parent or Legal guardian guidance, signer focus, retained controls and zero registration attempts. These observations remain evidence for the current published deployments. The corrected error behavior and fresh signed-out route-to-acceptance flow require the corrected release. [Route job][routejob] · [Original Self job][selfjob]

Production's read-only campaign check returned Minden campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, `registration_open`, attendee and volunteer intake enabled, waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` v1 with waiver, media and initials required, and Living Word Church of Minden as the host organization. The effective assignment shapes were `[]`. R31-5 independently recorded zero total assignments, zero effective host assignments and zero effective coordinator assignments. The decided host and coordinator contact designations remain separate from campaign access. The production selector preflight using an unmatched synthetic sentinel returned zero Minden and zero foreign-campaign attendee and volunteer records. [Production platform][supabase]

1. **Visitor route** (`R23-4.04)). The Cloud Environment owner clears the four exact visitor origins above. From a signed-out browser, bind the reviewed published IDs, GET the evergreen routes and both forms in the order above, and capture redirect/HTTP results, final headings, Minden config, waiver v1 and successful challenge loading. The seven GETs in this round stopped before origin HTTP.
2. **Corrected Self error** (`R27-4.SIGNER-ERROR`). The intake release owner binds the corrected assets and rollback reference after protected-baseline review. On the corrected intake use the staged Morgan and Alex synthetic household, ages 38 and 9, a fresh run ID, both attending and covered, and Self in a mobile viewport. Require the linked inline message, outline, focus, viewport scroll, retained answers and summary, zero POSTs and zero matching records in query B. This round completed the intercepted local exercise.
3. **Attendee acceptance** (`R23-4.05`). Use the same staged household with the private project-controlled mailbox input. Choose Parent, complete the genuine `outreach-registration` challenge and submit once. Capture HTTP 200, `accepted=true`, `attendee_count=2`, the R-reference and check-in receipt. Query A must show one correctly scoped public submission, two active attending members, one acknowledged Parent waiver v1 covering both, and zero other-campaign matches. Resolve any ambiguous response by reference before retrying. This round ran the intercepted and isolated transaction cases and completed the production aggregate selector preflight.
4. **Actual receipt** (`R27-4.CONFIRMATION`). After the scoped SQL, gateway, worker, approved receipt contact configuration and project mail prerequisites are bound, use the Step 3 registration and require the actual same-reference message in the approved inbox. Verify the Champion Life sender and subject, primary adult contact, both attendees by name, the event, Minden, Saturday December 19, Living Word Minden, the named host pastor, and readable phone and print instructions. Record the private receipt with the operator. This round ran renderer and retry controls. The historical registration predates the queue and is excluded from replay.
5. **Volunteer acceptance and delivery** (`R23-4.08`). Use the staged Riley synthetic fixture in a separate signed-out browser, an approved controlled mailbox, Yes attendance, No RV experience and self-driving travel. Complete `minden_volunteer`, submit once and require HTTP 200, `accepted=true`, a V-reference, one pending Minden record and zero foreign matches from query C, plus the actual received volunteer confirmation. This round completed the gateway, form and selector preflight. [Canonical synthetic inputs and queries A–C][queries]

## Verdict

| Item | State | Evidence or named closing action |
| --- | --- | --- |
| Fix line | PROVEN, branch adoption | Candidate `54bb2577b0294479a9411ab57d5529bf4360db07` tree matches the Round 30 code. The release owner needs the exact four protected paths reviewed before binding the corrective deploy. |
| Received registration confirmation | NOT PROVEN, diagnosed-and-owned | Production lacks the dispatch path and the required host display configuration. The Supabase and mail release owners bind the staged infrastructure and the controlled inbox. Minden acceptance captures a matching received email. |
| Corrected error highlighting on deployed intake | NOT PROVEN, diagnosed-and-owned | Local Chromium observed all requested behaviors. The intake owner releases the reviewed form and the Cloud Environment owner clears the intake origin. Minden acceptance captures the same behavior on that deployed intake. |
| Public route and signed-out visitor | NOT PROVEN for fresh hosted flow, staged | Historical route evidence stands. The fresh signed-out route and application chain stops at CONNECT 403. The Cloud Environment owner clears the origins and Minden acceptance observes the corrected flow. |
| Fresh attendee acceptance | NOT PROVEN, staged | Position 4 has the controlled fixture and query A inputs. Minden acceptance completes the hosted proof after the deploy, origin and inbox are bound. |
| Fresh volunteer acceptance and delivery | NOT PROVEN, staged | Position 4 has the fixture, consent-free public form and query C inputs. Minden acceptance captures the one scoped application and received email after the challenge origin and controlled inbox are available. |
| Firsthand Parent acceptance and waiver | PROVEN | The original live result and current read-only counts agree on one submitted household, two active attending and one accepted Parent signature for both on waiver v1. |
| Later intermittent intake closure | NOT PROVEN, named record gap | The original operator session lacks a recoverable response, settings revision and deploy binding in the branch record. Its owner recovers those records, or the Minden acceptance engineer captures equivalent evidence on recurrence. |

[round26]: https://github.com/eaglevisiondigital/championlife/blob/8b34ce47e232d00f7dad50bba0de0d6d79a96c79/docs/acceptance/round-26/r26-4-minden-closeout.md
[round27]: https://github.com/eaglevisiondigital/championlife/commit/7908b44c7637b0c292f1a75349009622699305ef
[round28]: https://github.com/eaglevisiondigital/championlife/commit/6e1d88b8e070317c129d4fd461f01ca9c89daaad
[round29]: https://github.com/eaglevisiondigital/championlife/blob/066cbd31cf0eec4ec757640e5764647520af46bb/docs/acceptance/round-29/r29-4-minden-closeout.md
[round30]: https://github.com/eaglevisiondigital/championlife/blob/ccbc5c384c159eaf7e23d4f0b58d17a665fd52f7/docs/acceptance/round-30/r30-4-minden-closeout.md
[candidate]: https://github.com/eaglevisiondigital/championlife/commit/54bb2577b0294479a9411ab57d5529bf4360db07
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[supabase]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[sql]: ../../../supabase/release/outreach-registration-confirmations-forward.sql
[renderer]: ../../../supabase/functions/outreach-registration-submit/confirmation.mjs
[inventory]: ../../../tools/backend-tests/nmi-integration-inventory.mjs
[routejob]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629
[selfjob]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343
[queries]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
