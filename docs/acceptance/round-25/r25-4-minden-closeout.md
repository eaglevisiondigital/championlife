# R25-4 Minden close-out

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park in Minden, Louisiana. The attendee and volunteer intakes are open, the installed waiver is v1, and the Minden campaign has zero assignments. The standing route and Self-signer receipts match the current production deploys. The visitor attendee, Parent, and volunteer submissions are staged at the managed network boundary. The inherited event-readiness cutoff is Friday, December 18, 2026 CST.

## Round 24 establishment

The verified R24-4 head is `082b611408892e1857eacf1424c29e2d094032a1`. The committed opening verdict was:

> Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park in Minden, Louisiana. The current production deploys still match the archived hosted routes and Self-signer evidence. Fresh production readback confirms open attendee and volunteer intake, the approved waiver v1, and zero campaign assignments. The anonymous attendee, Parent-signer, and volunteer acceptance receipts await visitor-origin access. The clearance target for the open event-readiness items is Friday, December 18, 2026 CST.

Its exact staging finding was:

> R24-2 opened on **BRANCH STILL EMPTY**, `restricted` and `enforced`, with `allowed_hosts=[]`. The R24-4 closing read returned `observations_current=true` and those same values. Each of these fresh scoped GETs stopped at `curl: (56) CONNECT tunnel failed, response 403`, `origin=000 proxy_connect=403`, exit `56`. The responses came from the managed CONNECT boundary before application or challenge code executed.

The seven steps are listed in the current boundary log below. R24-4 recorded zero production mutations, submissions, account creations, assignments, or releases. Its detailed local log reported registration DOM `94`, gateway `29`, database/security `95`, volunteer gateway `29`, public form `17`, staff DOM `16`, native DB `60`, routing `129`, and two disconnected form cases. The bundle separately carries the Round 24 finish summary of `39 of 39` on a subset. The branch does not map that summary number to its detailed log. Both are local records. [R24-4][r24] · [R23-4][r23]

R24-4 carried R23-4’s prior finding that deliberately disabled pre-activation intake returned `P0001 Registration unavailable`. The later intermittent closure is a separate **named record gap**. The original session owner can recover the sanitized submit/config response, deployed revisions and any historical Parent retry receipt privately. The Minden acceptance engineer owns capturing those fields on recurrence. R24-4 recorded `Domain forbidden` at the owner transcript route and no corrective release on the open configuration. R25-1 independently observed `Domain forbidden` on the Round 24 and Round 22 owner transcript routes, with HTTP `403` and CONNECT `200`. The published branch establishes the prior handoff. [R24-4][r24] · [R22-4][r22] · [Release record][release]

## Standing hosted evidence and current release binding

Netlify’s authenticated project reads returned `state=current` and `currentDeploy.state=ready` for both sites. Deploy detail returned `context=production` and `branch=main`. The SowGo GitHub main ref still resolves to its published source. Git reported exit `0` for the scoped comparison of the Champion Life attendee and volunteer HTML, three active client scripts, and both submission Edge Function directories between the published source and Champion Life main `b77be3c225f3abd687abb73a84e48e574ee6f977`. [Champion Life main][main] · [SowGo main][sg-main]

| Netlify project | Published ready deploy | Source |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` [Deploy][cl] |
| SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` [Deploy][sg] |

Fresh retrieval of archived hosted job `141611227629` confirmed these visitor observations on the unchanged production releases. [Hosted route job][routes] · [Evergreen redirect source][redirects]

| Signed-out entry | Archived observed response | Rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → `200` | Event Registration |
| `https://sowgo.org/go` | `302 Location: /minden/` → `https://sowgo.org/minden/` → `200` | Family Fun Day |
| `https://sowgo.org/minden/` | `200` | Family Fun Day |
| `https://championlifefwb.com/minden-serve` | `200` | Minden Volunteer Application |

