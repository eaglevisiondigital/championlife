# START — Minden confirmation fix on Mac

Use Terminal with Git, Node.js 20 or later, and the deployment operator’s Supabase login. Use a fresh clone so the submit function can resolve its existing `outreach-partner-submit/gateway.mjs` dependency. Check that the printed commit matches the full source SHA recorded in the draft PR before deploying.

```sh
git clone --single-branch --branch codex/r37-4-minden-go-live \
  https://github.com/eaglevisiondigital/championlife.git championlife-minden-fix
cd championlife-minden-fix
git rev-parse HEAD
git status --short
cmp supabase/functions/outreach-registration-confirmations/confirmation.mjs \
  supabase/functions/outreach-registration-submit/confirmation.mjs
```

## Deploy the worker, then the submit function

Run from the repository root. `cmp` should exit successfully and `git status --short` should be empty. The pinned CLI bundles on Supabase, so Docker is optional. Approve each deployment only for `exdocjbmylgxssanymjk` and its named function. The legacy JWT setting is currently off on both functions.

```sh
minden_supabase() { npx --yes supabase@3.5.0 "$@"; }
minden_supabase --version &&
minden_supabase login &&
minden_supabase init &&
minden_supabase functions deploy outreach-registration-confirmations \
  --remote=exdocjbmylgxssanymjk --use-api --no-verify-jwt &&
minden_supabase functions deploy outreach-registration-submit \
  --remote=exdocjbmylgxssanymjk --use-api --no-verify-jwt
```

## Verify the live deploy before resetting the test row

The inventory must show both functions `ACTIVE`, with new versions and `verify_jwt: false` for each. The legacy versions observed for this release were worker 2 and submit 9. Download into a temporary directory and compare the deployed source against the PR checkout. If any check fails, leave the queue row held.

```sh
minden_supabase functions list --remote=exdocjbmylgxssanymjk --output json
minden_readback=$(mktemp -d) &&
(
  cd "$minden_readback" &&
  minden_supabase functions download outreach-registration-confirmations \
    --remote=exdocjbmylgxssanymjk --use-api &&
  minden_supabase functions download outreach-registration-submit \
    --remote=exdocjbmylgxssanymjk --use-api
) && (
  for minden_file in outreach-registration-confirmations/index.ts \
    outreach-registration-confirmations/confirmation.mjs \
    outreach-registration-submit/index.ts \
    outreach-registration-submit/gateway.mjs \
    outreach-registration-submit/confirmation.mjs \
    outreach-partner-submit/gateway.mjs
  do
    cmp "supabase/functions/$minden_file" "$minden_readback/supabase/functions/$minden_file" || exit 1
    printf 'Matched %s\n' "$minden_file"
  done
)
```

## Recover the existing Step 6 test registration

Only after both source and configuration checks pass, take the exact `R-…` reference from the controlled Step 6 test inbox or the operator’s test record. Record the inbox count for that reference before the reset. Substitute the reference in the read-only query below and confirm the single row is `held` at 5 attempts with a null `provider_id`.

```sql
select r.reference, q.state, q.attempts, q.provider_id, q.lease, q.updated_at
from private.outreach_registration_confirmations as q
join public.outreach_event_registrations as r on r.id = q.registration_id
where r.campaign_id = 'd26b8337-d215-42d3-ac3b-c771f7f07db7'::uuid
  and r.reference = 'REPLACE_WITH_STEP_6_REFERENCE';
```

In the production database for `exdocjbmylgxssanymjk`, substitute the same reference in the [Step 3 reset SQL](../../../supabase/release/minden-confirmation-reset-step-6.sql). Run it once and require one returned row with state `pending`, attempts `0` and a cleared lease. The earlier mail calls lacked an idempotency key. The corrected worker uses the same provider key for every retry of this row.

Let the existing one-minute cron job process the row. Rerun the read-only query and record `state = accepted`, `attempts = 1`, a non-null `provider_id` and a null lease. Check the controlled inbox for exactly one additional confirmation for the same reference. Verify the host church and `championlifefwb.com` appear and the personal email addresses are absent from the body. If the queue or inbox evidence differs, record the observed result and leave the row for investigation.
