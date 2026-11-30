# R16-4 Minden visitor close-out

Minden Family Fun Day is Saturday, December 19, 2026, at Victory Park in Minden, Louisiana. Living Word Minden is the local host. The four public routes retain their hosted evidence on the same production deploys, and production readback confirms open attendee and volunteer intake. An anonymous Parent submission, the live Self warning check and a volunteer submission remain open at the managed network boundary.

## Prior record

GitHub returned `86553fa70f1898654269765894257a6b5abe8c0e` for `codex/r15-4-minden-closeout`, differing from the supplied `4c2f36c` prefix. Its committed verdict reads: “The archived public routes stand on the current production deploys. A fresh production read confirms both intake settings, waiver v1, and the host attachment. The present task's browser path stops at the managed network boundary, leaving the anonymous Parent, Self, and volunteer live proofs open.” R14-6 resolves to `1cdb796a43e2bb62c21e5cde995780680a666c9d`. It reports no established cause for the older generic closed-registration message and no corrective release. The Round 15 finish-level `3/3` tally lacks a run ID or check inventory in the Minden report. The GitHub workflow-run and combined-status queries on the current R15-4 branch head returned empty lists. The Round 15 task record owner can recover the missing run and item names. The recorded hosted route job is independently retrievable and has its own evidence below. [R15-4 record][r15] · [R14-6 record][r14]

The committed Round 15 report quotes the historical isolated signer checks. They replayed the form with a synthetic challenge and gateway response.

```text
PASS Minden Self plus minor shows actionable signer guidance and focuses the signer field
PASS Minden Self plus minor sends no request and preserves every entered field
PASS Minden correction to Parent sends one household for the pinned waiver with both attendees covered
PASS Minden Parent plus minor renders the confirmation from an accepted synthetic gateway response
98 Phase C DOM checks passed
```

The reported Self warning reads “For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.” The published form uses this warning when a covered minor has an ineligible signer relationship. The original submit-error capture and any result of the Parent retry are named record gaps in the original visitor session. David or the original session record owns recovery. Current production reports an open campaign. The visitor-side generic “Registration is not open” message can also follow a bootstrap or config request failure, so a future occurrence needs the rendered page, config response status and safe code, served asset versions, and dependency load status. [Prior evidence][r15] · [Published form loader][loader] · [Published signer guard][guard]

## Hosted route evidence and production state

GitHub Actions job `141611227629`, run `46286404138`, returned `success` for `Run node tools/backend-tests/sowgo-public-routes.browser.mjs`. Its archived Chromium log records the following origin responses. Netlify reads in this task confirmed the two associated production deploys still `current` and `ready`. [Archived Chromium log][chromium] · [Champion Life production][cl] · [SowGo production][sg]

| Start URL | Observed status chain | Observed destination and heading |
| --- | --- | --- |
| `https://sowgo.org/register` | `302`, `200` | `https://championlifefwb.com/outreach-register.html?campaign=minden-2026` · `Event Registration` |
| `https://sowgo.org/go` | `302`, `Location: /minden/`, `200` | `https://sowgo.org/minden/` · `Family Fun Day` |
| `https://sowgo.org/minden/` | `200` | `https://sowgo.org/minden/` · `Family Fun Day` |
| `https://championlifefwb.com/minden-serve` | `200` | `https://championlifefwb.com/minden-serve` · `Minden Volunteer Application` |

