# GP Giving sandbox harness

The harness stages the case sequence and checks two independently collected evidence sources. The fixture uses the GP rehearsal processor with simulated provider-response and delivery evidence. The genuine driver remains disabled pending NMI’s confirmed protocol and an isolated GP candidate with sandbox transport, authoritative settlement lookup and signed event matching.

From the repository root, run the following commands locally.

```sh
node tools/nmi-sandbox-readiness/check.mjs plan
node tools/nmi-sandbox-readiness/check.mjs fixture
node --test tools/nmi-sandbox-readiness/sandbox.test.mjs
```

`plan` prints the six expected outcomes with pending actuals. `fixture` prints the fixture results. `verify <evidence.json>` checks a local evidence file and exits nonzero for failed or pending rows. Use `fixture-evidence` to inspect the example JSON shape with synthetic IDs. `fixture-settlement` emits the same fixture run’s settlement data for [the reconciliation report](../../docs/GP-GIVING-SANDBOX-RECONCILIATION.md).

## Genuine run gate

Wait for Paul’s written tokenization confirmation and DT’s subsequent GO for the exact GP candidate and isolated sandbox account. The driver must independently attest the deployed candidate SHA, dedicated NMI sandbox account and the four sandbox mappings from designation through `processor_id` to MID. It must validate the sandbox flag and expected merchant on the confirmed secure hosted tokenization component before authorization. The existing server-side NMI v5 and Classic Query clients both use `https://sandbox.nmi.com`. Hosted tokenization can use a shared NMI service and needs its own verified sandbox merchant and mode. A separately reviewed isolated sandbox driver must perform all provider calls with redirects disabled and sandbox-only credentials from the approved secrets manager.

The gate file is private. Supply `mode: "nmi_sandbox"`, `synthetic_cards_only: true`, `dedicated_sandbox_reviewed: true`, `nmi_origin: "https://sandbox.nmi.com"`, the 40-character `candidate_sha`, a unique `run_reference`, `sandbox_account_reference`, and `routes` with `designation`, `processor_id`, and `mid` for Online, Youth, Kids, and SowGo Outreach. Include `nmi_written_confirmation` with an opaque `reference` and `received_at` UTC timestamp, and `dt_go` with its own `reference`, `approved_at`, `candidate_sha`, and `sandbox_account_reference`. Use ISO UTC timestamps with milliseconds. Supply `synthetic_decline_scenario_reference` for the reviewed NMI sandbox signal that declines just the 75¢ Kids sale and leaves the other legs eligible. Confirm that behavior for the actual sandbox processor set before starting. The $0 authorization must still succeed.

The reserved entry point is `node tools/nmi-sandbox-readiness/check.mjs run <approval.json>`. Every driver operation receives a stable run intent reference. Journal each intent and safe outcome before advancing. If a result is ambiguous, resolve the same intent by authoritative lookup before resuming. The harness stops new cases on a mismatched or incomplete sale. The refund targets only the settled Youth transaction after the three-sale and vault evidence checks pass. A separate reviewed sandbox driver must provide `verifyTarget(gate)`, `checkout({caseId, designations, intentReference})`, `refund({checkout, designation, intentReference})`, and `collectWebhooks(cases)`.

## Collecting evidence

Each run uses fresh synthetic donor context and only the approved test card in NMI’s hosted fields. Collect sanitized provider and platform projections in a private evidence file. Reference IDs must consistently map across both sources. Every provider and platform sale, leg and refund observation includes its source `currency`, which must be `USD` for the checks below. Keep card data, raw vault values, payment tokens, credentials, and raw requests or events out of the file.

| Evidence | Required observations |
| --- | --- |
| Sale snapshots | `cases.single`, `cases.multi`, and `cases.partial` each contain `checkout_reference`, `gateway` with `complete` and `sales`, and `platform` with `complete` and `legs`. Obtain the complete provider observations from the scoped merchant order/transaction search and settlement lookup. Use the platform records and frozen route mapping for the checkout’s exact leg set. |
| Provider sale | `designation`, `mid`, `processor_id`, `amount_minor` as an integer-cent string, `transaction_reference`, and `status`. Use `settled`, `declined`, or `refunded`; use `decline_class: "card_declined"` for the documented synthetic decline. A decline with no assigned transaction ID can have a null reference. If NMI assigns a reference to a declined attempt, include it on both sides and match its delivery too. |
| Platform leg | `designation`, `mid`, `amount_minor`, `transaction_reference`, `checkout_reference`, `leg_reference`, and `state`. Use `settled`, `failed`, or `refunded`; the planned declined leg requires `failure_class: "card_declined"`. |
| Vault identity | `cases.multi.gateway.enrollments` includes the successful enrollment’s `status: "enrolled"`, `preauthorization_minor: "0"`, and `vault_digest`. Compute each sale’s `vault_digest` from the vault identity independently returned by NMI in that sale’s response or authoritative transaction lookup. Use the same run-scoped HMAC-SHA-256 key for every observation, with the full lowercase hex digest. Keep the key and raw value out of all outputs. An echo of the outgoing request or local platform fingerprint supplies no independent provider proof. |
| Refund isolation | `cases.after_refund` includes the same checkout and original sales and legs after authoritative lookup, plus `gateway.refunds` and `platform.refunds`. The provider row has `refund_reference`, original `transaction_reference`, `mid`, `processor_id`, `amount_minor`, and `status: "refunded"`. The platform row has matching references and amount, original `leg_reference`, and `state: "refunded"`. |
| Webhooks | `webhooks` includes `complete`, `gateway`, and `platform`. Gateway rows have `event_reference`, the transaction or refund `reference`, `kind: "sale"`, `"decline"`, or `"refund"`, and `delivered: true` from delivery evidence. Platform rows carry the same IDs, `leg_reference`, and `signature_verified: true` from the sandbox receiver’s audit record. Keep one observation per provider event ID on each side. |

Set `evidence_mode: "nmi_sandbox"` only for genuine provider evidence. Set `complete` only after gathering the scoped source, including unmatched rows. A submitted sale still awaiting settlement leaves its results pending. Record a separate settlement export for [the reconciliation report](reconcile.mjs) using the same half-open UTC window and independently complete gateway and platform scopes. Retain evidence references and results privately.
