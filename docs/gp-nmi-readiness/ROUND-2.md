# Giving round 2 · 17 December 2026

**HOLD · 0 of 4 TEST mappings proven.** No owner entry or hosted checkout proof. [Release hold and Minden check](RELEASE-HOLD.md) · [Owner checklist, gated](OWNER-KEY-PASS.md)

## Routing evidence for DT

The Cloud proxy returned HTTP 403 on CONNECT before partner authentication. The restricted request **Champion Life Round 2 – NMI TEST partner and sandbox access** did not produce an applied grant. The two destinations checked were `secure.nmi.com` (partner entry `/partners/`) and `sandbox.nmi.com` (REST `/api/v5`, Query `/api/query.php`). The block prevented checking redirects, any branded login hostname and TEST account capabilities. No NMI provisioning request reached a merchant.

On acceptance `rypmibgtfdynbxcrdtvc`, organization and gateway match the [held target](../../tools/gp-nmi-readiness/target.json). Both before and after the guard, the TEST account, form and routes were disabled. Each row had null external processor, private processor and MID, and no route proof.

| Designations | Acceptance processor reference | Read-back |
|---|---|---|
| Online, Online B and Online C | `unbound:online` | Inactive, unproven |
| Youth | `unbound:youth` | Inactive, unproven |
| Kids | `unbound:kids` | Inactive, unproven |
| SowGo Outreach | `unbound:sowgo-outreach` | Inactive, unproven |

### Partner handoff on an authorized network

The [account list](https://github.com/MerchantHaus-io/merchantflow-gateway/blob/32fae5784b0c5027d10ce20849c6843010dacfac/src/components/nmi-guide/NMIGuide.tsx#L357-L365) and [processing services](https://github.com/MerchantHaus-io/merchantflow-gateway/blob/32fae5784b0c5027d10ce20849c6843010dacfac/src/components/nmi-guide/NMIGuide.tsx#L466-L474) paths are from a third-party guide. Eagle Vision's actual TEST processor form was unreachable. Its menu availability, processor-specific labels and the ability to add four distinct TEST MIDs remain unverified.

1. Use Eagle Vision partner access only. Under **My Accounts → List Accounts**, search **Champion Life Giving TEST**. Require **Test**, then click the merchant name. **Sign In** impersonates the merchant. Avoid it. Under **Merchant Details → Merchant Information**, require **Gateway ID 1376550** and permanent Test status.
2. Open **Merchant Details → Processing Services → Credit Card**. Check the existing processors before adding anything. For each missing row above use **Add Processor** only if the account offers the approved TEST processor and TEST MID. Verify **Processor**, the assigned TEST merchant account identifier, **Account Classification** for the approved channel and any required processor-specific TEST fields against the NMI assignment. Do not guess values, convert to live, change billing or use live onboarding records. Stop for NMI partner support if only a shared simulator, a live setup, or no distinct TEST identifiers are available.
3. Save each permitted mapping and reopen it from the same merchant's **Processing Services**. Confirm the assigned processor ID and TEST MID against the independent route record. Preserve four distinct pairs, with Online B and C sharing Online. Record `processor_id`, `mid_reference`, `settlement_reference`, `descriptor` and `proof_reference` privately. These are [worksheet fields](OWNER-STAGING.md#before-the-key-session). Some come from settlement records. Keep credentials, raw statements and routing values out of this PR.
4. Require separate, held acceptance read-back matching each pair before clearing the mapping gate. The current [staging helper](../../tools/gp-nmi-readiness/stage-test.sql) writes routes and proofs together with the owner's tokenization key at entry 3. **Do not run it early.** A pre-key check must use verified partner evidence independently of that helper. An offline syntax pass, four placeholders or portal screenshots alone cannot clear the gate. Keep the window closed. Only DT's confirmation of the subsequent seven-entry owner pass can release hosted proof.

## Acceptance guard

The original local patch and case files were unavailable. This is a reconstruction against the verified PR and acceptance function, with ten reconstructed database cases. The signed receiver schedules an authoritative lookup. The defect occurred when the result updated an already adjusted transaction leg. The [guard](../../tools/gp-nmi-readiness/late-webhook.sql) preserves the lookup result and an audit record while skipping stale parent, posting, receipt, vault and operations updates. It preserves transaction identity checks and the separate refund and void completion paths. The existing Edge Functions are unchanged.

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
