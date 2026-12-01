# R20-4 Minden visitor close-out

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park with Living Word Minden. The archived public routes and hosted Self warning still match the production deploys. A fresh production read confirms open attendee and volunteer intake, waiver v1, and zero effective campaign assignments. The live attendee/Parent and volunteer submissions remain open at the managed network boundary. [Champion Life deploy][cl-deploy] · [SowGo deploy][sg-deploy] · [Production project][project]

## Round 19 establishment

The R19-4 record at `b02dee99c96662be9cb8511a93b8d7828b3f1e25` states:

> Minden Family Fun Day is Saturday, December 19, 2026 at Victory Park. The Round 18 record documents successful public route checks and the covered-minor warning shown to a signer who selects Self. The registration and volunteer intake source matches that record on the seven scoped paths checked in Round 19.
>
> The local checkout returned `94 Phase C DOM checks passed`, `29 Phase C gateway checks passed`, `29 volunteer gateway and email checks passed`, `17 field parity and public form behavior checks passed`, `16 volunteer staff DOM/security checks passed`, and `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks`. A disconnected test of the Minden attendee form retained the covered household when Self was selected and focused Signer Relationship. Selecting Parent sent one payload with two covered attendees to the test stub and rendered its mocked receipt.
>
> The current environment's browser access boundary leaves the genuine attendee and Parent receipts, campaign reconciliation for those receipts, and the volunteer receipt and confirmation delivery open. No corrective deployment was made.

R19-6 also reported “Current authorized aggregate confirms registration open and zero assignments. Local suites and controlled Parent/Self checks pass.” Its open rows 32–34 identify the Parent receipt and campaign isolation, the source record for the original error and Parent retry, and the volunteer receipt and campaign isolation. [R19-4][r19-4] · [R19-6][r19-6]

R18-4 states “The separate reported error and any Parent retry receipt were never available in the working record. David or the original session record owns that gap.” It also states “The historical registration-closed cause remains unestablished.” Round 2 records the earlier deliberately disabled intake returning `P0001 Registration unavailable` before activation. The later intermittent symptom still needs its own exact origin/config error, served asset revision and dependency state to establish cause. The current production read below finds open intake and supplies no evidence for a corrective release. [R18-4][r18-4] · [Round 2 installation record][waiver]

## Production and archived browser evidence

Netlify project readback returned `current` / `ready` for both previously cited deploys. Deploy detail confirmed `context=production` and the source commit for each. GitHub returned SowGo `refs/heads/main` at `e778cf0a999be530a1648a45c8cb8217e719fdb7`. A scoped diff of the published Champion Life SHA to current main `b77be3c225f3abd687abb73a84e48e574ee6f977` printed no changed paths and `diff_exit=0`. The scoped inventory was `outreach-register.html`, `minden-serve.html`, `assets/js/outreach-registration-form.js`, `assets/js/outreach-registration-public.js`, `assets/js/minden-volunteer.js`, and the registration and volunteer submit function directories. [Champion Life deploy][cl-deploy] · [SowGo deploy][sg-deploy] · [SowGo main source][sg-source] · [Champion Life main source][main]

| Project | Published deploy | Source SHA |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` |
| SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` |

The archived GitHub hosted Chromium log from job `141611227629` was reread. It contains the following exact redirects, final status and headings. The provider readback above ties the archive to the current releases. [Archived public route log][route-log] · [Published redirect rules][redirects]

| Starting URL | Redirect chain and final status | Rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → `200` | `Event Registration` |
| `https://sowgo.org/go` | `302 Location: /minden/` → `https://sowgo.org/minden/` → `200` | `Family Fun Day` |
| `https://sowgo.org/minden/` | `200` | `Family Fun Day` |
| `https://championlifefwb.com/minden-serve` | `200` | `Minden Volunteer Application` |

The R18 signed-out Chromium job `142203494343` logged the public form and config at HTTP `200`, `waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park`. For an adult plus a covered minor with Self selected, it logged “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” It logged `PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes`. This matches the actionable guidance in David's record. The fresh aggregate found `archived_self_rows=0` for that exact synthetic fixture. The separate reported error and a genuine Parent retry result remain unrecorded for the original session. [Hosted Self log][self-log] · [R18-4][r18-4]

## Fresh campaign and attachment readback

