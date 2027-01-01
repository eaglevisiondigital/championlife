# Champion Life Connection Card finish record

The homepage, Plan Your Visit, Next Steps, DOT, and TAP open `/connection-card.html`. The extensionless `/connection-card` serves the same form, and `/connect-card`, `/connect-card.html`, and `/guest-visit-connection-card` redirect there. The form uses the GiveHub Connection Card fields and Champion Life styling. The existing guest-flow form remains available at `/guest-visit-connection-card.html`. The homepage prayer link opens `/prayer.html#prayer-request`.

## Visit behavior

| Visit selected | Intake behavior | After saving |
| --- | --- | --- |
| 1st time guest | First and Last Name are required. The transaction creates or matches a canonical person, applies selected interest tags, and records the first visit. It queues one guest-team notification for the person's first intake registration. | Shows the Champion Life thank-you. The Dream Track invitation belongs to the first-visit follow-up flow. |
| 2nd time guest | All profile fields are optional. The transaction matches the existing person, saves nonblank new details, and records the second visit. | Opens `/dream-track-access.html`. |
| 3rd time guest | The same return-guest process records the third visit. | Opens `/dream-track-access.html`. |

Returning guests with a valid browser credential get editable profile details prefilled. The credential is a same-origin HttpOnly cookie issued when a first visit creates a person. The database stores its hash. Guests without the credential must match a unique prior record by name and an existing email or phone. That match allows a return visit, supplemental details, and previously blank contact information. Replacing saved names or contact information requires the browser credential. An unmatched return ends with an inline message. Staff can assist guests who can no longer match their saved details.

Each submission has a request ID. Retrying the same submission returns the original result without creating another record. The profile retains the highest reported visit stage. Each return record preserves both the requested visit and the resulting classification.

## Records for the guest flow

| Record | What the intake writes |
| --- | --- |
| `public.organization_people` and `private.people` | Canonical Champion Life person and its existing underlying People identity. The canonical person links to the guest records by `person_id`. |
| `public.person_organization_relationships` | Active `guest` relationship for the canonical person. |
| `public.organization_tags` and `public.organization_person_tags` | Connection Card interest definitions and selected assignments. A return with no selections preserves prior assignments. |
| `private.guest_intake_profiles` | One row per organization and person with the current `visit_number`, address, gender, local-area answer, and optional return credential hash. |
| `private.guest_registrations` | One row per accepted request with `person_id`, `requested_visit`, `visit_number`, `classification`, `visit_classification`, selected interests, submitted details, and timestamp. |
| `private.guest_prayer_requests` and `private.guest_prayer_routes` | One request linked by `registration_id` when the prayer interest is checked or the notes contain a recognized prayer request. Three `assigned` routing rows identify `tania_deer`, `pastor_danielle`, and `pastor_roddy`. Prayer request text stays in the private request record. |
| `private.guest_team_notifications` | One `pending` `guest_team` notification linked by `registration_id` for the first visit. The guest follow-up workflow can consume this queue. |
| `public.organization_admin_events` and `public.organization_tag_events` | Canonical audit events identify `guest_intake` as the source for person, relationship, and tag changes made by the card. |

The service sends the entire card to `public.record_guest_card_family` when there are family answers or class attendance, or to `public.record_guest_intake` for the original card. Both use the same transaction. A database without the new procedure rejects family submissions, preventing silent loss of the added answers. `public.guest_intake_prefill` returns the editable profile to a verified browser. Both functions require the Supabase service role. Prayer and guest-team routing are recorded as in-platform assignments and notifications.

## Optional family and class answers

Visits 2 and 3 show **Spouse's Name**. Each visit allows up to 20 children with a first name and a whole age in years, including zero. Blank rows are ignored. When the card creates a person or verifies a returning guest through the browser credential, it can create or extend that person's active household. Existing people without that credential need the guest team's help to add relatives. Ambiguous links and conflicting names or ages roll back the whole card. Retrying the same answers never duplicates a household.

Both adults have active `public.household_members` rows and an explicit `private.member_intake_spouses` link. Children have a child membership and `private.member_intake_person_details.age`. People requires surnames, so children inherit the submitter’s surname. The card creates no accounts or management permissions for relatives. Household audit rows in `private.guest_card_household_events` identify the registration that made each change.

