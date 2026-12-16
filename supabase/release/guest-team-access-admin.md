# Guest Team Access administration

**Draft #239. DT owns grading and release.** The forward candidate changes the roster read and narrows access to the existing assignments. It contains no staff provisioning, assignment, invitation or email action.

## Review

- Requires the roster from `20261213183406_guest_card_delivery.sql`. The release script checks its function body and RLS before making changes. Review any drift. Leave the automatic migration queue unchanged.
- In a disposable database run `node tools/backend-tests/guest-team-access-admin.test.mjs`. Run `node --test tools/backend-tests/guest-team-access.dom.mjs` for the user flow. The tests use synthetic accounts only.
- In an approved release window, install `guest-team-access-admin-forward-candidate.sql` before the site. Keep the current records and audit history. No staff permission, access tag or guest record needs to change during rollout.
- Verify a current Champion Life owner or staff administrator has organization-wide `staff.manage`, `people.read`, `tags.read`, `tags.manage` and `portal.manage`. The guest tag itself is unnecessary. Other tenants, department-scoped administrators and tag managers lacking staff administration have no editor.

## Staff workflow

1. On People & Follow-Up choose Champion Life and **Manage Guest Team Access**. A reviewed person's detail also shows assignment state. An untagged administrator who goes directly to the Guest Team page gets the management link without guest content.
2. On the reviewed roster choose the relevant individual. Confirm removal when prompted. The screen refreshes the authorized roster before the change and verifies the result afterward. The initial assignment creates one link. Removal deactivates that link and reactivation uses its existing ID.
3. If the screen reports a stale roster or an uncertain save, reload and compare the assignment and its audit event before any further action. Never use the broader account-provisioning procedure to change a single tag.

The server still enforces the existing dashboard access check. If the UI has to be rolled back, retain the restrictive assignment policies and the audited links. A schema rollback would reopen broader access and needs separate review.
