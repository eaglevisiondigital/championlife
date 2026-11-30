# R18-4 Minden visitor close-out

Saturday, December 19, 2026 is Minden Family Fun Day at Victory Park, hosted locally by Living Word Minden. The public routes, live household consent rendering, Self signer warning, campaign configuration, and read-only host grant attachment are proven. A genuine anonymous Parent receipt and a volunteer receipt still need a signed-out human browser. The volunteer case also needs an approved project-controlled mailbox. [Live browser job][self-ci] · [Production campaign][supabase]

## Round 17 evidence carried forward

R17-4 at `ad6d7ead20e406bf8ebeec34c64f887eecf5a295` recorded “The recorded public route checks stand on the current production deploys. Connected production reads confirmed the campaign, consent configuration and open attendee and volunteer intake. The live Parent, Self and volunteer cases still need a browser that can reach the sites and their intake dependencies.” R16-4 at `fee24564c8ae6ad5383c70f5033dfb863043ac50` likewise recorded “An anonymous Parent submission, the live Self warning check and a volunteer submission remain open at the managed network boundary.” Both records show zero effective campaign assignments. R17-4 records “No defect was established and no corrective release or campaign change occurred.” Neither record establishes the cause of the older intermittent registration-closed screen. [Round 17 Minden][r17] · [Round 16 Minden][r16] · [Round 15 signer evidence][r15]

The committed access history records a Round 11 proxy rejection after approval, the Round 13 response “The confirmation did not complete. No settings changed,” the Round 14 response `INVALID_ARGUMENT` with “Could not verify the selected instance. No settings changed,” and repeated pre-origin denial after the Round 15 and 16 requests. Round 17's committed engineering record distinguishes its four routes.

| Route | R17-2 committed result |
| --- | --- |
| Four historical hosts | Enforced `allowed_hosts=[]`, `presets=["package_managers"]`. Baseline printed `curl: (56) CONNECT tunnel failed, response 403` and `HTTP 000; CONNECT 403`. |
| PR #181 immutable host | Confirmed deploy `6b0d6b934ca9d250a75ceb0c`. Scoped request returned `INVALID_ARGUMENT` and “The confirmation did not complete. No settings changed.” Post-request readback remained revision 1. |
| GitHub Actions | “No existing candidate workflow can exercise the exact hosted acceptance.” Three candidate jobs ran local suites. A separate archived browser job carried public route renders only. |
| Another approved host serving the same build | “No alternate among those four names has the candidate's deploy identity.” The two published sites served separate production deploys. |

The bundle records the Round 17 single-host approval at about 2:59 p.m. CST and subsequent CONNECT denial. R18-1's owner-task lookup returned `403 Forbidden` and `Domain forbidden`. The owner task's exact approval transcript and final wording remain a named record gap recoverable by the Round 17 task owner. The route outputs above come from the committed engineering records. [Round 17 access record][r17-2] · [Round 18 record establishment branch][r18-1]

## Published routes and campaign readback

GitHub Actions run `46286404138`, job `141611227629`, step 6 returned `success`. Its archived `PUBLIC GET` output and the current Netlify project readbacks still align. The existing archived routes were carried forward. The scoped Self job also visited the canonical `/register` entry as part of its fresh form proof. [Archived job][archive] · [Published redirects][redirects]

| Start | Status and redirect | Final render |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` to `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`, then `200` | `Event Registration` |
| `https://sowgo.org/go` | `302` with `Location: /minden/`, then `200` | `https://sowgo.org/minden/` · `Family Fun Day` |
| `https://sowgo.org/minden/` | `200` | `Family Fun Day` |
| `https://championlifefwb.com/minden-serve` | `200` | `Minden Volunteer Application` |

| Project | Netlify published state | Deploy and source |
| --- | --- | --- |
| Champion Life | `current`, `ready`, production | [`6b0c4de11dd24fb07cc5c9ef`][cl-deploy] · `c50b2eafa66a0de36b643efdb0c263828c6d60e1` |
| SowGo | `current`, `ready`, production | [`6b0c4e1365298161d49aa47d`][sowgo-deploy] · `e778cf0a999be530a1648a45c8cb8217e719fdb7` |

