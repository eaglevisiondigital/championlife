# Merch and Bookstore boarding worksheet

The draft designation `merch-bookstore` requires a dedicated merchant destination and its own settlement MID. The draft configuration has a null MID, keeps payments disabled and defines no fallback. Outreach uses its own destination. Events is a deferred placeholder. [Draft designation configuration](../config/platform/champion-life-giving-designations.json)

## Merchant application

| Field | Draft entry or approval needed |
| --- | --- |
| Business name | Champion Life Church. The public site identifies the legal name as Living Faith. David confirms the legal entity, DBA, tax ID and application signer in the private boarding form. |
| Public contact | 650 Denton Blvd NW, Fort Walton Beach, FL 32547, and +1 850-778-5322. David confirms the merchant, support and statement contact details for the application. |
| Business activity | Proposed bookstore and church merchandise sales. David provides the goods mix, fulfillment, refund policy, expected volumes, average ticket and maximum ticket. |
| Statement descriptor | Proposed `CHAMPION LIFE BOOKSTORE`, 23 characters including spaces. Confirm NMI and acquiring bank approval. |
| MCC | Pending acquiring classification. Consider `5942` (Book Stores) only if it matches the primary sales activity. Submit the goods mix to obtain the approved MCC. |
| Fee schedule | Pending David's signed Champion Life pricing ruling or the matching signed merchant pricing schedule. Confirm the percentage, per-transaction, monthly, one-time, incidental and passthrough terms before boarding. |
| Deposit destination | David and Finance confirm the dedicated settlement bank account through the approved private banking workflow. |
| Processor and MID | Pending NMI boarding and independent readback. Record the approved processor identifier and distinct settlement MID in the private route configuration. |

## Route review

Finance and engineering verify the four existing designations against the owner's routing inventory. Main Church uses Online, Youth uses Youth, Children's uses Kids, and SowGo uses Outreach. Each destination needs its own verified processor-to-MID binding and settlement account. The historical route worksheet does not authorize current account mappings or routing changes. [Historical NMI route worksheet](NMI-CUTOVER-ACCEPTANCE-CONFIG.toml)

After boarding, finance configures the dedicated `merch-bookstore` destination and confirms settlement independently before any release approval. Merch is retail and stays separate from tax-eligible contributions. This worksheet makes no hosted change.
