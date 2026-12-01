# R26-4 Minden close-out

Minden Family Fun Day takes place on Saturday, December 19, 2026, at Victory Park in Minden, Louisiana. The published route and Self-signer receipts remain bound to the current production releases. Production management reads confirm open attendee and volunteer intake, waiver v1, and zero effective campaign assignments. The December 1 follow-up established the operator's successful live Parent submission and confirmed a missing email and a signer-field validation defect. The fixes have local branch evidence. The independent signed-out test and receipt in a controlled inbox remain staged at the managed network boundary. The inherited clearance target is Friday, December 18, 2026 CST.

## December 1 confirmation and signer follow-up

The operator reported a successful Parent test at about 00:42 CST, followed by an inbox, spam and Champion Life sender check with no confirmation found. Two independent redacted production reads matched exactly one public registration on the Minden campaign. The database recorded `2026-12-01 00:39:14 CST`, status `submitted`, two attending members, one acknowledged Parent signature, one submission audit and one held submission event. It returned zero confirmation dispatch audits and events. Production Edge Function `outreach-registration-submit` v4 was ACTIVE and returned only an accepted reference and attendee count. The production inventory showed no attendee confirmation outbox or worker. The inspection establishes zero recorded confirmation attempts through that path. [Production project][project]

The candidate adds a Minden-only transactional outbox for new accepted household submissions. It freezes the primary adult's name, email and phone, every registered attendee's name, event, local date, city, host church and public registration reference. The email is available in plain text and phone-friendly HTML for showing or printing at check-in. It omits home address, ages, waiver details and emergency contact information. The browser's existing accepted receipt remains successful even if mail is queued or the provider is unavailable. A service-only lease and stable Resend idempotency key support a fast background attempt and authenticated periodic retry. The archived household remains unchanged. [Mail source](../../../supabase/functions/outreach-registration-submit/confirmation.mjs) · [Forward SQL](../../../supabase/release/outreach-registration-confirmations-forward.sql)

Minden field validation now places the guidance beside the invalid input, marks it with `aria-invalid`, focuses it and scrolls it into view. Correcting the input clears the inline error. The 105-check DOM suite includes Huntsville regressions that preserve its existing validation. Chromium at a 390 × 750 viewport verified a visible 2 px outline, inline guidance, focus and the Section 7 input within the viewport. The invalid submission made zero POSTs. Choosing Parent preserved the filled form and returned a two-attendee receipt with intercepted local networking. [Form source](../../../assets/js/outreach-registration-form.js)

The confirmation suite passed six delivery and worker cases and eight database scenarios, including real local SQL queueing after a Parent submission, staff walk-up, invalid or unrelated submissions, duplicate prevention and retry. The existing gateway, Huntsville DOM/calendar, volunteer mail and site-build checks also passed. The older integration suite stops at `Protected production file: assets/css/outreach-registration.css`. The frozen inventory matches 445 of 449 paths. Its four differences are the two Minden form assets and two registration gateway entry files changed in this branch. The repo integration owner owns review of those four changes and any protected-baseline transition before shared release. [Frozen inventory](../../../docs/NMI-CUTOVER-PROTECTED-FILES.json)

### Release and inbox proof

1. The authorized Supabase operator applies the reviewed [additive SQL](../../../supabase/release/outreach-registration-confirmations-forward.sql) on the Minden backend and checks the new service-only functions. Deploy the registration gateway with its existing Turnstile, CORS and JWT settings, and deploy `outreach-registration-confirmations` with gateway JWT verification disabled. The retry endpoint authorizes its own dedicated secret.
2. Bind a server-side send credential with sending access to the verified `auth.championlifefwb.com` domain in `MINDEN_REGISTRATION_RESEND_API_KEY`. Configure the separate `MINDEN_REGISTRATION_CONFIRMATION_WORKER_SECRET` in Edge Functions and the scheduler's protected secret store. Schedule a one-minute authenticated POST to `/functions/v1/outreach-registration-confirmations` with that bearer credential. Set `MINDEN_REGISTRATION_CONFIRMATION_MODE=live` after the schema, functions and scheduler are ready. A rollback can unset the delivery mode and stop the scheduler while preserving accepted registrations and pending queue state.
3. The approved intake release must serve the patched form and stylesheet. With the live origins available, use a fresh synthetic household and a project-controlled inbox. First submit with an incompatible signer relationship and check the inline Section 7 error, focus, highlight, scroll and zero registration POSTs. Then choose Parent, submit once and capture a successful registration reference with two attendees.
4. Open the email received in the controlled inbox. Match its `R-…` reference to the saved registration. Check the Champion Life sender, the primary adult name and submitted email and phone, the complete attendee list, Family Fun Day in Minden, the December 19, 2026 date and Living Word Church of Minden. Keep the received time and sanitized content evidence private. Queue records and provider acceptance remain operational diagnostics.

