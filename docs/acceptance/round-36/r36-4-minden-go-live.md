# R36-4 Minden go-live

**FAILED AT A NAMED STEP (3), production pre-registration and fresh Parent submission.** On December 1, 2026, the signed-out GET to `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` returned `origin=000 proxy_connect=403 redirects=0 curl_exit=22`. The managed HTTPS proxy denied ingress before an origin response. The Cloud Environment owner owns clearing the four production origins below. The intake release owner owns binding the approved corrective assets to a Minden intake deploy after the integration owner verifies the four protected-file differences. Acceptance then submits one controlled Parent household on the live surface and reads back the matching production record. The production database confirmed open intake and waiver v1, and corroborated the historical Parent submission. Adopted source and local verification passed at the scope described below. Received email, live Section 7 feedback, a fresh household and the assignments write/read path remain NOT PROVEN.

## 1. Round 35 establishment

GitHub resolves the previous handoff to `a2457316ca62f00db91ac862a228c9b970fec82b`. Its committed record states:

> Round 26 follow-up 8b34ce47e232d00f7dad50bba0de0d6d79a96c79 was superseded by the refined eleven-file version recorded in Round 31 at 54bb2577b0294479a9411ab57d5529bf4360db07 and adopted in Round 34 at 8f03b6628a94b218a5c39c4743aa2606c703b4ec. Round 35 adopted that source at 7e61cd4a34639e625598a18627d2b81a3c6206b7. Tree comparison with the Round 34 implementation exited 0.

> Authenticated read-only inventory returned registration submit **ACTIVE v4**, volunteer submit **ACTIVE v3**, and no registration confirmation worker. The confirmation outbox, enqueue function, enqueue trigger, claim RPC and result RPC each returned false. The count of active registration confirmation schedules was 0. The transactional sender domain returned “Status: verified” and “Sending: enabled.” The worker is absent, so the domain read verifies sender-domain status only. Production receipt configuration returned receipt_host_configured=false and configured_receipt_contacts=0 of 4.

> The approved historical reference matched one public submitted household, two active attending members, one acknowledged version 1 Parent waiver covering both, one registration submission audit, and one held registration-submitted event. Dispatch audit and event counts were both 0. The predecessor's operator inbox check reported no actual confirmation. The Self attempt's reported guidance is the Parent/legal guardian error. Its historical observation and the new local field evidence establish their respective behaviors. The intermittent registration closure still lacks the affected response, settings revision and deploy binding. The original session owner owns recovering them.
>
> The campaign returned registration_open at revision 4, attendee intake enabled at revision 3, volunteer intake enabled at revision 4, waiver required and effective version 1. Total and effective campaign assignments were both 0, consistent with the independent R35-5 scope read for the approved host and separate coordinator. The role assignments and receipt-contact configuration are distinct.

> The R35-2 policy result was partially effective and hosted prerequisites remain incomplete. Independent signed-out GETs stopped at origin=000, proxy_connect=403, curl exit=22 under curl -fsSL. The seven paths were SowGo /register, /go and /minden/, Champion Life /outreach-register.html?campaign=minden-2026 and /minden-serve, the Turnstile script, and the production Supabase REST root. The Cloud Environment owner clears browser access to sowgo.org, championlifefwb.com, challenges.cloudflare.com and the production Supabase project origin. Provider-side read-only access to campaign and deploy records was available.

The Round 35 per-proof verdicts and the execution inputs they carried read as follows. [R35-4 establishment and per-step evidence][r35]

| Prior item | Prior verdict | Prior evidence or closure |
| --- | --- | --- |
| Received confirmation | NOT PROVEN, diagnosed-and-owned | “Fresh inventory confirms the missing queue and worker, zero schedules, zero receipt contacts and zero historical dispatch. Supabase, campaign and mail operators clear the named prerequisites. Acceptance then observes inbox receipt.” |
| Deployed error highlighting | NOT PROVEN, diagnosed-and-owned and staged | “Local mobile Chromium observed field-level behavior. Integration and intake release owners verify and bind the four protected changes, the Cloud Environment owner clears the four origins, and acceptance executes the staged Self case.” |
| Fresh hosted visitor route | NOT PROVEN, diagnosed-and-owned and staged | “GETs stopped at CONNECT 403. The Cloud Environment owner clears the listed origins and acceptance verifies redirects, current deploys, configuration and challenge.” |
| Fresh hosted Parent attendee | NOT PROVEN, diagnosed-and-owned and staged | “Intake release, Cloud Environment and mail operators supply the corrected deploy, origin access and approved controlled inbox, and acceptance reconciles the staged Parent case.” |
| Fresh hosted volunteer | NOT PROVEN, diagnosed-and-owned and staged | “Cloud Environment and mail operators supply origin access and approved controlled inbox, then acceptance records the staged receipt and scoped pending row.” |

