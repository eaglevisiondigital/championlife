# R35-4 Minden registration closeout

December 1, 2026 CST. Main at run start was b77be3c225f3abd687abb73a84e48e574ee6f977. The Round 34 report is retrievable at 94b427f2f59cf78bb55089b9738a40f9918c4556. It recorded “The adopted implementation remains on the branch,” quoting Round 33, and “The registration confirmation worker was absent.” It reported that the reference registration had “zero dispatch audits and zero dispatch events,” and recorded the archived route and Self checks, the local mobile check, and the seven blocked hosted GETs. The committed report provides each predecessor check, deploy, fixture, and proof disposition. [Round 34 record][r34]

## Source and release evidence

Round 26 follow-up 8b34ce47e232d00f7dad50bba0de0d6d79a96c79 was superseded by the refined eleven-file version recorded in Round 31 at 54bb2577b0294479a9411ab57d5529bf4360db07 and adopted in Round 34 at 8f03b6628a94b218a5c39c4743aa2606c703b4ec. Round 35 adopted that source at 7e61cd4a34639e625598a18627d2b81a3c6206b7. Tree comparison with the Round 34 implementation exited 0. Champion Life's published baseline remains deploy 6b0c4de11dd24fb07cc5c9ef, ready, main c50b2eafa66a0de36b643efdb0c263828c6d60e1, locked=true. SowGo's published baseline remains 6b0c4e1365298161d49aa47d, ready, main e778cf0a999be530a1648a45c8cb8217e719fdb7. [Round 26 follow-up][r26] [Round 35 source][source] [Champion Life deploy][cl] [SowGo deploy][sg]

The production inventory test exited 1 with “Protected production file: assets/css/outreach-registration.css.” A complete Git-blob comparison returned 445/449 pins matched. The four mismatches exactly match the refined candidate's deliberate CSS, form controller, and gateway changes. The integration owner owns verifying all four differences against approved source. The intake release owner owns binding those verified assets to a corrective intake deploy with its baseline and rollback references. The protected inventory was left intact.

| Protected file | Expected | Candidate |
| --- | --- | --- |
| assets/css/outreach-registration.css | 6860c2fc46a40660ec5c8a8093e5444571a5bd40 | e78bd68e7053855b3aa180b96cf8b282a6cb25ca |
| assets/js/outreach-registration-form.js | 7bdd25824f46e209d8d695f209464ab836b36d5b | fac3e5b11b5d2f1b83db1816029c5c48b238a096 |
| supabase/functions/outreach-registration-submit/gateway.mjs | d4b77fff5f98b2798c273b465211e29a2b2e0172 | f521aa3292c591dbc8280c401b94f518b48756ee |
| supabase/functions/outreach-registration-submit/index.ts | 5a3e794a9900bdcda06fadc68055a984c5e887da | 3dacbbb0572b749d4865e3fbbf6168f15ac5be9f |

## Confirmation, campaign, and production references

Authenticated read-only inventory returned registration submit **ACTIVE v4**, volunteer submit **ACTIVE v3**, and no registration confirmation worker. The confirmation outbox, enqueue function, enqueue trigger, claim RPC and result RPC each returned false. The count of active registration confirmation schedules was 0. The transactional sender domain returned “Status: verified” and “Sending: enabled.” The worker is absent, so the domain read verifies sender-domain status only. Production receipt configuration returned receipt_host_configured=false and configured_receipt_contacts=0 of 4. [Supabase project][supabase]

The approved historical reference matched one public submitted household, two active attending members, one acknowledged version 1 Parent waiver covering both, one registration submission audit, and one held registration-submitted event. Dispatch audit and event counts were both 0. The predecessor's operator inbox check reported no actual confirmation. The Self attempt's reported guidance is the Parent/legal guardian error. Its historical observation and the new local field evidence establish their respective behaviors. The intermittent registration closure still lacks the affected response, settings revision and deploy binding. The original session owner owns recovering them. [Round 34 reference record][r34]

The campaign returned registration_open at revision 4, attendee intake enabled at revision 3, volunteer intake enabled at revision 4, waiver required and effective version 1. Total and effective campaign assignments were both 0, consistent with the independent R35-5 scope read for the approved host and separate coordinator. The role assignments and receipt-contact configuration are distinct.

The reviewed forward SQL queues a new Minden registration's immutable receipt snapshot in the same accepted transaction. The submit gateway starts the first attempt, and the authenticated worker uses service-scoped claim and result RPCs, time-limited leases and a stable provider idempotency key. The formatter renders the submitted adult name, email and phone, every attendee, event, city, the local December 19 date, host church, configured host and the registration reference in both plain text and phone-readable HTML, with check-in and print guidance. The forward change preserves pre-release households and does not synthesize a send for the historical reference.

The Supabase release operator owns reviewing and applying the queue and RPCs, deploying the gateway and worker, and binding the authenticated schedule. The campaign operator owns the four approved receipt contact fields. The mail operator owns the server-side sender and worker configuration and the approved controlled inbox. Acceptance then captures a fresh same-reference received email in the authorized owner record. A provider verification, a local render, and a send attempt each establish only their recorded step.

## Fresh local evidence on 7e61cd4a34639e625598a18627d2b81a3c6206b7