GitHub returned Champion Life main `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` at start and `b77be3c225f3abd687abb73a84e48e574ee6f977` after PR #181 merged. Against each main, the published Champion Life source returned `git diff --exit-code=0` scoped to both intake HTML files, the three form controllers and both submit gateways. SowGo main remains at its published source SHA. No Minden correction or release was needed based on the observed evidence. [Post-merge main][main] · [SowGo source][sowgo-source]

The production connector returned the following fields from a SELECT keyed to the Minden campaign, tenant and campaign code. The effective assignment filter was `active AND effective_at <= now() AND (expires_at IS NULL OR expires_at > now())`. The aggregate was read-only and shared with R18-5. [Production project][supabase] · [Assignment schema][assignments]

```text
campaign_id=d26b8337-d215-42d3-ac3b-c771f7f07db7
tenant=sowgo tenant_id=d8c16880-d116-40d2-b851-522a0e510726
code=minden_la_2026 public_slug=minden-2026 local_host=Living Word Church of Minden
status=registration_open effectively_open=true campaign_revision=4
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19
anon_config_execute=true total_assignments=0 active_effective_assignments=0 active_assignment_shapes=[]
```

The public configuration RPC returned `event_name=FAMILY FUN DAY`, `venue=Victory Park`, `waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e`, `waiver_version=1`, `waiver_required=true`, `media_required=true`, `media_initials_required=true`, `structured_address=true` and `emergency_phone_required=true`. The live browser found Living Word Minden and Victory Park in their separate fields, explicitly selected coverage for the two household members and checked both acknowledgments, the approved media permission and initials. Round 2's installation record documents Huntsville text parity for this exact waiver after the approved city and church substitutions. [Live browser job][self-ci] · [Waiver installation][waiver]

## Live Self signer proof and historical evidence

GitHub Actions run `46519332053`, job `142203494343`, step 5 returned `success` on branch commit `8b350aa5542b41f83ceb4174c946b9d148de4021`. A signed-out Chrome context used the public link and actual form and config response. The synthetic adult and minor were both marked attending and covered. The job took the normal Submit action with Self selected. A tripwire would abort and count any registration submit request. Zero requests reached the tripwire and no challenge or submit response was simulated. [Workflow source][ci-source] · [Live browser log][self-ci]

```text
Minden hosted form: 302 https://sowgo.org/register -> 200 https://championlifefwb.com/outreach-register.html?campaign=minden-2026; config 200; waiver=2402b492-ba03-48b2-ac34-ca45e6a9530e v1; host=Living Word Minden; venue=Victory Park
Synthetic Self fixture: r18-minden-self-ci-46519332053-1@example.test
Minden hosted Self warning: "For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign."
PASS hosted Self plus covered minor: signer focused, all entered controls retained, zero registration submit attempts, zero production writes
```

The exact Self fixture production SELECT returned `total_rows=0, minden_rows=0, other_campaign_rows=0`. The synthetic current case reproduced the exact actionable warning seen in David's November 29 screenshot. The live controller supports correction by focusing Signer Relationship and preserving the form before any request. The separate reported error and any Parent retry receipt were never available in the working record. David or the original session record owns that gap. No current defect was established from the Self case, so there is no before-and-after release. The historical registration-closed cause remains unestablished. If the symptom reappears, the Minden acceptance engineer needs the actual origin/config status and safe error code, served asset versions, and dependency load state. [Prior original report carry-forward][r15] · [Published signer guard][guard] · [Production project][supabase]

## Remaining hosted steps

R18-2's current managed network record shows `observations_current=true`, `spec_revision=1`, `observed_spec_revision=1`, `mode=restricted`, `state=enforced`, `allowed_hosts=[]`, `presets=["package_managers"]`. Its site probes returned `HTTP/1.1 403 Forbidden`, `server: envoy`, `curl: (56) CONNECT tunnel failed, response 403`, and origin `000` before the sites responded. The distinct R18-4 dependency read compared the real Turnstile script with the preset CDN and the production browser data API. [R18-2 diagnosis branch][r18-2]

