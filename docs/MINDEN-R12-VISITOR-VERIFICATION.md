# Minden Round 12 visitor verification

## Prior record and current evidence

The Round 11 task transcript `6b0cd995` was unavailable in the connected workspace. The Codex task surface returned HTTP 403, `Domain forbidden`. GitHub readback placed both [Round 11's Minden branch](https://github.com/eaglevisiondigital/championlife/tree/r11-4-minden-registration) and [Round 10's Minden branch](https://github.com/eaglevisiondigital/championlife/tree/codex/r10-4-minden) at `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The workspace did not recover the R11-4 predecessor diagnosis, corrective release record, per-proof output, runbook confirmation, or host-grant close. The [Round 11 PR #179 record](https://github.com/eaglevisiondigital/championlife/pull/179) corroborates the reporting position with “The Minden handoff confirmed live routes and left attendee and volunteer submission acceptance open. Minden dashboard reconciliation requires those accepted records plus an authorized Minden-only session.”

The Round 11 approval at 8:21 p.m. CST was recorded as “Allow this running task to verify the two exact Netlify deploy previews referenced by PRs #179 and #180 and the public SowGo Minden routes. All three destinations currently return proxy CONNECT 403. Existing package-manager grants stay in place. Public internet access. Restricted to 6b0c8eaae33973bf3155440--championlifechurch.netlify.app, 6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app, sowgo.org, package manager domains.” DT accepted and six agents resumed. The Round 11 close stated “Cloud Environment access request did NOT change enforced network policy; hosted checkout NOT established (proxy CONNECT 403).”

The Round 12 session retried `sowgo.org/register`, `sowgo.org/go`, `sowgo.org/minden/`, and the exact Champion Life attendee and volunteer URLs. Each ended before page load with `curl: (56) CONNECT tunnel failed, response 403`, envoy `HTTP/1.1 403 Forbidden`, and `http=000`.

[GitHub-hosted Chromium job 141611227629, step 6](https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1) reached the actual public routes on November 29 at 9:25 p.m. CST. Its navigation output closes the route checks.

| Starting URL | Navigation | Rendered heading |
| --- | --- | --- |
| `https://sowgo.org/register` | 302 to `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`, then 200 | “Event Registration” |
| `https://sowgo.org/go` | 302 to `https://sowgo.org/minden/`, then 200 | “Family Fun Day” |
| `https://sowgo.org/minden/` | 200 at the same URL | “Family Fun Day” |
| `https://championlifefwb.com/minden-serve` | 200 at the same URL | “Minden Volunteer Application” |

Read-only Supabase production evidence from project `exdocjbmylgxssanymjk` established that campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` is `registration_open` at revision 4. Attendee settings revision 3 is enabled and has empty `opens_at` and `closes_at` fields. The server's effective open predicate returned true. Separate volunteer settings revision 4 is enabled for December 19. A read-only transaction acting as the anonymous database role called `public.outreach_registration_config('minden-2026')` and returned the same slug, `FAMILY FUN DAY`, and waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` version 1. That installed waiver names Living Word and omits Victory Park. Victory Park is the separate event venue.

Current routing, the campaign status, the attendee window, the waiver selection and the public database function therefore have direct evidence. Browser loading of the form and its network resources, the live security challenge, and submission remain the boundaries for diagnosing the historic generic “Registration is not open” or submit error. The form can display that closed message for an RPC access or configuration failure as well. The reported adult-plus-child selection of Self is a separate guard condition, and the firsthand record carries the Parent or Legal guardian warning with no recorded Parent retry. The local regression proves Minden source retains all fields, focuses the signer relationship and sends zero requests for Self plus a covered minor. Changing only the relationship to Parent sends one correctly scoped payload with both attendees and the pinned waiver, and renders “YOU’RE REGISTERED!” with a synthetic receipt. These local cases use browser-local substitutes for the challenge and gateway. The live behavior of both cases remains to be observed. No campaign or frontend correction shipped because the readbacks establish the authorized current configuration and the remaining hosted defect was unconfirmed.

The evergreen routing instruction stands in [SowGo's outreach setup runbook, steps 5–6](https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/docs/OUTREACH-SETUP-RUNBOOK.md#workflow). It requires proof of the next city's family URL before retargeting the permanent printed QR through `/register`.

The live campaign binds the separate host organization Living Word Church of Minden, slug `living-word-church-of-minden`, and has zero assignment rows. [The existing assignment tool](https://github.com/eaglevisiondigital/sowgo/blob/e778cf0a999be530a1648a45c8cb8217e719fdb7/tools/city-lifecycle/assign.sql) binds a verified user to the exact campaign, role, explicit registration capabilities, expiry and reason, with a qualified approver and audit row. The schema permits `host_pastor` and `local_coordinator`. Existing Huntsville assignments illustrate the city-only relationship, and active assignment inventory returned no entries with either proposed exact role key. The R12-9 handoff owns the full account and scope preparation.

**Minden host grant pending** — the account email from David and his family, and David's approved access scope between `host_pastor` and `local_coordinator`.

## One-pass live browser proof

1. Open a human-capable browser session with working HTTPS egress to `sowgo.org`, `championlifefwb.com`, `exdocjbmylgxssanymjk.supabase.co`, `cdn.jsdelivr.net` and `challenges.cloudflare.com`. Use a dedicated, project-owned test inbox for the volunteer confirmation. Assign the run a unique marker and use clearly named synthetic attendees and volunteer. Keep identity values, cookies, tokens and entered form data out of logs and screenshots. Preserve the read-only operator session for the database checks in step 5. The Round 12 dry run reached the egress boundary on the first SowGo navigation in this session. GitHub-hosted Chromium separately completed the navigation observations above.
2. In a fresh signed-out browser context, open `https://sowgo.org/register`. Check the exact redirect and wait for the native form to finish loading. Save the final URL, the visible header “Hosted by Champion Life Church + Living Word Minden,” the required acknowledgments and media initials controls, and the displayed waiver version. Keep the park as the venue. If intake is reported closed, capture the public config request status and safe error code, the version marker for the served JS, and the load status of the script and challenge hosts. Compare those observations with the effective open predicate and anonymous RPC readback above. A diagnosis should name the failing layer before a repair is proposed.
3. Perform the signer cases in separate fresh signed-out contexts with two distinct fixture markers. For each household complete the contact fields, add an attending adult and attending minor age 9, select Child and enter Parent for the child's guardian relationship, select explicit waiver coverage for both, and fill the approved media, emergency, acknowledgment and authority fields. Complete the regular attendee security check with action `outreach-registration`. For Parent, select the Parent signer relationship and submit once. Capture the browser confirmation, its `R-…` reference, the accepted response status and the two-attendee count. This accepted receipt also supplies the attendee proof. For Self, select Self and submit once. Capture the actionable guidance, unchanged fields and whether an attendee submit request was made. The source regression expects the existing “choose Parent or Legal guardian” message and no outbound submit. Use the Self fixture marker for the zero-record query before making any correction to it. A bare error or lost values is a defect. Capture the failing stage and preserve the populated form.
4. In a fresh signed-out browser context open `https://championlifefwb.com/minden-serve`. Confirm the December 19 Minden event and use the separate volunteer application with a unique synthetic marker and the project-owned test inbox. Complete the normal volunteer security check with action `minden_volunteer`. Submit once, then record “Application Received,” the `V-…` reference, and the rendered confirmation status. Keep the application at its ordinary pending status. Do not approve a team, travel or vehicle assignment.
5. Reconcile the browser receipts with read-only queries in the project identified above. In the SQL below, substitute the literal fixture references only after the browser supplies them. Expect one submitted attendee household, two attendee records, one Parent signature on the pinned waiver and one pending volunteer application. For the Self guidance result, expect zero records for its exact synthetic email and the Minden campaign, before any correction. Record only the campaign ID, reference, counts, status, waiver ID and relationship.

   ```sql
   select r.campaign_id, r.reference, r.status,
          (select count(*) from public.outreach_event_attendees a
           where a.campaign_id=r.campaign_id and a.registration_id=r.id) as attendees,
          (select count(*) from public.outreach_waiver_signatures w
           where w.campaign_id=r.campaign_id and w.registration_id=r.id
             and w.version_id='2402b492-ba03-48b2-ac34-ca45e6a9530e'
             and w.signer_relationship='parent') as matching_parent_signatures
   from public.outreach_event_registrations r
   where r.campaign_id='d26b8337-d215-42d3-ac3b-c771f7f07db7'
     and r.reference='<R-reference>';

   select count(*) as self_fixture_registrations
   from public.outreach_event_registrations
   where campaign_id='d26b8337-d215-42d3-ac3b-c771f7f07db7'
     and email='<exact synthetic Self fixture email>';

   select campaign_id, reference, status
   from public.outreach_volunteer_applications
   where campaign_id='d26b8337-d215-42d3-ac3b-c771f7f07db7'
     and reference='<V-reference>';
   ```

6. Record the live browser result and database readback for each case separately. The Parent and volunteer receipts are inputs for the Minden dashboard reconciliation. If a challenge or gateway step fails, record its safe status, whether persistence can be confirmed and the exact next access needed. For a verified corrective release, capture the release contents, prior deployment and configuration, new deploy ID and the same proof after release.
