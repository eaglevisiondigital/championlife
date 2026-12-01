# R21-4 Minden visitor close-out

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park with Living Word Minden. Archived hosted route and Self-signer checks are tied to the two current production deploys. The production campaign readback confirms both intake settings are enabled and zero campaign assignments are active. Live anonymous attendee, Parent and volunteer receipts remain open at the managed network boundary. [Champion Life production][cl-deploy] · [SowGo production][sg-deploy] · [Campaign project][project]

## Round 20 record

The opening verdict for the GitHub R20-4 head `ad1552eef459657ee106d411aeedae30d40ad748` reads as follows.

> Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park with Living Word Minden. The archived public routes and hosted Self warning still match the production deploys. A fresh production read confirms open attendee and volunteer intake, waiver v1, and zero effective campaign assignments. The live attendee/Parent and volunteer submissions remain open at the managed network boundary.

The same record states “The historical registration-closed cause remains unestablished” and “The fresh records show open intake, so this round made no corrective release or campaign change.” Its R19-4 quotation establishes a disconnected two-attendee Parent payload and mocked receipt, and an actual hosted Self warning archived in Round 18. R20-6 rows 32–34 carry the Parent receipt and isolation, original error and retry, and volunteer receipt, isolation and delivery. The additional R20-4 rows carry the anonymous visitor receipt and historical registration-closed cause. R21-1's direct owner-task read returned HTTP `403` with `Domain forbidden`. The original owner task's final wording remains a record gap for the owner, with the committed record quoted here. [R20-4][r20-4] · [R20-6][r20-6] · [R19-4][r19-4]

David's firsthand case involved an adult registering himself and a covered child with Signer Relationship set to Self. The available record shows the same Parent or Legal guardian guidance as the archived synthetic case below. The error itself and any result after switching to Parent remain missing from the original session record. Round 2's `P0001 Registration unavailable` came from deliberately disabled pre-activation intake. The later intermittent symptom lacks its own error, origin/config response and served revision. [City activation history][waiver] · [R18-4][r18-4] · [R20-4][r20-4]

## Standing hosted evidence on the current releases

Netlify project lookups returned `state=current` and `currentDeploy.state=ready`. Deploy detail returned `context=production`, `branch=main` and the source commits below. GitHub `refs/heads/main` for SowGo returned the same source commit. On Champion Life, `git diff --exit-code` from the published source to `b77be3c225f3abd687abb73a84e48e574ee6f977` returned `0` for the registration and volunteer HTML, their three JavaScript files, and both submit-function directories. [Champion Life main][main] · [SowGo main][sg-source]

| Project | Current ready production deploy | Source commit |
| --- | --- | --- |
| Champion Life `2b2af9ba-7001-4e96-9aef-44f012cc4397` | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` [Deploy][cl-deploy] |
| SowGo `690f7d62-e122-4c3e-8bb9-617f81b29847` | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` [Deploy][sg-deploy] |

The GitHub connector fetched job `141611227629` for the standing rendered route evidence. The same SowGo source's `_redirects` defines the two evergreen `302!` rules. [Public route log][route-log] · [Published rules][redirects]

| Visitor entry | Observed redirects and final status | Rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → `200` | `Event Registration` |
| `https://sowgo.org/go` | `302 Location: /minden/` → `https://sowgo.org/minden/` → `200` | `Family Fun Day` |
| `https://sowgo.org/minden/` | `200` | `Family Fun Day` |
| `https://championlifefwb.com/minden-serve` | `200` | `Minden Volunteer Application` |

The GitHub connector also fetched hosted Chromium job `142203494343`. Its registration route and config returned `200`, with `waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park`. It recorded “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” Its final line was `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`. The route and Self archives stand on the provider's readback of the same active deploys. [Hosted Self log][self-log] · [Champion Life deploy][cl-deploy] · [SowGo deploy][sg-deploy]

## Fresh production read-only evidence

Connected Supabase ran a read-only aggregate on production project `exdocjbmylgxssanymjk`, scoped by ID, tenant ID, tenant slug and campaign code. The assignment filter was `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())`. The separate public config RPC projection returned the installed waiver and controls. The Round 2 installation record establishes the Huntsville replication for that waiver. [Production project][project] · [Assignment schema][assignment] · [Waiver installation][waiver]

