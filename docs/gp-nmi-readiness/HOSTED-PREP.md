# GP Giving on NMI | Hosted acceptance handoff

> **20 December 2026 · PR #237 checkout update.** Keep checkout held until Step Zero passes. [The revised acceptance contract](PREVIEW-CHECKOUT.md) covers USD and CAD, monthly schedules, one card entry for multiple designations, partner pages and the held backend upgrade. The December 17 window instructions and USD-only rehearsal below describe the previous version. Do not run that plan on the revised checkout.

**17 December 2026 · Permanent TEST 1376550 · Checkout held**

[David’s seven-entry checklist](OWNER-KEY-PASS.md) · [Held preflight and staging](OWNER-STAGING.md) · [Reconciliation](RECONCILIATION.md) · [Round 2 evidence](ROUND-2.md) · [Draft PR #237](https://github.com/eaglevisiondigital/championlife/pull/237)

DT confirmed two existing TEST processors through Eagle Vision partner access. Online (including B and C), Youth and Kids use `ccprocessora`. SowGo Outreach uses `ccprocessorb`. The portal provides no MID, settlement or descriptor fields. Four distinct MIDs and settlement destinations remain unproven. Keep those fields empty.

Require read-back of the four held destinations, the updated staging and window checks, and the 1,200-second duplicate setting before the owner handoff. Use the current checklist and helper together. Never rerun the original installation or upload the local fixture to acceptance. Stop after key entry until DT confirms that David completed all seven entries. No checkout, transaction or delivery is authorized by this document.

## Historical installation evidence · 16 December 2026

These observations predate the late-webhook guard and the shared TEST routing update. Use [round 2](ROUND-2.md) for the current routing requirements and subsequent checks.

| Surface | Verified state |
|---|---|
| [Acceptance project](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc) | Read-only project list and detail both returned **champion-life-nmi-giving-acceptance**, ref `rypmibgtfdynbxcrdtvc`, organization `exvcwjbzbhckgtowsdiw`, US West 2, PostgreSQL 17.11, ACTIVE_HEALTHY. Created 19 October 2026 at 04:29 UTC. No new project was needed. |
| Before writes | 88 public and 70 private tables. The first 38 acceptance version IDs matched the worksheet. Nine additional GP migrations were present. The multi-designation follow-up, named staging helper and target platform gateway were absent. Five Edge Functions existed. Zero checkout sessions, attempts, subscriptions or ledger rows. |
| Older configuration | One older synthetic form was held. Its public gateway referenced the excluded live ID. Its private account and four private routes were enabled, while the public gateway, form, control and four proofs were disabled. No old mapping was adopted or modified. No merchant portal was accessed. |
| [Designation migration](../../supabase/migrations/20261129135013_nmi_giving_designation_legs.sql) | Source SHA-256 `8a3e448e27b6842030ecb3b0a7057a612ccb3555873d685f746286e0f1fcc769`. Verified the expected function fragments before applying. Supabase recorded `20261216113522_nmi_giving_designation_legs`. Readback confirmed ordinal lines, separate one-time operations and fund projection. Do not reapply by repository timestamp. |
| [Held setup](../../tools/gp-nmi-readiness/stage-test.sql) | Applied as `20261216115859_gp_giving_test_1376550_held`. SHA-256 `3d166c6160e0f20ded8a3fd10a1c5742906428d27620331837009771a12fd7c1`. New synthetic organization, form, sandbox gateway and account v1. Six private funds, four inactive routes, zero TEST proofs, zero staff grants. Generic payments and recurring stay off. The existing unprivileged synthetic audit actor supplied fund audit attribution only. |
| Database guards | Both new functions run as invoker with a fixed empty search path. Catalog checks denied EXECUTE to anon, authenticated and service_role. No security advisor item named either helper. The service-role form projection returned `available=false`. The read-only ledger export ran successfully against an empty prior UTC interval. Empty exports cannot pass reconciliation. |
| [Edge Functions](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/functions) | `nmi-giving` v7 → **v8 ACTIVE**, 9/9 source files matched. `nmi-giving-webhook` v9 → **v10 ACTIVE**, 8/8 matched. Both retained gateway JWT verification off. The donor handler verifies staff bearer sessions separately and requires Turnstile for creation. The webhook checks the signature, scope and TEST flag. No changes to `rehearsal`, `gp-giving-checkout` or `gp-giving-enrollment`. |
| Hosted HTTP checks | Exact preview preflight 204, allowed origin echoed. Foreign origin 503 without allow header. Form 503 held. Empty unsigned webhook 503 rejected. Post-check counts were zero for TEST deliveries, payment attempts, both checkout tables and the ledger. |
| [Netlify Deploy Preview #237](https://deploy-preview-237--championlifechurch.netlify.app/) | [Deployment 6b227e4af99f6e686b18c9c6](https://app.netlify.com/projects/championlifechurch/deploys/6b227e4af99f6e686b18c9c6) recorded ready for [fc3ed14](https://github.com/eaglevisiondigital/championlife/commit/fc3ed149014eacb4d535dcde41d7e4b5cc1e9541), context `deploy-preview`, review 237, `published_at=null`. Netlify reported both generated pages, header processing and no redirects, consistent with the held build. Production deploy ID was unchanged. Netlify also packages the site's existing four functions and one edge function. None was used for payment acceptance. |
| Browser evidence | Cloud outbound policy denied direct requests to this new preview hostname. No grant was applied. Netlify deployment metadata and GitHub status were checked independently. Exact-branch Chromium checks were offline with intercepted requests. The served page and owner-keyed browser behavior still need a first-hand check. |

The original application commit passed [NMI integration](https://github.com/eaglevisiondigital/championlife/actions/runs/49792274460), [shared Gate 0](https://github.com/eaglevisiondigital/championlife/actions/runs/49792274590) and [Outreach isolation](https://github.com/eaglevisiondigital/championlife/actions/runs/49792274650).

**Scope of comparison.** GitHub could not resolve `codex/gp-nmi-readiness-20261215` or `9f6d0c5`. The task upload contained the order only. The exact prior manifest, setup signature, test sequence and eight-item result cannot be independently reproduced. This package continues the multi-designation code in main `5a2bdd478d9e3a00a76a0d60648a353f6abd1563`, verified against merged PR #180. It uses the order’s exact platform gateway. The synthetic organization and form IDs, four-route model, owner helper and proof matrix are this branch’s implementation. If the earlier package resurfaces, compare its identifiers, routing and acceptance cases before using its instructions. PR #188’s grouped-sale configuration was excluded. Only the independently byte-matched v9 webhook reader was reused from that lineage.

## Binding and hold controls

| Setting | Effective nonsecret value |
|---|---|
| Branch and allowed browser origin | `codex/gp-giving-hosted-prep-20261216` · `https://deploy-preview-237--championlifechurch.netlify.app` |
| Backend | `https://rypmibgtfdynbxcrdtvc.supabase.co` · [target manifest](../../tools/gp-nmi-readiness/target.json) |
| Organization | `7fd20a07-1839-40fb-a852-3a99dd2cbb10` |
| Form | `7fd20a07-1839-40fb-a852-3a99dd2cbb11` · one-time USD |
| Platform gateway and NMI merchant | `7fd20a07-1839-40fb-a852-3a99dd2cbb1f` · **1376550** |
| [Netlify build](../../tools/gp-nmi-readiness/preview.mjs) | The branch build supplies the backend URL and origin directly. Both public inputs must pass format checks to replace the inert page. The owner verifies project ownership. No global site values were changed. Other contexts follow the existing builder. |
| [Edge runtime](../../tools/gp-nmi-readiness/edge/runtime.mjs) | Exact project, origin and scoped v1 credential names. Recovery requires the TEST payment binding, webhook additionally requires the signing binding, and new requests require both plus Turnstile and the pepper. A separate database window controls actual availability. Shared environment flags cannot open this fixture. |
| Boundaries | Sandbox REST and Query endpoints only. One operation per designation, even on a shared processor. No provider schedules. The original package holds receipts. Production routes, GiveHub and live merchant access are outside the test. |

Historical Supabase deployment hashes from 16 December 2026. Use a new source comparison for the updated [Edge package](../../tools/gp-nmi-readiness/edge-package.mjs).

- **v8** `b9ac4c1c2479727b315650a0d0ceb954ecd75f64b102e51699166c0c7d358398`
- **v10** `6313eacaf110b1e54c891b14dc88b6c111061aa0a26fcb774b185b577d8e584e`

## After the key pass

1. **Confirm the held binding.** Require DT’s explicit confirmation of the seven entries, the owner’s `STAGED_HELD`, four destinations matching the two TEST processors, two disabled key proofs and a closed form. Check [preview status](https://deploy-preview-237--championlifechurch.netlify.app/preview-status.json) against the approved #237 head. Run `node tools/gp-nmi-readiness/preflight.mjs bound` with curl 7.84+ on PATH. Require 200 sandbox form unavailable, 409 unsigned webhook and correct origin handling. This verifies the guards without making a payment. It cannot validate private credentials.
2. **Freeze the test plan.** Confirm TEST support for REST v5, Query, hosted fields and signing, an approved Kids decline method, and independent synthetic finance initiator/executor and approver access. Confirm [Operations](https://deploy-preview-237--championlifechurch.netlify.app/staff-payment-operations.html) and [execution](https://deploy-preview-237--championlifechurch.netlify.app/staff-nmi-execution.html?organization=7fd20a07-1839-40fb-a852-3a99dd2cbb10) through authorized test sessions. Use only isolated users and least privilege. Agree on the UTC interval, then generate the frozen plan and read-only export SQL using [Reconciliation](RECONCILIATION.md).
3. **Open a supervised TEST window only after those checks.** The owner runs the following in the [acceptance SQL editor](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/sql/new), confirms `TEST_OPEN`, then runs `node tools/gp-nmi-readiness/preflight.mjs open`. Require six USD funds across the four destinations and no recurring option. Check a genuine signed TEST delivery and the merchant’s delivery status. Validate Turnstile and the hosted component on the [exact checkout](https://deploy-preview-237--championlifechurch.netlify.app/nmi-giving.html?organization=7fd20a07-1839-40fb-a852-3a99dd2cbb10&form=7fd20a07-1839-40fb-a852-3a99dd2cbb11). Through Eagle Vision partner access, confirm visible TEST mode, gateway 1376550 and USD before each transaction. Use only synthetic donor contact details. Type approved TEST card data only inside the hosted fields.

   ```sql
   select private.gp_test_window('1376550', true);
   ```

4. **Run the four checkouts once.** Follow the [exact amounts and expected outcomes](RECONCILIATION.md). Verify one tokenization per checkout, a separate transaction per designation, authoritative Query results, signed webhook handling, duplicate suppression, one ledger gift per success and none for the decline. Record a delivered receipt only with sending-log evidence. A held receipt leaves that proof outstanding. A timeout, unexpected decline, route difference or missing evidence requires review. Never resubmit an ambiguous attempt.
5. **Close new charges immediately after the sales or on any failed check.** Run the statement below in the same acceptance project. Require `HELD`, then repeat the `bound` preflight. Keep recovery and signing bindings intact. For the settled Youth sale use a separate approved refund request against the original transaction as specified in the plan. Confirm a single negative posting, refund identifier and settlement. A failed or unavailable refund remains outstanding.

   ```sql
   select private.gp_test_window('1376550', false);
   ```

6. **Reconcile after settlement and window close.** Collect independent TEST transaction and GP ledger exports covering the same half-open UTC window. Run [the comparator](RECONCILIATION.md) and retain the redacted report. Require exact reference matches and zero variance by designation, TEST processor and overall. Use a separate UTC interval for the authorization and void. Preserve both references and verify zero ledger postings. Report charges, refunds and voids with every total. Keep exceptions open. This test cannot establish bank deposits or separate MID settlement.

## Synthetic finance access

The local initiator/executor had `payments.view`, `payments.manage`, `payments.refund.request`, `payments.refund.execute`, `finance.read`, `finance.gifts.read` and `finance.refunds.manage`. A different local approver had `payments.view` and `payments.refund.approve`. These permissions passed the refund workflow with the test window closed. Use approved, verified acceptance identities scoped only to the synthetic organization through the platform’s normal access process. Never copy the local Auth fixtures to the hosted database. Revoke temporary privileges when work concludes.

## Offline checks

Run from the reviewed repository root with the locked backend test dependencies. These checks use synthetic inputs. They cannot confirm hosted state or release the owner gate.

```sh
node tools/gp-nmi-readiness/stage-test.test.mjs
node tools/gp-nmi-readiness/owner-stage.test.mjs
node tools/gp-nmi-readiness/edge.test.mjs
node tools/gp-nmi-readiness/preview.test.mjs
node tools/gp-nmi-readiness/reconcile.test.mjs
node tools/gp-nmi-readiness/late-webhook.test.mjs
```

Use the current [reconciliation plan](RECONCILIATION.md) for the complete rehearsal history and proof limits.
