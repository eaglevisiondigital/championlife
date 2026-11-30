# R14-6 Minden visitor close-out

Minden Family Fun Day is **Saturday, December 19, 2026**, at Victory Park in Minden, Louisiana. The public routes retain their hosted green evidence. The production campaign and both intake settings are open. The live Parent submission, Self guidance and volunteer submission still need the browser run below.

## 1. Round 13 record

R14-1 recovered the committed R13-5 report at `c53e726243655a4a733f825d8fd9dfa105dc1589`. The original owner task `6b0cf5aa-9a7c-83ea-a980-0f6dbee43011` returned `403 Forbidden` with `Domain forbidden`. David or a workspace member with task access can recover any task-only evidence by exporting that record. The evidence below quotes the retrievable handoff. [R14-1 establishment][r14-1] · [R13-5 report][r13-5]

> Round 12 recorded the published route and form state, ran the public browser navigation checks, and left the live attendee and volunteer submissions open.
>
> The production campaign and its public configuration returned an open attendee window, a separately enabled volunteer application, the Minden slug, and waiver version 1 with required media consent and initials. Living Word Minden is the event host and Victory Park is the venue. The deployed form's Self relationship guard intentionally stops the submission when the waiver covers a minor and directs the visitor to the signer field. The isolated regression confirms that this guard preserves the fields and that selecting Parent sends the expected payload and renders confirmation with a synthetic response. The live challenge and accepted records remain open.

R13-5 names no confirmed cause for the historical generic “Registration is not open” message. Neither its committed report nor its branch diff records a corrective production release or a fresh assignment count. The branch added the verification report and the isolated signer test. The Round 12 predecessor explicitly recorded “The live campaign binds the separate host organization Living Word Church of Minden, slug `living-word-church-of-minden`, and has zero assignment rows.” The current assignment count appears in section 4. [R13-5 commit][r13-commit] · [Round 12 record][r12] · [Round 12 release readback][r12-release]

## 2. Routes, intake configuration and managed access

The GitHub connector re-read archived Chromium job `141611227629`, run `46286404138`, step 6. The original navigation ran November 29 at 9:25 p.m. CST. Netlify's project records now show the same two deploys as `current` and `ready`. The deploy records resolve the production source and published time below. The prior green route checks were carried forward from the archived output and current deployment state. [Archived hosted Chromium output][routes] · [Champion Life deploy][cl-deploy] · [SowGo deploy][sowgo-deploy]

| Starting URL | Hosted chain | Final heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302` → `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` → `200` | Event Registration |
| `https://sowgo.org/go` | `302` with `Location: /minden/` → `https://sowgo.org/minden/` → `200` | Family Fun Day |
| `https://sowgo.org/minden/` | `200` at the same URL | Family Fun Day |
| `https://championlifefwb.com/minden-serve` | `200` at the same URL | Minden Volunteer Application |

| Site | Current production deploy | Published source and UTC timestamp |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` at `2026-11-29T16:08:16.452Z` |
| SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` at `2026-11-29T16:08:59.102Z` |

`git diff --exit-code` returned `0` between the published Champion Life source and GitHub `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` across the attendee and volunteer HTML, public controllers and both submit function source directories. The SowGo GitHub `main` ref returned the same deployed `e778cf0a999be530a1648a45c8cb8217e719fdb7`. The standing city runbook retargets the permanent `/register` and `/registration` aliases only after the next city's family form is proven. [Published attendee entry][entry] · [Published volunteer entry][volunteer] · [SowGo city runbook][runbook]