David's firsthand Parent-signer item remains **PROVEN**. A fresh production read restricted to the approved submission second, December 1 at 00:39:14 CST on campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, returned `matched_rows=1 public_submitted_rows=1 active_attendees=2 covering_parent_waivers=1 submission_audits=1 held_submission_events=1 dispatch_audits=0 dispatch_events=0`. The covering waiver has v1 Parent acknowledgment and two covered attendees. The contemporaneous operator inbox result recorded no received email. [Production project][supabase] [R35-4 reference][r35]

## 2. Fix line and release state

Round 36 carries the superseding Round 35 implementation on `6262a93693b54d884185acd179c1a14a5b468d2a` from opening main `b77be3c225f3abd687abb73a84e48e574ee6f977`. Comparison with Round 35 source `7e61cd4a34639e625598a18627d2b81a3c6206b7` returned zero differences. Netlify confirmed the current Champion Life deploy `6b0c4de11dd24fb07cc5c9ef` ready and published on main `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true`, and SowGo current deploy `6b0c4e1365298161d49aa47d` ready and published on main `e778cf0a999be530a1648a45c8cb8217e719fdb7`. The corrective assets are unreleased. [Round 26 follow-up][r26] [Round 35 source][r35-source] [Round 36 source][r36-source] [Champion Life deploy][cl] [SowGo deploy][sg]

| Local command | Actual result |
| --- | --- |
| `npm run test:registration-confirmation` | Exit 0, seven passed and zero failed. The isolated PostgreSQL case reported eight checks, including future-only queueing, campaign isolation, provider key reuse and the hold after five uncertain sends. |
| `node outreach-registration.dom.mjs` | Exit 0, “107 Phase C DOM checks passed.” The Self-with-child case highlights, focuses and scrolls to Section 7, preserves values and makes no invalid submission. The corrected Parent case retains both attendees and renders a synthetic receipt. |
| `node outreach-registration-gateway.test.mjs` | Exit 0, “29 Phase C gateway checks passed,” the exact eight key/mode combinations, and two expired or invalid challenge cases. |
| `node huntsville-registration.dom.mjs` | Exit 0, “25 Huntsville DOM/calendar checks passed.” |
| `npm run test:volunteer` | Exit 0, “29 volunteer gateway and email checks passed,” “17 field parity and public form behavior checks passed,” and “16 volunteer staff DOM/security checks passed.” |
| `node outreach-sowgo-routing.dom.mjs` and `node site-build.test.mjs` | Both exit 0, “PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks” and “PASS site build.” |
| `node nmi-integration-inventory.test.mjs` | Exit 1, “AssertionError [ERR_ASSERTION]: Protected production file: assets/css/outreach-registration.css.” A full comparison against the same effective inventory returned 445/449 matches. |

The four differences reproduce the Round 35 source disposition. The integration owner verifies the approved source and corresponding pins. The intake release owner binds the verified changes to the intended Minden-only correction, with current deploy and scope readback. [Round 35 gate evidence][r35]

| Protected path | Expected Git blob | Candidate Git blob |
| --- | --- | --- |
| `assets/css/outreach-registration.css` | `6860c2fc46a40660ec5c8a8093e5444571a5bd40` | `e78bd68e7053855b3aa180b96cf8b282a6cb25ca` |
| `assets/js/outreach-registration-form.js` | `7bdd25824f46e209d8d695f209464ab836b36d5b` | `fac3e5b11b5d2f1b83db1816029c5c48b238a096` |
| `supabase/functions/outreach-registration-submit/gateway.mjs` | `d4b77fff5f98b2798c273b465211e29a2b2e0172` | `f521aa3292c591dbc8280c401b94f518b48756ee` |
| `supabase/functions/outreach-registration-submit/index.ts` | `5a3e794a9900bdcda06fadc68055a984c5e887da` | `3dacbbb0572b749d4865e3fbbf6168f15ac5be9f` |

