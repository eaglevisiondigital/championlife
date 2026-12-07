# GP Giving hosted-card fixtures

Use the deploy preview from [draft PR #188](https://github.com/eaglevisiondigital/championlife/pull/188) and the dedicated Supabase acceptance project `rypmibgtfdynbxcrdtvc`. The held build serves `/gp-giving-checkout.html` and `/gp-giving-enrollment.html` with payment fields disabled. The genuine run requires the verified sandbox account, exact deployed candidate and recorded approval in [the run gate](README.md#genuine-run-gate).

## Provider test instruments

| Fixture | Required provider behavior |
| --- | --- |
| `NMI_SANDBOX_APPROVAL_CARD` | Account-approved synthetic card and expiry/CVV values for NMI's hosted Payment Component. The $0 validation and each of the four verified sandbox routes must approve. |
| `NMI_SANDBOX_KIDS_075_DECLINE_SCENARIO` | Account-approved synthetic card or simulator signal that still approves the $0 validation, then declines only the $0.75 Kids sale while allowing both companion sales. The approval card can fill both roles if NMI confirms the amount-and-route trigger. |

The sandbox owner supplies the fixture instructions through the approved handoff. Enter values only in the provider-hosted frames. The page enables submission after the component confirms `testMode`, the approved merchant and USD. Inspect the provider records for the $0 validation, vault identity and sales. Use one tokenized enrollment for each fresh synthetic donor and never include card values, payment tokens or vault IDs in notes or evidence exports.

## Cases

Use a fresh, confirmed and linked synthetic donor for each of the four checkout rows. Keep the donor, checkout request, checkout ID and provider IDs correlated with the private run reference. The listed MIDs are designation references to reconcile with the sandbox owner's attested mappings. If the account uses different sandbox MID identifiers, review and update the scoped runtime mapping and acceptance bindings before enabling.

| Case | Card fixture | Allocations | Expected provider and GP result |
| --- | --- | --- | --- |
| Single | Approval | Online `8494014` $7.31 | One $7.31 Online sale, one ledger allocation, one signed sale event. |
| Split | Approval | Online `8494014` $11.01, Youth `8494076` $12.02, Kids `8494077` $13.03 | One $0 validation, three distinct sales and IDs on the reviewed processors using the same vault, three ledger allocations and one held invoice-style receipt. Each charged line uses its exact provider descriptor. |
| Decline isolation | Targeted Kids decline | Online `8494014` $21.04, Kids `8494077` $0.75, SowGo Outreach `8494089` $23.06 | Online and SowGo Outreach settle. Kids is a `card_declined` failed allocation and preserves the provider reference if assigned. The two successes keep independent IDs and signed events. |
| Same-MID group | Approval | Online, SYNTHETIC Online allocation B and SYNTHETIC Online allocation C, each on `8494014` for $50.00 | One $0 validation, one $150.00 sale, three $50.00 ledger allocations with distinct fund IDs, one common transaction ID and exact descriptor, one held receipt and one signed sale event matched to all three allocations. |
| Youth refund | Original split donor | Youth original sale for $12.02 | After split and grouped receipts and vault evidence pass, reverse only the settled Youth transaction. Record the refund's own posting reference, the original transaction ID, unchanged Online and Kids sales and the signed refund event. |

## Candidate setup and evidence

1. Build the held PR preview with `CONTEXT=deploy-preview BRANCH=gp-giving-prep node tools/site-build/build.mjs`. `dist` contains the two GP pages, the pinned Payment Component bundle and a held GP config. The production build excludes these preview files.
2. After the sandbox mapping and target approval, authorize the candidate in the deploy-preview context with `GP_GIVING_SANDBOX_PREVIEW_ENABLED`, `GP_GIVING_SANDBOX_APPROVED_CANDIDATE_SHA`, `GP_GIVING_SANDBOX_PUBLISHABLE_KEY`, `GP_GIVING_SANDBOX_PUBLIC_TOKENIZATION_KEY`, and `GP_GIVING_SANDBOX_MERCHANT_REFERENCE`. The build requires the approved SHA to match its commit and checks the exact preview origin. Use the scope's public keys for browser configuration.
3. Deploy `gp-giving-enrollment` and `gp-giving-checkout` only in the acceptance project. Use `GP_GIVING_SANDBOX_ENABLED`, `GP_GIVING_SANDBOX_PREVIEW_ORIGIN`, `GP_GIVING_SANDBOX_APPROVED_CANDIDATE_SHA`, `GP_GIVING_SANDBOX_TEST_ACTOR_IDS`, `GP_GIVING_SANDBOX_VERIFIED_ROUTES` and `GP_GIVING_SANDBOX_SECRET_VERSION`. Bind the private Payments API and Query key only as `PAYMENTS_4E24856553A44D16A63ABBBB88369101_SANDBOX_V<n>`. Enable the exact verified account and routes in the acceptance configuration after confirming the provider evidence. The journal requires a verified, enabled sandbox account before dispatch.
4. Sign in at the preview checkout, open enrollment, validate the approved fixture, review the case amounts and submit the gift once. Check the same gift for authoritative settlement. If a dispatch is ambiguous, stop and reconcile the same recorded intent and its provider order reference before advancing. The durable journal prevents automatic provider resubmission.
5. Capture the actual private held receipt, provider transaction and settlement evidence, and signed delivery matches using [the harness format](README.md#collecting-evidence). The receipt stays held until the actual authoritative descriptors are available and the adapter can project them. After the required receipt and vault checks pass, the next-round operator may explicitly enable `GP_GIVING_SANDBOX_ADJUSTMENTS_ENABLED` and name the split test donor in `GP_GIVING_SANDBOX_TEST_OPERATOR_IDS`. The reviewed runner can request `refund` using that actor and the same checkout ID and Youth leg ID. The server resolves the original transaction and amount from the ledger. The separately available `void` action requires an eligible original sale still pending settlement. Disable the operator actions after the run.
6. Run `node tools/nmi-sandbox-readiness/check.mjs verify /path/to/private/evidence.json`, then run `node tools/nmi-sandbox-readiness/reconcile.mjs /path/to/private/settlement-evidence.json`. Use `node tools/nmi-sandbox-readiness/check.mjs fixture` for an offline smoke test covering all eight checks.