Read-only SQL on production Supabase project `exdocjbmylgxssanymjk` returned `registration_open` at campaign revision `4`, enabled attendee intake at revision `3` with `opens_at=null` and `closes_at=null`, and enabled volunteer intake at revision `4` for `2026-12-19`. The public config RPC returned `slug=minden-2026`, `event_name=FAMILY FUN DAY`, `venue=Victory Park`, `waiver_required=true`, waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` version `1`, `media_required=true`, and `media_initials_required=true` at `2026-11-30 12:35:05.648834+00`. Its `anon` execute privilege was `true`. This is database readback. The archived registration terms comparison documents the Huntsville replication. [Supabase project][supabase] · [Registration config source][rpc] · [Approved Minden waiver comparison][terms]

Round 11 recorded DT's scoped approval on November 29 at 20:21 CST for the named preview hosts, `sowgo.org` and package-manager domains. Its record says the enforced policy did not change. Round 13 added `championlifefwb.com` and the approved confirmation at 22:41 CST returned “The confirmation did not complete. No settings changed.” This round's R14-4 exact-scope confirmation returned `INVALID_ARGUMENT`, “Could not verify the selected instance. No settings changed.” Its status readback showed `restricted`, `enforced`, `allowed_hosts: []` and `package_managers` retained. [Round 11 archive][r12] · [R14-4 scoped confirmation][r14-4]

R14-6 ran one fresh GET on the exact live attendee form URL. The attempt stopped before a site response, at step 1 of the one-pass run.

```text
$ curl --max-time 15 --silent --show-error --output /dev/null --write-out 'HTTP %{http_code}\n' 'https://championlifefwb.com/outreach-register.html?campaign=minden-2026'
curl: (56) CONNECT tunnel failed, response 403
HTTP 000
exit 56
```

The managed network confirmation is **diagnosed and owned**. David's Codex session can complete the exact R14-4 confirmation for this running instance. The Cloud Environment owner owns the instance-verification failure if that screen cannot apply it. David can also provide an already authorized interactive browser with the required access listed below. A reachable browser still needs the normal security challenge and actual submit results for both intake proofs. If the live form reports “Registration is not open,” capture the anonymous RPC status and safe error code, the exact served JavaScript version and dependency load status. The published controller uses that message for missing page configuration, a malformed slug or an unsuccessful config RPC. The current SQL readback confirms an open row and a working database config lookup. The blocked browser did not diagnose a visitor-side closure. [Scoped confirmation procedure][r14-4] · [Published form loader][loader]

## 3. Signer behavior in David's reported case

David's November 29 firsthand report describes an adult and covered nine-year-old with Signer Relationship set to Self. The screenshot showed “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” The report contains no screenshot of the separate submit error and no result of the suggested Parent retry. The visible warning exactly matches the currently deployed controller's branch. It focuses Signer Relationship and returns before the registration request. The Round 12 report also records zero Minden attendee registrations in the supplied report window and no matching submit function event in its scoped log read. The visible warning is explained. Focus and retention in David's actual session and the outcome of any Parent retry remain record gaps. The original session record or David's firsthand follow-up can close the historical gap. Running the two synthetic cases below closes the present live proof separately. [Published signer guard][guard] · [Round 12 reproduction and log record][r12-release]

The R13-5 signer regression was replayed locally with the same intake source and synthetic challenge and gateway response. It returned exit `0` and printed the following. [R13-5 signer test][signer-test]

```text
PASS Minden Self plus minor shows actionable signer guidance and focuses the signer field
PASS Minden Self plus minor sends no request and preserves every entered field
PASS Minden correction to Parent sends one household for the pinned waiver with both attendees covered
PASS Minden Parent plus minor renders the confirmation from an accepted synthetic gateway response
98 Phase C DOM checks passed
```

`npm run test:volunteer` returned exit `0` and printed `29 volunteer gateway and email checks passed`, `17 field parity and public form behavior checks passed` and `16 volunteer staff DOM/security checks passed`. Those isolated suites demonstrate the form and provider contract. The production submit handler sends an automated receipt to the submitted volunteer email after persistence, which requires a project-controlled test inbox for the live proof. No such inbox was identified in the supplied records. [Volunteer release source][volunteer-gateway] · [Volunteer suites][tests]

There was no established defect requiring a corrective release. The live browser attempt did not reach either form or generate a submission. The before-state is the current published source and the firsthand warning quoted above. No fix shipped, so there is no after-release result or new deploy ID. The report branch contains documentation only. The deploy IDs and config revisions in section 2 supply the verified starting state for any later corrective release.

## 4. Host-grant attachment for R14-5

Read-only production query on `public.outreach_campaign_assignments` scoped to `d26b8337-d215-42d3-ac3b-c771f7f07db7` returned `total_assignments=0`, `flagged_active=0`, `active_effective=0` and `effective_shapes=[]`. The effective count checks `active`, `effective_at <= now()` and a null or future `expires_at`. There is no assigned role, capability array or expiry to report. The campaign tenant is SowGo (`d8c16880-d116-40d2-b851-522a0e510726`) and its attached host is Living Word Church of Minden (`e34d3d76-fdca-48fb-947a-962f133d9567`). The assignment table accepts campaign-scoped `host_pastor` and `local_coordinator` with explicit capabilities, effective time and optional expiry. R14-5 received these inputs for its David item (e) package. This handoff performed no account, grant or assignment mutation. [Assignment schema][assignment] · [Existing audited assignment tooling][assign-tool] · [Supabase project][supabase]

## 5. One-pass hosted proof

1. In an approved interactive browser, establish HTTPS access to `sowgo.org`, `championlifefwb.com`, `exdocjbmylgxssanymjk.supabase.co`, `cdn.jsdelivr.net`, and `challenges.cloudflare.com`. The R14-4 confirmation covers its four exact approved hosts and retains package-manager access. The intake API, CDN and security challenge need working access for this browser run as well. For the egress checkpoint, open `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` and record a real origin response plus the load status of the config and security challenge. **R14-6 dry run stopped at this checkpoint with HTTP `000` and CONNECT `403`.** Use an authorized read-only Supabase operator session for the later SQL, a unique UTC `RUN_ID` for fixture identity, and an existing project-controlled `VOLUNTEER_TEST_MAILBOX` for step 5. The Parent and Self cases can proceed independently of the volunteer inbox. Keep credentials, challenge tokens and entered contact data out of the evidence.
2. Open `https://sowgo.org/register` in a fresh signed-out context. The carried-forward gateway route lands on `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`. Check the rendered form names “Hosted by Champion Life Church + Living Word Minden,” separates Victory Park as the venue, shows waiver v1 and presents both required acknowledgments, media consent and initials. If a closed message appears, capture the request and served asset evidence described in section 2 and preserve the form. [Published form loader][loader] · [Minden waiver install][terms]
3. Fill one Parent household for Morgan Fixture, age 38, and Alex Fixture, age 9. Use `r14-minden-parent-RUN_ID@example.test`, `+12025550100` for contact, `+12025550101` for emergency, and `100 Synthetic Avenue`, `Minden`, `LA`, `71055` for the address. Mark both attending and explicitly covered. Set the child's relationship to Child and guardian relationship to Parent. Sign `Morgan Fixture` with Signer Relationship `Parent`, check the two acknowledgments and media consent, and enter `MF` as initials. Complete the real `outreach-registration` security check. Submit once. Record the HTTP status and accepted response, screen heading “YOU’RE REGISTERED!”, `R-…` reference and two-attendee count. Reconcile it promptly with query A in step 6. This completes both the attendee and Parent proofs. [Attendee gateway][attendee-gateway]
4. In a separate fresh signed-out context, repeat step 3 with `r14-minden-self-RUN_ID@example.test` and Signer Relationship `Self`. Complete the normal challenge and attempt one submit. Capture the exact Parent or Legal guardian warning, focus on Signer Relationship, preservation of the completed values and browser observation of zero outgoing attendee submit requests. Use query B to verify zero records for that fixture before altering it. A bare error, lost fields or a dead end is a defect. Preserve the form and failing stage so the correction can be verified against the same case. [Published signer guard][guard]
5. In a separate fresh signed-out context open `https://championlifefwb.com/minden-serve`. Confirm the event and use Riley Synthetic-RUN_ID with the existing approved project-controlled `VOLUNTEER_TEST_MAILBOX` in the email field. Select Yes for attendance, No for RV experience and I will be driving myself. Complete the real `minden_volunteer` security check and submit once. Record HTTP status, “Application Received,” the `V-…` reference and confirmation state. Query C must return one `pending` application for the exact campaign and reference. Record whether the controlled inbox actually received the matching receipt. Leave the application at its normal pending state. [Volunteer entry][volunteer] · [Volunteer delivery handler][volunteer-gateway]
6. Use the following read-only queries with the actual references supplied by the live browser. Substitute only the matching synthetic values. Record safe fields and counts. An ambiguous outcome should be reconciled against the same receipt or fixture before any retry. [Round 12 reconciliation pattern][r12]

   ```sql
   -- A. Expect one row, submitted, two active attendees and one matching Parent signature.
   select r.campaign_id, r.reference, r.status,
          (select count(*) from public.outreach_event_attendees a
           where a.campaign_id = r.campaign_id and a.registration_id = r.id
             and a.active) as active_attendees,
          (select count(*) from public.outreach_waiver_signatures w
           where w.campaign_id = r.campaign_id and w.registration_id = r.id
             and w.version_id = '2402b492-ba03-48b2-ac34-ca45e6a9530e'
             and w.signer_relationship = 'parent'
             and jsonb_array_length(w.coverage_snapshot) = 2
             and w.acknowledged and w.authority_acknowledged and w.media_consent
             and length(w.media_initials) > 0) as matching_parent_signatures
   from public.outreach_event_registrations r
   where r.campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7'
     and r.reference = '<R-reference>';

   -- B. Expect zero registrations for the Self fixture.
   select count(*) as self_fixture_registrations
   from public.outreach_event_registrations
   where campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7'
     and email = '<exact Self fixture email>';

   -- C. Expect one pending volunteer application.
   select campaign_id, reference, status
   from public.outreach_volunteer_applications
   where campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7'
     and reference = '<V-reference>';
   ```