```text
https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit
curl: (56) CONNECT tunnel failed, response 403
origin_http=000 proxy_connect=403
curl_exit=56
https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2
origin_http=200 proxy_connect=200
curl_exit=0
https://exdocjbmylgxssanymjk.supabase.co/rest/v1/
curl: (56) CONNECT tunnel failed, response 403
origin_http=000 proxy_connect=403
curl_exit=56
```

The standing archive is GET-only. The separate R18 Self job exercised only the live pre-submit form guard. The real attendee and volunteer receipts require a browser completing the genuine Turnstile challenge. The existing volunteer gateway attempts a confirmation send after persisting an application, so that case also requires the approved inbox. The older volunteer engineering record describes a prior owned-mailbox acceptance and a human challenge after automation error `300030`. The current Round 18 synthetic application has no receipt yet. [Archived browser script][archive-source] · [Volunteer provider record][vol-record] · [Published volunteer gateway][mail]

The ordered pack below reached the dependency boundary in step 1 via the inherited runner and the isolated browser/config checkpoint through supported GitHub Actions. The production reconciliation templates A–C returned these exact columns on unmatched, read-only synthetic sentinels.

```text
parent_minden_rows=0 parent_other_campaign_rows=0 accepted_minden_rows=0
active_attending=0 matching_parent_signatures=0 self_fixture_registrations=0
volunteer_minden_rows=0 volunteer_other_campaign_rows=0 pending_minden_rows=0
receipt_provider_state=null
```

Local suites exited 0 with `94 Phase C DOM checks passed`, `29 Phase C gateway checks passed`, `29 volunteer gateway and email checks passed`, `17 field parity and public form behavior checks passed` and `16 volunteer staff DOM/security checks passed`. [Queries A–C][reconcile] · [Registration and volunteer tests][tests]

1. The Cloud Environment network-policy operator enables and verifies effective exact-host browser access to `sowgo.org`, `championlifefwb.com`, `exdocjbmylgxssanymjk.supabase.co` and `challenges.cloudflare.com`, preserving restricted mode and the included `cdn.jsdelivr.net` preset. An existing authorized signed-out human browser with those origins also clears the boundary. Record both current deploy IDs, the redirect, final `200`, and the actual configuration and challenge loads. Case Self already has its hosted guard and production readback receipts above.
2. The Minden acceptance engineer uses a unique UTC `RUN_ID` of form `YYYYMMDDTHHMMSSZ` and a fresh signed-out visitor context from `https://sowgo.org/register`. Enter Morgan Synthetic, age 38, and Alex Synthetic, age 9, with `r18-minden-parent-RUN_ID@example.test`, reserved phones `+12025550100` and `+12025550101`, and `100 Synthetic Avenue, Minden, LA 71055`. Select both as attending and covered, Child and Parent for the minor's relationship and guardian, Parent in Signer Relationship, Morgan Synthetic as signer, both acknowledgments, media permission and `MS` initials. Complete genuine `outreach-registration` verification and submit once. Record status `200`, `accepted=true`, `attendee_count=2`, the `R-…` reference and “YOU’RE REGISTERED!”.
3. The same engineer runs reconciliation A with the exact fixture and reference against production project `exdocjbmylgxssanymjk`. Require one `public` / `submitted` row for campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` and SowGo tenant `d8c16880-d116-40d2-b851-522a0e510726`, two active attending records, one acknowledged Parent signature for pinned waiver v1 covering both, and zero matches on all other campaigns. An ambiguous result is reconciled against the same fixture before any retry.
4. The project email operator identifies an approved controlled `VOLUNTEER_TEST_MAILBOX` before any submission. The Minden acceptance engineer opens `https://championlifefwb.com/minden-serve` in a fresh signed-out browser and uses `Riley` / `Synthetic-RUN_ID` and that inbox. Choose Yes for attendance, No for RV experience and I will be driving myself. Complete the genuine `minden_volunteer` verification and submit once. Record `200`, `accepted=true`, “Application Received” and the `V-…` reference. Reconciliation C must return one pending Minden application in the SowGo tenant, zero other-campaign rows and the provider state. Confirm delivery at the controlled inbox.
5. If a real correction is needed, capture the original served files, current deployments and Minden config revisions first. The November 29 8:52 a.m. CST release order covers `/register`, `/go`, `/minden/`, the intake form and restoration of this campaign's own `registration_open` setting. Record the exact released contents, deployment or audited configuration revision, pre-release state needed for recovery, and the same-case results on the corrected release. A correction outside those surfaces goes to branch review.