The fresh managed probes for SowGo, the Champion Life form and the production Supabase application each returned CONNECT 403 with no origin response. This task exposed no runtime secret bindings. The backend migration, provider configuration and deployment fall outside the bundle's four production corrective surfaces. Production remained on the original release. The Cloud Environment owner clears the exact origin access, the production Supabase and mail operators own activation, and the Minden acceptance engineer owns verification against a received message. **Received confirmation and hosted field correction remain NOT PROVEN.**

## Round 25 evidence carried forward

GitHub resolved `codex/r25-4-minden-closeout` to `d2e9ca80017ed34d6090badff5362a6b9ebdc773`. The branch's closing record reads:

> Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park in Minden, Louisiana. The attendee and volunteer intakes are open, the installed waiver is v1, and the Minden campaign has zero assignments. The standing route and Self-signer receipts match the current production deploys. The visitor attendee, Parent, and volunteer submissions are staged at the managed network boundary. The inherited event-readiness cutoff is Friday, December 18, 2026 CST.

R25-4 staged each of the seven origin requests in the table below after observing `allowed_hosts=[]`, `origin=000 proxy_connect=403`, and curl exit `56`. It recorded 469 focused local checks plus a disconnected Self and Parent rehearsal and three read-only preflight queries. It recorded no submissions or corrective release. Its named historical cause applies to deliberately disabled pre-activation intake, which returned `P0001 Registration unavailable`. The later intermittent closure has a separate record gap. The original session owner can recover the sanitized response, campaign and asset revisions, and any original Parent retry result privately. The Minden acceptance engineer will capture those fields if the error returns. [R25-4 record][r25] [R24-4 record][r24]

## Production release binding

Both Netlify project reads reported `state=current` and `currentDeploy.state=ready`. Deploy details returned `context=production` and `branch=main`.

| Site | Current production deploy | Published source |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` [Netlify][cl] |
| SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` [Netlify][sg] |

SowGo GitHub `main` resolved to its published source. A scoped `git diff --exit-code` from Champion Life's published source through `b77be3c225f3abd687abb73a84e48e574ee6f977` returned `0` with empty output for the two public form pages, the registration and volunteer scripts, and both submission function directories. The archived visitor route job logs were retrieved again and recorded these responses. [SowGo source][sg-main] [Champion Life main][main] [Hosted route job][routes]

| Signed-out entry | Archived hosted response | Rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` to `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`, final `200` | Event Registration |
| `https://sowgo.org/go` | `302 Location: /minden/`, final `200` | Family Fun Day |
| `https://sowgo.org/minden/` | `200` | Family Fun Day |
| `https://championlifefwb.com/minden-serve` | `200` | Minden Volunteer Application |

The retrieved hosted Self log reported `config 200; waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park` and `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`. The guidance reads “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” This establishes the current release's Self guard. The December 1 follow-up above establishes a successful live Parent submission. The original, earlier error response remains with the original session owner. [Hosted Self job][self]

## Current campaign and attachment readback

Two read-only SELECTs through the connected production project's management interface recorded these results at 00:32 CST on December 1. The first joined only the named campaign and its intake settings. The assignment aggregate counted `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())` and returned role and capability shapes. The second projected public configuration and the anonymous execute grant. [Production project][project] [Assignment schema][schema]

```text
campaign_id=d26b8337-d215-42d3-ac3b-c771f7f07db7 tenant_id=d8c16880-d116-40d2-b851-522a0e510726 tenant_slug=sowgo
code=minden_la_2026 public_slug=minden-2026 status=registration_open effectively_open=true campaign_revision=4
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19
host_organization_id=e34d3d76-fdca-48fb-947a-962f133d9567 host_organization=Living Word Church of Minden
total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]
event_name=FAMILY FUN DAY venue=Victory Park waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e waiver_version=1
waiver_required=true media_required=true media_initials_required=true structured_address=true emergency_phone_required=true anon_execute=true
```

R26-5 received the exact campaign, tenant and host organization identifiers and the fresh zero-assignment readback. A grant attaches to `public.outreach_campaign_assignments` using `(campaign_id, user_id)` with an explicit role key and capabilities. David supplied the Waller account email privately at 00:30 CST on December 1 and selected `host_pastor`. The separately named local coordinator remains the contact for that role. R26-5 owns the platform-side grant work. [Assignment schema][schema]

## Local preflight and production query rehearsal

The following focused suite exited `0` on the pinned Champion Life source. The native volunteer test used PostgreSQL 17.12 and a disposable local Unix socket. The registration gateway also passed its separate eight-combination test-key matrix and two expired or replayed challenge checks. [Test sources][tests]