7. Record each case's public URL, serve time, deploy ID, exact result and database evidence. For a verified defect requiring a corrective release, record the failing layer and exact corrective contents, prior deploy IDs and config revisions, rollback procedure in the release record, new deploy ID or config revision and the same proof afterward. The November 29 08:52 production order covers `/register`, `/go`, `/minden/`, the intake form and restoration of the Minden campaign's own `registration_open` configuration. Any correction outside those named surfaces belongs on a branch for review. [Existing Minden release record][terms]

## December 19 statement

**Event: Saturday, December 19, 2026.** Friday, December 18 CST is this handoff's chosen pre-event completion target for the open proofs.

| Path | Verdict | Clearing action and owner |
| --- | --- | --- |
| `/register`, `/go`, `/minden/`, volunteer route | **GREEN** | Archived hosted redirects and headings still correspond to current production deploys. [Chromium output][routes] |
| Attendee intake and Parent with a minor | **OPEN** | David or the Cloud Environment owner supplies the approved reachable browser. The Minden engineer completes the security challenge and produces an accepted `R-…` receipt, two attendees and one Parent signature on v1 by December 18 CST. |
| Self with a covered minor | **OPEN live** | David or the Cloud Environment owner supplies the same browser access. The Minden engineer captures the actionable warning, unchanged populated fields, focus and zero requests or Minden records by December 18 CST. |
| Volunteer intake | **OPEN** | David or the Cloud Environment owner supplies the browser. David or the project email operator identifies an existing approved project-controlled inbox by December 18 CST. The Minden engineer completes the separate security challenge and captures the `V-…` receipt and pending record by that date. |
| Host-grant attachment | **GREEN read-only** | Campaign and host attachment verified, with zero effective assignments. David owns Waller account email and role choice under R14-5 item (e). |

