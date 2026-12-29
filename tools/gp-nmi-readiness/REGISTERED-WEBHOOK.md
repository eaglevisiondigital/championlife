# Registered giving webhook on the acceptance project

The deployable TEST entry is `bundle('nmi-giving-webhook')` in `edge-package.mjs`. The target is project `rypmibgtfdynbxcrdtvc` only. The source entrypoint is `edge/registered.ts`. The shared production source and the separate four-processor evidence receiver are unchanged. The archived sandbox builder exists for earlier local test fixtures only.

## Routing

| Request organization | Request gateway | Purpose |
|---|---|---|
| `7fd20a07-1839-40fb-a852-3a99dd2cbb10` | `7fd20a07-1839-40fb-a852-3a99dd2cbb1f` | Exact public address saved on the real merchant in Test Mode |
| `4e248565-53a4-4d16-a63a-bbbb88369100` | `4e248565-53a4-4d16-a63a-bbbb88369101` | Canonical acceptance organization and gateway record |

Both names resolve to the second row. An inbound UUID alone cannot confer cross-organization access. Mixed pairs, unknown values, repeated parameters and extra parameters are refused. The first address is shared historically. The retired merchant has no active handling branch in this release.

1. Select the signing profile by exact address. Verify the original bounded body and reject ambiguous JSON. Only Test Mode sale, refund and void success deliveries on the four reviewed EPX processors are eligible. No user-controlled field selects a key.
2. Resolve the canonical account through the giving service's `webhook_scope`. It requires a verified sandbox account for both canonical IDs. Compare the signed merchant to that record and the record to the selected signing binding.
3. Submit the safe identifiers, normalized status and body digest to the same giving service's `webhook` operation for the canonical organization and gateway. It rechecks merchant identity, records the event, rejects conflicting replay, and can queue verification for a matched transaction. No payment or Query request originates in this handler.

## Interpreting evidence

A recorded event with no matching transaction reports `unmatched`. The receiver does not create a gift from a webhook. A match entering verification is not settlement. The private split checkout and this giving service have separate stores. A gift proven only in the split store cannot establish a match in the giving service. The dedicated receiver may also receive the event and its own acknowledgment cannot substitute for the giving service's record. The two stores must not be counted as two gifts.

A hosted acceptance record should identify the receiver version, provider event ID, Test Mode, transaction ID, processor, matching giving record and response. Only a matched and independently verified posting can prove a settled gift. Test data never counts as a real gift. No signature, key, card data or raw signed body belongs in the evidence pack.

## Regression tests

- `node registered-webhook.test.mjs` checks the deployable bundle against an in-memory transport.
- `node registered-webhook.pg.test.mjs` checks the assembled entrypoint with the local giving migrations and disposable PGlite. It accepts a directory of downloaded function files as its optional argument, requires all six files to match the assembled bundle, and uses an in-process Fetch implementation. The sole seeded gateway is the canonical account. No network or hosted keys are required.
