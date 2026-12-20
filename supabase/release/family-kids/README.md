# Family Hub Kids · PR #246 production packet

**Hold for DT's release window.** This packet prepares one database change. Production apply and postcheck remain pending until DT returns the results. Keep the PR unmerged through the independent postcheck.

## Verify the reviewed files offline

Use a clean checkout at the approved PR head, Node 22+ and a trusted PostgreSQL 17 client. Start at the repository root. Compare the full commit with the approved SHA. Stop on a mismatch, a dirty checkout or any command error.

```sh
git rev-parse HEAD
git status --porcelain
node supabase/release/family-kids/run.mjs verify
```

The [exact SQL](../../migrations/20261217133400_family_hub_kids.sql) is unchanged from [08148f9](https://github.com/eaglevisiondigital/championlife/blob/08148f96bec2212bffe68edb3c664886881d17e6/supabase/migrations/20261217133400_family_hub_kids.sql). The [runner](run.mjs) checks its SHA-256 before every step.

```text
c193f69d4d9ba0bf88e05e51fb60eff730f931cc4acc3f3d343671d63d115b0a
```

## Step Zero · DT, read-only

First confirm the Supabase dashboard identifies Champion Life Platform, default production branch, ref **exdocjbmylgxssanymjk**. Use the direct endpoint with the trusted Supabase CA in `PGSSLROOTCERT` and a mode-0600 `PGPASSFILE` for `db.exdocjbmylgxssanymjk.supabase.co:5432:postgres:postgres`. Set both to absolute paths outside the checkout. Keep credentials out of the command line and evidence. Use the runner for every database step. A pooler or a pasted SQL fragment bypasses the intended connection proof.

```sh
node supabase/release/family-kids/run.mjs precheck exdocjbmylgxssanymjk
```

1. The shared [connection](../classroom/run.mjs) pins the direct host with TLS `verify-full`. The [target guard](../classroom/target.sql) must first print `exdocjbmylgxssanymjk`, the exact host, database and user `postgres`, and read-only `on`. It also requires port 5432, a TLS backend, the postgres session role and a primary. A “Classroom target check failed” error comes from this shared guard and stops the run before inventory.
2. The [precheck](precheck.sql) inventories matching objects across schemas, including function overloads, and checks migration history. A collision prints the existing objects and history and stops. It checks the Auth, household, Family Hub, staff and Classroom dependencies, privileges and single Champion Life church. No application RPC runs.
3. Require `PASS`, **0 existing objects, 0 matching migrations, 1 Champion Life church**, then `ROLLBACK`. Preserve this transcript. Hold on any discrepancy. Do not drop objects, skip checks or install additional migrations.

### Pre-release inventory · 2026-12-19 UTC

Supabase project metadata returned Champion Life Platform, ACTIVE_HEALTHY, us-west-2 and https://exdocjbmylgxssanymjk.supabase.co. The branch list identified that exact ref as default `main`. The Kids TEST ref `eoaewbocjejdiljemoht` was non-default.

After this identity check, the Supabase connector ran [the inventory](precheck.sql) on the confirmed production project in a repeatable-read, read-only transaction with a 30-second statement timeout and `pg_catalog` search path. The output included the server timestamp and transaction mode. The transaction ended with `ROLLBACK`.

```text
observed_utc                read_only  precheck  existing_family_kids_objects  matching_migrations  champion_life_churches
2026-12-19 00:24:49.058179  on         PASS      0                             0                    1
```

This snapshot precedes the release window. Repeat Step Zero with the direct TLS target guard before applying. No production migration or postcheck ran during preparation.

## Apply once · DT only after approval

Confirm a restore point and an exclusive release window. Pause other schema changes and Kids setup until verification. Run this step separately after Step Zero passes.

```sh
node supabase/release/family-kids/run.mjs apply-after-approval exdocjbmylgxssanymjk
```

The runner repeats Step Zero, rolls back that read-only transaction, then locks the migration ledger and repeats the inventory in the same verified session. It executes only the pinned SQL, records those exact bytes under `20261217133400 / family_hub_kids`, checks the result and commits. The schema reload notification takes effect on commit. The migration seeds branding only. Staff must supply approved weekly content later.

Require the verification results below and a final `COMMIT`. A SQL error before commit stops psql and disconnect rolls back the transaction. If the outcome is uncertain, hold the merge, check the ledger and run the independent postcheck. Do not retry blindly. After a committed discrepancy, protect any new data and review recovery with DT before further changes.

## Independent postcheck · DT, read-only

Run immediately after commit, before staff load any weeks.

```sh
node supabase/release/family-kids/run.mjs postcheck exdocjbmylgxssanymjk
```

Require the same target proof, the [postcheck](postcheck.sql) results below and a final `ROLLBACK`.

| Evidence | Expected result |
| --- | --- |
| `private.family_kids_settings` and `private.family_kids_weeks` | Both tables exist with RLS enabled, no client policies or non-owner grants. |
| `public.family_kids(text,text,jsonb)` and its private counterpart | Public invoker, private definer. Only `authenticated` has non-owner EXECUTE. |
| `private.family_kids_string`, `private.family_kids_content`, `private.family_kids_week` | No non-owner EXECUTE. All five functions match the reviewed bodies, owners and search paths. |
| Final row | `PASS`, verified migration `20261217133400`, one `champion-life` row with Champion Kids, lion, #1265a8, America/Chicago, home, custom and zero weeks. |

Return the reviewed SHA, UTC times, target and inventory output, commit outcome and complete independent postcheck for verification. Redact secrets. **DT merges only after verification.** Immediately after deployment open [sowgo.org/register](https://sowgo.org/register) read-only. Confirm the Minden registration form renders with Living Word Minden. Record UTC time, final URL, status and rendered evidence. Never submit a registration. Hold further releases and report any mismatch or unproven render.

## Rehearse locally

With the backend test dependencies installed, [the rehearsal](../../../tools/backend-tests/family-kids-release.test.mjs) uses only a disposable Unix-socket cluster. It tests target rejection, preconditions, rollback, exact ledger bytes and postcheck failures. Positive local runs omit the production target guard.

```sh
TEST_POSTGRES_BIN="$(pg_config --bindir)" node --test tools/backend-tests/family-kids-release.test.mjs
```
