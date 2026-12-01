# R24-4 Minden close-out

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park in Minden, Louisiana. The current production deploys still match the archived hosted routes and Self-signer evidence. Fresh production readback confirms open attendee and volunteer intake, the approved waiver v1, and zero campaign assignments. The anonymous attendee, Parent-signer, and volunteer acceptance receipts await visitor-origin access. The clearance target for the open event-readiness items is Friday, December 18, 2026 CST.

## Prior record

R23-4 is retrievable at `c35997e3fc1aecc2f79b2d2c26f450546a557825`. It concluded:

> Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park. The published routing and Self-signer evidence stands on the same verified production releases. Read-only production configuration confirms attendee and volunteer intake are enabled and the campaign has zero assignments. The signed-out Parent registration and volunteer submission await effective visitor-origin access.

Its seven staging GETs each recorded `origin=000 proxy_connect=403`, curl exit `56`, and `curl: (56) CONNECT tunnel failed, response 403`, on the seven URLs repeated below. R23-4 credited R22-4 at `f370db784c059328ce26cf4278219cb4266d6ca2`, which carried the separately established pre-activation `P0001 Registration unavailable` result and the later intermittent registration-closed symptom as a distinct historical record gap. The missing artifacts are the original session's submit error, origin/config response, served asset and deploy revisions, and any Parent retry result. David or the original session owner can recover the historical evidence privately. The Minden acceptance engineer owns recording those fields if the defect recurs. R24-1 reported `Domain forbidden` on the owner transcript route. The committed prior reports and their source evidence support the items below. [R23-4][r23] · [R22-4][r22] · [Round 2 waiver installation][waiver]

## Hosted evidence that stands

The current project endpoints returned `state=current` and `currentDeploy.state=ready` for both projects. Deploy detail returned `context=production` and `branch=main`. The SowGo published source still matches its GitHub main. A `git diff --exit-code` of the Champion Life intake pages, three form assets, and both submit-function directories returned `0` between its production source and Champion Life main `b77be3c225f3abd687abb73a84e48e574ee6f977`.

| Netlify project | Current ready deploy | Source commit |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` [Deploy][cl] |
| SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` [Deploy][sg] · [Source][sg-main] |

Fresh retrieval of hosted job `141611227629` returned these original visitor observations. The live release binding above matches the archived run. [Hosted route job][routes] · [Evergreen redirect source][redirects]

| Signed-out entry | Observed response | Rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → `200` | Event Registration |
| `https://sowgo.org/go` | `302 Location: /minden/` → `https://sowgo.org/minden/` → `200` | Family Fun Day |
| `https://sowgo.org/minden/` | `200` | Family Fun Day |
| `https://championlifefwb.com/minden-serve` | `200` | Minden Volunteer Application |

Hosted Chromium job `142203494343` returned `config 200; waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park`. For the Self signer with a covered minor, it recorded “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” Its last line was `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`. That matching Self case stands. The outcome of David's historical Parent retry, if any, is a separate unverified item. [Hosted Self job][self]

## Current Minden configuration and attachment

At 10:37:07 p.m. CST November 30, project `exdocjbmylgxssanymjk` returned `ACTIVE_HEALTHY`. A production `SELECT` joined `outreach_campaigns`, `organizations`, `outreach_registration_settings`, and `outreach_volunteer_settings`, constrained by the exact campaign, tenant UUID and slug, campaign code, and public slug. `outreach_campaign_assignments` was aggregated for that campaign with the effective predicate `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())`. A separate `SELECT` projected the `public.outreach_registration_config('minden-2026')` response. [Production project][project] · [Assignment and configuration schema][schema] · [Waiver installation][waiver]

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

R24-5 received the campaign, tenant, host, expiry reference, and assignment readback. David and his family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`. The host account awaits both inputs. R24-4 recorded zero production mutations, submissions, account creations, assignments, or releases. The open campaign configuration and standing deployed evidence supplied no basis for a corrective release.

## Local and read-only preflight

The following ran against Champion Life main `b77be3c225f3abd687abb73a84e48e574ee6f977` and exited `0`. The local form harness exercised Minden host and venue separation, the dedicated guest challenge, waiver and separate media controls, and assembled a two-attendee Parent payload. The disconnected registration database suite exercised Parent acceptance and refusal of Self coverage for a minor. The volunteer native suite used workspace-local PostgreSQL 17.12 and a disposable Unix socket. [Test sources][tests]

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
TEST_POSTGRES_BIN=<Debian PostgreSQL 17.12 bin> node tools/backend-tests/outreach-volunteer.test.mjs
60 volunteer database/security/native concurrency checks passed
node tools/backend-tests/outreach-sowgo-routing.dom.mjs
PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks
```

