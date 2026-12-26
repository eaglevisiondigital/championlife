# Giving round 2 · 17 December 2026

**Historical record only.** For the installed December 23 configuration, use the [current handoff](HOSTED-PREP.md), [closure read](OWNER-STAGING.md) and [reconciliation procedure](RECONCILIATION.md). Keep checkout closed.

[Original December 17 observations](https://github.com/eaglevisiondigital/championlife/blob/e447b1223769d160e77074ad8a1380bf04960147/docs/gp-nmi-readiness/ROUND-2.md) predate the nine-link installation and the separate 1370202 preflight. Initial key staging is complete.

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

Run `node tools/gp-nmi-readiness/late-webhook.test.mjs` only for the offline reproduction. A hosted late delivery still requires a verified refund and separate authorization.