| Site | Current production deploy | Immutable published source |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` |
| SowGo | `6b0c4e1365298161d49aa47d` | `e778cf0a999be530a1648a45c8cb8217e719fdb7` |

GitHub confirmed Champion Life main `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` and SowGo main `e778cf0a999be530a1648a45c8cb8217e719fdb7`. Comparing the attendee and volunteer HTML, three form controllers, and two submit gateways between published Champion Life source and Champion Life main returned `git diff --exit-code = 0`. The published attendee controller separates the host label “Hosted by Champion Life Church + Living Word Minden” from the venue. The published SowGo source retains the forced evergreen aliases. [Published redirects][redirects] · [Published form loader][loader]

Production Supabase was `ACTIVE_HEALTHY`. A read at November 30, 2026, 1:26:44 p.m. CST returned the following campaign state. The public config RPC independently returned waiver v1 `2402b492-ba03-48b2-ac34-ca45e6a9530e`, `waiver_required=true`, `media_required=true`, `media_initials_required=true`, and event name `FAMILY FUN DAY`. The waiver's installation record documents equality of Huntsville liability and media language after the approved substitutions. [Champion Life Platform project][supabase] · [Waiver installation][waiver]

```text
campaign=d26b8337-d215-42d3-ac3b-c771f7f07db7 slug=minden-2026
status=registration_open effectively_open=true campaign_revision=4
attendee_enabled=true attendee_revision=3 opens_at=null closes_at=null
volunteer_enabled=true volunteer_revision=4 event_date=2026-12-19
venue=Victory Park anon_config_execute=true
```

The campaign belongs to SowGo and attaches to Living Word Church of Minden. The read-only campaign assignment check returned `total_assignments=0`, `flagged_active=0`, `active_effective_assignments=0`, `assignment_shapes=[]`. The effective filter was `active`, `effective_at <= now()` and a null or future `expires_at`. R16-5 received the verified `campaign_id` and empty role inventory. David and his family supply the Waller account email, and David chooses `host_pastor` or `local_coordinator`. Both are required before host account creation. [Assignment schema][assignments]

## Current verification boundary

The committed records trace the Round 11 approval and enforced proxy rejection, the Round 13 response “The confirmation did not complete. No settings changed,” and the Round 14 `INVALID_ARGUMENT` response “Could not verify the selected instance. No settings changed.” The supplied Round 15 finish record adds the 12:35 p.m. CST approval of the four exact hosts while preserving `package_managers`, followed by a scoped request and continuing `CONNECT 403`. The Round 15 Minden branch independently documents its own failed direct GET and the still-enforced empty custom-host list. [Round 14 environment record][network] · [Round 15 Minden boundary][r15]

Current Cloud Environment readback reported `observations_current: true`, `spec_revision: "1"`, `observed_spec_revision: "1"`, `mode: restricted`, `state: enforced`, `allowed_hosts: []` and `presets: ["package_managers"]`. The current shell ran visitor starts across both requested public hosts and both prior immutable preview hosts. The output was `curl: (56) CONNECT tunnel failed, response 403`, with origin `code=000`, for `https://sowgo.org/register`, `/go`, `/minden/`, `https://championlifefwb.com/minden-serve`, both prior immutable Netlify preview hosts, and `https://exdocjbmylgxssanymjk.supabase.co/`. The connected SQL service returned the production readbacks above. The archived CI job accessed public pages and asserted their rendering. Job step 6 did GET-only route checks. A hosted write with a genuine browser security challenge requires a fresh authorized interactive session.

**Diagnosed and owned.** Managed egress rejected the tunnel before a site could respond. The Cloud Environment owner can apply and verify exact-host access for `sowgo.org` and `championlifefwb.com`. The actual intake run requires an authorized browser with working access to `exdocjbmylgxssanymjk.supabase.co`, `challenges.cloudflare.com`, and `cdn.jsdelivr.net` as well. `cdn.jsdelivr.net` is already in the package-manager preset. An existing authorized browser with the same coverage is another supported route. The environment denial provides no evidence of a visitor-side defect. The campaign and settings read back open. The evidence branch contains this report as its only change, and no production corrective release was executed.

Current main's isolated checks returned exit `0` with `94 Phase C DOM checks passed`, `29 volunteer gateway and email checks passed`, `17 field parity and public form behavior checks passed`, and `16 volunteer staff DOM/security checks passed`. Production SQL reconciliation preflight with unmatched synthetic sentinels returned zero Parent Minden rows, zero Parent other-campaign rows, zero attendees or signatures, zero Self project rows and zero volunteer rows with null provider state. These are the dry-run results for the two checkpoints. [Main attendee check][dom] · [Main volunteer checks][vol-tests]

## One-pass hosted proof