[r14-1]: https://github.com/eaglevisiondigital/championlife/blob/17ca649ced9410a06c1eb1410fac85a56c41c82c/docs/acceptance/round-14/r14-1-round13-establishment.md
[r13-5]: https://github.com/eaglevisiondigital/championlife/blob/c53e726243655a4a733f825d8fd9dfa105dc1589/docs/MINDEN-R13-VISITOR-VERIFICATION.md
[r13-commit]: https://github.com/eaglevisiondigital/championlife/commit/c53e726243655a4a733f825d8fd9dfa105dc1589
[r12]: https://github.com/eaglevisiondigital/championlife/blob/ebb521ec294a5f1d1fe8f13d0713027ea5615955/docs/MINDEN-R12-VISITOR-VERIFICATION.md
[r12-release]: https://github.com/eaglevisiondigital/championlife/blob/ebb521ec294a5f1d1fe8f13d0713027ea5615955/docs/R12-5-MINDEN-CLOSEOUT.md
[r14-4]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#davids-preview-confirmation-procedure
[routes]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[cl-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sowgo-deploy]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[supabase]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[rpc]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L220-L235
[entry]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/outreach-register.html
[loader]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-public.js#L1-L4
[guard]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js#L43-L52
[attendee-gateway]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/functions/outreach-registration-submit/gateway.mjs
[volunteer]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/minden-serve.html
[volunteer-gateway]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/functions/outreach-volunteer-submit/gateway.mjs#L49-L56
[signer-test]: https://github.com/eaglevisiondigital/championlife/blob/c53e726243655a4a733f825d8fd9dfa105dc1589/tools/backend-tests/outreach-registration.dom.mjs
[tests]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/package.json
[terms]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md
[runbook]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/OUTREACH-SETUP-RUNBOOK.md#workflow
[assignment]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32-L41
[assign-tool]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/assign.sql