## December 19 close-out

Open engineering work retains the pre-event clearing target of Friday, December 18, 2026, CST.

| Path | State | Evidence or owner and closing action |
| --- | --- | --- |
| Evergreen `/register`, `/go`, `/minden/` and volunteer route | GREEN | Archived Chromium output with current deploy linkage. Current live Self job also confirms canonical attendee URL and config. |
| Minden open intake, Living Word Minden, approved household consent and pinned waiver | GREEN | Production readback and actual signed-out form. |
| Anonymous attendee and Parent with a covered minor | OPEN | Diagnosed and owned. Network-policy operator or authorized human browser operator enables genuine verification. Minden acceptance engineer captures receipt and Minden-only reconciliation by December 18. |
| Self with a covered minor | GREEN | Live CI warning, focused relationship, retained inputs, zero requests and exact-fixture production count zero. |
| David's separate original submit error and any Parent retry | RECORD GAP | David or the original session record supplies the missing error capture and any retry outcome by December 18 if recoverable. The current Self behavior is independently established. |
| Anonymous volunteer receipt and delivery | OPEN | Diagnosed and owned. Network-policy operator or authorized human browser operator and project email operator supply reachability and the approved inbox. Minden acceptance engineer captures one pending Minden application, zero foreign matches and controlled delivery by December 18. |
| Host grant attachment | GREEN read-only | Exact Minden/SowGo campaign and zero active/effective assignments, `[]` shapes. Shared with R18-5. |
| Waller login and scope | DAVID-STEP-ONLY | David and family supply the Waller account email and David chooses `host_pastor` or `local_coordinator` by December 18 if event access is needed. Host account creation awaits both. |

[r17]: https://github.com/eaglevisiondigital/championlife/blob/ad6d7ead20e406bf8ebeec34c64f887eecf5a295/docs/acceptance/round-17/r17-4-minden-closeout.md
[r16]: https://github.com/eaglevisiondigital/championlife/blob/fee24564c8ae6ad5383c70f5033dfb863043ac50/docs/acceptance/round-16/r16-4-minden-closeout.md
[r15]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md
[r17-2]: https://github.com/eaglevisiondigital/championlife/blob/6137317ccdbcfdaa778725726ac8b58431a4896d/docs/acceptance/round-17/r17-2-pr179-completion.md
[r18-1]: https://github.com/eaglevisiondigital/championlife/tree/codex/r18-1-round17-establishment
[r18-2]: https://github.com/eaglevisiondigital/championlife/tree/codex/r18-2-pr179-completion
[archive]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[archive-source]: https://github.com/eaglevisiondigital/championlife/blob/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/tools/backend-tests/sowgo-public-routes.browser.mjs
[cl-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sowgo-deploy]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[sowgo-source]: https://github.com/eaglevisiondigital/sowgo/commit/e778cf0a999be530a1648a45c8cb8217e719fdb7
[redirects]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/public/_redirects
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[supabase]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[assignments]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[guard]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js#L47
[ci-source]: https://github.com/eaglevisiondigital/championlife/blob/8b350aa5542b41f83ceb4174c946b9d148de4021/tools/backend-tests/r18-minden-self.browser.mjs
[self-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519332053/job/142203494343#step:5:1
[vol-record]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/docs/MINDEN-VOLUNTEER-V1.md
[mail]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/functions/outreach-volunteer-submit/gateway.mjs#L49
[reconcile]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[tests]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/package.json
