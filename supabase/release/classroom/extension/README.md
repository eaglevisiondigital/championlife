# Kids Check-In extension for draft #270

**Release held.** David Fowler retains the parent installation decision. This runner has no command to install parent lessons. The checkout still contains migration 28 for integrity verification and disposable testing. A general migration push would bypass the hold. Keep automatic application disabled and do not use a blanket migration push.

## Offline review

Use a clean, reviewed checkout with Node 22+ and PostgreSQL 17 client tools. The frozen 19-file pack and its build output remain unchanged. Use this extension from the checkout because it checks the original files under supabase/migrations. From the repository root, run

```sh
node supabase/release/classroom/extension/run.mjs verify
node supabase/release/classroom/extension/run.mjs verify --calendar
TEST_POSTGRES_BIN=/path/to/postgresql/17/bin node tools/backend-tests/classroom-release.test.mjs
```

Both verification commands check the pinned manifest, 19-file base pack, both SQL checks and all nine migration files offline. The test command uses the backend-test dependencies and disposable clusters on Unix sockets. It rehearses fresh and adoption histories, a failed postcheck, a successful 20–27 transaction and independent verification. Only this local test applies 28 inside a transaction, checks the resulting schema, rolls back and rechecks 27. It never connects to a project.

## Reviewed Family Hub calendar variant

Use the trailing `--calendar` option consistently for the reviewed calendar installation. Without it the runner requires the original Family Hub. There is no automatic fallback. Neither profile installs or replaces the calendar function.

The December 31 baseline at #270 commit 835668c had the adoption history, the exact body from `supabase/release/family-hub-calendar-forward-candidate.sql` and neither Serve Teams dependency. A disposable PostgreSQL 17 adoption database reproduced its complete stage 19 routine and structure fingerprints. The stage 27 calendar fingerprint comes from applying only files 20–27 to that local variant. Both profiles share the original structure pins and complete ledger checks.

The calendar option checks the calendar source file offline and changes only the expected Family Hub body in the in-memory copy of the base postcheck. It requires the corresponding routine fingerprints at 19 and 27 and rejects the Serve Teams table or upcoming helper at either stage. A mismatched calendar, role grant or unrelated routine still stops the operation. The calendar rehearsal checks the original function identity, tuple version, definition and privileges after the eight-file transaction and verifies the parent functions are absent. Calendar support ends at 27, including read-only verification. Migration 28 remains held for David Fowler.

## Stage boundaries

| Stage | Evidence required | Public routines | Private tables with RLS |
|---|---|---:|---:|
| 19 | Original pack postcheck, unchanged staff definitions, extension baseline | 18 | 28 |
| 27 | Files 20–27 recorded exactly, parent version and routines absent | 20 | 29 |
| 28 | All nine recorded, including the parent lesson functions | 21 | 29 |

Counts include Platform Events. The manifest orders files by version. Stage 23 supersedes the walkthrough from 20. Do not reorder or selectively replay files. The baseline requires the reviewed standalone Classroom context. Unrecognized Family Hub definitions, intervening migrations or alternate migration IDs need separate reconciliation.

Catalog fingerprints come from the disposable PostgreSQL 17 rehearsal of both histories. With the search path restricted to pg_catalog, catalog.sql hashes ordered function definitions, owners and effective execute privileges for anon, authenticated and service_role. It also hashes table ownership, RLS flags, columns, defaults, constraints and indexes. Review any discrepancy, including server formatting differences, before changing pins. Never regenerate them from an unverified target. The independent checks also enforce staff definitions, ledger contents, no direct role access or private Classroom policies and enabled person guard and audit triggers.

## Operator contract for a separately authorized release

Only the offline commands above are in scope for this draft. Connected modes take the exact project reference after the mode, followed by `--calendar` only for the verified calendar variant. They reuse the original target proof, direct TLS verification, PostgreSQL password file and root certificate requirements described in the [base instructions](../README.md). The CLI requires the recorded adoption variant. Fresh history is supported only by local tests.

- **precheck** runs read-only verification of stage 19. Confirm the target, the reviewed commit, the current ledger, an independently recoverable backup and a quiet window for receipt validation and attendance indexing.
- **apply-through-27-after-approval** requires separate operator authorization. It repeats the stage 19 proof under ledger and staff locks, verifies object identities, executes eight pinned sources and records their SQL in the same transaction. It uses a five-second lock timeout and a 120-second per-statement timeout. It verifies stage 27 before committing.
- **postcheck** independently checks stage 27 in a new read-only session. Require this result before considering activation. The original pack postcheck is only valid at 19.
- **postcheck-28** is read-only for a future separately reviewed installation. It must reject stage 27. No parent approval switch exists.

A failed statement stops psql and an open transaction rolls back on disconnect. If commit status is uncertain, stop writes and establish the actual stage independently before any retry. Never replay the extension over a partial or unknown history. After commit there is no automatic downgrade. Preserve custody and attendance records, prefer a reviewed forward repair, or restore separately and reconcile subsequent writes before cutover. Dropping the visit note or volunteer table loses data, and the old constraint rejects newer twelve-character tags. Keep parent functionality held until its separate database and application checks pass.
