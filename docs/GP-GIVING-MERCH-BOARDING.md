# Merch and Bookstore launch routing worksheet

Per David’s December 7, 2026 decision at 12:24 p.m. CST, Merch / Bookstore launches on the SowGo Outreach MID `8494089`. The draft configuration maps `merch-bookstore` directly to `sowgo-outreach` and keeps payments disabled. Events is a deferred placeholder. [Draft designation configuration](../config/platform/champion-life-giving-designations.json)

## Merchant and settlement review

| Field | Launch review |
| --- | --- |
| Business name | Champion Life Church. The public site identifies the legal name as Living Faith. David confirms the legal entity and DBA that apply to retail sales through SowGo Outreach. |
| Public contact | 650 Denton Blvd NW, Fort Walton Beach, FL 32547, and +1 850-778-5322. David confirms the merchant, support and statement contact details for launch. |
| Business activity | Bookstore and church merchandise sales. David provides the goods mix, fulfillment, refund policy, expected volumes, average ticket and maximum ticket. |
| Statement descriptor | Use the exact statement descriptor reported for the transaction by the authoritative processor source. |
| MCC | Confirm the acquiring classification applicable to retail sales through the SowGo Outreach MID. |
| Fee schedule | Confirm the signed pricing that applies to retail sales through the SowGo Outreach MID, including percentage, per-transaction, monthly, one-time, incidental and passthrough terms. |
| Deposit destination | David and Finance confirm the SowGo Outreach settlement bank account through the approved private banking workflow. |
| Processor and MID | Verify the SowGo Outreach processor identifier independently against MID `8494089` and record the result in the private route configuration. |

## Route review

Finance and engineering verify the four processor routes against the owner’s routing inventory. Main Church uses Online, Youth uses Youth, Children’s uses Kids, and SowGo and Merch / Bookstore use Outreach. Verify the processor-to-MID binding and settlement account for each route against current evidence. [Historical NMI route worksheet](NMI-CUTOVER-ACCEPTANCE-CONFIG.toml)

Finance confirms SowGo Outreach settlement independently before release approval. Keep Merch / Bookstore classified as retail and distinguish its ledger and receipt entries from tax-eligible contributions when reconciling the shared settlement destination.
