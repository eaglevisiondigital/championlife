# R17-4 Minden visitor close-out

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park in Minden, Louisiana. Living Word Minden is the local host. The recorded public route checks stand on the current production deploys. Connected production reads confirmed the campaign, consent configuration and open attendee and volunteer intake. The live Parent, Self and volunteer cases still need a browser that can reach the sites and their intake dependencies.

## Round 16 evidence

GitHub resolves R16-4 to `fee24564c8ae6ad5383c70f5033dfb863043ac50`. Its committed verdict reads “The four public routes retain their hosted evidence on the same production deploys, and production readback confirms open attendee and volunteer intake. An anonymous Parent submission, the live Self warning check and a volunteer submission remain open at the managed network boundary.” R16-4 records zero active/effective assignments and no corrective release. R15-4 at `86553fa70f1898654269765894257a6b5abe8c0e` includes an isolated signer-path replay and the reconciliation queries. The reported original visitor warning is recorded there. David or the original session record owns recovery of the separate submit error and any Parent retry receipt. [R16-4][r16-4] · [R15-4][r15-4] · [R17-1 establishment][r17-1]

The Round 16 establishment traces the scoped approvals and exclusions. The Round 11 request left the proxy denial in effect. The Round 13 request returned “The confirmation did not complete. No settings changed.” The Round 14 request returned `INVALID_ARGUMENT` and “Could not verify the selected instance. No settings changed.” Round 15 cleared a four-host card and still reported proxy `CONNECT 403`. Round 16 combined the four hosts and PR #181’s immutable preview in a scoped request. R16-2 records `INVALID_ARGUMENT`, “The confirmation did not complete. No settings changed,” followed by enforced `allowed_hosts=[]`, `presets=["package_managers"]`, and `CONNECT 403` before origin responses. Candidate CI and the archived hosted Chromium job were separate runs. The latter recorded the public Minden route renders. The separate owner approval transcript and its sequence against the enforced readback are a record gap in R17-1. [R16-2][r16-2] · [R17-1 route establishment][r17-1]

## Hosted routes and production configuration

The Netlify production project readbacks returned `current` and `ready` for both deploys. Champion Life deploy `6b0c4de11dd24fb07cc5c9ef` serves source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. SowGo deploy `6b0c4e1365298161d49aa47d` serves source `e778cf0a999be530a1648a45c8cb8217e719fdb7`. The diff between published Champion Life source and main `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, scoped to the attendee and volunteer HTML, their three client controllers and both submit gateways, returned `git diff --exit-code=0`. [Champion Life deploy][cl] · [SowGo deploy][sg] · [Champion Life main][main]

GitHub Actions run `46286404138`, job `141611227629`, step 6 (`Run node tools/backend-tests/sowgo-public-routes.browser.mjs`) returned `success`. The archived Chromium log shows these origin responses on the same published deploys. [Chromium job and log][chromium]

| Start | Redirect and final response | Heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` to `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`, `200` | `Event Registration` |
| `https://sowgo.org/go` | `302`, `Location: /minden/`, `200` | `Family Fun Day` |
| `https://sowgo.org/minden/` | `200` | `Family Fun Day` |
| `https://championlifefwb.com/minden-serve` | `200` | `Minden Volunteer Application` |

Connected production Supabase reads returned the following for campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, code `minden_la_2026`. The assignment SELECT was restricted to the specified campaign and counted `active` rows whose `effective_at <= now()` and whose `expires_at` was null or future. Its output contains the count and grant shapes only. [Production project][supabase] · [Assignment schema][assignments]

```text
tenant=sowgo status=registration_open effectively_open=true campaign_revision=4
local_host=Living Word Church of Minden event_date=2026-12-19
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4
active_assignments=0 shapes=[]
```

`public.outreach_registration_config('minden-2026')` returned `event_name=FAMILY FUN DAY`, `venue=Victory Park`, `waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e`, `waiver_version=1`, `waiver_required=true`, `media_required=true` and `media_initials_required=true`. The role privilege read returned `anon_config_execute=true`. The published loader presents “Hosted by Champion Life Church + Living Word Minden.” The waiver installation record documents parity of the approved Huntsville liability and media text after the city and church substitutions. [Published form loader][loader] · [Waiver installation][waiver]

## Current browser boundary and isolated checks

The current environment readback reports `observations_current=true`, `spec_revision=1`, `observed_spec_revision=1`, `restricted`, `enforced`, `allowed_hosts=[]`, `presets=["package_managers"]`. Current signed-out GET probes for `/register`, `/go`, `/minden/` and `/minden-serve` each printed `curl: (56) CONNECT tunnel failed, response 403` with `response=000` and `redirects=0`. This occurred before origin response. The current production source and the matched archived Chromium runs support the route verdict. The open intake state is immediately re-confirmed by the connected SQL reads. No defect was established and no corrective release or campaign change occurred.

The existing local suite on main returned exit 0. Its aggregate output included `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks`, `94 Phase C DOM checks passed`, `29 Phase C gateway checks passed`, `95 Phase C database/security checks passed`, `29 volunteer gateway and email checks passed`, `17 field parity and public form behavior checks passed`, and `16 volunteer staff DOM/security checks passed`. A focused local form replay used the actual registration HTML and client controllers with a disconnected challenge and submit transport. [Existing main tests][dom] · [Published signer check][guard] · [Volunteer tests][vol]

```text
PASS Minden Self plus covered minor: visible Parent/Legal guardian guidance, signer focus, all fields retained, zero gateway requests
PASS Minden Parent correction: one Minden payload, pinned waiver, two covered attendees, accepted synthetic confirmation
```

