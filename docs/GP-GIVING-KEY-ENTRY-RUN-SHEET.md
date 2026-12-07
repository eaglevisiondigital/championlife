# GP Giving key-entry run sheet

Draft for David (DT) · December 7, 2026 · [PR #188, reviewed head `16a7c51`](https://github.com/eaglevisiondigital/championlife/pull/188/commits/16a7c518361e72e02c5b4741a532ded04cbb8fd2)

**Status: BLOCKED for exact live entry.** David accepted NMI’s written tokenize-once, multi-MID model at 11:53 a.m. CST on December 7 and authorized the genuine run once the sandbox gateway and candidate are ready under item 2. Live key entry still requires David’s authorization. The live runtime bindings, final receiver URL, and gateway-specific event labels are unverified. This sheet contains identifiers and names only. David enters values directly in the approved runtime configuration or secret manager during the authorized handoff.

## Gateway and destination checklist

Select the Champion Life gateway listed in the owner's routing inventory. Verify the gateway identity and the Main Church, Youth, Children's, and SowGo Outreach processor routes before opening key management. Finance verifies each actual settlement MID against its processor ID separately.

| Gateway item | Platform name or destination | What must be available before David saves |
| --- | --- | --- |
| **Private Payment API key** | Server-only secret convention `PAYMENTS_<PLATFORM_GATEWAY_UUID_WITHOUT_HYPHENS_UPPERCASE>_LIVE_V<version>`. | Platform engineering supplies the approved target project, platform gateway UUID bound to the inventory's Champion Life gateway, active credential version and the literal secret name, then verifies the released GP adapter reads that binding. NMI confirms which API scopes cover the approved calls and all four processors. The numeric NMI gateway identifier cannot substitute for the platform UUID. |
| **Public Collect.js tokenization key** | Public hosted-tokenization configuration. The older NMI Payment Component has a `private.nmi_giving_route_proofs.public_tokenization_key` field and a separate legacy sandbox variable `NMI_SANDBOX_PUBLIC_TOKENIZATION_KEY`. | NMI confirms the account’s supported hosted-tokenization product, public key type, merchant, mode and allowed origins for one-token multi-MID use. Platform engineering supplies the GP public binding’s exact name or field and proves the approved frontend consumes it. PR #188 has no live Collect.js consumer. |
| **Webhook signing credential**, if supplied separately by NMI | Server-only binding. The older signed receiver reads `PAYMENTS_<PLATFORM_GATEWAY_UUID_WITHOUT_HYPHENS_UPPERCASE>_SANDBOX_WEBHOOK_V1`. | NMI confirms the signing credential, signature header/format and delivery protocol for this gateway. Platform engineering supplies and verifies the live binding’s exact name. The existing secret name is for the isolated sandbox receiver. |
| **Webhook destination URL** | Source route shape for the existing sandbox receiver `https://<approved-project-ref>.supabase.co/functions/v1/nmi-giving-webhook?organization=<organization-uuid>&gateway=<gateway-uuid>`. | Platform engineering verifies the released GP receiver’s actual function, project and account scope, registers the approved literal URL in this checklist and verifies endpoint identity against the sandbox delivery evidence. The source receiver is sandbox-only and the existing acceptance project pin is unset. |
| **Webhook event subscriptions** | Required GP evidence categories are sale, decline when NMI assigns a transaction reference, and per-leg refund. Settlement/batch completion supplies settlement evidence when confirmed as authoritative. The written flow uses a $0 validation followed by direct Sales. | NMI confirms the exact selectable event names and envelope, includes merchant, processor, transaction or refund identifiers, and explains whether settlement uses events, authoritative Query or both. The older parser explicitly recognizes `transaction.sale.success`, `transaction.auth.success`, `transaction.capture.success`, `transaction.void.success`, `transaction.refund.success` and `settlement.batch.*`. These names describe parser behavior. The gateway subscription set still needs account confirmation. |

The current GP checkout and enrollment Edge Functions read `readGpGivingRehearsal`, which requires a loopback/Docker-local project and origins. `gp-giving-processor.mjs` serves only the transport-free processor. `sandbox-driver.mjs` exports `null`. The existing signed `nmi-giving-webhook` requires a dedicated acceptance pin and its transaction projection requires the provider test-mode flag. Saving values into this candidate cannot enable a GP live integration.

## Order for the later handoff

1. **GP engineering and the NMI sandbox owner** clear item 2. Record Paul Antosy-Ott’s diagram and David’s acceptance reference. Verify the dedicated sandbox account, four sandbox processor-to-MID bindings, merchant, sandbox credential scopes, hosted synthetic-card and specific Kids-decline fixtures, and signed webhook reachability. Lock the reviewed candidate SHA and implement and verify the provider driver against the exact adapter protocol. Use the candidate and account in the private run gate, with the existing conditional DT approval reference after its conditions have been met.
2. **GP engineering and Finance** run the genuine synthetic-card sandbox sequence via `node tools/nmi-sandbox-readiness/check.mjs run <private-approval.json>` using the approved synthetic decline scenario. Retain provider, platform, signed delivery, receipt, and settlement evidence for all four routes. Reconcile the sandbox results when settlement data is complete. File the zero result or exact differences even if live key entry remains held. Keep GiveHub serving current donors.
3. **David**, after authorizing live key entry, verifies the selected gateway matches the owner’s Champion Life routing inventory and uses the gateway’s key controls with the approved account scopes. Create the private Payment API key and enter it directly into the confirmed server-only binding. Create the public hosted-tokenization key of the type confirmed in writing, then enter it in the confirmed public runtime configuration. Directly enter any separate signing credential in its confirmed server-only binding. Record destination names, scope/permission checks and key identifiers only. Leave payment activation and public routing on their held settings.
4. **David and GP engineering** confirm the exact receiver URL, event subscription set and signing configuration against the reviewed sandbox result. Confirm the account, environment and four routes using approved read-only configuration checks. A replacement or misrouted configuration keeps the switch held.
5. **Finance and GP engineering** use the completed sandbox reconciliation for the pre-switch sign-off after David's secure handoff. Verify the settlement export and GP ledger cover the same UTC window, inspect totals and item-level differences for every MID, and require a **Zero** differences section before recommending the switch.
6. **David** gives the explicit switch word after reviewing the preceding evidence and the staged release. The switch word is a separate authorization.

## Written NMI confirmation received

1. Use the Payments API with `type=validate` for `$0.00` and `customer_vault=add_customer`. Retain the returned `customer_vault_id` without retaining raw card data.
2. Reuse that one vault ID for one direct Sale per distinct MID. David's 12:19 p.m. CST ruling requires summing the allocations attached to each MID and sending that total with its `processor_id`. Keep every fund allocation under the returned transaction ID. Produce one gift receipt email with fund name, amount, transaction ID and the exact observed statement descriptor on each charged line.
3. A decline affects its own leg. NMI’s duplicate checker applies per MID.

## Remaining implementation and switch inputs

| Owner | Exact input still needed |
| --- | --- |
| NMI and GP engineering | Sandbox and live Payments API host/path, HTTP method, public tokenization product, public key type and origins, validation and Sale field/response contract, credential permissions, exact status and error mapping. The direct Sale method and vault reuse are confirmed. |
| NMI and GP engineering | Exact same-processor refund and void request/response fields, original and refund transaction references, full/partial support, and authoritative status and settlement query fields. |
| NMI and GP engineering | Duplicate checker inputs and window, durable idempotency contract and authoritative lookup/resolution method for timeout or uncertain outcomes without double charging. |
| NMI and GP engineering | Signed webhook event labels, signing protocol, merchant/processor/transaction and refund identity fields, and whether settlement evidence comes from events, Query or both. |
| GP engineering | Approved GP target and organization, platform gateway UUID and version, literal private/public/webhook binding names, exact signed receiver URL, and reviewed live runtime that consumes those bindings. |
| NMI account team and Finance | Review the separately tracked account follow-ups for the live decision. Those items do not gate the sandbox run. |

## Sources

- NMI diagram from Paul Antosy-Ott and David’s December 7, 2026, 11:53 a.m. CST handoff in the task thread.
- [PR #188 owner and NMI gates](https://github.com/eaglevisiondigital/championlife/pull/188)
- [Runtime credential-name convention](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/supabase/functions/_shared/payments/runtime.mjs#L19)
- [GP rehearsal gate](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/supabase/functions/_shared/giving/gp-giving-rehearsal.mjs#L8) and [genuine driver prerequisite](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/tools/nmi-sandbox-readiness/sandbox-driver.mjs)
- [Existing NMI sandbox webhook handler](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/supabase/functions/nmi-giving-webhook/gateway.mjs) and [project pin](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/supabase/functions/_shared/payments/acceptance-pin.mjs)
- [Existing NMI integration and hosted component](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/docs/NMI-INTEGRATION.md) and [sandbox acceptance configuration](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/docs/NMI-CUTOVER-HOSTED-ACCEPTANCE.md)
- [GP Giving settlement reconciliation](https://github.com/eaglevisiondigital/championlife/blob/16a7c518361e72e02c5b4741a532ded04cbb8fd2/docs/GP-GIVING-SANDBOX-RECONCILIATION.md)
