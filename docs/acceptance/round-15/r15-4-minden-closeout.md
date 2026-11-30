# R15-4 Minden visitor close-out

**Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park in Minden, Louisiana, hosted by Living Word Minden.** The archived public routes stand on the current production deploys. A fresh production read confirms both intake settings, waiver v1, and the host attachment. The present task's browser path stops at the managed network boundary, leaving the anonymous Parent, Self, and volunteer live proofs open.

## 1. Round 14 establishment and approval record

R15-1 recovered the record on GitHub. The Round 14 Minden report is on `codex/r14-6-minden-closeout` at `1cdb796a43e2bb62c21e5cde995780680a666c9d`. Its opening verdict reads in full:

> Minden Family Fun Day is **Saturday, December 19, 2026**, at Victory Park in Minden, Louisiana. The public routes retain their hosted green evidence. The production campaign and both intake settings are open. The live Parent submission, Self guidance and volunteer submission still need the browser run below.

The historical closed-message and release findings read:

> R13-5 names no confirmed cause for the historical generic “Registration is not open” message. Neither its committed report nor its branch diff records a corrective production release or a fresh assignment count.
>
> There was no established defect requiring a corrective release. The live browser attempt did not reach either form or generate a submission. The before-state is the current published source and the firsthand warning quoted above. No fix shipped, so there is no after-release result or new deploy ID.

R14-6 reproduced the R13-5 signer regression from `r13-5-minden-closeout` at `c53e726243655a4a733f825d8fd9dfa105dc1589`. The historical output used a synthetic challenge and gateway response and returned exit `0`:

```text
PASS Minden Self plus minor shows actionable signer guidance and focuses the signer field
PASS Minden Self plus minor sends no request and preserves every entered field
PASS Minden correction to Parent sends one household for the pinned waiver with both attendees covered
PASS Minden Parent plus minor renders the confirmation from an accepted synthetic gateway response
98 Phase C DOM checks passed
```

Its isolated volunteer suites returned exit `0` with `29 volunteer gateway and email checks passed`, `17 field parity and public form behavior checks passed` and `16 volunteer staff DOM/security checks passed`. Its assignment result was `total_assignments=0`, `flagged_active=0`, `active_effective=0` and `effective_shapes=[]`. R13-5 and R14-6 are the sources for these quoted handoff outcomes. [R14-6 report][r14-minden] · [R13-5 report][r13-minden]

The November 29 Round 11 owner record says DT approved the two immutable previews, `sowgo.org` and package-manager domains at 20:21 CST. The enforced policy stayed in effect and hosted checks returned proxy CONNECT `403`. Round 13 added `championlifefwb.com`, obtained DT approval at 22:41 CST and returned “The confirmation did not complete. No settings changed.” R14-4 attempted the exact four-host scope with the package-manager preset and reported `INVALID_ARGUMENT`, “Could not verify the selected instance. No settings changed.” Same-task readback reported `observations_current: true`, `mode: restricted`, `state: enforced`, `allowed_hosts: []` and `presets: ["package_managers"]`. The confirmation moved to David item (f). R14-6 reached CONNECT `403` before an origin response from the attendee URL. [Round 11 record as carried by R12][r12] · [R14-4 exact result and four-step procedure][r14-network] · [R14-6 re-test][r14-minden]

## 2. Production starting state and standing route proof

GitHub confirmed Champion Life main `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` at opening and confirmed SowGo main `e778cf0a999be530a1648a45c8cb8217e719fdb7`. Netlify project readback returned `current` and `ready` for both builds used in the standing route proof.

| Site and project | Current production deploy | Published source and time |
| --- | --- | --- |
| Champion Life `2b2af9ba-7001-4e96-9aef-44f012cc4397` | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` at `2026-11-29T16:08:16.452Z` |
| SowGo `690f7d62-e122-4c3e-8bb9-617f81b29847` | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` at `2026-11-29T16:08:59.102Z` |