Each registration has its own `attended_class_today` boolean. The existing Guest Team dashboard shows the most recent checked class date in Central time. Later unchecked visits do not move that date. Family and class answers stay out of public responses and prefill.

## Verification

- `node tools/backend-tests/guest-intake.test.mjs` exercises the repo's migrations and the People, guest, prayer and notification records in isolated PostgreSQL.
- `node --test tools/backend-tests/guest-intake-http.test.mjs` exercises the public submission contract, browser credential and same-origin checks.

The local Chromium walkthrough used the built site, intake handler, and service-role SQL in a disposable database. All three browser submissions returned HTTP 200. The first showed the thank-you, saved eight interest tags, assigned the selected prayer request to all three recipients, and recorded one pending guest-team notification. The second prefilled, saved a changed phone and city on the original person, and opened Dream Track. The third prefilled the updated details, advanced that same person to visit 3, routed a request entered in the notes, and opened Dream Track.

| Local visit | Request ID | Registration ID | Browser result |
| --- | --- | --- | --- |
| 1 | `8b8b1310-e601-42ca-8685-ed491752ceda` | `8d58ebde-b8d4-4a2a-9422-f2ffc88834d4` | HTTP 200, thank-you shown |
| 2 | `c1648279-afa0-41bb-9438-999f7cf04165` | `0147ff1f-fe23-4df5-b4a7-ff898d214bc9` | HTTP 200, Dream Track opened |
| 3 | `2d955149-33b5-455e-9b90-9dc65515ca62` | `53bbea79-5495-4c21-9ea0-4087fb6b080a` | HTTP 200, Dream Track opened |

Database readback found one synthetic person (`c076b683-e8d8-481c-91e4-697d0552ed42`) at visit 3, with all three registrations and all eight tags. Prayer requests `d8a7c64e-acdb-45f5-b160-cbc41fd28255` and `2007b7a4-46ef-4c59-8bce-650441e94313` each had the three `assigned` recipient rows. Guest-team notification `a9874581-992c-4061-b0bf-8d9244243a9e` was `pending` and linked to the first registration.

## Family proof on draft PR 247

The [Connection Card preview](https://deploy-preview-247--championlifechurch.netlify.app/connection-card) has its own disposable PostgreSQL test database. Only this branch, URL and review number activate the fixture. Its server runs the shared intake handler and repository SQL in PGlite. Compressed database snapshots stay in a private deploy-scoped Netlify store. They do not go in the static publish directory. No mail, login provisioning, or external database is connected to this fixture.

1. In a fresh browser, submit a first visit with first name `Rowan`, last name `TEST Preview` and email `guest-preview+rowan-test-123456789abc@example.invalid`. Leave the other fields blank.
2. Reopen the card in the same browser and choose a second visit. Wait for prefill. Enter `Avery Preview`, add `Blair` aged 8 and `Kai` aged 0, and check **I attended a class today**. Submit to continue to Dream Track.
3. For the original required fields only, use another fresh context and enter `Casey` and `TEST Original`. Check for the thank-you.

The PR workflow runs this check in Chromium at 390 pixels and saves the phone captures and `proof.json`. Each separate readback requires both the submitted request ID and the same HttpOnly return credential. It reloads PostgreSQL, joins the household records, and calls the existing staff dashboard under a test staff role. The names and ages expected by the test are asserted in the runner. The preview accepts only the two named synthetic submitters. Never enter real family data.

## Other hosted proofs

The Netlify Deploy Preview accepts synthetic Connection Cards when its function has an exact `GUEST_INTAKE_PREVIEW_ORIGIN`, `GUEST_INTAKE_PREVIEW_SUPABASE_URL`, and `GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY`. Bind these to the preview's origin and a dedicated no-data Supabase branch with the intake migration applied. When all three are absent, PRs #201 and #214 can use the Deploy Preview-scoped `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on their exact preview origins and Supabase project `lyyunfsiiihivmelnvlt`. The function refuses the production and shared acceptance projects. Use an address such as `guest-preview+walkthrough@example.invalid` for the first visit, then use the same browser for visits 2 and 3. The PR #201 origin and database also accept the single proof address `proof.guest201@example.com`. Check the records above on that isolated branch using the submitted request IDs.

Run the hosted submission from the exact PR Deploy Preview URL after confirming that Netlify built the commit under review. The local walkthrough uses its own isolated data.
