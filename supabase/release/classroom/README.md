# GP Kids Check-In application pack · HOLD

[Adoption note](ADOPTION.md) · [Original PR #218](https://github.com/eaglevisiondigital/championlife/pull/218)

This draft authorizes no production changes. David runs the pack from his Mac only after DT grades the revision and a separate production release decision is made. No site or Edge deployment, access assignment, delivery or payment operation is included.

## 1. Verify offline

Start in the root of a clean checkout at the reviewed commit. Compare `git rev-parse HEAD` with the full SHA recorded in the draft PR. The pack contains the 19 SQL sources from `a9fca1df2325a00110907189cd440b495c8a095f` under `supabase/release/classroom/migrations/`. Keeping them here leaves the main migration queue unchanged.

Run one block at a time. Stop on any error or unexpected output. Use Node 22 or newer and a trusted PostgreSQL 17 client. The build requires no npm install.

```sh
git rev-parse HEAD
node --version
psql --version
pack="$(mktemp -d)/classroom-pack" &&
node supabase/release/classroom/build.mjs "$pack" &&
cmp supabase/release/classroom/SHA256SUMS "$pack/SHA256SUMS" &&
cd "$pack" &&
shasum -a 256 -c SHA256SUMS &&
node run.mjs verify
```

The build and `cmp` should be silent. Expect 28 `OK` lines, then `Verified 19 ordered migrations and release files. No connection opened.` Keep this Terminal in the new pack directory. The manifest’s last 19 entries follow the reviewed execution order.

| Order | Migration suffixes | Scope |
| --- | --- | --- |
| 01–05 | checkin, family, import, contact, events | Staff and family check-in, Planning Center, private outbox, Platform Events |
| 06–09 | allergy_alert, family_checkout, tag_policy, email_search | Family Hub projection, profiles, batch checkout, tag policy, staff email lookup |
| 10–12 | attendance_summary, capacity_and_comparison, teacher_resources | Reports, capacity and teacher resources |
| 13–16 | walkthrough_adjustments, pickup_review, profile_scope, preprint_review | Security codes, pickup and profile permissions, arrival review |
| 17–19 | immediate_label_review, read_queued_review, puppet_skits | Label review, queued reads, resource categories |

**Use the runner for checks and any later application.** Raw migration 02 contains conditional scheduler creation. The runner removes exactly the block in `deferred-no-show.txt` from its in-memory SQL, aborting on mismatch. The expiry function and read-time expiry checks remain available. Existing jobs are untouched. The separate contact email scheduler and worker are excluded. A scheduler decision requires separate review. Never run a blanket migration push to apply this pack.

Review the backfill in 01. It adds `organization_people.is_child` using active child memberships, temporarily disables two person triggers under the table lock and restores them in the same transaction. Migration 06 replaces the public family wrapper and 07 replaces the staff wrapper. Migration 09 updates the private staff implementation. ACLs reside in each migration. The final `grants.sql` removes managed service-role defaults on late functions while retaining the two service-only email RPCs.

## 2. Verify GP read-only

Reuse the absolute `PGSSLROOTCERT` and `PGPASSFILE` paths from the original precheck in this shell. Use the Supabase root certificate and a mode-0600 password file for `db.exdocjbmylgxssanymjk.supabase.co:5432:postgres:postgres`. Keep passwords outside the command line and pack. The direct endpoint may require IPv6. The runner rejects host overrides and any other ref, discards inherited libpq settings, and requires TLS `verify-full`. Do not substitute a pooler.

```sh
test -r "${PGSSLROOTCERT:?Set PGSSLROOTCERT}" &&
test -r "${PGPASSFILE:?Set PGPASSFILE}" &&
test "$(stat -f '%Lp' "$PGPASSFILE")" = 600 &&
node run.mjs precheck exdocjbmylgxssanymjk --expect-adoption
```

The file checks are silent on success. Expect a target row for `exdocjbmylgxssanymjk`, verified host `db.exdocjbmylgxssanymjk.supabase.co`, database and user `postgres`, read-only `on`. The guard also checks port 5432, session user, primary state and backend TLS. Expect `Prerequisites satisfied, 0/19 Classroom migrations installed` and **`adoption mode`**, followed by `ROLLBACK`. Stop on missing proof, any error or a different mode.

The check covers Auth, People, Family Hub, Member Intake, Outreach, portal dependencies, guards, tenant, roles, history and untracked objects. It compares the complete staff pair using `staff-spec.sql`. Without the optional flag, an empty Classroom baseline enters `fresh mode`. Keep the flag for GP. The pre-existing PR #218 Family Hub projection in 06 is unchanged. Serve Teams or a different baseline blocks this pack.

## 3. David only, after release approval

Confirm the restore point, maintenance window, absence of concurrent DDL and approved commit. The preceding check alone does not authorize an install.

```sh
node run.mjs apply-after-approval exdocjbmylgxssanymjk --expect-adoption
```

Expect the same read-only proof and precheck, then `ROLLBACK` for that proof. The write transaction locks migration history and takes a share lock on the grants table, blocking concurrent writes. It repeats the precheck and compares both object IDs with the proof. It applies 19 versions in order and writes one ledger row of effective SQL per version. Adoption skips all DDL and privilege changes on the existing pair. No grant rows are read or written by the installer. The pack rechecks both definitions and IDs, grants, history and person triggers before committing.

Expect the three RPC rows below, `Verified 19/19 migrations, 28 private RLS tables and 18 public function grants`, recorded mode `adoption mode`, then **`COMMIT`**. A lock wait beyond five seconds, a statement beyond two minutes or any other error before commit aborts the transaction on disconnect. If the connection drops near commit, check history and run the independent check before considering any retry. Hold activation on uncertainty. Do not remove existing objects or retry blindly.

## 4. Confirm independently, read-only

```sh
node run.mjs postcheck exdocjbmylgxssanymjk --expect-adoption
```

Expect the same target proof, the following three grant rows with body hashes, the same verification line and recorded mode, then `ROLLBACK`. This checks the adoption hash in history and the final definitions without invoking the RPCs.

| Public RPC | authenticated | anon | service_role |
| --- | --- | --- | --- |
| `classroom_checkin_family(text,jsonb,uuid)` | t | f | f |
| `classroom_checkin_staff(uuid,text,jsonb)` | t | f | f |
| `classroom_planning_center_import(uuid,jsonb,text)` | t | f | f |

The other public functions are checked too. Only the two email worker RPCs allow service-role execution. No worker or scheduler is installed by this pack.

## Reproduce the rehearsal locally

From a full checkout with the reviewed Git history and PostgreSQL 17 on PATH, run the following. The test uses two disposable Unix-socket clusters. Only the synthetic fixture gets grant inserts. The test uses the real target guard for wrong-target cases and omits that proof only for local positive runs.

```sh
npm ci --ignore-scripts --prefix tools/backend-tests
TEST_POSTGRES_BIN="$(pg_config --bindir)" node tools/backend-tests/classroom-release.test.mjs
```

See `supabase/release/classroom/rehearsal.txt` in the source checkout for test results, both migration 01 hashes and the ordered binary snapshot digests. No production credentials, row identifiers or hosted application results are included.