| Check | Actual output |
| --- | --- |
| Registration receipt and isolated queue | Exit 0, tests 7, pass 7, fail 0. Six JavaScript cases and eight isolated PostgreSQL assertions within the seventh test file. |
| Registration DOM | Exit 0, “107 Phase C DOM checks passed.” |
| Gateway and Huntsville visual contract | Exit 0, “29 Phase C gateway checks passed,” eight key/mode combinations, two expired or invalid challenge checks, and “25 Huntsville DOM/calendar checks passed.” |
| Volunteer | Exit 0, “29 volunteer gateway and email checks passed,” “17 field parity and public form behavior checks passed,” and “16 volunteer staff DOM/security checks passed.” |
| Routing and build | Exit 0, “PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks” and “PASS site build.” |
| 390 × 750 Chromium on local page HTML, CSS and scripts | A covered child with signer Self retained both attendees and made zero POST requests. The Section 7 control gained focus and aria-invalid=true, got a solid 2px outline and scrolled from page y=4950 to y=4638, placing the control at viewport y=352.58–396.58. The linked alert read “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” The Parent correction cleared aria-invalid, sent one intercepted two-attendee POST and rendered “YOU’RE REGISTERED!” Config, challenge, and gateway responses were intercepted in the browser. |

## Current hosted boundary and staged evidence

The R35-2 policy result was partially effective and hosted prerequisites remain incomplete. Independent signed-out GETs stopped at origin=000, proxy_connect=403, curl exit=22 under curl -fsSL. The seven paths were SowGo /register, /go and /minden/, Champion Life /outreach-register.html?campaign=minden-2026 and /minden-serve, the Turnstile script, and the production Supabase REST root. The Cloud Environment owner clears browser access to sowgo.org, championlifefwb.com, challenges.cloudflare.com and the production Supabase project origin. Provider-side read-only access to campaign and deploy records was available. [R35-2 branch][r35-2]

The canonical production selectors ran read-only with independent synthetic sentinels. A returned minden_rows=0, other_campaign_rows=0, accepted_minden_rows=0, active_attending=0 and matching_parent_signatures=0. B returned self_fixture_registrations=0. C returned minden_rows=0, other_campaign_rows=0, pending_minden_rows=0 and receipt_provider_state=null. The actual controlled mailbox and matching returned references are supplied at execution. [Fixture and selectors][queries]

| Pack position | Boundary and required hosted result |
| --- | --- |
| R23-4.04 Visitor route | Local routing passed. Follow the three signed-out routes and the volunteer page. Record redirects, heading, live campaign config, waiver v1 and real challenge load on the identified published deploys. |
| R27-4.SIGNER-ERROR | Local Chromium passed. On the verified corrective intake use the independent covered-child Self fixture. Record the field outline, focus, movement, linked alert, retained values, zero POST requests and zero rows from selector B. |
| R23-4.05 Parent attendee | Local gateway and isolated database checks passed. Use the approved controlled mailbox and unique staged household, complete the genuine challenge and submit once. Require HTTP 200, accepted, two attendees, an R-reference and selector A's counts 1 Minden, 0 foreign, 1 public submitted, 2 attending and 1 matching Parent waiver. On ambiguity reconcile the same fixture before retrying. |
| R27-4.CONFIRMATION | Local formatter and worker checks passed. Match the actual inbox message to the same R-reference. Capture the sender, subject, adult contact, every attendee, event, city, local date, host church and check-in presentation. |
| R23-4.08 Volunteer | Local gateway, DOM and staff checks passed. Complete the genuine challenge with the separate synthetic case and approved mailbox. Require HTTP 200, accepted, a V-reference, one pending Minden application, zero foreign matches and the actual receipt in that inbox. |

## Verdict

| Item | Verdict | Evidence or closure |
| --- | --- | --- |
| Minden fixes adopted | PROVEN for the code branch | Exact refined source at 7e61cd4a34639e625598a18627d2b81a3c6206b7. |
| Received confirmation | NOT PROVEN, diagnosed-and-owned | Fresh inventory confirms the missing queue and worker, zero schedules, zero receipt contacts and zero historical dispatch. Supabase, campaign and mail operators clear the named prerequisites. Acceptance then observes inbox receipt. |
| Deployed error highlighting | NOT PROVEN, diagnosed-and-owned and staged | Local mobile Chromium observed field-level behavior. Integration and intake release owners verify and bind the four protected changes, the Cloud Environment owner clears the four origins, and acceptance executes the staged Self case. |
| Fresh hosted visitor route | NOT PROVEN, diagnosed-and-owned and staged | GETs stopped at CONNECT 403. The Cloud Environment owner clears the listed origins and acceptance verifies redirects, current deploys, configuration and challenge. |
| Fresh hosted Parent attendee | NOT PROVEN, diagnosed-and-owned and staged | Intake release, Cloud Environment and mail operators supply the corrected deploy, origin access and approved controlled inbox, and acceptance reconciles the staged Parent case. |
| Fresh hosted volunteer | NOT PROVEN, diagnosed-and-owned and staged | Cloud Environment and mail operators supply origin access and approved controlled inbox, then acceptance records the staged receipt and scoped pending row. |
| Historical firsthand Parent acceptance and v1 waiver | PROVEN | Fresh read-only production aggregates corroborate one public submitted household, two active attending members and one covering Parent v1 waiver. |
| Historical intermittent intake closure | NOT PROVEN, named record gap | The original session owner recovers the affected response, settings revision and deploy binding, or acceptance captures the same fields on recurrence. |

Production activity consisted of read-only probes and records. No publishing setting, deploy, registration, assignment, or email was changed.

[r34]: https://github.com/eaglevisiondigital/championlife/blob/94b427f2f59cf78bb55089b9738a40f9918c4556/docs/acceptance/round-34/r34-4-minden-closeout.md
[r26]: https://github.com/eaglevisiondigital/championlife/commit/8b34ce47e232d00f7dad50bba0de0d6d79a96c79
[source]: https://github.com/eaglevisiondigital/championlife/commit/7e61cd4a34639e625598a18627d2b81a3c6206b7
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[supabase]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[r35-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r35-2-hosted-acceptance
[queries]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