```text
node tools/backend-tests/outreach-registration.dom.mjs
94 Phase C DOM checks passed
node tools/backend-tests/outreach-registration-gateway.test.mjs
29 Phase C gateway checks passed
node tools/backend-tests/outreach-registration.test.mjs
95 Phase C database/security checks passed
npm --prefix tools/backend-tests run test:volunteer
29 volunteer gateway and email checks passed
17 field parity and public form behavior checks passed
16 volunteer staff DOM/security checks passed
TEST_POSTGRES_BIN=<local PostgreSQL 17.12 bin> node tools/backend-tests/outreach-volunteer.test.mjs
60 volunteer database/security/native concurrency checks passed
node tools/backend-tests/outreach-sowgo-routing.dom.mjs
PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks
```

A disconnected rehearsal loaded the published HTML and its three registration scripts against stubbed configuration, challenge and receipt. The separate pinned production queries ran read-only against unused synthetic sentinels. [Form source][form] [Pinned queries A, B and C][sql]

```text
PASS disconnected Minden Self: Parent/Legal guardian guidance, signer focused, all controls retained, zero submit calls
PASS disconnected Minden Parent: two attending and covered, waiver v1, both acknowledgments, media initials, mocked receipt, zero external requests
A: minden_rows=0 other_campaign_rows=0 accepted_minden_rows=0 active_attending=0 matching_parent_signatures=0
B: self_fixture_registrations=0
C: minden_rows=0 other_campaign_rows=0 pending_minden_rows=0 receipt_provider_state=null
```

## One-pass pack contribution

R26-2 found that one Champion Life immutable preview was admitted. All seven Minden origin requests below independently stopped at the managed proxy with `curl: (56) CONNECT tunnel failed, response 403`, `origin=000 proxy_connect=403 exit=56`. The effective policy was partial and the Minden visitor lane did not clear. The package-manager preset contains `cdn.jsdelivr.net`. The Cloud Environment owner owns reconciling the missing visitor, challenge and app origin access on the published configuration. David's earlier Publish is recorded as reported complete. [Prior staging record][r25]

| GET at the boundary | Purpose |
| --- | --- |
| `https://sowgo.org/register` | Anonymous attendee and Parent evergreen entry |
| `https://sowgo.org/go` | Evergreen event redirect |
| `https://sowgo.org/minden/` | Event route and landing |
| `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` | Attendee form and config bootstrap |
| `https://championlifefwb.com/minden-serve` | Anonymous volunteer entry |
| `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` | Genuine browser challenge |
| `https://exdocjbmylgxssanymjk.supabase.co/rest/v1/` | Production browser backend origin |

1. Once the required origins respond, start in a fresh signed-out browser. Record both production deploy IDs and the status, redirect locations, final URLs and headings of the route chain. Require working application config and challenge loads, Living Word Minden as the host and Victory Park as the venue, open intake, and waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` version 1 with explicit household coverage, two acknowledgments, media consent, and initials. Carry the archived Self proof while its deploy binding holds. The fresh dry run ended at proxy CONNECT before origin HTTP.
2. For attendee and Parent proofs `R23-4.04` and `R23-4.05`, choose a fresh UTC `RUN_ID` in `YYYYMMDDTHHMMSSZ` form. Start at signed-out `https://sowgo.org/register`. Use Morgan Synthetic (38) and Alex Synthetic (9), `r26-minden-parent-RUN_ID@example.test`, contact `+12025550100`, emergency `+12025550101`, and `100 Synthetic Avenue, Minden, LA 71055`. Mark both attending and covered. Choose Child and guardian Parent for the minor. Set signer relationship to Parent and sign Morgan Synthetic. Check both acknowledgments, grant media consent and enter `MS`. Complete the genuine `outreach-registration` challenge and submit once. Require HTTP `200`, `accepted=true`, `attendee_count=2`, an `R-…` reference and “YOU’RE REGISTERED!”. The disconnected form, gateway, and database checks passed. The production POST awaits step 1.
3. Run [pinned query A][sql] with the exact case email and reference on `exdocjbmylgxssanymjk`. Require `minden_rows=1 other_campaign_rows=0 accepted_minden_rows=1 active_attending=2 matching_parent_signatures=1` for campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, tenant `d8c16880-d116-40d2-b851-522a0e510726`, and waiver v1. Reconcile an ambiguous response before retrying. The sentinel query passed. The live count awaits step 2's receipt.
4. For volunteer proof `R23-4.08`, open `https://championlifefwb.com/minden-serve` in a separate signed-out context. Enter Riley Synthetic-RUN_ID and the existing project-controlled `VOLUNTEER_TEST_MAILBOX` confirmed privately by the project email operator. Select Yes attendance, No RV experience, and “I will be driving myself.” Complete the genuine `minden_volunteer` challenge and submit once. Require HTTP `200`, `accepted=true`, “Application Received,” and a `V-…` reference. Run [pinned query C][sql] for the exact fixture and reference and require `minden_rows=1 other_campaign_rows=0 pending_minden_rows=1`. Record provider state and confirm delivery to the controlled inbox. Local form, gateway and native persistence tests and the sentinel query passed. The live case awaits step 1 and approved mailbox input.
5. If a closure or submit defect recurs, capture the sanitized error, config response, asset revisions and deploy IDs. For an authorized correction on `/register`, `/go`, `/minden/`, the intake form, or the Minden campaign's `registration_open` state, capture the pre-change source and setting revisions. Record the exact correction, verified deploy or audit revision, rollback reference and same-case proof. The confirmation and signer fixes are on this branch and their release and inbox proof are staged above. [Release baseline][release]

