# Champion Life Connection Card finish record

Candidate base `ccd00d2`. The homepage and Plan Your Visit both open `/connection-card.html`. The form uses the GiveHub Connection Card fields and Champion Life styling. The homepage prayer link opens `/prayer.html#prayer-request`. Next Steps, DOT, and TAP continue to use the existing guest-flow Connection Card at `/guest-visit-connection-card.html`.

## Visit behavior

| Visit selected | Intake behavior | After saving |
| --- | --- | --- |
| 1st time guest | First and Last Name are required. The transaction creates or matches a canonical person, applies selected interest tags, and records the first visit. It queues one guest-team notification for the person's first intake registration. | Shows the Champion Life thank-you. The Dream Track invitation belongs to the first-visit follow-up flow. |
| 2nd time guest | All profile fields are optional. The transaction matches the existing person, saves nonblank new details, and records the second visit. | Opens `/dream-track-access.html`. |
| 3rd time guest | The same return-guest process records the third visit. | Opens `/dream-track-access.html`. |

Returning guests with a valid browser credential get editable profile details prefilled. The credential is a same-origin HttpOnly cookie issued when a first visit creates a person. The database stores its hash. Guests without the credential must match a unique prior record by name and an existing email or phone. That match allows a return visit and supplemental details. Changing canonical contact information requires the browser credential. An unmatched return ends with an inline message. Staff can assist guests who can no longer match their saved details.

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

## Verification

- `node tools/backend-tests/guest-intake.test.mjs` exercises the repo's migrations and the People, guest, prayer and notification records in isolated PostgreSQL.
- `node --test tools/backend-tests/guest-intake-http.test.mjs` exercises the public submission contract, browser credential and same-origin checks.

Hosted walkthrough evidence belongs in the Draft PR so it can identify the tested deploy and its isolated database.
