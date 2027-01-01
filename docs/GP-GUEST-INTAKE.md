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

The server calls `public.record_guest_intake` for the entire write. `public.guest_intake_prefill` returns the editable profile to a verified browser. Both functions require the Supabase service role. Prayer and guest-team routing are recorded as in-platform assignments and notifications.

## Editing contacts

Open **People & Follow-Up** and choose a person, or open **Contact details & workflow** on a Guest Team card. Both use the same organization and person ID. Staff can edit within their People read and update scope. Guest Team access also allows contact edits for recorded visitors. An active, verified organization administrator (including the owner with organization-wide `staff.manage`) keeps access without a Guest Team tag. The tag still controls notification membership.

Ordinary tags require tag management. Access tags stay in their own administration tools. Staff notes require notes permission. Administrators can edit both. Contact addresses belong to one person and do not change the household address. Birthday uses the existing member details record. A changed record must be reloaded before another edit or a manual send.

Signed-in people can choose **Edit my contact information** from their profile, My Discipleship or the Partner Platform. The server uses a verified account link or direct account ownership. It never looks up ownership by the editable email address. The sign-in email, staff notes and tags stay separate.

## Guest follow-up from a contact

On a first visit, the system creates a follow-up task for the guest team. It assigns the task to an eligible Connect leader or guest-team member when one is available. The registration notice still goes to the guest team. If the guest has a valid email address, the same transaction queues a welcome email with a Dream Track invitation.

A signed-in contact edit checks the first visit again when the email or phone changes. The check creates any missing task and queues a missing welcome email. If staff already received the registration notice, the team gets a separate reminder when the guest becomes reachable. A pending registration notice covers the same contact.

- **Resend the guest email** queues another welcome email for the current address. It combines requests while an email is in progress.
- **Send the follow-up text** needs a valid phone number and the guest's permission to text that number. Changing the number clears permission. The Connection Card does not collect text permission.
- **Restart the workflow** checks for a missing welcome email, creates a new task if the last one closed, and requests a staff reminder. It keeps an open task and skips a welcome email the provider already accepted.

Message history distinguishes queue time from provider acceptance. An accepted status does not confirm inbox delivery. If a provider response was lost, check the provider before choosing Resend. A change to a destination withdraws pending messages for the old address or number. If a worker is already sending one, let it finish and save again.

### Preview verification

Use an isolated database, synthetic contacts and a test mailbox. Deploy the matching `guest-flow-delivery` worker before the contact migrations so it can render first-visit email. Verify the configured scheduler, provider and site origin on that preview. The migration links earlier Connection Cards without sending to the existing contacts.

Run `npm run test:guest-flow --prefix tools/backend-tests` for disposable database checks. These tests use a local provider fixture. They cannot verify a real inbox.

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

## Hosted proof

The Netlify Deploy Preview accepts synthetic Connection Cards when its function has an exact `GUEST_INTAKE_PREVIEW_ORIGIN`, `GUEST_INTAKE_PREVIEW_SUPABASE_URL`, and `GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY`. Bind these to the preview's origin and a dedicated no-data Supabase branch with the intake migration applied. When all three are absent, PRs #201 and #214 can use the Deploy Preview-scoped `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on their exact preview origins and Supabase project `lyyunfsiiihivmelnvlt`. The function refuses the production and shared acceptance projects. Use an address such as `guest-preview+walkthrough@example.invalid` for the first visit, then use the same browser for visits 2 and 3. The PR #201 origin and database also accept the single proof address `proof.guest201@example.com`. Check the records above on that isolated branch using the submitted request IDs.

Run the hosted submission from the exact PR Deploy Preview URL after confirming that Netlify built the commit under review. The local walkthrough uses its own isolated data.