## December 19 verdict

| Standing item | State | Evidence or clearing owner and action |
| --- | --- | --- |
| `R23-4.01` Evergreen registration, event and volunteer routes | GREEN | Hosted route job `141611227629` and the same current production deploy IDs. |
| `R23-4.02` Open intake, host, consent and waiver v1 | GREEN | Current production management SELECTs and the release-bound hosted Self job. |
| `R23-4.03` Self signer with covered minor | GREEN | Hosted job `142203494343` on the still-published release. The disconnected rehearsal independently confirmed retained fields and focus. |
| `R23-4.04` Anonymous attendee acceptance and Minden-only isolation | NOT PROVEN | Diagnosed and owned. The Cloud Environment owner clears the exact visitor origins. The Minden acceptance engineer captures the signed-out receipt and readback in steps 1–3 by December 18 CST. |
| `R23-4.05` Parent signer with two covered attendees | GREEN | December 1 operator test and matching production management read confirmed one submitted household with two attending members and an acknowledged Parent signature. The independent controlled-inbox case is staged above. |
| `R23-4.06` Original submit error and Parent retry result | NOT PROVEN | The successful December 1 Parent result resolves the behavior question. The original earlier error response remains a private historical record gap with the original session owner. |
| `R23-4.07` Later intermittent closure cause | NOT PROVEN | Named record gap. The original session owner recovers request, config and deploy identifiers. The Minden acceptance engineer records them on recurrence by December 18 CST. |
| `R23-4.08` Volunteer acceptance, isolation and delivery | NOT PROVEN | Diagnosed and owned. The Cloud Environment owner clears the visitor origins, the project email operator confirms the controlled inbox, and the Minden acceptance engineer captures step 4 by December 18 CST. |
| `R23-4.09` Host-grant attachment | GREEN | Production returned zero total and effective assignments and `[]` shapes. R26-5 received the scoped identifiers. |
| `R23-4.10` Local and read-only preflight | GREEN | 469 focused checks, two disconnected form cases, three sentinel query outputs, and seven recorded CONNECT boundaries. |
| December 1 household confirmation email | NOT PROVEN | Confirmed live defect. Branch implementation and local evidence above. Production Supabase and mail operators own activation, and the Minden acceptance engineer owns receipt proof. |
| December 1 Section 7 validation highlighting | NOT PROVEN | Branch implementation passed DOM and mobile Chromium checks. The intake operator and acceptance engineer own the source-bound hosted check. |
| `D(e)` Waller account email and host scope | CLOSED | David supplied the account input privately and selected `host_pastor` on December 1. R26-5 owns the platform-side work. |

This handoff made zero production submissions, account changes, assignment changes or releases.

[r25]: https://github.com/eaglevisiondigital/championlife/blob/d2e9ca80017ed34d6090badff5362a6b9ebdc773/docs/acceptance/round-25/r25-4-minden-closeout.md
[r24]: https://github.com/eaglevisiondigital/championlife/blob/082b611408892e1857eacf1424c29e2d094032a1/docs/acceptance/round-24/r24-4-minden-closeout.md
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[sg-main]: https://github.com/eaglevisiondigital/sowgo/commit/e778cf0a999be530a1648a45c8cb8217e719fdb7
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[routes]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[self]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343#step:5:1
[project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[schema]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32-L39
[tests]: https://github.com/eaglevisiondigital/championlife/tree/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests
[form]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js
[sql]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[release]: https://github.com/eaglevisiondigital/championlife/blob/ebb521ec294a5f1d1fe8f13d0713027ea5615955/docs/R12-5-MINDEN-CLOSEOUT.md
