# GP Kids Check-In · adoption note

**16 December 2026 · HOLD for DT review and David’s release decision.** Production was read only. No pack was applied there.

## What already exists

Supabase identified Champion Life Platform as `exdocjbmylgxssanymjk`, host `db.exdocjbmylgxssanymjk.supabase.co`. The project-scoped comparison used `BEGIN READ ONLY` and `ROLLBACK`. PostgreSQL 17.6 reported database, user and session user `postgres`, read-only `on`, primary, and the `champion-life` tenant. The catalog showed just the pair below and the table’s own index, constraints and types. No matching migration names were recorded. Only counts were read from the grants table.

Both definitions **matched** [migration 01 at PR #218](https://github.com/eaglevisiondigital/championlife/blob/a9fca1df2325a00110907189cd440b495c8a095f/supabase/migrations/20261206000100_classroom_checkin.sql). The comparison used PostgreSQL 17.12 to render the same source locally.

| Object | Matching evidence |
| --- | --- |
| `private.classroom_staff_grants` | Six columns in order. Required `organization_id uuid`, `user_id uuid`, `role text`, `granted_by uuid`, `granted_at timestamptz`. Nullable `revoked_at timestamptz`. Only `granted_at` defaults, to `clock_timestamp()`. |
| Keys and access | PK `(organization_id,user_id)`. Role check permits `station` and `admin`. Organization references `public.organizations(id)`. User and grantor each reference `auth.users(id)`. RLS enabled, zero policies. Both objects owned by `postgres` with no non-owner grants. **5 active grants** across 4 admins and 1 station. |
| `private.classroom_staff_role(p_org uuid, p_actor uuid)` | Returns `text`. SQL, stable, security definer, empty search path. Requires matching organization and actor, no revocation, and `private.people_chain_staff_consistent`. Full `pg_get_functiondef` matched byte for byte, including whitespace. |

Full function definition SHA-256 on both systems
`4435122f04a1f22d666b5870ee9e29a7b0d921d9fbd2739480016eb42e6c1afe`

## What changes

Precheck permits a clean baseline or this exact pair with no other untracked feature objects. David’s `--expect-adoption` also rejects a clean baseline. Partial pairs, drift, extra objects, installed history, Serve Teams or a changed Family Hub baseline stop the pack.

Apply repeats the proof, locks the ledger and existing grants table, and rechecks definitions and identities. Adoption omits both CREATEs, the table’s RLS statement and both ACL changes. It never calls the access-management RPC or writes grant rows. The ledger records the effective SQL for each of the 19 versions. Only 01 has two accepted hashes. The original scheduler deferral, target and TLS checks remain in force.

**Local result** · Both paths verified 19 history rows, 28 private RLS tables and 18 public functions before and after commit. All three required RPCs returned authenticated/anon/service-role `t/f/f`. All five synthetic rows, tuple identities and both object IDs survived forced rollback and successful adoption. See the [Mac runbook](README.md) and the repository’s `rehearsal.txt` for the full test results.