Fresh retrieval of hosted Chromium job `142203494343` returned `config 200; waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park` and `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`. This covers the Self-selected portion of David’s firsthand report. The warning is “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” David or the original session owner owns recovery of the original error capture and any private Parent retry receipt. The new synthetic Parent case will establish current behavior for that scenario once the visitor path is reachable. [Hosted Self job][self] · [R24-4 signer record][r24]

## Fresh campaign, consent, and assignment readback

At 11:39:41 p.m. CST November 30, the connected production project `exdocjbmylgxssanymjk` returned `ACTIVE_HEALTHY` with the campaign-scoped result below. The assignment aggregate used `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())` and returned role and capability shapes only. The separate public configuration RPC projection at 11:39:36 p.m. CST supplied the waiver flags. This is read-only hosted management evidence. [Production project][project] · [Campaign and assignment schema][schema] · [Waiver installation][waiver]

```text
campaign_id=d26b8337-d215-42d3-ac3b-c771f7f07db7 tenant_id=d8c16880-d116-40d2-b851-522a0e510726 tenant_slug=sowgo
code=minden_la_2026 public_slug=minden-2026 status=registration_open effectively_open=true campaign_revision=4
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19
host_organization_id=e34d3d76-fdca-48fb-947a-962f133d9567 host_organization=Living Word Church of Minden
event_end=2026-12-19 20:00:00+00 total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]
event_name=FAMILY FUN DAY venue=Victory Park waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e waiver_version=1
waiver_required=true media_required=true media_initials_required=true structured_address=true emergency_phone_required=true anon_execute=true
```

R25-5 received the fresh campaign, tenant, host and assignment readback. The host account awaits the Waller account email from David and his family and David’s choice of `host_pastor` or `local_coordinator`. This handoff performed zero live submissions, production writes, account or assignment changes, and releases.

## Disconnected and read-only preflight

The focused tests below exited `0` on the R25-4 worktree based on `082b6114`. The app and test inputs matched main `b77be3c2`. The native volunteer test used a disposable local PostgreSQL 17.12 Unix socket. Its correction record includes `PASS corrected real owner RPC lists empty intake`, `PASS real SQL owner list returns mail-backed application rows`, and a one-row eight-client synthetic race. This is a focused test selection. [Test sources][tests]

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
TEST_POSTGRES_BIN=<workspace-local Debian PostgreSQL 17.12 bin> node tools/backend-tests/outreach-volunteer.test.mjs
60 volunteer database/security/native concurrency checks passed
node tools/backend-tests/outreach-sowgo-routing.dom.mjs
PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks
```

The disconnected rehearsal loaded the actual Minden registration HTML and three browser scripts, with stubbed campaign config, Turnstile, and the synthetic submit receipt. It entered the planned household, used the installed waiver identifier and demonstrated the correction in the same form. The query rehearsal then ran pinned production SELECTs A, B, and C using unused synthetic sentinels. [Form source][form] · [Pinned queries][sql]

```text
PASS disconnected Minden Self: exact guidance, signer focused, all values retained, zero submit calls
PASS disconnected Minden Parent: two attendees and coverage, v1, both acknowledgments, media initials and mocked receipt, zero external requests
A: minden_rows=0 other_campaign_rows=0 accepted_minden_rows=0 active_attending=0 matching_parent_signatures=0
B: self_fixture_registrations=0
C: minden_rows=0 other_campaign_rows=0 pending_minden_rows=0 receipt_provider_state=null
```

## Ordered one-pass contribution

R25-2 reported **BRANCH STILL EMPTY**, current restricted/enforced policy and `allowed_hosts=[]`. The R25-2 closing read at 11:42:34 p.m. CST and an independent R25-4 read at 11:44 p.m. CST still reported an empty custom allowlist. The R25-4 check showed `observations_current=true`, `mode=restricted`, `state=enforced`, and `presets=["package_managers"]`. Each fresh GET below returned `curl: (56) CONNECT tunnel failed, response 403`, `origin=000 proxy_connect=403`, exit `56`. The proxy stopped all seven requests before any origin response. David owns the scoped Publish including `sowgo.org`. The Cloud Environment owner owns effective visitor access to the additional Champion Life, Cloudflare challenge and Supabase app hosts. `cdn.jsdelivr.net` is in the package-manager preset. The project email operator owns the private approved volunteer mailbox. [R24-2 master pack][r24-2]

| GET | Dry-run step |
| --- | --- |
| `https://sowgo.org/register` | Anonymous attendee and Parent evergreen entry |
| `https://sowgo.org/go` | Evergreen event redirect |
| `https://sowgo.org/minden/` | Event landing and route |
| `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` | Minden attendee form and configuration bootstrap |
| `https://championlifefwb.com/minden-serve` | Anonymous volunteer entry |
| `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` | Genuine browser challenge dependency |
| `https://exdocjbmylgxssanymjk.supabase.co/rest/v1/` | Production config/backend origin dependency |

