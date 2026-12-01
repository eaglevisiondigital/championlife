# R22-4 Minden visitor close-out

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park with Living Word Minden. The published deploys still match the hosted routing and Self-signer evidence. Fresh production evidence confirms the attendee and volunteer intake settings are enabled and the campaign has zero assignments. The signed-out attendee, Parent and volunteer submissions remain open at the managed network boundary. [Champion Life deploy][cl-deploy] · [SowGo deploy][sg-deploy] · [Production project][project]

## Round 21 record

The R21-4 branch resolves to `d2c8e4ac247039fba303fe8d1965c7016703e4b2`. Its opening verdict reads:

> Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park with Living Word Minden. Archived hosted route and Self-signer checks are tied to the two current production deploys. The production campaign readback confirms both intake settings are enabled and zero campaign assignments are active. Live anonymous attendee, Parent and volunteer receipts remain open at the managed network boundary.

R21-4 carries the R20-4 finding “The historical registration-closed cause remains unestablished” and the release record “The fresh records show open intake, so this round made no corrective release or campaign change.” It records the Round 19 disconnected two-attendee Parent payload and mocked receipt, the Round 18 hosted Self warning, and Round 21's read-only Minden assignment values `total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]`. The R22-1 owner-task route returned HTTP `403`. The original owner task wording remains a named record gap for the owner. The branch document and its underlying hosted sources support the dispositions below. [R21-4][r21-4] · [R20-4][r20-4] · [R21 consolidation][r21-6] · [R22 establishment][r22-1]

## Standing hosted routing and Self-signer evidence

Fresh Netlify project responses returned `state=current` and `currentDeploy.state=ready` for both archived releases. Deploy detail returned `context=production`, `branch=main` and the listed source commits. Independently, GitHub `refs/heads/main` for SowGo returned the published source. A `git diff --exit-code` of the Champion Life registration and volunteer HTML, their three JavaScript files, and their two submit-function directories returned `0` between the published source and current main `b77be3c225f3abd687abb73a84e48e574ee6f977`. [Champion Life main][main] · [SowGo main][sg-source]

| Project | Current ready production deploy | Source commit |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` [Deploy][cl-deploy] |
| SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` [Deploy][sg-deploy] |

Round 22 fetched archived hosted job `141611227629` and read the following GET status, `Location`, final URL and heading. The published SowGo source pins the evergreen redirects as `302!`. [Hosted route log][route-log] · [Evergreen redirect source][redirects]

| Visitor entry | Observed redirects and final status | Rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → `200` | `Event Registration` |
| `https://sowgo.org/go` | `302 Location: /minden/` → `https://sowgo.org/minden/` → `200` | `Family Fun Day` |
| `https://sowgo.org/minden/` | `200` | `Family Fun Day` |
| `https://championlifefwb.com/minden-serve` | `200` | `Minden Volunteer Application` |

Round 22 also fetched archived hosted Chromium job `142203494343`. It recorded `config 200; waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park`. For the Self-selected covered child case it observed “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” The final line was `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`. Both archives stand on the fresh metadata readback of the same published releases. [Hosted Self log][self-log] · [Champion Life deploy][cl-deploy] · [SowGo deploy][sg-deploy]

The firsthand case involved a signed waiver for an adult and a child with relationship set to Self. The supplied record contains the warning quoted above. The original session's submit error capture and the outcome of any Parent retry remain missing. The archived hosted proof confirms the warning and retained form behavior for the matching Self case. It supplies no acceptance evidence for Parent. The historic deliberately disabled pre-activation intake returned `P0001 Registration unavailable` in Round 2. The later intermittent symptom lacks its own response, config snapshot and served revisions. [Round 18 evidence][r18-4] · [Round 2 activation][waiver] · [R21-4 firsthand record][r21-4]

## Fresh production read-only evidence

Read-only queries against Supabase project `exdocjbmylgxssanymjk` constrained the campaign by campaign ID, tenant ID, SowGo tenant slug, campaign code and public slug. Assignment counts and role/capability shapes use `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())`. The separate public config RPC projection returned the installed waiver and controls, with Huntsville replication established by the Round 2 installation record. The event and grant attachment were shared with R22-5. [Production project][project] · [Assignment schema][assignment] · [Waiver installation][waiver]

```text
campaign_id=d26b8337-d215-42d3-ac3b-c771f7f07db7 tenant_slug=sowgo tenant_id=d8c16880-d116-40d2-b851-522a0e510726 code=minden_la_2026
public_slug=minden-2026 status=registration_open effectively_open=true campaign_revision=4
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19
host_organization_id=e34d3d76-fdca-48fb-947a-962f133d9567 event_end=2026-12-19 20:00:00+00
total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]
event_name=FAMILY FUN DAY venue=Victory Park waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e waiver_version=1
waiver_required=true media_required=true media_initials_required=true structured_address=true emergency_phone_required=true
```

