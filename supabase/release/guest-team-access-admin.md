# Guest Team Access administration

**Draft #239. DT controls installation, merge and publication.** The December 18, 2026 production check was read-only. Nothing was installed during regeneration.

## What changed since December 13

The two hashes in the initial comparison belong to different functions. The public roster still delegates to the private roster exactly as it did in `20261213183406_guest_card_delivery.sql`. The old candidate checked the December 13 **private** body (`7b5110439bf15aa83619829d13f35ebb`) and would abort against production.

Production added two checks to the private roster. The caller must have organization-wide `staff.manage` and an existing account that is neither deleted nor currently banned. The People, tag and portal requirements, three reviewed identities, eligibility checks, output columns and ordering are unchanged.

| Production function | Guard value for `md5(prosrc)` |
| --- | --- |
| `public.guest_team_access_roster()` | `3a64d848f6c5d555453c785560a116e7` |
| `private.guest_team_access_roster()` | `222df01c866216701bdad25cf3c9b799` |
| `private.guest_team_assignment_allowed(uuid,uuid,uuid)` | `aece7dfef90c65a8b8db5b2aa4717d8b` |

The live private bodies already match the old candidate. Row-level security is enabled on `public.organization_person_tags`, and its restrictive INSERT and UPDATE policies already require a roster match for the designated Guest Team Access tag. The candidate checks both policy definitions and keeps all three functions intact. It will stop on a database that has only the December 13 migrations.

The only addition is `public.guest_team_assignment_allowed(uuid,uuid,uuid)`, a `SECURITY INVOKER` wrapper for authenticated callers. It delegates to the private helper. For ordinary tags, `true` means this extra restriction does not apply. Existing permissions and row-level security still govern each write.

## Review

- If any guard fails, stop and compare a fresh read-only capture before proceeding. Leave the automatic migration queue unchanged.
- Run `node tools/backend-tests/guest-team-access-admin.test.mjs` in disposable PGlite. The test loads the captured definitions from `tools/backend-tests/fixtures/guest-team-access-production.sql` after the migrations and before the candidate. It verifies all three hashes, simulates drift, and compares the original functions, grants and policies before and after installation. This fixture is for local testing only.
- Run `npm run test:guest-flow --prefix tools/backend-tests` for the full Guest Flow suite, including the admin test and the user interface checks. The tests use synthetic accounts only.
- In an approved release window, install `guest-team-access-admin-forward-candidate.sql` before the site. Keep the current records and audit history. No staff permission, access tag or guest record needs to change during rollout.
- Verify a current Champion Life owner or staff administrator has organization-wide `staff.manage`, `people.read`, `tags.read`, `tags.manage` and `portal.manage`. The guest tag itself is unnecessary. Other tenants, department-scoped administrators and tag managers lacking staff administration have no editor.

## Staff workflow

1. On People & Follow-Up choose Champion Life and **Manage Guest Team Access**. A reviewed person's detail also shows assignment state. An untagged administrator who goes directly to the Guest Team page gets the management link without guest content.
2. On the reviewed roster choose the relevant individual. Confirm removal when prompted. The screen refreshes the authorized roster before the change and verifies the result afterward. The initial assignment creates one link. Removal deactivates that link and reactivation uses its existing ID.
3. If the screen reports a stale roster or an uncertain save, reload and compare the assignment and its audit event before any further action. Never use the broader account-provisioning procedure to change a single tag.

The server still enforces the existing dashboard access check. If the UI has to be rolled back, retain the roster checks, restrictive assignment policies and audited links. Removing those protections would reopen broader access.