1. Start a fresh signed-out browser with the exact host coverage above. Open `https://sowgo.org/register`, `https://sowgo.org/go`, and `https://sowgo.org/minden/`. Record each HTTP/final URL and heading, including the attendee form's config RPC and security widget loads. The Round 16 dry run stopped before origin response here. Use a unique UTC `RUN_ID` for each run. The project email operator supplies an existing approved controlled mailbox for step 4 only.
2. At `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`, verify the host, venue, two acknowledgments, media release and initials, and the v1 consent controls. Fill a clearly synthetic adult and child household using `r16-minden-parent-RUN_ID@example.test`, synthetic `555-01xx` numbers, synthetic address details and ages 38 and 9. Set both to attending and covered, the child's relationship to Child and guardian relationship to Parent. Sign using the synthetic adult name and Parent relationship, complete the acknowledgments and media initials, and pass the genuine `outreach-registration` security check. Submit once and capture the status, `accepted=true`, `attendee_count=2`, confirmation heading and the `R-…` reference. Query A in the prior proof joins on the exact reference or fixture and must show one Minden-only `public`/`submitted` row, two active attending entries, one acknowledged v1 Parent signature covering both, and zero other-campaign rows. [Readback query A][r15-sql]
3. Use a separate signed-out context and `r16-minden-self-RUN_ID@example.test` with the same synthetic household and `Self`. From the filled form, attempt one Submit through the normal interface. Capture the timely Parent or Legal guardian warning, focus on Signer Relationship, preserved fields and zero attendee submit requests. Query B must show zero project rows for the exact synthetic fixture. Record a bare error or lost form state as a defect against the served build and preserve the populated form for a before-and-after proof. [Readback query B][r15-sql]
4. In a separate signed-out context, open `https://championlifefwb.com/minden-serve`. Use a plainly synthetic name with `RUN_ID` and the established project-controlled mailbox. The production handler persists the application and attempts an email to the supplied address. Complete the genuine `minden_volunteer` security check and submit once. Capture HTTP status, `accepted=true`, “Application Received,” and the `V-…` reference. Query C must show one exact Minden-only `pending` application, zero other-campaign rows and the confirmation state. Use the controlled inbox to verify delivery. [Readback query C][r15-sql] · [Published volunteer handler][mail]
5. Reconcile any ambiguous result against the same fixture or receipt before a retry. Record public URL, observed time, active deploy ID, observed response and aggregate production readback. Retain synthetic references only. If the run establishes a defect, capture the prior deploy IDs, exact served files and Minden settings revisions first, then use the existing authorized Minden correction scope and record its release ID, rollback state and same-case recheck. The prior runbook and the current readbacks provide the baseline. [Prior proof and release procedure][r15-sql]

## December 19 verdict

The pre-event target from the prior Minden handoff is Friday, December 18, 2026, CST.

| Path | Verdict | Evidence or closing action |
| --- | --- | --- |
| `/register`, `/go`, `/minden/`, volunteer form route | **GREEN** | Archived Chromium step 6 and both current Netlify deploys. |
| Campaign configuration, enabled settings, published waiver | **GREEN** | Production settings and public config RPC readback. |
| Anonymous attendee and Parent with a covered minor | **OPEN** | Cloud Environment owner or David's existing authorized browser clears egress. The Minden engineer records one accepted household and Minden-only production readback by December 18. |
| Self with a covered minor | **OPEN live** | Same browser owner clears egress. The Minden engineer records warning, focus, field retention and zero submit requests and records by December 18. David or the original session owner can supply the historical screenshot and Parent retry outcome. |
| Anonymous volunteer | **OPEN** | The browser owner clears egress. The project email operator supplies an approved controlled mailbox. The Minden engineer completes the genuine submission, pending-row and delivery checks by December 18. |
| Host grant attachment | **GREEN read-only** | Production query returned zero active/effective assignments for the specified campaign. |
| Host email and role | **DAVID-STEP-ONLY** | David and his family supply the Waller account email. David chooses `host_pastor` or `local_coordinator`, by December 18 if needed for the event. |

[r15]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md
[r15-sql]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md#5-one-pass-hosted-proof
[r14]: https://github.com/eaglevisiondigital/championlife/blob/1cdb796a43e2bb62c21e5cde995780680a666c9d/docs/acceptance/round-14/r14-6-minden-closeout.md
[network]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md
[chromium]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[cl]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[supabase]: https://supabase.com/dashboard/project/exdocjbmylgxssanymjk
[waiver]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/MINDEN-CITY-20261129.md#round-2
[redirects]: https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/public/_redirects
[loader]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-public.js#L2
[guard]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js#L43
[assignments]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/migrations/20261016201932_huntsville_registration_foundation.sql#L32
[mail]: https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/supabase/functions/outreach-volunteer-submit/gateway.mjs#L49
[dom]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/outreach-registration.dom.mjs
[vol-tests]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/package.json