The campaign's effective intake state supplies no basis for a corrective release or campaign change. The host account awaits the Waller account email from David and his family and David's `host_pastor` or `local_coordinator` choice. R22-4 exercised read-only access and made zero deploys, submissions, assignment changes or account changes.

## Network boundary and preflight

R22-2 concluded **BRANCH STILL EMPTY** from `observations_current:true`, `network_policy.mode:"restricted"`, `state:"enforced"`, `allowed_hosts:[]`, the absence of each corrected host in the effective list, and `curl: (56) CONNECT tunnel failed, response 403` on the immutable PR #181 preview. R22-4 then ran one GET for each scoped Minden URL. Each probe stopped before an origin response or form initialization. [R22-2 determination and Publish steps][r22-2]

| Scoped GET | Transport output |
| --- | --- |
| `https://sowgo.org/register` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://sowgo.org/go` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://sowgo.org/minden/` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://championlifefwb.com/minden-serve` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` | `origin=000 proxy_connect=403`, `curl_exit=56` |
| `https://exdocjbmylgxssanymjk.supabase.co/rest/v1/` | `origin=000 proxy_connect=403`, `curl_exit=56` |

All seven emitted `curl: (56) CONNECT tunnel failed, response 403`. David owns the effective Publish described by R22-2. The Minden visitor path depends on `sowgo.org`, `championlifefwb.com`, `challenges.cloudflare.com` and `exdocjbmylgxssanymjk.supabase.co`. The existing package-manager preset covers `cdn.jsdelivr.net`. The signed-out browser checks await effective access for those origins. [R22-2 access record][r22-2]

All four local preflight commands on Champion Life `b77be3c225f3abd687abb73a84e48e574ee6f977` exited `0`. The outputs below are local suite results. [Test source][tests]

```text
node tools/backend-tests/outreach-registration.dom.mjs
94 Phase C DOM checks passed
node tools/backend-tests/outreach-registration-gateway.test.mjs
29 Phase C gateway checks passed
npm --prefix tools/backend-tests run test:volunteer
29 volunteer gateway and email checks passed
17 field parity and public form behavior checks passed
16 volunteer staff DOM/security checks passed
node tools/backend-tests/outreach-sowgo-routing.dom.mjs
PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks
```

Production reconciliation queries A and C completed read-only with unused synthetic sentinels. This verifies the reconciliation path ready for genuine references. [Pinned reconciliation SQL A and C][reconcile]

```text
A: minden_rows=0 other_campaign_rows=0 accepted_minden_rows=0 active_attending=0 matching_parent_signatures=0
C: minden_rows=0 other_campaign_rows=0 pending_minden_rows=0 receipt_provider_state=null
```

## Ordered hosted run

