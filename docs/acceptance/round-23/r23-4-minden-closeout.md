# R23-4 Minden close-out

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park. The published routing and Self-signer evidence stands on the same verified production releases. Read-only production configuration confirms attendee and volunteer intake are enabled and the campaign has zero assignments. The signed-out Parent registration and volunteer submission await effective visitor-origin access.

## Round 22 record

The Round 22 branch resolves on GitHub to `f370db784c059328ce26cf4278219cb4266d6ca2`. Its opening verdict records:

> The published deploys still match the hosted routing and Self-signer evidence. Fresh production evidence confirms the attendee and volunteer intake settings are enabled and the campaign has zero assignments. The signed-out attendee, Parent and volunteer submissions remain open at the managed network boundary.

It quotes Round 21's `d2c8e4ac247039fba303fe8d1965c7016703e4b2` verdict, which reports the same standing route and Self checks, zero active assignments and open attendee, Parent and volunteer receipts. It also carries “The historical registration-closed cause remains unestablished” and “The fresh records show open intake, so this round made no corrective release or campaign change.” The Round 22 report quotes local preflight results of 94 DOM, 29 registration gateway, 29/17/16 volunteer and 129 routing checks. Its production configuration and assignment results agree with the finish-level interim line. The older Round 2 deliberately disabled intake returned `P0001 Registration unavailable` ahead of activation. The later intermittent symptom's origin response, new config snapshot and asset/deploy revisions remain missing from the original session. [R22-4][r22] · [R21-4][r21] · [R22-1 establishment][r22-1]

For the firsthand signer case, Round 22 records:

> The original session's submit error capture and the outcome of any Parent retry remain missing. The archived hosted proof confirms the warning and retained form behavior for the matching Self case. It supplies no acceptance evidence for Parent.

David or the original session owner can recover that evidence privately if it exists. The staged synthetic Parent submission will establish current behavior for the same signer scenario. [R22-4][r22] · [R18-4][r18]

## Verified published surfaces

Fresh Netlify project readback returned `state=current` and `currentDeploy.state=ready` on both projects. Deploy details returned `context=production`, `branch=main` and the commits below. SowGo GitHub `refs/heads/main` returned the same source SHA as its published release. The Champion Life registration/volunteer pages, client assets and submit-function directories returned `git diff --exit-code=0` between the published source and current main `b77be3c225f3abd687abb73a84e48e574ee6f977`. [Champion Life main][main] · [SowGo main][sg-source]

| Site | Current production deploy | Source |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` [Deploy][cl-deploy] |
| SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` [Deploy][sg-deploy] |

GitHub Actions logs were retrieved fresh for hosted routing job `141611227629` and hosted Chromium Self job `142203494343`. The fresh Netlify metadata ties the archived evidence to the still-current releases. The hosted routing log reports the following results. [Route job][route-log] · [Evergreen redirect source][redirects]

| Entry URL | Observed origin path | Rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → `200` | Event Registration |
| `https://sowgo.org/go` | `302 Location: /minden/` → `https://sowgo.org/minden/` → `200` | Family Fun Day |
| `https://sowgo.org/minden/` | `200` | Family Fun Day |
| `https://championlifefwb.com/minden-serve` | `200` | Minden Volunteer Application |

The archived Self job reported `config 200; waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park` and the guidance “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” The last check was `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`. This case stands and needs no duplicate hosted submission. [Self job][self-log]

## Fresh production configuration and grant attachment

At 9:53 p.m. CST November 30, the connected Supabase project `exdocjbmylgxssanymjk` returned `ACTIVE_HEALTHY`. A campaign-scoped SELECT constrained the exact campaign, organization, tenant slug, code and public slug. The assignment aggregate used `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())`. The public config RPC projection separately returned the waiver ID/version and control flags. The approved Huntsville replication of the waiver is tied to the installation record, and the current rendered host and consent controls are tied to the archived form evidence. [Production project][project] · [Assignment schema][assignment] · [Waiver installation][waiver] · [Self job][self-log]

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

R23-5 received the attachment points and effective assignment readback. The Minden host account is uncreated pending the Waller account email from David and his family and David's explicit `host_pastor` or `local_coordinator` choice. Fresh open intake and the standing deployed form provide no basis for a corrective release. This handoff made zero production writes, account changes or releases.

## Boundary and local readiness