```text
campaign_id=d26b8337-d215-42d3-ac3b-c771f7f07db7 tenant=sowgo tenant_id=d8c16880-d116-40d2-b851-522a0e510726 code=minden_la_2026
public_slug=minden-2026 status=registration_open effectively_open=true campaign_revision=4
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19
host_organization_id=e34d3d76-fdca-48fb-947a-962f133d9567 event_end=2026-12-19 20:00:00 UTC
total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]
event_name=FAMILY FUN DAY venue=Victory Park waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e waiver_version=1
waiver_required=true media_required=true media_initials_required=true structured_address=true emergency_phone_required=true
```

The assignment and event attachment were shared with R21-5. The attached host account and grant await both David inputs. [Standing grant preparation][r20-5]

## Managed boundary and preflight

R21-2 read `observations_current=true`, `mode=restricted`, `state=enforced`, `allowed_hosts=[]` and the `package_managers` preset in the current Cloud environment. R21-4 ran one GET probe for each route in the table above, the final registration form, the Turnstile script at `challenges.cloudflare.com`, and the Supabase REST root at `exdocjbmylgxssanymjk.supabase.co`. All seven returned the transport result below before an origin response, form initialization or submission.

```text
curl: (56) CONNECT tunnel failed, response 403
origin=000 proxy_connect=403
curl_exit=56
```

David owns publishing effective access for the R21-2 scope and the exact Minden visitor origins `sowgo.org`, `championlifefwb.com`, `challenges.cloudflare.com` and `exdocjbmylgxssanymjk.supabase.co`. `cdn.jsdelivr.net` is covered by the current preset. After access is effective, the Minden acceptance engineer owns the live evidence below. Project and deploy metadata and read-only SQL are independent control-plane evidence. [R21-2 Publish procedure][r21-2]

Local preflight at `b77be3c225f3abd687abb73a84e48e574ee6f977` returned exit `0` for `node tools/backend-tests/outreach-registration.dom.mjs`, `node tools/backend-tests/outreach-registration-gateway.test.mjs`, `npm --prefix tools/backend-tests run test:volunteer`, and `node tools/backend-tests/outreach-sowgo-routing.dom.mjs`. The recorded outputs follow. [Test source][tests]

```text
94 Phase C DOM checks passed
29 Phase C gateway checks passed
29 volunteer gateway and email checks passed
17 field parity and public form behavior checks passed
16 volunteer staff DOM/security checks passed
PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks
```

Read-only production reconciliation with unused synthetic sentinels completed below, confirming the query path is ready. Genuine receipt matching requires the accepted references from the ordered run. [Pinned reconciliation SQL A and C][reconcile]

```text
parent_minden_rows=0 parent_other_campaign_rows=0 accepted_minden_rows=0 active_attending=0 matching_parent_signatures=0
volunteer_minden_rows=0 volunteer_other_campaign_rows=0 pending_minden_rows=0 receipt_provider_state=null
```

## Ordered hosted run

