# Classroom Check-In application pack · HOLD

Review artifact for [Kids Check-In #218](https://github.com/eaglevisiondigital/championlife/pull/218) against the Champion Life database. **No production application has been authorized or performed by this build.** No site deploy, Edge deploy, staff access assignment, delivery or payment operation is included.

## Review offline

Build from a full repository checkout with Node 22 or later. The destination must be new.

```sh
node supabase/release/classroom/build.mjs /tmp/classroom-pack
cd /tmp/classroom-pack
sha256sum -c SHA256SUMS
node run.mjs verify
```

If reviewing an extracted pack, start with the last two commands in its root. Verify the archive against the approved commit or independently recorded checksum before trusting the included runner. The ordered manifest is `SHA256SUMS`. Its last 19 entries list the exact source files in execution order. Each file under `migrations/` matches the repository byte for byte.

| Order | Migration suffixes | Scope |
| --- | --- | --- |
| 01–05 | checkin, family, import, contact, events | Staff and family check-in, Planning Center, private outbox, Platform Events |
| 06–09 | allergy_alert, family_checkout, tag_policy, email_search | Family Hub projection, profiles, batch checkout, tag policy, staff email lookup |
| 10–12 | attendance_summary, capacity_and_comparison, teacher_resources | Reports, capacity and teacher resources |
| 13–16 | walkthrough_adjustments, pickup_review, profile_scope, preprint_review | Security codes, pickup and profile permissions, arrival review |
| 17–19 | immediate_label_review, read_queued_review, puppet_skits | Label review, queued reads, resource categories |

**Use the runner for checks and any later application.** Raw migration 02 contains conditional scheduler creation. The runner removes exactly the block in `deferred-no-show.txt` from its in-memory SQL, aborting on mismatch. The expiry function and read-time expiry checks remain available. Existing jobs are untouched. The separate contact email scheduler and worker are excluded. A scheduler decision requires separate review. Never run a blanket migration push to apply this pack.

Review the backfill in 01. It adds `organization_people.is_child` using active child memberships, temporarily disables two person triggers under the table lock and restores them in the same transaction. Migration 06 replaces the public family wrapper and 07 replaces the staff wrapper. Migration 09 updates the private staff implementation. ACLs reside in each migration. The final `grants.sql` removes managed service-role defaults on late functions while retaining the two service-only email RPCs.

## Target and prerequisites

Only the direct PostgreSQL endpoint `db.exdocjbmylgxssanymjk.supabase.co:5432` is eligible. This ref is pinned in `tools/tenant-auth/invite.mjs`. Compare it to the approved Supabase project independently. Use a trusted `psql` 17 binary, Node 22+, the Supabase server root certificate in `PGSSLROOTCERT`, and a mode-0600 `PGPASSFILE` for this exact host, port, database and user. Keep credentials outside the pack and command line. The operator needs direct endpoint connectivity, including IPv6 where applicable.

The runner rejects any different project argument and host overrides, builds a clean libpq environment, and requires TLS `verify-full`. The first SQL verifies psql's connected host and port, backend TLS, database and role `postgres`, primary state and a read-only transaction. Only then does it inspect prerequisites. A pooler, unverified certificate, unexpected target, missing proof or error stops the session.

After separate authorization for a read-only check, run the following from the reviewed pack.

```sh
node run.mjs precheck exdocjbmylgxssanymjk
```

Record the printed target and 0/19 result. This checks PostgreSQL 15+, Auth, People, Family Hub, Member Intake write context, Outreach and portal dependencies, grants, triggers, tenant, existing Supabase history and conflicting objects. Any missing prerequisite or drift requires a separate review. **Stop if Serve Teams is already installed.** Both drafts replace the shared Family Hub projection. This pack requires the original Family Hub body. A combined rollout also needs the reconciled Family Hub migration after both features. This standalone pack contains no Serve Teams SQL.

## Future application only after a separate production release decision

Confirm the restore point, maintenance window and absence of concurrent DDL before considering a release. A release operator can invoke `node run.mjs apply-after-approval exdocjbmylgxssanymjk` after approval. A successful offline verification or precheck alone grants no release authorization.

The same psql session repeats the read-only target proof and precheck. It then locks the migration ledger, repeats the prerequisites, applies the 19 files in one transaction, records version, name and effective SQL per file, closes residual grants, and runs the postcheck before commit. Lock timeout is five seconds and statement timeout is two minutes. A failure before commit aborts the transaction. If a connection drops near commit, use the read-only postcheck and inspect history before any retry. On post-commit issues, hold activation and review a forward repair or restore with the owner. Dropping these tables would destroy attendance and family records.

After any authorized application, capture the independent read-only result.

```sh
node run.mjs postcheck exdocjbmylgxssanymjk
```

Expect 19 matching history rows, 28 private RLS tables, enabled person guards, 18 public functions with scoped grants and one result row per required RPC. The script checks the final bodies, security modes, search paths and effective permissions without invoking the RPCs. Each of the three below must allow authenticated execution and deny anonymous and service-role execution. Business authorization remains inside the functions.

| Public RPC | Signature | Final source |
| --- | --- | --- |
| `classroom_checkin_family` | `text,jsonb,uuid` | 06 |
| `classroom_checkin_staff` | `uuid,text,jsonb` | 07, with private handler from 09 |
| `classroom_planning_center_import` | `uuid,jsonb,text` | 03 |

## Local reproduction

From the repository root after installing the locked backend test dependencies, set `TEST_POSTGRES_BIN` to the PostgreSQL 17 bin directory and run `node tools/backend-tests/classroom-release.test.mjs`. This creates a disposable Unix-socket cluster, rehearses the exact application SQL and rollback, and verifies refusal of wrong targets, missing prerequisites, altered definitions, grants and history. The test never connects to a hosted project. It cannot certify production schema, credentials or connectivity.
