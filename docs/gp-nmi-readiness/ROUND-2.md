# Giving round 2 · 17 December 2026

**HOLD on hosted checkout.** [Owner checklist](OWNER-KEY-PASS.md) · [Held staging](OWNER-STAGING.md) · [Reconciliation](RECONCILIATION.md) · [Release hold and Minden check](RELEASE-HOLD.md)

## TEST routing for DT

Use only **Champion Life Giving TEST**, permanent TEST merchant **1376550**, and [acceptance](../../tools/gp-nmi-readiness/target.json) `rypmibgtfdynbxcrdtvc`. On 17 December 2026 DT confirmed two active E-Commerce USD credit card processors. The portal provides no option to add processors on this account. This supersedes the original four-processor plan. Use Eagle Vision partner access only. Leave the merchant configuration unchanged.

| Logical destination | Designations | TEST processor | DT record |
|---|---|---|---|
| Online | Online, Online B, Online C | `ccprocessora` | `8548094` |
| Youth | Youth | `ccprocessora` | `8548094` |
| Kids | Kids | `ccprocessora` | `8548094` |
| SowGo Outreach | SowGo Outreach | `ccprocessorb` | `8548095` |

Read back each destination through its fund and the public and private processor records. Youth and Kids point to the shared Online route. Their original unused processor slots remain inactive. Each designation still needs its own transaction and order ID. The two TEST processor records establish no MID, descriptor or settlement destination. Leave those fields empty. Four distinct MIDs and bank settlement remain unproven.

**Owner handoff.** First verify the installed [staging and window logic](../../tools/gp-nmi-readiness/shared-test.sql) and both [Edge bundles](../../tools/gp-nmi-readiness/edge-package.mjs) by read-back. Require the 1,200-second duplicate window in acceptance checkout creation and in order-bound TEST sales and authorizations. Then follow the [held preflight](OWNER-STAGING.md) before opening key screens. The [current helper](../../tools/gp-nmi-readiness/owner-stage.mjs) checks four logical destinations on two TEST processors. Staging writes two disabled key proofs. Leave checkout closed after `STAGED_HELD`. Wait for DT’s explicit confirmation of David’s [owner pass](OWNER-KEY-PASS.md) before [hosted proof](HOSTED-PREP.md#after-the-key-pass).

**Earlier network check, superseded for routing.** The Cloud proxy returned HTTP 403 on CONNECT to `secure.nmi.com` and `sandbox.nmi.com` before partner authentication. The request **Champion Life Round 2 – NMI TEST partner and sandbox access** did not produce an applied grant at that time. The earlier unbound acceptance rows predated DT’s records. The Cloud check could not verify the partner screens independently.

## Acceptance read-back · 17 December 2026

**Ready for the owner key pass. Checkout remains held.** The current [seven entries](OWNER-KEY-PASS.md) include a read-only preflight on the owner’s computer.

| Check | Verified result |
|---|---|
| [Database migration](../../tools/gp-nmi-readiness/shared-test.sql) | `20261217233600_gp_giving_two_test_processors` on `rypmibgtfdynbxcrdtvc`. All eight function bodies matched the local migration hashes. No direct execute grants to anon, authenticated or service_role. Other gateways still require MID and settlement evidence. |
| [Entry 3 rehearsal](../../tools/gp-nmi-readiness/shared-test.rollback.sql) | The exact reviewed route file and a disposable format marker returned `STAGED_HELD` on acceptance. The uncommitted test opened six funds on four destinations and two processors, closed with both recovery routes available, then rolled back. No credential was tested. |
| After rollback | The preflight returned true, staged status false. Two processor bindings, zero key proofs, zero sessions, zero attempts and zero ledger entries. The form and unsigned webhook returned HTTP 503. |
| Edge checkout | `nmi-giving` version 9 active. All 9 files matched. Deployment SHA-256 `383fffb99b1d616f9cc8a7b34500977056e95e775aa44abfdf5c4a607f5149c6`. |
| Signed receiver | `nmi-giving-webhook` version 11 active. All 8 files matched. Deployment SHA-256 `74808dcd43702d6a612cd842d449a129dcdb3194bf8e45dc465257c9333518b5`. All ten rollback-only late-webhook database cases passed again. |
| Duplicate protection | Both acceptance bundles send `dup_seconds:1200` with the sale or authorization order ID. The scoped checkout guard uses the same 1,200 seconds. Local tests rejected a duplicate at 1,100 seconds and allowed a new request after 1,201 seconds. An unresolved attempt can block longer. Never retry an uncertain payment. |
| Reconciliation | The hosted read-only export returned no rows while held and unused. The offline two-processor rehearsal matched across six funds and four designations. It rejected 21 discrepancies and 17 invalid inputs. See [full transaction history](RECONCILIATION.md). |

The owner’s real database connection and NMI credentials remain untested. Hosted payment proof requires DT’s confirmation and the remaining [operator checks](HOSTED-PREP.md#after-the-key-pass). The receipt outbox still holds delivery.

## Original late-webhook guard · 17 December 2026

The original local patch and case files were unavailable. This is a reconstruction against the verified PR and acceptance function, with ten reconstructed database cases. The signed receiver schedules an authoritative lookup. The defect occurred when the result updated an already adjusted transaction leg. The [guard](../../tools/gp-nmi-readiness/late-webhook.sql) preserves the lookup result and an audit record while skipping stale parent, posting, receipt, vault and operations updates. It preserves transaction identity checks and the separate refund and void completion paths. That migration left the Edge Functions unchanged. The hashes below describe that installation before the two-processor update.

| Acceptance evidence | Result |
|---|---|
| Before installation | The hosted regression failed on refunded + settled. The function body matched the local baseline, SHA-256 `fe46cdcef39ad6ef9d64c5dc3ecdeaab9f5741dc1a93557a08cad2b72a37b6d3`. |
| Migration | `20261217193250_gp_giving_late_webhook_guard` on `champion-life-nmi-giving-acceptance` only. SQL file SHA-256 `e7ad9fdd54d4b9ea5a395387b7468a94e112f1df80ade23c880baff9b5888d91`. |
| After installation | The full function definition matched the expected replacement. Body SHA-256 `33fad0b69d49a3f7bce703a33bb35be1a423855b8eee9321117e5b53fa0fd700`. Owner, private access list, security mode and empty search path were unchanged. |
| [Regression SQL](../../tools/gp-nmi-readiness/late-webhook.test.sql) | Hosted database passed **10/10**, with fixture rollback confirmed. Each case exercised the webhook RPC, duplicate rejection and completion of a simulated lookup. No provider request, signed delivery or hosted donor proof ran. |
| Independent read-back | Zero residual synthetic organizations, sessions, attempts, legs, events, receipts, outbox items, ledger entries, refunds and voids. The target still had zero proof rows and no enabled form. |

| Starting state | Incoming lookup results, one case each | Retained or resulting state | Passes |
|---|---|---|---:|
| Refunded | Settled, captured, authorized, failed | Refunded | 4 |
| Partially refunded | Settled, captured | Partially refunded | 2 |
| Voided | Settled | Voided | 1 |
| Disputed | Settled | Disputed | 1 |
| Pending | Settled | Settled | 1 |
| Authorized | Captured | Captured | 1 |

Run `node tools/gp-nmi-readiness/late-webhook.test.mjs` for the offline reproduction. For a held acceptance rerun, execute the entire regression SQL in one batch. Never reapply the migration to run the tests. On a regression, keep the hold, preserve the immutable results and reconcile outstanding activity before any reviewed repair.