Fresh production Supabase function inventory returned `outreach-registration-submit ACTIVE v4`, `outreach-volunteer-submit ACTIVE v3` and no `outreach-registration-confirmations`. Read-only production checks returned `outbox=false enqueue_function=false enqueue_trigger=false claim_rpc=false result_rpc=false active_registration_confirmation_schedules=0`. The Resend sender domain `auth.championlifefwb.com` returned “Status: verified” and “Sending: enabled.” [Production project][supabase] [Sender domain record][sender]

## 3. Production intake

A production read at 08:48 CST on December 1 returned `status=registration_open revision=4 attendee_enabled=true attendee_revision=3 volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19`. The public config RPC returned `event_name=FAMILY FUN DAY venue=Victory Park waiver_required=true waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e waiver_version=1 anon_execute=true`. No restoration of campaign state was required at the time of the read. [Production project][supabase]

Every signed-out probe below used `curl -fsSL`. Each production probe returned `origin=000 proxy_connect=403 redirects=0 curl_exit=22`. The allowed PR #181 preview comparison returned `origin=200 proxy_connect=200 redirects=0 curl_exit=0`. The fresh Parent exercise stopped before a production form could be loaded or submitted.

| Origin | Paths in the probe |
| --- | --- |
| `sowgo.org` | `/register`, `/go`, `/minden/` |
| `championlifefwb.com` | `/outreach-register.html?campaign=minden-2026`, `/minden-serve` |
| `challenges.cloudflare.com` | `/turnstile/v0/api.js` |
| `exdocjbmylgxssanymjk.supabase.co` | `/rest/v1/` |
| `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app` | `/outreach-register.html?campaign=minden-2026` |