The authorized Supabase connector ran an aggregate `SELECT` bound to `campaign_id=d26b8337-d215-42d3-ac3b-c771f7f07db7`, `tenant=sowgo`, `tenant_id=d8c16880-d116-40d2-b851-522a0e510726` and `code=minden_la_2026`. The assignment filter was `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())`. Only aggregate assignment shapes and campaign settings were returned. Shared with R20-5 for the grant package. [Production project][project] · [Assignment schema][assignment]

```text
public_slug=minden-2026 status=registration_open effectively_open=true campaign_revision=4
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19
total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]
```

The same connector ran the public config RPC projection for `minden-2026`. Round 2's installation record establishes the approved Huntsville replication for this exact waiver. [Production project][project] · [Round 2 installation record][waiver]

```text
event_name=FAMILY FUN DAY venue=Victory Park
waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e waiver_version=1
waiver_required=true media_required=true media_initials_required=true
structured_address=true emergency_phone_required=true
```

## Boundary and one-pass hosted pack

R20-2 concluded **BRANCH STILL EMPTY**. The running environment reported `mode=restricted`, `state=enforced` and `allowed_hosts=[]`. The R20-4 GET-only probes for `https://sowgo.org/register`, `/go`, `/minden/`, `https://championlifefwb.com/minden-serve`, `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` and `https://exdocjbmylgxssanymjk.supabase.co/rest/v1/` each yielded `curl: (56) CONNECT tunnel failed, response 403`, `origin=000 proxy_connect=403` and `curl_exit=56`. The checks stopped before origin contact and before form or widget initialization, with zero submissions. Publish of the effective network policy is David's clearing action. The Minden browser needs the four distinct origins above and `cdn.jsdelivr.net` from the package-manager preset. The R20-2 pack owns the shared environment Publish procedure. [R20-2 branch][r20-2]

The local preflight on current main exited `0` for the registration DOM and gateway suites, `npm --prefix tools/backend-tests run test:volunteer`, and the SowGo routing DOM suite. Relevant output follows. [Suite source][tests]

```text
94 Phase C DOM checks passed
29 Phase C gateway checks passed
29 volunteer gateway and email checks passed
17 field parity and public form behavior checks passed
16 volunteer staff DOM/security checks passed
PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks
```

Production aggregate preflight against unused synthetic sentinels, plus the archived synthetic Self case, returned the following. Actual receipt reconciliation awaits the real submissions. The prior SQL templates A–C specify receipt and fixture matching across campaigns. [Reconciliation templates A–C][reconcile]

```text
parent_minden_rows=0 parent_other_campaign_rows=0 accepted_minden_rows=0
active_attending=0 matching_parent_signatures=0 archived_self_rows=0
volunteer_minden_rows=0 volunteer_other_campaign_rows=0 pending_minden_rows=0
receipt_provider_state=null
```