A separate disconnected JSDOM rehearsal loaded the actual Minden guest HTML and client scripts with a stubbed configuration RPC, widget, and submit response. It filled the exact two-person round fixture with the installed waiver identifier and exercised Self before changing the entered form to Parent. The browser-provided `TextEncoder` was supplied by the harness for calendar rendering. The run exited `0` and produced:

```text
PASS disconnected Minden Self: guidance shown, signer focused, fixture retained, 0 submit calls
PASS disconnected Minden Parent: 2 attending and covered, required media controls, matching mocked receipt, 0 external requests
```

The read-only production connector ran the pinned reconciliation queries with unused R24 synthetic sentinels. These outputs demonstrate the readback path before a live receipt is available. [Pinned queries A, B and C][sql]

```text
A: minden_rows=0 other_campaign_rows=0 accepted_minden_rows=0 active_attending=0 matching_parent_signatures=0
B: self_fixture_registrations=0
C: minden_rows=0 other_campaign_rows=0 pending_minden_rows=0 receipt_provider_state=null
```

## R24 one-pass hosted contribution

R24-2 opened on **BRANCH STILL EMPTY**, `restricted` and `enforced`, with `allowed_hosts=[]`. The R24-4 closing read returned `observations_current=true` and those same values. Each of these fresh scoped GETs stopped at `curl: (56) CONNECT tunnel failed, response 403`, `origin=000 proxy_connect=403`, exit `56`. The responses came from the managed CONNECT boundary before application or challenge code executed. The current scoped Publish list includes `sowgo.org`. The Minden pass also needs effective visitor reachability to `championlifefwb.com`, `challenges.cloudflare.com`, and `exdocjbmylgxssanymjk.supabase.co`. The package-manager preset already lists `cdn.jsdelivr.net`. David owns the scoped Publish and the Cloud Environment owner owns verified origin reachability for the remaining dependencies. The project email operator owns selection of the approved private test mailbox. [R24-2 branch][r24-2]

| Scoped GET at the boundary |
| --- |
| `https://sowgo.org/register` |
| `https://sowgo.org/go` |
| `https://sowgo.org/minden/` |
| `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` |
| `https://championlifefwb.com/minden-serve` |
| `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` |
| `https://exdocjbmylgxssanymjk.supabase.co/rest/v1/` |

1. Start in a fresh signed-out browser once R24-2 confirms the effective branch and these origins are reachable. Open the four visitor entry routes above. Capture statuses, `Location`, final URLs and headings against the two current deploy IDs. Require successful registration config and genuine challenge loads, open intake, host Living Word Minden, separate Victory Park venue, and the installed waiver v1 `2402b492-ba03-48b2-ac34-ca45e6a9530e` with explicit coverage, two acknowledgments, required media choice, and initials. Carry the standing Self result while the same release binding holds. **Dry-run boundary: the GETs stopped at the proxy before the origins, config, or Turnstile.**
2. Generate one fresh UTC `RUN_ID` as `YYYYMMDDTHHMMSSZ`. From the evergreen `/register` in the signed-out browser, enter Morgan Synthetic (38), Alex Synthetic (9), `r24-minden-parent-RUN_ID@example.test`, contact `+12025550100`, emergency `+12025550101`, and `100 Synthetic Avenue, Minden, LA 71055`. Mark both as attending and covered. Set the minor relationship to Child and guardian text to Parent, sign as Morgan Synthetic with signer relationship Parent, check both acknowledgments and media consent, and enter `MS`. Complete the genuine `outreach-registration` challenge and submit once. Require HTTP `200`, `accepted=true`, `attendee_count=2`, an `R-…` reference, and rendered “YOU’RE REGISTERED!”. **Dry-run boundary: local form payload and gateway response checks passed. Live submission awaits step 1.** [Intake source][form]
3. Run pinned query A with exactly that synthetic email and returned registration reference. Require `minden_rows=1 other_campaign_rows=0 accepted_minden_rows=1 active_attending=2 matching_parent_signatures=1`. The query binds campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, tenant `d8c16880-d116-40d2-b851-522a0e510726`, the public/submitted state and acknowledged Parent coverage on waiver v1 for both attendees. Reconcile an ambiguous result with the same fixture before considering a retry. This receipt plus SQL output closes both the anonymous visitor and Parent-signer obligations. **Dry-run boundary: the query ran with a sentinel. Acceptance and Minden-only persistence await the genuine receipt.** [Query A][sql]
4. In a new signed-out browser context open `https://championlifefwb.com/minden-serve`. Use Riley Synthetic-RUN_ID with the existing project-controlled `VOLUNTEER_TEST_MAILBOX` approved privately by the project email operator. Choose Yes attendance, No RV experience, and I will be driving myself. Complete the genuine `minden_volunteer` challenge and submit once. Capture HTTP `200`, `accepted=true`, “Application Received”, and a `V-…` reference. Pinned query C for that exact synthetic name/mailbox and reference must show `minden_rows=1 other_campaign_rows=0 pending_minden_rows=1`, with the receipt provider state. Confirm delivery in the controlled inbox. **Dry-run boundary: local gateway, form and native persistence checks passed, and the readback query ran with a sentinel. Live submission awaits step 1 origin access and the approved inbox.** [Volunteer contract][volunteer] · [Query C][sql]
5. On a reproduced registration-closed or submit defect, capture origin/config status, sanitized error, served asset revisions, and deploy IDs and prior campaign settings. The November 29 8:52 a.m. CST release authority covers `/register`, `/go`, `/minden/`, the intake form and this Minden campaign's own `registration_open` restoration. Record the exact changed surfaces, verified deploy ID or audited config revision, prior release or settings for rollback, and the same-case verification. A broader fix goes on a review branch. **Dry-run boundary: no origin returned a response and production settings are effectively open. Corrective release evidence awaits a reproduced, scoped defect.** [Release and rollback baseline][release]

