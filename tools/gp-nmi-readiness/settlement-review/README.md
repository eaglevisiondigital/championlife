# Held TEST migration and rollback for PR 237

**Review only.** Target Supabase project `rypmibgtfdynbxcrdtvc`, sandbox merchant `1376550`. No automation runs this directory. No new gift, checkout opening, payment recovery, email dispatch, production change or switch is authorized by this package.

[settlement.sql](settlement.sql) contains one atomic statement. The forward and reverse paths share the same seven checked replacements. [readback.sql](readback.sql) returns one redacted state row. Keep the current donor and receiver packages and their exact file hashes available for restoration. Verify the actual project independently before a future authorized change. A mode string only selects a path.

## How to review

Every step uses a separate transaction as the database owner. Start the indicated transaction, set `gp.review_237` with **SET LOCAL** to exactly the listed value and include the complete settlement statement. Include the independent read in both inspection modes. Compare the results before allowing a change or committing it. On any error, roll back and stop. Never use a persistent session setting.

| Order | Transaction | Mode | Expected result |
| --- | --- | --- | --- |
| 1 | READ ONLY | `rypmibgtfdynbxcrdtvc/1376550/verify-before` | Original functions match, three new functions and three event relations absent. Save the independent read. |
| 2 | Read/write, only after separate TEST approval | `rypmibgtfdynbxcrdtvc/1376550/apply` | Closed revision 7 rechecked under lock. Forward changes and postconditions succeed together. |
| 3 | READ ONLY | `rypmibgtfdynbxcrdtvc/1376550/verify-after` | Three new private functions and three event relations present. Three pre-existing bodies have their expected new fingerprints. |
| 4 | Read/write, only for separately approved rollback before activity | `rypmibgtfdynbxcrdtvc/1376550/rollback` | Restore the original definitions and remove only the unused additions. |
| 5 | READ ONLY | `rypmibgtfdynbxcrdtvc/1376550/verify-before` | Every independent field, including all original hashes, equals step 1. |

On every read require both revisions at 7, checkout, form and account disabled, closed layout true, one review attempt, the same nonempty review digest, zero fresh requests, events, ledger postings, receipts and outbox entries. The nine linked options and the protected evidence tuple are checked separately inside the statement. Never copy a donor address or order identifier into a migration. Only database-resolved UUIDs from the verified tuple can be substituted into the reviewed SQL.

## Forward and reversal order

1. Validate the project marker, merchant, sandbox controls, saved body and role fingerprints, receipt guards, layout, pending review, and lack of any fresh activity. Require a fresh comparison against the saved installation. Catalog formatting, role or schema drift requires a new review.
2. Add three private helpers for checking a delivered original, appending an immutable revised receipt and claiming the revision with the original gateway order as the ninth argument. The supervised destination must match the protected checkout, the new checkout, the original outbox and the revised outbox.
3. Add private event markers and lookup reservations with row security, immutable triggers, unique claims and a scope view for the single fresh USD 5.00 one-time General Offering test. No new public method or access grant is added.
4. Update the execution function to require the approved full refund of the delivered gift, preserve v1, append v2 with a held outbox, verify the recovery parent and expose the original gateway order to the adjustment adapter. Update the receiver service to reserve at most one matching settlement lookup. Update the finance queue to include unverified captures. Verify the resulting bodies, access, event object definitions and unchanged protected evidence.
5. Keep checkout closed. Database changes alone do not install the paired Edge changes. Any subsequent TEST installation must review both together. Receipt claims require separate approval and the [operator evidence check](../claim-bound.sql). Verification does not use that claim statement.

For rollback, keep checkout closed, stop new work, and restore the matching prior Edge packages under separate approval before removing SQL they need. Recheck the installed fingerprints and zero activity. The reverse path restores the report, receiver service, then execution changes in reverse order. It checks owner, grants, configuration and resulting definitions, removes the claim, revision and origin helpers, drops the scope view, and removes the empty reservation and marker tables using RESTRICT. Any changed trigger, dependency, unexpected grant, new request or retained event stops the reversal. Preserve all financial history. If a checkout opened or any activity exists, keep intake held and prepare a separate data-preserving recovery plan. Never clear records to force these preconditions.

## Offline evidence

A disposable PostgreSQL 17.11 fixture reconstructed the held state using synthetic identifiers. Only the protected tuple digest in the statement was substituted for the synthetic run. Both read-only modes, independent reads, forward change, reverse change and exact catalog and evidence restoration passed. Fourteen refusals or interruptions retained the checked state, including wrong direction, missing setting, mismatched identity, changed grant or trigger, open or mixed controls, retained activity and replay. A signed event before the synthetic sale reply settled on one linked read. The approved full refund preserved the original and created a held revision with zero remaining. Two workers contended for each reservation and only one owner succeeded. Hosted installation, gateway evidence and actual delivery remain unverified.