The historical intermittent closure remains a record gap. Its original session owner owns obtaining the response, settings revision and served deploy. Acceptance captures those fields if an unavailable response recurs after ingress reaches the origin. [Standing hosted fixtures][fixtures] [PR #181 preview][preview]

## 4. Confirmation delivery

The production confirmation trigger is absent, the worker is absent, and the campaign returned `receipt_host_configured=false configured_receipt_contacts=0` out of four. The adopted release SQL captures a future accepted Minden registration in the same transaction and does not backfill earlier registrations. The gateway can initiate the first attempt after successful registration and the authenticated worker claims later attempts with time-limited leases, the minimal frozen payload and a stable provider idempotency key. The local formatter test verifies the adult and submitted contacts, every attendee, event, city, Saturday December 19, 2026, the host church, and phone and print check-in presentation. The December 1 historical row still has zero dispatch evidence. A fresh production reference, dispatch readback and received inbox message are pending. [Release SQL][sql] [Formatter][receipt] [Production project][supabase]

The Supabase release operator owns the scoped queue and RPC release, the gateway and worker and the authenticated schedule. The campaign operator owns the approved receipt contacts. The mail operator owns the server-side sender configuration and the approved engineer-controlled test inbox. Acceptance owns capturing the same-reference received message, including sender, subject, arrival, all household fields and mobile and printed check-in details. No approved inbox was identified in the execution record.

## 5. Live Section 7 feedback

The live Self fixture stopped at the production ingress in step (3). The local candidate's DOM check returned “Minden attaches an accessible inline error to Signer Relationship,” “Minden focuses and scrolls to the failing Section 7 field,” and “Minden keeps the partially entered household and makes no invalid submission.” The current published deploy predates these unreleased candidate changes. The integration and intake release owners clear and bind the four verified protected changes. Acceptance then captures the signed-out covered-child Self attempt, including the exact alert, highlight, field movement, retained values, zero POSTs and zero persisted rows. [Source][r36-source] [Champion Life deploy][cl]

## 6. Assignments

The campaign-scoped production read returned `assignments=0 effective_assignments=0 assignment_audits=0`. The data is empty at readback. The supported assignment table read succeeded and the authenticated UI's execution remains unverified. R36-5 independently reported no resolved approved host Auth subject and zero target assignments. The production Auth administrator owns the supported account provisioning under the named grant, then the authorized SowGo operator owns the audited `host_pastor` assignment restricted to campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7) through the approved cutoff, with exact-subject scope and effective assignment readback. The local coordinator remains a contact. [Production project][supabase] [Named-access handoff][named]

## 7. Closeout and execution evidence

Round 36 preflighted the attendee, Self and volunteer selectors with new unmatched sentinels. Production returned `attendee_minden_matches=0 attendee_other_campaign_matches=0 self_matches=0 volunteer_minden_matches=0 volunteer_other_campaign_matches=0 volunteer_receipt_state=null`. The staged positive selectors require the actual synthetic fixture and returned reference. [Canonical synthetic fixtures and reconciliation][fixtures]

| Item | Verdict | Closing record |
| --- | --- | --- |
| Fix adoption | PROVEN in the branch | Source `6262a93693b54d884185acd179c1a14a5b468d2a` matches the exact superseding Round 35 tree. Integration and intake release owners own the protected differences and deployment. |
| Historical firsthand Parent acceptance and v1 waiver | PROVEN | One public submitted household, two active attending members and one covering signed Parent v1 waiver. Zero dispatch audits and events. |
| Fresh hosted visitor route, R23-4.04 | NOT PROVEN, staged | Cloud Environment owner clears the four origins. Acceptance follows the three signed-out SowGo routes and volunteer page, records redirects, headings, waiver, current config and real challenge on the identified deploys. |
| Fresh hosted Parent attendee, R23-4.05 | NOT PROVEN, staged | After ingress and corrective release, acceptance uses an approved controlled inbox and one unique synthetic household on the genuine challenge. Require HTTP 200 and an accepted R-reference, one in-campaign submitted household, two attending members, one covering v1 Parent waiver and zero foreign matches. Reconcile the exact reference before any retry. |
| Minden confirmation email, R27-4.CONFIRMATION | NOT PROVEN, diagnosed-and-owned | Supabase, campaign and mail operators clear the deployed queue, worker, contacts and inbox. Acceptance records the actual same-reference received message after the Parent proof. |
| Minden validation error highlighting, R27-4.SIGNER-ERROR | NOT PROVEN, diagnosed-and-owned and staged | The intake release owner binds the verified correction. Acceptance uses the independent signed-out Self fixture on the live deploy and records Section 7 feedback, retention, zero requests and zero rows. |
| Fresh hosted volunteer, R23-4.08 | NOT PROVEN, staged | Cloud Environment and mail operators clear ingress and approved inbox. Acceptance uses the separate synthetic volunteer and genuine challenge, checks HTTP 200 with a V-reference, one pending Minden row, zero other-campaign matches and actual delivery. |
| Event assignments | NOT PROVEN for the end-to-end path, diagnosed-and-owned | Production table and audit counts are zero. The authorized assignment operator completes the R36-5 host action and supplies the scoped effective row and audit. |
| Historical intermittent intake closure | NOT PROVEN, named record gap | Original session owner retrieves the response, settings revision and deploy binding, or acceptance captures those on recurrence. |

Production activity in this handoff consisted of read-only probes and scoped provider reads. The scope of the local tests was the adopted candidate and synthetic fixtures.

[r26]: https://github.com/eaglevisiondigital/championlife/commit/8b34ce47e232d00f7dad50bba0de0d6d79a96c79
[r35]: https://github.com/eaglevisiondigital/championlife/blob/a2457316ca62f00db91ac862a228c9b970fec82b/docs/acceptance/round-35/r35-4-minden-closeout.md
[r35-source]: https://github.com/eaglevisiondigital/championlife/commit/7e61cd4a34639e625598a18627d2b81a3c6206b7
[r36-source]: https://github.com/eaglevisiondigital/championlife/commit/6262a93693b54d884185acd179c1a14a5b468d2a
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[supabase]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[sender]: https://resend.com/domains/255f1ef7-9049-4ab3-af63-3de06f9223f7
[preview]: https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app/outreach-register.html?campaign=minden-2026
[fixtures]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[sql]: https://github.com/eaglevisiondigital/championlife/blob/6262a93693b54d884185acd179c1a14a5b468d2a/supabase/release/outreach-registration-confirmations-forward.sql
[receipt]: https://github.com/eaglevisiondigital/championlife/blob/6262a93693b54d884185acd179c1a14a5b468d2a/supabase/functions/outreach-registration-submit/confirmation.mjs
[named]: https://github.com/eaglevisiondigital/championlife/tree/codex/r36-5-named-access