R23-2 opened on **BRANCH STILL EMPTY** with restricted/enforced network policy, `allowed_hosts:[]` and the `package_managers` preset. One current GET per Minden dependency stopped at the managed proxy before any origin response. For every row below curl returned `(56) CONNECT tunnel failed, response 403`, `origin=000 proxy_connect=403` and exit `56`. David owns the published allowlist. These paths need `sowgo.org`, `championlifefwb.com`, `challenges.cloudflare.com` and `exdocjbmylgxssanymjk.supabase.co`; the existing preset covers `cdn.jsdelivr.net`. [R23-2 effective-state and master pack][r23-2]

| GET at the boundary |
| --- |
| `https://sowgo.org/register` |
| `https://sowgo.org/go` |
| `https://sowgo.org/minden/` |
| `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` |
| `https://championlifefwb.com/minden-serve` |
| `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` |
| `https://exdocjbmylgxssanymjk.supabase.co/rest/v1/` |

At main `b77be3c225f3abd687abb73a84e48e574ee6f977` the local checks below exited 0. The browser DOM suite verifies the Minden host/venue separation, waiver and separate media controls, and a disconnected Parent payload with two attendees. The database suite verifies signed Parent household coverage and the reject path for a Self signer covering a minor. [Test sources][tests]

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

The native volunteer check initially returned `ENOENT` at the test runner's macOS default `/opt/homebrew/opt/postgresql@17/bin/initdb`. Pointing `TEST_POSTGRES_BIN` at a workspace-local Debian PostgreSQL 17.12 extraction fixed the runner, and the command exited 0. The existing test also reproduces and verifies the historical owner-list `42702` fix, recording `PASS corrected real owner RPC lists empty intake` and `PASS real SQL owner list returns mail-backed application rows`.

The production connector executed pinned reconciliation SQL A and C with unused synthetic sentinels. It returned only the count/state projection below. The same statements are ready for genuine reference values once a browser can reach the origin. [Pinned reconciliation SQL][sql]

```text
A: minden_rows=0 other_campaign_rows=0 accepted_minden_rows=0 active_attending=0 matching_parent_signatures=0
C: minden_rows=0 other_campaign_rows=0 pending_minden_rows=0 receipt_provider_state=null
```

## Ordered steps for the one-pass hosted pack

1. After R23-2 confirms effective access, start a signed-out browser. GET `https://sowgo.org/register`, `/go`, `/minden/`, and `https://championlifefwb.com/minden-serve`. Capture each status, Location, final URL and visible heading. Record the current production deploy IDs/SHA and require the campaign config, Living Word Minden host, separate Victory Park venue, waiver v1 `2402b492-ba03-48b2-ac34-ca45e6a9530e` and approved consent controls. Verify genuine Turnstile and the browser's Supabase config load. Retain the archived Self result while the release matches. **The fresh dry-run stopped here at the managed CONNECT before an origin response.**
2. From the evergreen `/register` route, use one fresh UTC `RUN_ID` formatted `YYYYMMDDTHHMMSSZ`. Enter Morgan Synthetic (38) and Alex Synthetic (9), `r23-minden-parent-RUN_ID@example.test`, contact `+12025550100`, emergency `+12025550101` and `100 Synthetic Avenue, Minden, LA 71055`. Mark both attending and covered. Set the minor to Child with guardian Parent, set signer relationship to Parent, sign as Morgan Synthetic, check both acknowledgments and the media permission, and enter `MS` for media initials. Complete the genuine `outreach-registration` widget and submit once. Capture HTTP `200`, `accepted=true`, `attendee_count=2`, an `R-…` reference and “YOU’RE REGISTERED!”. **Awaits step 1 origin, config and widget loads.** [Form source][form]
3. Run pinned query A on project `exdocjbmylgxssanymjk` for that exact synthetic email and `R-…` reference. Require `minden_rows=1 other_campaign_rows=0 accepted_minden_rows=1 active_attending=2 matching_parent_signatures=1`. The query checks the exact Minden campaign, SowGo tenant, `public`/`submitted` record and acknowledged Parent signature on the pinned v1 waiver covering both attendees. Reconcile any ambiguous result before considering a retry. **The SELECT ran with unused sentinels. The acceptance and tenant-isolation proof await the step 2 receipt.** [Pinned query A][sql]
4. The project email operator identifies an approved project-controlled `VOLUNTEER_TEST_MAILBOX` privately. Open `/minden-serve` signed out. Enter Riley Synthetic-RUN_ID with that mailbox. Choose Yes attendance, No RV experience and I will be driving myself. Complete the genuine `minden_volunteer` widget and submit once. Capture HTTP `200`, `accepted=true`, “Application Received” and a `V-…` reference. For the exact synthetic name/mailbox and reference, run pinned query C and require `minden_rows=1 other_campaign_rows=0 pending_minden_rows=1` with the receipt provider state. Confirm delivery in the approved inbox. **The SELECT ran with unused sentinels. The live path awaits step 1 origin/widget access and the controlled mailbox.** [Volunteer contract][volunteer] · [Pinned query C][sql]
5. If a registration-closed or submit defect recurs, record origin/config status, safe error, asset revisions, dependencies, deploy IDs and prior campaign settings before any correction. The November 29, 8:52 a.m. CST authorization covers `/register`, `/go`, `/minden/`, the intake form and restoring this Minden campaign's `registration_open`. For a scoped release, record exact contents, deploy ID or audited config revision, previous production state for rollback and a same-case verification. Prepare broader changes on the evidence branch. **Awaits a reproducible origin-side defect.** [Release baseline][r18]