1. After the effective-state gate clears, open the route entries in a fresh signed-out browser. Confirm both production deploy IDs and record status, redirect Location, final URL, and heading. Require normal config and Turnstile loads, open intake, Living Word Minden as host, Victory Park as separate venue, and the v1 waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` with explicit coverage, two acknowledgments, separate required media consent and initials. Carry the standing Self result while its release binding holds. **Dry-run boundary** All seven GETs failed at CONNECT before application config or challenge. [Archived route job][routes]
2. For `R23-4.04` and `R23-4.05`, generate one fresh UTC `RUN_ID` as `YYYYMMDDTHHMMSSZ`. Start at signed-out `https://sowgo.org/register`. Enter Morgan Synthetic (38), Alex Synthetic (9), `r25-minden-parent-RUN_ID@example.test`, contact `+12025550100`, emergency `+12025550101`, and `100 Synthetic Avenue, Minden, LA 71055`. Explicitly mark both attending and covered. Select Child for the minor’s relationship and enter Parent as guardian. Set signer relationship to Parent and sign Morgan Synthetic. Check the waiver and signer acknowledgments, grant media consent, and enter `MS`. Complete the genuine `outreach-registration` challenge and submit once. Capture HTTP `200`, `accepted=true`, `attendee_count=2`, the `R-…` reference and “YOU’RE REGISTERED!”. **Dry-run boundary** The disconnected form, gateway and database tests passed. The browser POST awaits step 1. [Form source][form]
3. Run pinned query A on `exdocjbmylgxssanymjk` with the same exact case email and receipt. Require `minden_rows=1 other_campaign_rows=0 accepted_minden_rows=1 active_attending=2 matching_parent_signatures=1`. This checks campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, tenant `d8c16880-d116-40d2-b851-522a0e510726`, successful public persistence and both attendees on a signed Parent record for waiver v1. Reconcile an ambiguous result before deciding whether to retry. **Dry-run boundary** The query executed with a sentinel. Actual acceptance and tenant isolation await the step 2 receipt. [Pinned query A][sql]
4. For `R23-4.08`, start a separate signed-out context at `https://championlifefwb.com/minden-serve`. Use Riley Synthetic-RUN_ID and an existing project-controlled `VOLUNTEER_TEST_MAILBOX` approved privately by the project email operator. Choose Yes attendance, No RV experience, and “I will be driving myself.” Complete the genuine `minden_volunteer` challenge and submit once. Capture HTTP `200`, `accepted=true`, “Application Received,” and the `V-…` reference. Run pinned query C for that exact synthetic name, approved mailbox and receipt. Require `minden_rows=1 other_campaign_rows=0 pending_minden_rows=1`, record the confirmation provider state, and confirm delivery in the controlled inbox. **Dry-run boundary** Local form, gateway and native persistence checks passed, and query C ran with a sentinel. The live submission awaits step 1 and the approved mailbox. [Volunteer contract][volunteer] · [Pinned query C][sql]
5. If a registration-closed or submit defect recurs, capture the sanitized error, origin and config status, asset revisions, and deploy IDs. The November 29 8:52 a.m. CST order covers `/register`, `/go`, `/minden/`, the intake form and restoration of this Minden campaign’s `registration_open`. Before a scoped correction, record current deploy IDs and prior settings. Afterward record the exact changed files or settings, the verified deploy ID or audit revision, the prior restoration reference, and same-case proof. Put a broader correction on the review branch. **Dry-run boundary** The managed proxy stopped the browser at GET while the production configuration read open. A corrective release requires a reproduced scoped defect. [Release and restoration baseline][release]