1. After Publish, start signed out at `https://sowgo.org/register`, `/go`, `/minden/` and `https://championlifefwb.com/minden-serve`. Capture live status, redirects, final URL, headings, current deploy IDs, registration config, consent controls and genuine Turnstile loads. Preserve the hosted Self archive already verified on the standing release. **The R22 dry run stopped here at the managed CONNECT, before any origin response.** [Evergreen redirect source][redirects] · [Hosted Self log][self-log]
2. Use the public `/register` redirect for the combined attendee and Parent proof. Set a fresh UTC `RUN_ID` of form `YYYYMMDDTHHMMSSZ`. Use Morgan Synthetic (38), Alex Synthetic (9), `r22-minden-parent-RUN_ID@example.test`, contact `+12025550100`, emergency `+12025550101` and `100 Synthetic Avenue, Minden, LA 71055`. Verify the host, venue, waiver v1 and separate waiver, authority and media controls. Mark both attending and covered. Set the minor to Child with guardian Parent, choose Signer Relationship `Parent`, sign as Morgan Synthetic, check both acknowledgments and the media permission, and enter `MS` for media initials. Complete the genuine `outreach-registration` widget and submit once. Capture HTTP `200`, `accepted=true`, `attendee_count=2`, the `R-…` receipt and “YOU’RE REGISTERED!”. **This awaits the step 1 origin and widget loads.** [Public registration source][registration]
3. Run pinned query A for the exact synthetic email and `R-…` reference. Require `minden_rows=1`, `other_campaign_rows=0`, `accepted_minden_rows=1`, `active_attending=2` and `matching_parent_signatures=1`. The query pins campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, the SowGo tenant, a `public` / `submitted` registration and the acknowledged `parent` signature with two covered attendees on waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` v1. Reconcile any ambiguous response before considering a retry. **The SQL path was exercised with unused sentinels. Accepted registration and isolation await the genuine step 2 receipt.** [Pinned reconciliation SQL A][reconcile]
4. The project email operator identifies an existing approved project-controlled `VOLUNTEER_TEST_MAILBOX` before submitting. Open `/minden-serve` signed out as `Riley` / `Synthetic-RUN_ID` using that mailbox. Choose Yes for attendance, No for RV experience and I will be driving myself. Complete genuine `minden_volunteer` verification and submit once. Capture HTTP `200`, `accepted=true`, “Application Received” and the `V-…` receipt. Query C must return `minden_rows=1`, `other_campaign_rows=0`, `pending_minden_rows=1` and the confirmation provider state. Confirm actual delivery in the approved inbox. **This awaits both step 1 and the approved inbox. SQL C was exercised with unused sentinels.** [Volunteer contract][volunteer] · [Pinned reconciliation SQL C][reconcile]
5. If a defect recurs, record the exact origin and config statuses, safe error code, served asset revisions, dependency state, current deploy IDs and previous campaign settings before any correction. The November 29, 08:52 CST order covers `/register`, `/go`, `/minden/`, the intake form and Minden-only restoration of `registration_open`. Record a scoped release's exact contents, resulting deploy ID or audited configuration revision, prior production state for rollback and same-case verification. Broader corrections go to a review branch. **Await a reproduced defect with a working origin.** [Release baseline][r18-4]

## December 19 verdict

The engineering cutoff remains **Friday, December 18, 2026 CST**, before Minden Family Fun Day on **Saturday, December 19, 2026**. The table carries the five individual open R21-4 rows and their dispositions. R21-4.04–05 carry Round 20 row 32 and the anonymous visitor addition. R21-4.06 carries Round 20 row 33, R21-4.08 carries row 34 and R21-4.07 carries the historical registration-closed addition. [R21 consolidation and Round 20 crosswalk][r21-6]

| Path | Round 22 state | Evidence or exact remainder with clearing owner |
| --- | --- | --- |
| R21-4.01 Evergreen registration, event and volunteer routes | GREEN | Hosted job `141611227629`, with both production releases still current and ready. |
| R21-4.02 Open intake, Living Word Minden host, approved consent and waiver v1 | GREEN | Fresh production config, published waiver installation and hosted render on the active release. |
| R21-4.03 Self signer with a covered minor | GREEN | Hosted job `142203494343` recorded the exact warning, retained controls, focused relationship field and zero submits. |
| R21-4.04 Anonymous attendee acceptance and Minden isolation | NOT PROVEN | Diagnosed-and-owned. David Publishes effective access. The Minden acceptance engineer runs steps 1–3 and records receipt and Minden-only readback by December 18 CST. |
| R21-4.05 Parent signer with a covered minor | NOT PROVEN | Diagnosed-and-owned at the same step 1 boundary. The Minden acceptance engineer records the Parent signature and two covered attendees in step 3 by December 18 CST. |
| R21-4.06 Original reported error and any Parent retry | NOT PROVEN | Named record gap. David or the original session owner retrieves the error capture and any retry result privately from the original session record by December 18 CST if available. |
| R21-4.07 Intermittent registration-closed cause | NOT PROVEN | Named record gap. The original session owner recovers the missing origin and config statuses, safe error and served revisions. The Minden acceptance engineer captures the same fields on a recurrence by December 18 CST. |
| R21-4.08 Volunteer acceptance, Minden isolation and delivery | NOT PROVEN | Diagnosed-and-owned. David Publishes access. The project email operator supplies the approved inbox. The Minden acceptance engineer records the submission, SQL, provider state and actual delivery by December 18 CST. |
| R21-4.09 Host grant attachment | GREEN read-only | Exact campaign, tenant, host and event cutoff verified with zero total or active assignments and `[]` shapes. |
| R21-4.10 Local preflight and cutoff package | GREEN local preflight | Registration 94/29, volunteer 29/17/16 and routing 129, all exit `0`. The hosted steps and clearing owners are recorded above. |
| D(e) Host account and grant | DAVID-STEP-ONLY | David and his family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`. Both were requested November 30 at 16:24 CST. The host account awaits both by December 18 CST if needed for the event. |

[r21-4]: https://github.com/eaglevisiondigital/championlife/blob/d2c8e4ac247039fba303fe8d1965c7016703e4b2/docs/acceptance/round-21/r21-4-minden-closeout.md
[r20-4]: https://github.com/eaglevisiondigital/championlife/blob/ad1552eef459657ee106d411aeedae30d40ad748/docs/acceptance/round-20/r20-4-minden-closeout.md
[r21-6]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-6-closeout-consolidation/docs/acceptance/round-21
[r18-4]: https://github.com/eaglevisiondigital/championlife/blob/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5/docs/acceptance/round-18/r18-4-minden-closeout.md
[r22-1]: https://github.com/eaglevisiondigital/championlife/tree/codex/r22-1-round21-establishment
[r22-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r22-2-hosted-acceptance
[route-log]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[self-log]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343#step:5:1
[cl-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg-deploy]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[sg-source]: https://github.com/eaglevisiondigital/sowgo/commit/e778cf0a999be530a1648a45c8cb8217e719fdb7
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[redirects]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/public/_redirects
[assignment]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32-L39
[waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[project]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[tests]: https://github.com/eaglevisiondigital/championlife/tree/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests
[reconcile]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[registration]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js
[volunteer]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/MINDEN-VOLUNTEER-V1.md
