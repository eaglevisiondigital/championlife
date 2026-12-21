# Entry 3 · private setup and preflight

**David only.** Use a private, unrecorded terminal with Node.js 22 or 24, the current [draft PR #237](https://github.com/eaglevisiondigital/championlife/pull/237) checkout and the existing acceptance database password. Confirm the reviewed commit with DT before running the helper. Use Eagle Vision partner access to confirm **Champion Life Giving TEST · 1376550 · Test**. Never open a live merchant.

## Before opening key screens

1. From the repository root install the locked tools in a fresh checkout. Prepare a private directory outside the repository. Use the checked-in [route file](../../tools/gp-nmi-readiness/owner-routes.template.json) unchanged. Its only fields are `processor_id` and `proof_reference`. It already contains all four DT-approved destinations. No MID, settlement reference or descriptor is required.

   ```sh
   umask 077
   mkdir -p ../gp-test-run
   npm ci --prefix tools/backend-tests --ignore-scripts --no-audit --no-fund
   node tools/gp-nmi-readiness/owner-stage.mjs --check tools/gp-nmi-readiness/owner-routes.template.json
   ```

2. Open [acceptance database settings](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/database/settings). Require **champion-life-nmi-giving-acceptance**, project `rypmibgtfdynbxcrdtvc`. Under **SSL Configuration → Download certificate**, save the public root CA in PEM format as `../gp-test-run/acceptance-ca.crt`. Keep TLS verification on. No database password reset or settings change is needed.

3. Run the read-only preflight. Enter the acceptance database password for `postgres` at the hidden prompt. It checks a direct TLS connection to `db.rypmibgtfdynbxcrdtvc.supabase.co:5432`, which may require IPv6. A valid API key cannot substitute for the database password.

   ```sh
   node tools/gp-nmi-readiness/owner-stage.mjs --preflight tools/gp-nmi-readiness/owner-routes.template.json ../gp-test-run/acceptance-ca.crt
   ```

   Require **`PREFLIGHT_HELD`**. This confirms access, no prior key entry or checkout, four destinations, six funds and two exact processors. If it fails, check the branch, Node dependencies, CA file, direct network access and target. Stop before entry 1 until it succeeds.

## At entry 3

Follow [David’s checklist](OWNER-KEY-PASS.md). After the preflight, the staging command repeats the held check before requesting the public tokenization key. Enter the acceptance database password, then the **TEST public tokenization key** as four groups of six alphanumeric characters separated by hyphens. Never put either value directly in a command or file.

```sh
node tools/gp-nmi-readiness/owner-stage.mjs --stage tools/gp-nmi-readiness/owner-routes.template.json ../gp-test-run/acceptance-ca.crt
```

The helper binds three parameters over verified TLS. It requires `STAGED_HELD` from the server and independently checks both disabled proofs against the four destinations before committing. A failed read-back rolls back. A second attempt on a staged gateway stops before key entry.

## Verify staging or closure

After a lost connection, an uncertain stage result or an authorized window close, verify the project ref `rypmibgtfdynbxcrdtvc` in the [acceptance SQL editor](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/sql/new). Run [window-status.sql](../../tools/gp-nmi-readiness/window-status.sql) in a fresh read. It returns a single row of booleans and requires no installation.

| Only true field | Required interpretation |
| --- | --- |
| `ready_before_entry` | Original unused configuration. No tokenization proofs exist. |
| `staged_held` | Two proofs exist and the TEST window has never opened. Do not repeat key entry. |
| `closed_after_open` | The complete keyed layout is disabled after a prior opening. Ordinary routes are off and only the two expected routes permit recovery. |

After closing a previously opened window require `closed_after_open=true` and both other fields false. A missing row, unexpected state, or an open window leaves closure unconfirmed. Stop for review. Preserve verification timestamps, sessions and ledger history. Never restage to obtain a different result. Confirm the donor form is unavailable independently and reconcile outstanding transactions. This check cannot authenticate a key, verify external subscriptions or authorize reopening.