Archived Chromium job `141611227629` from run `46286404138` was fetched again. These are its actual route observations at `2026-11-30T03:25Z`. The two Netlify project lookups above verify the evidence still applies to the published builds. The source diff across the public intake HTML, controllers and submit gateways between Champion Life's published commit and opening main returned `intake_diff_exit=0`. The published SowGo source has forced `302` rules for `/register` and `/registration` to the Minden signup and for `/go` to `/minden/`, each including its trailing-slash variant. SowGo's runbook keeps the evergreen alias pinned to the proven family form until a future city's acceptance. [Archived Chromium log][chromium] · [Champion Life production][cl-deploy] · [SowGo production][sg-deploy] · [Published redirect rules][sg-redirects] · [SowGo runbook][sg-runbook]

| Public start | Origin status and redirect | Final URL and rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` to `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` then `200` | `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` · `Event Registration` |
| `https://sowgo.org/go` | `302`, `Location: /minden/`, then `200` | `https://sowgo.org/minden/` · `Family Fun Day` |
| `https://sowgo.org/minden/` | `200` | `https://sowgo.org/minden/` · `Family Fun Day` |
| `https://championlifefwb.com/minden-serve` | `200` | `https://championlifefwb.com/minden-serve` · `Minden Volunteer Application` |

Production project `exdocjbmylgxssanymjk` returned `ACTIVE_HEALTHY`. A read-only query against campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` at `2026-11-30 18:03:44.153971+00` returned `public_slug=minden-2026`, `status=registration_open`, `revision=4`, `attendee_enabled=true`, `attendee_revision=3`, `opens_at=null`, `closes_at=null`, `volunteer_enabled=true`, `volunteer_revision=4`, `event_date=2026-12-19`. At `2026-11-30 18:03:50.176610+00`, `public.outreach_registration_config('minden-2026')` returned `slug=minden-2026`, `event_name=FAMILY FUN DAY`, `venue=Victory Park`, `waiver_required=true`, `waiver_id=2402b492-ba03-48b2-ac34-ca45e6a9530e`, `waiver_version=1`, `media_required=true`, `media_initials_required=true`, and `anon_execute=true`. The published controller displays “Hosted by Champion Life Church + Living Word Minden.” The form source provides required acknowledgment, signer authority and approved media and initials controls. The waiver's recorded installation compares its liability and media text with Huntsville's approved terms. [Production project][supabase] · [Form loader][loader] · [Form controls][guard] · [Waiver installation][waiver]

## 3. Current boundary and David's signer report

The Cloud Environment current readback shows observations current on revision `1`, restricted enforcement, no custom hosts, and `package_managers`. Step 1 of the one-pass pack stopped at this single fresh GET to the production attendee intake:

```text
$ curl --max-time 20 --silent --show-error --output /dev/null --write-out 'HTTP %{http_code}\n' 'https://championlifefwb.com/outreach-register.html?campaign=minden-2026'
curl: (56) CONNECT tunnel failed, response 403
HTTP 000
curl_exit=56
```

**Diagnosed and owned.** This environment's managed HTTPS proxy denied the destination before the site's HTTP response. The scoped confirmation in David's Codex session or the Cloud Environment owner can establish current enforced access. The interactive proof also needs a normally reachable browser for `exdocjbmylgxssanymjk.supabase.co` and `challenges.cloudflare.com`, in addition to the approved public site hosts and the already preset `cdn.jsdelivr.net`. Those two browser dependencies are outside the historical four-custom-host confirmation. Use an existing authorized browser with that coverage, or route the exact dependency clearance through the environment owner. This round received a fresh database readback via the connected service independently of visitor egress. [R14-4 scoped confirmation][r14-network]

David's observed November 29 warning with Self selected and a covered minor was “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” The deployed controller's matching branch displays guidance, focuses Signer Relationship and returns before sending the form. Historical isolated checks confirm retained values and zero requests. The separate error screenshot and any Parent retry result are **named record gaps** in the original November 29 report. David or the original session record can supply them. Browser observation of current focus, retained values, zero requests and the Parent acceptance is still open. The campaign and RPC currently return open configuration. If the generic “Registration is not open” message recurs, capture the public config request status and safe error code, served asset versions, campaign query and dependency load status to distinguish a page bootstrap issue from an RPC response. This handoff made no correction and has no after-release result or additional deploy ID. [Published signer guard][guard] · [Original carry-forward][r12] · [R14-6 diagnosis][r14-minden]

## 4. Read-only host attachment for R15-5

The production query at `2026-11-30 18:03:44.153971+00` read the campaign row and `public.outreach_campaign_assignments` aggregate for `d26b8337-d215-42d3-ac3b-c771f7f07db7`.

```text
tenant_slug=sowgo tenant_id=d8c16880-d116-40d2-b851-522a0e510726
host_slug=living-word-church-of-minden host_id=e34d3d76-fdca-48fb-947a-962f133d9567
total_assignments=0 flagged_active=0 active_effective=0 effective_shapes=[]
```

The effective filter requires `active`, `effective_at <= now()` and a null or future `expires_at`. The campaign pointer is the assignment's `campaign_id`. The existing shape names `role_key`, explicit `capabilities`, effective time and optional expiry. R15-5 received the verified attachment points. The Minden host account is uncreated. It requires the Waller account email from David and his family and David's choice of `host_pastor` or `local_coordinator`. [Production project][supabase] · [Assignment schema][schema] · [Audited assignment transaction][assign]

## 5. One-pass hosted proof

1. Use an approved signed-out browser able to reach `sowgo.org`, `championlifefwb.com`, `exdocjbmylgxssanymjk.supabase.co`, `cdn.jsdelivr.net` and `challenges.cloudflare.com`. Use the connected read-only production SQL session on `exdocjbmylgxssanymjk` for step 5. Start with the exact GET in section 3. A real origin response and successful application config and widget loads clear the boundary. **Round 15 dry run stopped here before receiving origin HTTP.** Pick a unique UTC `RUN_ID` of the form `YYYYMMDDTHHMMSSZ`. David or the project email operator supplies an existing authorized project-controlled `VOLUNTEER_TEST_MAILBOX` before step 4. The attendee and Self cases are independent of that mailbox.
2. Start the anonymous Parent household at `https://sowgo.org/register` in a signed-out browser context. Capture the observed evergreen hop, final URL and form. Verify the visible host, separate Victory Park venue, waiver version 1, explicit household coverage, the two required acknowledgments, media permission and initials. Use only Morgan Synthetic, age 38, and Alex Synthetic, age 9. Use `r15-minden-parent-RUN_ID@example.test`, `+12025550100` for contact, `+12025550101` for emergency, and `100 Synthetic Avenue`, `Minden`, `LA`, `71055`. Set the adult and minor as attending, explicitly select both for coverage, set the minor's relationship to Child and guardian text to Parent, and sign `Morgan Synthetic` with signer relationship `Parent`. Check both acknowledgments and media consent and enter `MS` for initials. Complete the genuine `outreach-registration` security check. Submit once and record HTTP `200`, `accepted=true`, `attendee_count=2`, the `R-…` reference and “YOU’RE REGISTERED!” Run query A promptly and use the same fixture to reconcile any ambiguous outcome before retrying.
3. In a fresh signed-out context, repeat the same household using `r15-minden-self-RUN_ID@example.test` and set signer relationship `Self`. Complete the real security check, capture the populated state, and attempt Submit once. Record the exact Parent or Legal guardian guidance, focus on Signer Relationship, retained populated fields, zero outbound `outreach-registration-submit` requests and query B. Keep the populated form available if it returns a bare error, loses fields or offers no actionable route. Capture the actual visibility and timing of the guidance and preserve the case for the same before-and-after check if a correction is needed.
4. Open `https://championlifefwb.com/minden-serve` in a fresh signed-out context. Verify the event and use first name `Riley`, last name `Synthetic-RUN_ID`, and the approved `VOLUNTEER_TEST_MAILBOX`. Choose Yes for attendance, No for RV experience and I will be driving myself. Complete the genuine `minden_volunteer` security check and submit once. Capture HTTP `200`, `accepted=true`, “Application Received,” the `V-…` reference and confirmation state. Query C must return one `pending` Minden application and zero rows on other campaigns. Observe receipt delivery at the controlled inbox. The submit gateway automatically attempts that receipt after persistence. [Volunteer intake][volunteer] · [Volunteer submit handler][mail]
5. Reconcile only the exact synthetic inputs or returned references in production. Query A requires one Minden/public/submitted registration, two active attending members, one signed Parent coverage record for both attendees and zero rows on other campaigns for the expected fixture or reference. Query B requires zero rows for the Self fixture across the production project. Query C requires one Minden/pending application and zero rows on other campaigns for the expected fixture or reference. The evidence retains counts, states and synthetic receipts only. Never include visitor contact data, browser auth, challenge tokens or request headers.

   ```sql
   -- A. Substitute the synthetic Parent email and actual R-reference.
   with matches as (
     select r.id, r.campaign_id, r.organization_id, r.source, r.status,
            r.reference, lower(r.email) = lower('<Parent fixture email>') as exact_fixture
     from public.outreach_event_registrations r
     where lower(r.email) = lower('<Parent fixture email>') or r.reference = '<R-reference>'
   )
   select count(*) filter (where campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7') as minden_rows,
          count(*) filter (where campaign_id <> 'd26b8337-d215-42d3-ac3b-c771f7f07db7') as other_campaign_rows,
          count(*) filter (where exact_fixture and reference = '<R-reference>'
            and campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7'
            and organization_id = 'd8c16880-d116-40d2-b851-522a0e510726'
            and source = 'public' and status = 'submitted') as accepted_minden_rows,
          (select count(*) from public.outreach_event_attendees a
           join matches m on (m.campaign_id, m.id) = (a.campaign_id, a.registration_id)
           where m.campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7'
             and m.exact_fixture and m.reference = '<R-reference>'
             and a.active and a.attending) as active_attending,
          (select count(*) from public.outreach_waiver_signatures w
           join matches m on (m.campaign_id, m.id) = (w.campaign_id, w.registration_id)
           where m.campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7'
             and m.exact_fixture and m.reference = '<R-reference>'
             and w.version_id = '2402b492-ba03-48b2-ac34-ca45e6a9530e'
             and w.version = 1 and w.signer_relationship = 'parent'
             and jsonb_array_length(w.coverage_snapshot) = 2
             and w.acknowledged and w.authority_acknowledged and w.media_consent
             and length(w.media_initials) > 0) as matching_parent_signatures
   from matches;

   -- B. Substitute the exact Self fixture email.
   select count(*) as self_fixture_registrations
   from public.outreach_event_registrations
   where lower(email) = lower('<Self fixture email>');

   -- C. Substitute the synthetic last name, approved test inbox, and actual V-reference.
   with matches as (
     select a.id, a.campaign_id, a.organization_id, a.reference, a.status,
            (a.first_name = 'Riley' and a.last_name = '<Synthetic-RUN_ID>'
              and lower(a.email) = lower('<VOLUNTEER_TEST_MAILBOX>')) as exact_fixture
     from public.outreach_volunteer_applications a
     where (a.first_name = 'Riley' and a.last_name = '<Synthetic-RUN_ID>'
              and lower(a.email) = lower('<VOLUNTEER_TEST_MAILBOX>'))
        or a.reference = '<V-reference>'
   )
   select count(*) filter (where a.campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7') as minden_rows,
          count(*) filter (where a.campaign_id <> 'd26b8337-d215-42d3-ac3b-c771f7f07db7') as other_campaign_rows,
          count(*) filter (where a.exact_fixture and a.reference = '<V-reference>'
            and a.campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7'
            and a.organization_id = 'd8c16880-d116-40d2-b851-522a0e510726' and a.status = 'pending') as pending_minden_rows,
          max(m.state) filter (where a.exact_fixture and a.reference = '<V-reference>') as receipt_provider_state
   from matches a left join private.outreach_volunteer_mail m on m.application_id = a.id;
   ```

