# R28-4 Minden registration and confirmation

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park in Minden, Louisiana, hosted by Living Word Church of Minden. The acceptance cutoff is Friday, December 18 CST. [Campaign release record](../round-26/r26-4-minden-closeout.md)

## Prior record and production readback

GitHub returned R27-4 at `7908b44c7637b0c292f1a75349009622699305ef`, a descendant of R26-4 at `8b34ce47e232d00f7dad50bba0de0d6d79a96c79`. Their difference was the R27 close-out document. R27-4 recorded that both fixes were carried on the branch and locally verified. It recorded zero releases and no received email. Its seven browser-origin requests failed at CONNECT. The older source-bound hosted routes and the Self signer guard remain standing receipts. The corrected error highlighting and the independent signed-out Parent, visitor, and volunteer cases still require hosted proof. [R27-4 record](../round-27/r27-4-minden-closeout.md) [R26-4 record](../round-26/r26-4-minden-closeout.md)

Authenticated Netlify reads returned these current, ready production deploys on branch `main`. The Champion Life deploy read returned `locked=true`. [Champion Life deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef) [SowGo deploy](https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d)

| Site | Current deploy | Published SHA |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` |
| SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` |

A redacted SELECT on project `exdocjbmylgxssanymjk` matched the operator's December 1 reference household using the parent and child identities and the original submission second. It returned one public household in campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` and tenant `d8c16880-d116-40d2-b851-522a0e510726`, zero matching households outside that scope, status `submitted`, `2026-12-01 00:39:14 CST`, two active attending people, one acknowledged Parent signature covering both with waiver v1, one submission audit, one held submission event, zero confirmation audits and zero confirmation events. The operator's received-mail search is the archived negative result. [Prior receipt](../round-26/r26-4-minden-closeout.md#december-1-confirmation-and-signer-follow-up)

The current campaign read returned `registration_open`, enabled attendee and volunteer intake, campaign/attendee/volunteer revisions `4/3/4`, public slug `minden-2026`, Family Fun Day, Victory Park, Living Word Church of Minden, v1 waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e`, required waiver/media/initials, structured address and required emergency phone. The host church ID matched `e34d3d76-fdca-48fb-947a-962f133d9567`. The assignment read returned `minden_attachment_matches=true`, `minden_assignments=0`, `effective_minden_assignments=0`, and `effective_assignment_shapes=[]`. R28-5 owns grant execution. The ruled host pastor and local coordinator remain distinct. The attachment point is `outreach_campaign_assignments(campaign_id,user_id)`. [Schema](../../../supabase/migrations/20261016201932_huntsville_registration_foundation.sql)

## Confirmation defect and candidate

Production reported `outreach-registration-submit ACTIVE v4 verify_jwt=false` and `outreach-volunteer-submit ACTIVE v3 verify_jwt=false`. The confirmation worker was absent. Metadata for `private.outreach_registration_confirmations`, the claim/result RPCs, and the enqueue trigger on `outreach_campaign_events` returned false for all four. The live accepted household path ends without enqueueing a confirmation. Resend reported `auth.championlifefwb.com` verified with sending enabled. The production function binding and scheduled worker for this candidate remain open. [Supabase production project](https://supabase.com/dashboard/project/exdocjbmylgxssanymjk)

The carried implementation queues accepted Minden registrations transactionally and reads the event, city, date, host church, primary adult contact, and every registered name from the scoped records. It uses a stable idempotency key for retries and emits a printable phone-friendly receipt from Champion Life. The previous candidate kept a stale claim that no message had been sent and moved the signer guidance out of the submit area. This round removes the stale claim for Minden, keeps the submit-area signer guidance visible alongside the accessible field message, and supports host-pastor and local-coordinator details from the Minden campaign's `settings.registration_receipt` object. The production metadata read found no campaign contacts table and no populated keys in that campaign's settings. The production campaign operator records the approved contacts privately using `host_pastor`, `host_pastor_email`, `local_coordinator`, and `local_coordinator_email` before the proof. [Confirmation SQL](../../../supabase/release/outreach-registration-confirmations-forward.sql) [Renderer](../../../supabase/functions/outreach-registration-submit/confirmation.mjs) [Form](../../../assets/js/outreach-registration-form.js)

Local proof on the branch returned these results.

| Check | Output |
| --- | --- |
| `npm --prefix tools/backend-tests run test:registration-confirmation` | 6 JavaScript tests and 8 PGlite scenarios passed, including single queue entry for an accepted Minden household, no job for another campaign or a rejected Self case, contact and attendee list in the receipt, only service role able to claim, and retry preserving the original snapshot/key. |
| `node tools/backend-tests/outreach-registration.dom.mjs` | `107 Phase C DOM checks passed`. The suite asserts the inline message, original submit-area guidance, scroll/focus, preservation of fields, and error correction. |
| Headless Chromium, 390 × 750, real candidate HTML/CSS/JS with intercepted application networking | Self plus covered minor moved Signer Relationship from y=4990.58 into y=352.58–396.58, focused it, showed a 2 px outline, linked the visible Section 7 message through `aria-describedby`, retained submit-area guidance, and sent zero POSTs. Choosing Parent cleared the inline error and yielded one intercepted POST with two covered attendees and the on-page check-in reference. |
| Registration gateway, Huntsville, volunteer and routing suites | Gateway 29 checks, 8 key combinations and 2 rejected-challenge cases, Huntsville 25 DOM/calendar checks, volunteer 29/17/16 checks, routing 129 checks. |
| `node tools/backend-tests/nmi-integration.test.mjs` and complete pin inventory read | Integration exited 1 at `Protected production file: assets/css/outreach-registration.css` with expected blob `6860c2fc46a40660ec5c8a8093e5444571a5bd40` and actual `e78bd68e7053855b3aa180b96cf8b282a6cb25ca`. Exactly 445/449 pinned paths matched. The differences are the two Minden form assets and the existing confirmation candidate's gateway and entry point. The repo integration owner reviews the four scoped differences through the protected-baseline release process. [Protected guard](../../../tools/backend-tests/nmi-integration-inventory.mjs) |

## Ordered hosted proof

Every fresh GET below returned `curl: (56) CONNECT tunnel failed, response 403` with `origin=000 proxy_connect=403 exit=56`. The Cloud Environment owner reconciles the missing origins. The Supabase management connector supported the production metadata and scoped SELECTs above through its separate interface.

- `https://sowgo.org/register`
- `https://sowgo.org/go`
- `https://sowgo.org/minden/`
- `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`
- `https://championlifefwb.com/minden-serve`
- `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`
- `https://exdocjbmylgxssanymjk.supabase.co/rest/v1/`

The input fixtures and expected query outcomes are the synthetic adult/child and volunteer cases from the prior pack. These are the ordered Minden steps to resume at the boundary. [Fixture and query inputs](../round-26/r26-4-minden-closeout.md#one-pass-pack-contribution)

1. Bind source and deploy IDs to the four opened origins. Verify `/register` → Champion Life intake, `/go` → `/minden/`, direct `/minden/` HTTP 200 and the volunteer page. Record the rendered headings, active settings, named host, separate media consent, initials and waiver v1. Production release IDs and management reads stand. The browser GETs stopped at CONNECT.
2. The integration and intake release operators review the four pinned differences and release the two scoped form assets under the corrective authority. Use the prior deploy above as the comparison and recovery reference, then record the new deploy ID and scoped asset revisions. The production Supabase and mail operators schedule their separately authorized backend release, including the reviewed additive SQL, both functions with existing gateway controls, contact configuration, private sender binding, authenticated worker and delivery activation. Record the exact source/activation readback and sender verification before an inbox run. The candidate rehearsal passed locally. Current approved publishing remains locked and the worker is absent.
3. The Minden acceptance engineer opens the production form signed out on mobile with Morgan Synthetic and Alex Synthetic (9), approved synthetic contact data, the controlled mailbox supplied privately by the project mail operator, and the active waiver. Set both attending and covered, then use Self. Require visible outline, focus, in-viewport movement, the attached guidance beside Signer Relationship, submit-area guidance, all data retained and zero POSTs. The local browser exercised this exact behavior. Hosted execution awaits steps 1–2.
4. Change the same synthetic household to Parent, complete the genuine `outreach-registration` challenge and submit once. Capture HTTP 200, `accepted=true`, an `R-…` reference, two attendees and on-page receipt. Run the scoped readback with the exact synthetic address and reference. Require one accepted Minden row, zero elsewhere, two attending and one matching acknowledged Parent signature. The candidate locally passed the form, mock and database path. The live POST awaits steps 1–3 and the mailbox input.
5. The Minden acceptance engineer opens the received item in the project-controlled inbox and matches its reference, Champion Life sender, adult contact, both attendee names, Minden, Living Word Church of Minden and its host pastor, and Saturday, December 19, 2026. Verify check-in readability and retain mailbox-owner, arrival and content evidence privately. The renderer and outbox ran locally. The historical reference registration predates the additive release and is left intact. The fresh registration supplies the inbox proof.
6. In a separate signed-out browser, use Riley Synthetic, the confirmed volunteer mailbox, Yes attendance, No RV experience, and “I will be driving myself.” Complete the genuine `minden_volunteer` challenge. Require HTTP 200, `accepted=true`, a `V-…` reference, one pending Minden row and zero elsewhere, and read the volunteer confirmation in the controlled inbox. The local volunteer suite passed. The live POST awaits step 1 and the mailbox input.
7. If the intermittent closure recurs, capture the redacted config and submit results, live route, source/deploy IDs and time. The earlier disabled intake was diagnosed separately and the current configuration is open. The original operator session still owns the missing intermittent response and its revision identifiers.

## December 19 verdict

| Path | State | Evidence or owner |
| --- | --- | --- |
| Operator Parent acceptance | PROVEN | Fresh production read matched one scoped submission and the acknowledged waiver covering both attendees. |
| Campaign readiness and grant attachment point | PROVEN | Both intake flags enabled, waiver v1, confirmed host church and zero current effective grants. R28-5 owns the grant. |
| Candidate confirmation and tenant isolation | PROVEN | Transactional snapshot, isolated Minden fixture, stable retry, and rendered contents passed locally. |
| Candidate field highlighting and scroll | PROVEN | 107 DOM checks and local Chromium observation above. |
| Production confirmation receipt | NOT PROVEN | Diagnosed and owned. The production Supabase/mail operators release and confirm the missing delivery path. The project mail operator confirms a controlled inbox and the Minden acceptance engineer reads its matching email by December 18 CST. |
| Hosted corrected Section 7 | NOT PROVEN | Diagnosed and owned. The integration and intake owners clear the protected paths and bind the release. The acceptance engineer performs step 3 after the named origins answer. |
| Fresh anonymous visitor/Parent and volunteer proofs | NOT PROVEN | Diagnosed and owned. The Cloud Environment owner clears the named origins and the Minden acceptance engineer performs steps 1 and 4–6 by December 18 CST. |
| Earlier intermittent closure | NOT PROVEN | Record gap. The original operator session holds the redacted error and deploy identifiers or the acceptance engineer captures a recurrence. |

Round 28 used read-only production queries and synthetic local fixtures. Zero live submissions, sends, grants, campaign writes, or releases were performed.
