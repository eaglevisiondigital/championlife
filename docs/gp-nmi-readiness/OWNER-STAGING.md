# Verify the closed TEST window

**December 23, 2026. Initial staging is complete.** This installation has previously opened. Leave both switches closed. Neither key setup nor the original staging command is appropriate.

## Verify staging or closure

Use the [read-only window check](../../tools/gp-nmi-readiness/window-status.sql) only in the verified acceptance project `rypmibgtfdynbxcrdtvc` for merchant 1376550. Preserve one result row and its timestamp.

| Field | Expected after closure | Meaning |
|---|---|---|
| `ready_before_entry` | false | The unused initial configuration no longer applies. |
| `staged_held` | false | The window has already opened. |
| `closed_after_open` | true | All four ordinary routes are disabled. The two original routes retain recovery capability. |

Independently check both control flags, their matching revision and preserved order history. The last direct read on December 23 showed both flags off at 7 and zero fresh approvals. The next supervised open and close would be 8 and 9. A missing result, changed revision, active flag or lost recovery verification requires review. Preserve every session, attempt, ledger entry and receipt. Never reset history to obtain a different status.

The [preflight tool](../../tools/gp-nmi-readiness/preflight.mjs) uses `bound` for configured and closed. It expects HTTP 200 with sandbox true and availability false, plus HTTP 409 for an unsigned callback. The tool's `held` mode describes unconfigured HTTP 503 responses. Its `open` mode requires the nine choices, two currencies, four frequencies and working Query verification. None of these labels authorizes opening, submission or an adjustment.

[Current checkout checks](PREVIEW-CHECKOUT.md) · [Retired setup reference](https://github.com/eaglevisiondigital/championlife/blob/e447b1223769d160e77074ad8a1380bf04960147/docs/gp-nmi-readiness/OWNER-STAGING.md)