## December 19 verdict

The readiness cutoff is Friday, December 18, 2026 CST for the Saturday, December 19 event.

| Prior item | Round 23 state | Evidence or clearing action and owner |
| --- | --- | --- |
| R21-4.01 Evergreen registration, event and volunteer routes | GREEN | Hosted job `141611227629` and fresh readback of both current production releases. |
| R21-4.02 Open intake, Living Word Minden, consent and waiver v1 | GREEN | Fresh campaign/config SELECT, standing hosted config and approved installation. |
| R21-4.03 Self signer with a covered minor | GREEN | Hosted job `142203494343` gave exact warning before data loss, retained values, focused the signer field and made zero submit attempts. |
| R21-4.04 Anonymous attendee acceptance and Minden-only isolation | NOT PROVEN | Diagnosed-and-owned. David publishes effective access; the Minden acceptance engineer runs steps 1–3, recording actual acceptance and no other campaign rows, by December 18 CST. |
| R21-4.05 Parent signer and two covered attendees | NOT PROVEN | Diagnosed-and-owned at the same boundary. The Minden acceptance engineer records the signed Parent coverage and the two attendee rows by December 18 CST after David's publish. |
| R21-4.06 Original error and any Parent retry | NOT PROVEN | Named record gap. David or the original session owner retrieves the original error capture and any retry outcome privately by December 18 CST if available. |
| R21-4.07 Intermittent registration-closed cause | NOT PROVEN | Named record gap. The original session owner retrieves origin/config status, safe error and deployed revisions. The acceptance engineer captures those fields on recurrence by December 18 CST. |
| R21-4.08 Volunteer acceptance, isolation and delivery | NOT PROVEN | Diagnosed-and-owned. David publishes effective access; the project email operator identifies the approved inbox. The acceptance engineer runs step 4 and records receipt, campaign-only persistence and delivery by December 18 CST. |
| R21-4.09 Host-grant attachment | GREEN | Fresh read-only campaign, tenant, host organization, cutoff and aggregate showing 0 total assignments, 0 active and `[]` shapes. |
| R21-4.10 Local and read-only preflight, ordered handoff | GREEN | Fresh local runs, production sentinel SELECTs and seven boundary probes recorded above. |
| D(e) Host account and scope | DAVID-STEP-ONLY | David and his family supply the Waller account email and David chooses `host_pastor` or `local_coordinator`. The host account awaits both by December 18 CST if needed for the event. |

[r22]: https://github.com/eaglevisiondigital/championlife/blob/f370db784c059328ce26cf4278219cb4266d6ca2/docs/acceptance/round-22/r22-4-minden-closeout.md
[r21]: https://github.com/eaglevisiondigital/championlife/blob/d2c8e4ac247039fba303fe8d1965c7016703e4b2/docs/acceptance/round-21/r21-4-minden-closeout.md
[r22-1]: https://github.com/eaglevisiondigital/championlife/tree/codex/r22-1-round21-establishment
[r18]: https://github.com/eaglevisiondigital/championlife/blob/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5/docs/acceptance/round-18/r18-4-minden-closeout.md
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[sg-source]: https://github.com/eaglevisiondigital/sowgo/commit/e778cf0a999be530a1648a45c8cb8217e719fdb7
[cl-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg-deploy]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[route-log]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[self-log]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343#step:5:1
[redirects]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/public/_redirects
[project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32-L39
[waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[r23-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r23-2-hosted-acceptance
[tests]: https://github.com/eaglevisiondigital/championlife/tree/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests
[sql]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[form]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js
[volunteer]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/MINDEN-VOLUNTEER-V1.md