Production read-only preflight returned `Parent: Minden rows=0, other campaign rows=0, attending rows=0, pinned Parent signatures=0` and `Self: fixture rows=0`. The volunteer query returned `pending Minden rows=0, other campaign rows=0, provider state=null`. The preflight used unmatched synthetic fixtures to verify the aggregate reconciliation. [Prior exact fixture query definitions][reconcile]

## One-pass hosted proof

1. The Cloud Environment owner verifies effective browser reachability to `sowgo.org`, `championlifefwb.com`, `exdocjbmylgxssanymjk.supabase.co`, `challenges.cloudflare.com` and `cdn.jsdelivr.net`. The last host is included in the package-manager preset. An existing authorized browser with those origins is another supported route. Start signed out. Open the three SowGo starts and the volunteer start and record the hop statuses, final URLs, headings plus the attendee config and security widget responses. The current shell dry-run stopped at the CONNECT gate on the first GET.
2. Open `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` as a guest. Verify the host, venue, waiver v1, household coverage, two acknowledgments, media and initials. Use `r17-minden-parent-RUN_ID@example.test`, with `RUN_ID` a unique UTC identifier, a fully synthetic adult and child household, reserved 555 phone numbers and synthetic address. Mark both attending and covered, set the minor relationship to Child and guardian to Parent, then sign as Parent with both acknowledgments and media initials. Complete the genuine `outreach-registration` security check. Submit once. Record the `200`, `accepted=true`, `attendee_count=2` and `R-…` reference if accepted. Reconcile the exact fixture and reference using query A. Require one `public`/`submitted` row under campaign `d26b8337` in the SowGo tenant, two active attending entries, one version 1 Parent signature with both attendees covered, and zero rows on other campaigns. [Query A][reconcile]
3. Repeat in a fresh signed-out browser context using `r17-minden-self-RUN_ID@example.test`, with Self as the signer relationship. Submit once through the normal form. Capture the warning naming Parent or Legal guardian, focus on Signer Relationship, all fields retained and zero submit requests. Query B must return zero records for the synthetic Self fixture. A bare error or lost form state provides a case for correction. [Query B][reconcile]
4. Start a fresh signed-out context on `/minden-serve`. The project email operator supplies the controlled test mailbox before the submission. The volunteer gateway persists a row and automatically attempts a confirmation email to the submitted address. Use a synthetic identity with `RUN_ID`, the approved address and a genuine `minden_volunteer` security check. Submit once and record the `200`, `accepted=true`, “Application Received,” and `V-…` receipt if accepted. Require one `pending` Minden application, zero rows on other campaigns and the recorded provider state via query C. Confirm receipt in the controlled inbox. [Query C][reconcile] · [Volunteer submit handler][mail]
5. Reconcile any ambiguous result against the same synthetic fixture before a retry. Record the timestamp, final URL, current deploy ID, safe browser output and aggregate receipt readback. If a defect is established, capture the served files, deploy IDs and Minden config revisions first. Any corrective release within the approved Minden surfaces needs its exact contents, new deploy ID or audited config revision, pre-release state, and the same-case verification. Changes outside the authorized surfaces require branch review.

## December 19 verdict

Open engineering proofs retain the Friday, December 18, 2026, CST close target from R16-4. The Cloud Environment owner owns the policy blockage. The Minden acceptance engineer owns the affected browser runs and receipt reconciliation once the browser is reachable. The email operator owns the approved controlled volunteer inbox.

| Path | Verdict | Evidence or remainder |
| --- | --- | --- |
| `/register`, `/go`, `/minden/`, `/minden-serve` | GREEN | Archived Chromium log matches current production deploys. |
| Campaign, open intake and approved consent | GREEN | Connected production campaign and public configuration readback. |
| Anonymous attendee and Parent with a covered minor | OPEN | Cloud Environment owner clears browser reachability. Minden acceptance engineer records a genuine receipt and campaign-only reconciliation by December 18. |
| Self with a covered minor | OPEN live | Cloud Environment owner clears browser reachability. Minden acceptance engineer records warning, focus, retention, zero submits and the fixture readback by December 18. The original visitor’s separate error and retry receipt remain with David or the original session record. |
| Anonymous volunteer | OPEN | Cloud Environment and email operators supply browser reachability and an approved inbox. Minden acceptance engineer records the genuine application and delivery by December 18. |
| Host grant attachment | GREEN read-only | Campaign-scoped check returned `active_assignments=0`, `shapes=[]`. |
| Waller account email and role | DAVID-STEP-ONLY | David and family supply the login email, and David chooses `host_pastor` or `local_coordinator`. Host account creation waits for both. Supply by December 18 if access is needed for the event. |

[r16-4]: https://github.com/eaglevisiondigital/championlife/blob/fee24564c8ae6ad5383c70f5033dfb863043ac50/docs/acceptance/round-16/r16-4-minden-closeout.md
[r15-4]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md
[r16-2]: https://github.com/eaglevisiondigital/championlife/blob/38e19dcc29e252e58684429b47121eef2d3b9077/docs/acceptance/round-16/r16-2-pr179-completion.md
[r17-1]: https://github.com/eaglevisiondigital/championlife/blob/7fc9d0066d469bb222e4a3aad1cc851d7fce069c/docs/acceptance/round-17/r17-1-round16-establishment.md#r16-2-verification-routes
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[chromium]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[supabase]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[assignments]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[loader]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-public.js#L2
[waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[guard]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js#L47
[dom]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/outreach-registration.dom.mjs
[vol]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/package.json#L23
[reconcile]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[mail]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/functions/outreach-volunteer-submit/gateway.mjs#L49
