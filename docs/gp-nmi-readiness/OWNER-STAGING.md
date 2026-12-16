# David’s TEST route and tokenization step

**David only • Champion Life Giving TEST • 1376550.** This step saves four reviewed routes and the public NMI tokenization key in the acceptance database. Giving stays held. Run on your own private machine without screen sharing or terminal recording. Keep the password and key out of chat, shell commands, screenshots, files and clipboard history.

## Before the key session

1. Use this reviewed branch, Node.js 22 or 24, a private terminal and a direct connection to `db.rypmibgtfdynbxcrdtvc.supabase.co:5432`. The Supabase direct endpoint may require IPv6. Have the existing **acceptance database password** ready. This is the password for the project’s `postgres` user. No API key or account login password can replace it.
2. From the repository root, prepare a private folder alongside the checkout. If the locked backend test dependencies are already installed, skip the npm line. Use an empty folder for this session. The copy command preserves a previous route file.

   ```sh
   umask 077
   mkdir -p ../gp-test-run
   cp -n tools/gp-nmi-readiness/owner-routes.template.json ../gp-test-run/routes.json
   npm ci --prefix tools/backend-tests --ignore-scripts --no-audit --no-fund
   ```

3. Open [the acceptance database settings](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/database/settings). Confirm **champion-life-nmi-giving-acceptance** and ref `rypmibgtfdynbxcrdtvc`. Under **SSL Configuration → Download certificate**, save the public root CA in PEM format as `../gp-test-run/acceptance-ca.crt`. Leave project settings unchanged.
4. In the Eagle Vision partner account select **Champion Life Giving TEST**, verify **1376550** and permanent **Test** status. Use the owner’s TEST processor and settlement records for the following five nonsecret strings on each row of `../gp-test-run/routes.json`. Confirm the mapping with NMI or Finance if anything is missing. Keep keys, personal information, bank details and raw statements out of this file.

   | Field | What to enter |
   | --- | --- |
   | `processor_id` | Exact NMI routing identifier for this TEST processor. |
   | `mid_reference` | Verified TEST merchant account reference for this processor. Preserve leading zeros. |
   | `settlement_reference` | Nonsecret reference to the corresponding TEST settlement destination. |
   | `descriptor` | Confirmed statement descriptor for that route. |
   | `proof_reference` | Reference to the reviewed TEST route evidence, such as its private worksheet row ID. |

   Keep the four row names `online`, `youth`, `kids`, `sowgo-outreach`. Online B and Online C already share Online. The four-route rehearsal requires four distinct TEST processor IDs and four distinct MID references. If any are unavailable, leave checkout held. Never borrow a production mapping or use a guessed value.

5. Check the file offline. A pass confirms the expected fields and compatibility with the [reconciliation plan](RECONCILIATION.md). It cannot verify merchant ownership.

   ```sh
   node tools/gp-nmi-readiness/owner-stage.mjs --check ../gp-test-run/routes.json
   ```

## During the session

1. In **Champion Life Giving TEST → Settings → Security Keys** select the **public tokenization** key for NMI’s hosted component. Confirm the merchant and mode again.
2. Run the following command once from the repository root.

   ```sh
   node tools/gp-nmi-readiness/owner-stage.mjs --stage ../gp-test-run/routes.json ../gp-test-run/acceptance-ca.crt
   ```

3. At **Acceptance database password**, enter the acceptance database password. The helper checks TLS, the pinned project host, the platform gateway, the held form and the absence of previous sessions. At **TEST 1376550 public tokenization key**, enter only the public tokenization key. It has four groups of six alphanumerics separated by hyphens. Both entries are hidden. Press Enter after each one or Ctrl+C to cancel.
4. Look for **STAGED_HELD. Four TEST route proofs saved. Checkout remains disabled.** The helper binds merchant `1376550`, the route object and the public key as parameters 1, 2 and 3 of `private.gp_stage_test_merchant`. It checks four held proofs before commit. Record the status and UTC time only. Retain the unchanged private `routes.json` for reconciliation.

**On HOLD or lost connection**, keep checkout closed. Confirm direct connectivity, the correct project CA and database access before retrying. Never disable TLS verification, change the target or reset the database password as a workaround. If the outcome was unclear, check the acceptance project with this read-only query before proceeding. Four held proofs show that staging exists. They do not establish which key was used.

```sql
select count(*) as proof_rows,
       count(*) filter (where not enabled and verified_at is null) as held_rows
from private.nmi_giving_route_proofs
where organization_id='7fd20a07-1839-40fb-a852-3a99dd2cbb10'
  and gateway_id='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'
  and merchant_reference='1376550';
```