6. Record each case's timestamp, observed public URL, active deploy ID, result and production SQL evidence. For a proven correction under the November 29 08:52 order, first capture the current deploy IDs, prior exact rules/form files and campaign/config revisions, then record the exact released contents, new deploy ID or audited config revision, and rollback to those prior IDs or prior Minden-only values. Repeat the affected case and record the result on the new state. The order covers `/register`, `/go`, `/minden/`, the intake form and restoration of this campaign's own `registration_open` state. A correction outside those surfaces goes on a review branch. [Round 12 release baseline][r12] · [Waiver and city record][waiver]

Queries A, B and C were preflighted read-only on production with unmatched synthetic sentinels. This confirms the reconciliation queries can run with the existing connector. The output contains no visitor submission result.

```text
A: minden_rows=0 other_campaign_rows=0 accepted_minden_rows=0 active_attending=0 matching_parent_signatures=0
B: self_fixture_registrations=0
C: minden_rows=0 other_campaign_rows=0 pending_minden_rows=0 receipt_provider_state=null
```

## December 19 verdict

The pre-event close target selected for the open engineering proofs is **Friday, December 18, 2026 CST**.

| Path | Verdict | Evidence or owner and closing action |
| --- | --- | --- |
| Evergreen `/register`, `/go`, `/minden/` and volunteer page route | **GREEN** | Archived Chromium status, exact redirect chain, final URL and heading were reread. Netlify confirms both referenced deploys are still current and ready. [Chromium output][chromium] |
| Minden status, attendee and volunteer configuration, v1 waiver | **GREEN readback** | Production SQL confirmed the open campaign, enabled individual settings and the approved waiver and media switches. [Production project][supabase] |
| Anonymous attendee household and Parent with a minor | **OPEN** | David's Codex session or the Cloud Environment owner clears the browser boundary. The Minden engineer captures accepted HTTP/receipt and the matching Minden-only production row, attendees and signature by December 18 CST. |
| Self with a covered minor | **OPEN live** | The same browser owner clears the route. The Minden engineer records actionable guidance, focused relationship control, retained fields, no request and zero rows by December 18 CST. David or the original session record owns the missing historical error screenshot and retry result if they exist. |
| Anonymous volunteer | **OPEN** | The same browser owner clears the route. David or the project email operator identifies an existing approved controlled mailbox. The Minden engineer records the receipt, matching pending application and delivery outcome by December 18 CST. |
| Campaign assignment attachment | **GREEN read-only** | Exact tenant and host verified, with `active_effective=0`. R15-5 received the campaign-scoped attachment. |
| Waller account email and role | **DAVID STEP** | David and his family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`. Both are needed before the host account can be created. If host access is needed for the event, David owns clearing both inputs by December 18 CST. |

[r14-minden]: https://github.com/eaglevisiondigital/championlife/blob/1cdb796a43e2bb62c21e5cde995780680a666c9d/docs/acceptance/round-14/r14-6-minden-closeout.md
[r13-minden]: https://github.com/eaglevisiondigital/championlife/blob/c53e726243655a4a733f825d8fd9dfa105dc1589/docs/MINDEN-R13-VISITOR-VERIFICATION.md
[r12]: https://github.com/eaglevisiondigital/championlife/blob/ebb521ec294a5f1d1fe8f13d0713027ea5615955/docs/R12-5-MINDEN-CLOSEOUT.md
[r14-network]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#davids-preview-confirmation-procedure
[chromium]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[cl-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg-deploy]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[sg-redirects]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/public/_redirects
[sg-runbook]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/OUTREACH-SETUP-RUNBOOK.md#workflow
[supabase]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[loader]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-public.js#L1-L5
[guard]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js#L43-L53
[waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[schema]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L30-L37
[assign]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/assign.sql
[volunteer]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/minden-serve.html
[mail]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/functions/outreach-volunteer-submit/gateway.mjs#L49-L56
