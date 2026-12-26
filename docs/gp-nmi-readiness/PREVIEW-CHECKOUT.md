# PR #237 · TEST checkout

**December 23, 2026. Keep checkout closed.** DT’s read-back, Step Zero and separate TEST authorization are all required. See the [handoff](HOSTED-PREP.md) and [binding inventory](OWNER-KEY-PASS.md). The hosted preview and the acceptance functions deploy separately. The browser requires current form data, a ready order and the correct TEST merchant. No production publish, credential or job is part of this build.

## What changed

- The preview builds `/give.html`, `/outreach-partner.html`, `/outreach-giving.html` and `/outreach-give/`. Each link carries the reviewed fund and frequency. Only the dedicated build substitutes the new donor script.
- One order has one presentment currency, USD or CAD. The default remains USD. The TEST resolver checks the existing route, processor and proof before freezing the selected currency. No exchange calculation is involved.
- Each line has its own frequency. Select once, weekly, every two weeks or monthly. Multiple lines can have different intervals. A recurring line requires consent, evidence of settlement and an authorized vault binding. Review and cancellation apply to that line. There is no automatic collection in this rehearsal.
- The visible default is General Offering (1211). The nine choices include the eight numbered funds and an unnumbered TEST trip. Each line must carry an explicit selection. All lines share one order and one token. Each designation has a separate sale, processor and Query reference. Multiple sales require explicit consent and verified vault permissions. Stop at the first uncertain response.
- A failed or uncertain leg stops dispatch. Review the existing order after interruption. Do not submit the gift again. Signed sale events and staff recovery must match the original dispatch ID. Confirm final settlement independently for every leg.

## Held backend review

Use acceptance project `rypmibgtfdynbxcrdtvc` and merchant `1376550` for this checkout. The separate 1370202 four-processor read adapter has no payment permission. Never use that key to service 1376550. The protected review remains untouched.

1. Do not replay the original migrations. For the existing nine-link installation, [the December 23 forward patch](../../tools/gp-nmi-readiness/approval-rev8.sql) was installed once under the verified revision 7 hold. Do not reapply it. It moved the fresh-gift predicate from 6 to 8 and preserves all order and grant checks. It cannot open the window or authorize a gift. Check both switches at 7, no fresh approval and the post-install digest in the patch. An unexpected revision requires review. The next supervised opening and closure would be 8 and 9.
2. Review both outputs of `node tools/gp-nmi-readiness/edge-package.mjs` together with that SQL. Recheck both functions against those files after a separately authorized acceptance deployment. A successful static build alone cannot prove that the service can process these requests.
3. Verify Customer Vault and merchant-initiated payment support through the Eagle Vision partner account. Sharing a public key does not establish vault portability. The private `gp_test_vault_permissions` table starts empty. Only a documented partner confirmation for TEST 1376550 across processors 8548094 and 8548095 permits recording a nonsecret evidence reference there. Without that confirmation the mixed order stops before card fields. Dispatch also rechecks authorization.
4. Complete Step Zero, including the SDK hostnames and the TEST webhook registration, before any card entry. Freeze the [independent USD/CAD checkout matrix](RECONCILIATION.md#freeze-an-independent-run-matrix) before a supervised run. After closure verify [window status](OWNER-STAGING.md#verify-staging-or-closure) and reconcile the complete gateway and platform exports for both currencies, including refunds and voids.

## Staff reports

The sign-in page and giving report use a separate TEST staff session. A successful password check alone grants no finance role. Require a signed-in finance user, verified access to the eight mapped funds, a fresh report after a permission change and removal of the temporary account and grants. Keep credentials and private report contents out of CI.

CSV export requests a fresh authorized report. If export permission is missing, keep the file unavailable. If a visible figure changes, review the updated view and request a new export. A saved snapshot cannot authorize a download. Only independently verified ledger movements count in the USD and CAD totals.

The giving preview job checks the two published staff scripts against the same commit used by the offline browser test. A byte match does not establish authenticated dashboard access.

## Offline verification

Use the locked backend test dependencies, Node 22 and Chromium. The following suites use disposable databases or local browser fixtures with simulated transports. No external service is needed.

```sh
for spec in tools/gp-nmi-readiness/*.test.mjs; do node "$spec" || exit 1; done
```

`donor.test.mjs` covers consent and one completed card token. `preview.test.mjs` checks the build and all eight partner links. `orders.test.mjs` exercises both assembled functions and a real local SQL lifecycle, including a mismatched signed-event lookup. `test-currencies.test.mjs` verifies twelve routed legs. `monthly.test.mjs` exercises the UTC calendar, cancellation and an authorized due payment with a simulated clock.