## December 19 verdict

| Prior item | Round 25 state | Evidence or owner and clearing action |
| --- | --- | --- |
| R23-4.01 Evergreen registration, event and volunteer routes | GREEN | Archived hosted job `141611227629` tied to both currently published production deploys. |
| R23-4.02 Open intake, host, consent and waiver v1 | GREEN | Current read-only production campaign/config result and source-bound hosted form. |
| R23-4.03 Self signer with covered minor | GREEN | Hosted job `142203494343` and stable release binding. Local rehearsal independently confirmed retained fields and focus. |
| R23-4.04 Anonymous attendee acceptance and Minden-only isolation | NOT PROVEN | Diagnosed-and-owned. David publishes the scoped allowlist, the Cloud Environment owner verifies the dependency origins, and the Minden acceptance engineer runs steps 1–3 by December 18 CST. |
| R23-4.05 Parent signer and two covered attendees | NOT PROVEN | Diagnosed-and-owned at the same boundary. The Minden acceptance engineer records the genuine acceptance and signed two-attendee coverage by December 18 CST. |
| R23-4.06 Original submit error and historical Parent retry | NOT PROVEN | Named record gap. David or the original session owner recovers the prior error and any retry result privately by December 18 CST if available. |
| R23-4.07 Historical intermittent closure cause | NOT PROVEN | Named record gap. The original session owner recovers the request/config and deployed revisions. The Minden acceptance engineer captures both on recurrence by December 18 CST. |
| R23-4.08 Volunteer acceptance, isolation, and delivery | NOT PROVEN | Diagnosed-and-owned. David and the Cloud Environment owner clear visitor origins, the project email operator confirms the approved inbox privately, and the Minden acceptance engineer records step 4 by December 18 CST. |
| R23-4.09 Host-grant attachment | GREEN | Current read-only production SELECT returned zero total and effective assignments and `[]` active shapes. R25-5 received the scoped identifiers. |
| R23-4.10 Local and read-only preflight | GREEN | Focused local suites, disconnected Minden rehearsal, three production readback sentinels and seven scoped GET boundary results. |
| D(e) Waller email and host scope | DAVID-STEP-ONLY | David and his family supply the Waller email, and David chooses `host_pastor` or `local_coordinator`. If the account is needed for the event, clear both by December 18 CST. |

[r24]: https://github.com/eaglevisiondigital/championlife/blob/082b611408892e1857eacf1424c29e2d094032a1/docs/acceptance/round-24/r24-4-minden-closeout.md
[r23]: https://github.com/eaglevisiondigital/championlife/blob/c35997e3fc1aecc2f79b2d2c26f450546a557825/docs/acceptance/round-23/r23-4-minden-closeout.md
[r22]: https://github.com/eaglevisiondigital/championlife/blob/f370db784c059328ce26cf4278219cb4266d6ca2/docs/acceptance/round-22/r22-4-minden-closeout.md
[r24-2]: https://github.com/eaglevisiondigital/championlife/blob/81af9a8fc1c71edabb311608099a4f566f874f4c/docs/acceptance/round-24/r24-2-hosted-acceptance.md#4-minden-public-intake-and-readback
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[sg-main]: https://github.com/eaglevisiondigital/sowgo/commit/e778cf0a999be530a1648a45c8cb8217e719fdb7
[redirects]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/public/_redirects
[routes]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[self]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343#step:5:1
[project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[schema]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32-L39
[waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[tests]: https://github.com/eaglevisiondigital/championlife/tree/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests
[sql]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[form]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js
[volunteer]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/MINDEN-VOLUNTEER-V1.md
[release]: https://github.com/eaglevisiondigital/championlife/blob/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5/docs/acceptance/round-18/r18-4-minden-closeout.md