1. After the effective access Publish, the Minden acceptance engineer opens a fresh, signed-out human browser on `https://sowgo.org/register`, `/go`, `/minden/` and `https://championlifefwb.com/minden-serve`. Capture live redirects, final URLs, status, headings, current deploy IDs, real configuration and genuine challenge loads. Round 20 stopped here at CONNECT 403. The route and Self archives stand on the published deploy readback above. Preserve the established Self proof rather than submitting that case again.
2. The Parent household also supplies the anonymous attendee acceptance. Use a fresh UTC `RUN_ID` of form `YYYYMMDDTHHMMSSZ`, Morgan Synthetic (38) and Alex Synthetic (9), `r20-minden-parent-RUN_ID@example.test`, reserved phones `+12025550100` and `+12025550101`, and `100 Synthetic Avenue, Minden, LA 71055`. Start from the public `/register` redirect. Verify Living Word Minden, Victory Park, waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` v1 and the explicit consent controls. Mark both attending and covered. Select Child with guardian Parent for the minor, Signer Relationship `Parent`, and signer Morgan Synthetic. Check both acknowledgments and media permission, with `MS` initials. Complete genuine `outreach-registration` verification and submit once. Record HTTP `200`, `accepted=true`, `attendee_count=2`, `R-…` receipt and “YOU’RE REGISTERED!”. The campaign and submit configuration requests remain downstream of step 1's network boundary.
3. Reconcile with query A in production `exdocjbmylgxssanymjk`, using the exact fixture and returned `R-…` reference. Require one `public` / `submitted` Minden registration in the SowGo tenant, two active attending rows, one acknowledged `parent` signature on the pinned waiver version covering the two attendees, and zero matches in any other campaign. An ambiguous response is reconciled before any retry. The read-only connector was preflighted. A real fixture/reference is the missing input for this comparison.
4. The project email operator identifies an existing approved project-controlled `VOLUNTEER_TEST_MAILBOX` before any further execution. Use `Riley` / `Synthetic-RUN_ID` and that inbox from the public volunteer form in a separate signed-out browser context. Choose Yes for attendance, No for RV experience and I will be driving myself. Complete genuine `minden_volunteer` verification and submit once. Record HTTP `200`, `accepted=true`, “Application Received” and the `V-…` reference. Query C must find one `pending` Minden application in the SowGo tenant and zero other-campaign matches. Capture the provider state and actual receipt delivery in the approved inbox. The form and challenge remain downstream of step 1's network boundary, and the approved inbox remains a distinct input. [Volunteer procedure][volunteer]
5. If an actual defect appears, capture the origin/config status, safe error code, served asset revisions, current deployment IDs, and prior config revisions before changing anything. The existing November 29 08:52 CST authority covers `/register`, `/go`, `/minden/`, the intake form and the Minden-only `registration_open` restoration. A correction under that authority records the exact contents, new deploy or audited config revision, prior values needed for rollback, and the same-case proof. Any wider correction stays on a branch for review. The fresh records show open intake, so this round made no corrective release or campaign change. [Release baseline][r18-4]

## December 19 verdict

The prior Friday, December 18, 2026 CST verification checkpoint stands for open engineering proofs.

| Path | Verdict | Evidence or clearing owner |
| --- | --- | --- |
| `/register`, `/go`, `/minden/`, volunteer page | GREEN | Archived rendered status and headings, tied to both current Netlify deploys. |
| Intake status, Living Word Minden, approved consent and waiver v1 | GREEN | Fresh production config plus archived signed-out rendering for the standing deploys. |
| Self signer with covered minor | GREEN | Hosted exact warning, retained controls and no submission. Fresh targeted read returns zero rows. |
| Anonymous attendee receipt and isolation | NOT PROVEN | Diagnosed-and-owned. David publishes effective access. Minden acceptance engineer runs steps 1–3 and records the genuine receipt and Minden-only readback by December 18 CST. |
| Parent signer with covered minor | NOT PROVEN | Diagnosed-and-owned at the same step 1 boundary. Minden acceptance engineer records the `parent` signature and two-attendee coverage with the shared attendee receipt by December 18 CST. |
| Original reported error and any historical Parent retry | NOT PROVEN | Named record gap. The original session record should contain the error capture and retry outcome. David or the original task owner recovers them by December 18 CST if available. |
| Historical intermittent registration-closed cause | NOT PROVEN | Named record gap. The original observation lacks its origin/config status, exact error and served asset/dependency state. The original session owner recovers the record, or the Minden acceptance engineer captures those details if it recurs by December 18 CST. |
| Anonymous volunteer receipt, Minden isolation and delivery | NOT PROVEN | Diagnosed-and-owned. David publishes effective access, the project email operator supplies the approved inbox, and the Minden acceptance engineer records step 4 receipts and delivery by December 18 CST. |
| Host grant attachment | GREEN read-only | Exact Minden/SowGo attachment confirmed with zero active/effective assignments and `[]` shapes. |
| Host account and grant | DAVID-STEP-ONLY | David and family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`. The host account remains uncreated pending both inputs. David owns December 18 CST if access is needed at the event. |

R20-4 made only a documentation commit. Production deploys and campaign configuration retain the readback states above. [Champion Life deploy][cl-deploy] · [SowGo deploy][sg-deploy]

[r19-4]: https://github.com/eaglevisiondigital/championlife/blob/b02dee99c96662be9cb8511a93b8d7828b3f1e25/docs/acceptance/round-19/r19-4-minden-closeout.md
[r19-6]: https://github.com/eaglevisiondigital/championlife/blob/7d3ad114d10129b8c054d7d1be4b6844e1bccd68/docs/acceptance/round-19/r19-6-closeout-consolidation.md
[r18-4]: https://github.com/eaglevisiondigital/championlife/blob/68a43999e4bcbe2265b7fbffebb4b1eb2db2d5a5/docs/acceptance/round-18/r18-4-minden-closeout.md
[r20-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r20-2-hosted-acceptance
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
[volunteer]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/MINDEN-VOLUNTEER-V1.md