1. After Publish, start a signed-out human browser on `https://sowgo.org/register`, `/go`, `/minden/` and `https://championlifefwb.com/minden-serve`. Capture status, redirect, final URL and heading from the route table, current deploy IDs, the registration config response and genuine Turnstile loads. Preserve the standing Self evidence. **R21 stopped at the first managed CONNECT in this step for each public route and dependency.** [Published route rules][redirects] · [Hosted Self log][self-log]
2. Use that public `/register` entry for one anonymous attendee/Parent household. Generate a fresh UTC `RUN_ID` in `YYYYMMDDTHHMMSSZ` format. Use Morgan Synthetic (38), Alex Synthetic (9), `r21-minden-parent-RUN_ID@example.test`, contact `+12025550100`, emergency `+12025550101`, and `100 Synthetic Avenue, Minden, LA 71055`. Verify the host, Victory Park, waiver v1 and distinct waiver, media and guardian controls. Mark both attending and covered. Set the minor to Child with guardian Parent, select Signer Relationship `Parent`, sign Morgan Synthetic, check both acknowledgments and the media permission, and enter `MS` for initials. Complete the genuine `outreach-registration` widget and submit once. Require HTTP `200`, `accepted=true`, `attendee_count=2`, an `R-…` receipt and `YOU’RE REGISTERED!`. This step is downstream of the step 1 boundary. [Public form source][registration]
3. Run SQL A using the exact synthetic email and returned `R-…` reference. Require one SowGo/Minden `public` / `submitted` registration, two active attending rows, a single `parent` signature covering both on waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` v1, and zero matching rows in any other campaign. Reconcile an ambiguous response before a retry. The read-only path worked with sentinels. Actual comparison awaits the step 2 receipt. [Pinned SQL A][reconcile]
4. The project email operator supplies an existing approved project-controlled `VOLUNTEER_TEST_MAILBOX` before any submission. Start at `/minden-serve` in a fresh signed-out context. Use `Riley` / `Synthetic-RUN_ID` and that mailbox. Select Yes to attending, No to RV experience and I will be driving myself. Complete the genuine `minden_volunteer` widget and submit once. Require HTTP `200`, `accepted=true`, `Application Received` and the `V-…` reference. SQL C must show one SowGo/Minden `pending` application and zero other-campaign matches. Capture provider state and actual delivery in the approved inbox. This step is downstream of the step 1 boundary and independently needs the approved inbox. [Pinned SQL C][reconcile] · [Volunteer contract][volunteer]
5. If a defect recurs, capture the exact origin/config status, safe error code, served asset revisions, relevant dependency state, current deploy IDs, and prior campaign settings before any correction. The November 29 08:52 CST release authority covers `/register`, `/go`, `/minden/`, intake form and restoration of this campaign's `registration_open` state. A correction under that authority records exact contents, resulting deploy ID or audited config revision, pre-release rollback state and a same-case proof. A wider correction goes to a review branch. Fresh production evidence shows open intake and supplies no diagnosis requiring a release this round. [Release and evidence baseline][r18-4]

## December 19 verdict

The carried verification cutoff for open engineering proofs is Friday, December 18, 2026 CST, before the December 19 event. [Round 20 cutoff][r20-4]

| Path | Verdict | Evidence or exact remainder with clearing owner |
| --- | --- | --- |
| Evergreen registration, event and volunteer routes | GREEN | Fetched hosted render log, with both current production releases verified. |
| Open intake, Living Word Minden host, approved consent and waiver v1 | GREEN | Fresh production config and archived hosted render on the active release. |
| Self signer with a covered minor | GREEN | Exact archived hosted warning, retained data, focus and zero submit attempts on the active release. |
| Anonymous attendee acceptance and Minden isolation | NOT PROVEN | Diagnosed-and-owned. David publishes effective access. Minden acceptance engineer runs steps 1–3 and records accepted receipt plus exact Minden-only readback by December 18 CST. |
| Parent signer with a covered minor | NOT PROVEN | Diagnosed-and-owned at the same step 1 boundary. Minden acceptance engineer records the Parent signature and two covered attendees in step 3 by December 18 CST. |
| Original reported error and any Parent retry | NOT PROVEN | Named record gap. David or the original task owner recovers the error capture and retry result from the original session privately by December 18 CST if available. |
| Intermittent registration-closed cause | NOT PROVEN | Named record gap. The original session owner recovers the missing origin/config status, safe error and served revisions, or the Minden acceptance engineer captures those fields if the symptom recurs by December 18 CST. |
| Volunteer acceptance, Minden isolation and delivery | NOT PROVEN | Diagnosed-and-owned. David publishes access, the project email operator supplies the approved inbox, and the Minden acceptance engineer records the submit, SQL and actual delivery evidence by December 18 CST. |
| Host grant attachment | GREEN read-only | Exact tenant, host, event cutoff and zero active assignments verified in production. |
| Host account and grant | DAVID-STEP-ONLY | David and his family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`. Both inputs were requested November 30 at 16:24 CST. The host account and grant await both by December 18 CST if needed for the event. |

[r20-4]: https://github.com/eaglevisiondigital/championlife/blob/ad1552eef459657ee106d411aeedae30d40ad748/docs/acceptance/round-20/r20-4-minden-closeout.md
[r20-5]: https://github.com/eaglevisiondigital/championlife/blob/ce20a2095567e9bfa5446d1d6e5ef50ab7164d/docs/acceptance/round-20/r20-5-named-access.md
[r20-6]: https://github.com/eaglevisiondigital/championlife/blob/3bb903510a88a05cd402e4179a5776353a90ce7b/docs/acceptance/round-20/r20-6-closeout-consolidation.md
[r19-4]: https://github.com/eaglevisiondigital/championlife/blob/b02dee99c96662be9cb8511a93b8d7828b3f1e25/docs/acceptance/round-19/r19-4-minden-closeout.md
[r18-4]: https://github.com/eaglevisiondigital/championlife/blob/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5/docs/acceptance/round-18/r18-4-minden-closeout.md
[r21-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r21-2-hosted-acceptance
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
