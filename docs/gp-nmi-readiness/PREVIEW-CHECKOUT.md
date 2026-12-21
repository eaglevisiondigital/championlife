# PR #237 · TEST checkout

Keep the window closed. A Netlify Deploy Preview updates the browser only. The existing hosted backend cannot serve this checkout. The browser refuses an old form response, an unready order, a different merchant or a missing TEST indicator. No production code, keys, migrations, scheduled jobs or hosted settings are installed by this build.

## What changed

- The preview builds `/give.html`, `/outreach-partner.html`, `/outreach-giving.html` and `/outreach-give/`. Each link carries the reviewed fund and frequency. Only the dedicated build substitutes the new donor script.
- One order has one presentment currency, USD or CAD. The default remains USD. The TEST resolver checks the existing route, processor and proof before freezing the selected currency. No exchange calculation is involved.
- Monthly gifts use one designation. `monthly_allowed` enables the platform schedule. Legacy `recurring_allowed` stays false because a provider subscription cannot select the required processor. The initial transaction requires storage consent. Settlement and vault evidence activate the schedule. The next date uses the original UTC day, clamped to the last day of shorter months. Cancellation revokes the platform mandate. The supervised `monthly_due` action requires staff with `payments.recurring.manage`, an open TEST window and a due date of today UTC. There is no timer, automatic retry or catch-up charge.
- A one-time gift can cover up to six distinct funds. `session_id` is the shared platform order ID. Each designation has its own leg, sale and unique provider order reference for Query. The SDK verifies merchant metadata before card entry. One mounted widget produces one completed payment token for the order. The first sale consumes it. With explicit consent, subsequent sales use the returned NMI vault reference and initial transaction ID only within the order. No reusable one-time binding is saved by the platform. Gateway-side vault retention is subject to the merchant's settings.
- A failed or uncertain leg stops dispatch. Review the existing order after interruption. Do not submit the gift again. Signed sale events and staff recovery must match the original dispatch ID. Confirm final settlement independently for every leg.

## Held backend review

Only the dedicated acceptance project `rypmibgtfdynbxcrdtvc` and TEST merchant `1376550` are in scope. Before any hosted work, compare the reviewed commit with the held project, confirm the original fixture remains unused and check the owner bindings. Preserve the two staged public proofs. No part of the following review opens the window.

1. The offline SQL dependency order in [tools/gp-nmi-readiness](../../tools/gp-nmi-readiness) after the existing shared TEST layout is `test-currencies.sql`, `monthly.sql`, then `orders.sql`, all in one transaction. Stop on source, layout, role or hold drift. The original install and synthetic test fixtures must never be replayed on the hosted project.
2. Review both outputs of `node tools/gp-nmi-readiness/edge-package.mjs` together with that SQL. Recheck both functions against those files after a separately authorized acceptance deployment. A successful static build alone cannot prove that the service can process these requests.
3. Verify Customer Vault and merchant-initiated payment support through the Eagle Vision partner account. Sharing a public key does not establish vault portability. The private `gp_test_vault_permissions` table starts empty. Only a documented partner confirmation for TEST 1376550 across processors 8548094 and 8548095 permits recording a nonsecret evidence reference there. Without that confirmation the mixed order stops before card fields. Dispatch also rechecks authorization.
4. Complete Step Zero, including the SDK hostnames and the TEST webhook registration, before any card entry. Freeze the [independent USD/CAD checkout matrix](RECONCILIATION.md#freeze-an-independent-run-matrix) before a supervised run. After closure verify [window status](OWNER-STAGING.md#verify-staging-or-closure) and reconcile the complete gateway and platform exports for both currencies, including refunds and voids.

## Offline verification

Use the locked backend test dependencies, Node 22 and Chromium. The following suites use disposable databases or local browser fixtures with simulated transports. No external service is needed.

```sh
for spec in tools/gp-nmi-readiness/*.test.mjs; do node "$spec" || exit 1; done
```

`donor.test.mjs` covers consent and one completed card token. `preview.test.mjs` checks the build and all eight partner links. `orders.test.mjs` exercises both assembled functions and a real local SQL lifecycle, including a mismatched signed-event lookup. `test-currencies.test.mjs` verifies twelve routed legs. `monthly.test.mjs` exercises the UTC calendar, cancellation and an authorized due payment with a simulated clock.