## December 19 verdict

| Prior item | Round 24 state | Evidence or clearing action |
| --- | --- | --- |
| R23-4.01 Evergreen registration, event, and volunteer routes | GREEN | Archived hosted job `141611227629`, with both still-current production deploys confirmed. |
| R23-4.02 Intake, host, consent, and waiver v1 | GREEN | Current read-only configuration and exact installed waiver, with hosted form rendering from job `142203494343` tied to the same release. |
| R23-4.03 Self signer with a covered minor | GREEN | The original hosted Chromium check focused Signer Relationship, displayed the exact warning, retained data, and recorded zero submit calls. |
| R23-4.04 Anonymous attendee acceptance and Minden-only isolation | NOT PROVEN | Diagnosed-and-owned. David publishes the scoped allowlist, the Cloud Environment owner verifies the dependency origins, and the Minden acceptance engineer runs steps 1–3 by December 18 CST. |
| R23-4.05 Parent signer and two covered attendees | NOT PROVEN | Diagnosed-and-owned at the same visitor boundary. The Minden acceptance engineer obtains a genuine receipt and its Parent signature and attendee reconciliation by December 18 CST. |
| R23-4.06 Original error and any historical Parent retry | NOT PROVEN | Named record gap. David or the original session owner retrieves the error capture and any retry result privately by December 18 CST if it exists. |
| R23-4.07 Historical intermittent registration-closed cause | NOT PROVEN | Named record gap. The original session owner retrieves the origin response, configuration and deployed revisions. The Minden acceptance engineer records them on recurrence by December 18 CST. |
| R23-4.08 Volunteer acceptance, isolation, and delivery | NOT PROVEN | Diagnosed-and-owned. David publishes scoped access, the Cloud Environment owner verifies dependency origins, the project email operator supplies the approved inbox, and the Minden acceptance engineer records step 4 by December 18 CST. |
| R23-4.09 Campaign attachment | GREEN | Fresh production SELECT, zero total and zero active assignments, with `[]` active shapes, relayed to R24-5. |
| R23-4.10 Local and read-only preflight | GREEN | Suite results, the disconnected two-person Minden rehearsal, three production sentinel SELECTs, and seven scoped boundary probes. |
| D(e) Waller email and host scope | DAVID-STEP-ONLY | David and his family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`. If the host account is needed at the event, clear both by December 18 CST. |

[r23]: https://github.com/eaglevisiondigital/championlife/blob/c35997e3fc1aecc2f79b2d2c26f450546a557825/docs/acceptance/round-23/r23-4-minden-closeout.md
[r22]: https://github.com/eaglevisiondigital/championlife/blob/f370db784c059328ce26cf4278219cb4266d6ca2/docs/acceptance/round-22/r22-4-minden-closeout.md
[r24-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r24-2-hosted-acceptance
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[sg-main]: https://github.com/eaglevisiondigital/sowgo/commit/e778cf0a999be530a1648a45c8cb8217e719fdb7
[redirects]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/public/_redirects
[routes]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[self]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343#step:5:1
[project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[schema]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32-L39
[tests]: https://github.com/eaglevisiondigital/championlife/tree/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests
[sql]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[form]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js
[volunteer]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/MINDEN-VOLUNTEER-V1.md
[release]: https://github.com/eaglevisiondigital/championlife/blob/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5/docs/acceptance/round-18/r18-4-minden-closeout.md
