# Sermon notes release

Run these steps after the owner reviews hosted proof and approves publication. Schema changes and data imports run during that approved release.

## Verify the source booklets

The Netlify deploy published December 6 at commit `e42a00ee47702eb63d697aef84b2d77952d910fe` shows Sunday, December 6, 2026, **Light Be — Part Three**, as current. Its archive contains Wednesday, December 2, **Rich, Refreshed, Blessed — Part Three**, and Sunday, November 22, **Light Be — Part Two**. The two earlier archive entries are still on the legacy host.

On the release checkout, run the read-only verification against the old site before changing its sermon display.

```sh
node tools/sermon-notes/seed.mjs --expect-current light-be-part-three
```

The command checks the live page’s current booklet URL and SHA-256, verifies the three tracked original files, and fetches the exact legacy slash paths. It compares the complete legacy responses to their SHA-256 values from the historical Watch browser test and checks that each response fits the 2 MiB storage limit. If the legacy host cannot be reached from the operator’s network, obtain the original HTML responses and pass `--legacy-dir /path/to/originals`. Use the same relative paths beneath that directory as the `booklets/` paths shown below. A browser re-save can change the bytes and will fail verification.

- November 15, **Light Be — Part One** at `booklets/light-be-part-one/index.html`.
- November 18, **Rich, Refreshed, Blessed — Part Two** at `booklets/wednesday-2026-11-18-service-notes/index.html`.

If the live current changed, reconcile the published commit and its original HTML before proceeding. Update the reviewed inventory with the exact new booklet, metadata, and digest, preserving any service that has moved to the archive. Recheck the release diff and use the confirmed live slug for every command. A missing entry, mismatched digest, or unavailable source blocks the seed.

## Materialize the archive and seed the catalog

1. Add the two verified legacy HTML files to the release checkout. The command creates missing files and checks any existing file’s digest before accepting it. Include both originals in the reviewed release commit. The dynamic route serves their matching stored bytes.

   ```sh
   node tools/sermon-notes/seed.mjs --expect-current light-be-part-three --copy-legacy-files
   ```

2. Verify that the connected production Supabase project is `exdocjbmylgxssanymjk`. Apply `supabase/release/sermon-notes-permission-v1-forward-candidate.sql`, then `supabase/release/sermon-notes-v1-forward-candidate.sql` using the reviewed schema release procedure.

3. Seed from the reviewed checkout before promoting the new public pages. Provide the exact production `SUPABASE_URL` and the server-only `SUPABASE_SERVICE_ROLE_KEY` through the operator environment. Keep credentials out of command arguments and build or browser configuration. The optional `--legacy-dir booklets` reads the two verified copies from step 1.

   ```sh
   node tools/sermon-notes/seed.mjs --expect-current light-be-part-three --legacy-dir booklets --apply
   ```

   The release RPC stores all five originals and their metadata in one transaction. A retry verifies existing records against the same source and leaves a current booklet already selected by the intake in place. Compare the command’s stored current slug with the approved current state before promoting the website. The catalog migration sets `RETENTION_PER_TYPE` to six archived booklets per service type.

4. Use `supabase/release/sermon-notes-provision-owner.sql` with the verified active owner account before enabling staff use. Configure `CHAMPION_SERMON_SUPABASE_URL` and `CHAMPION_SERMON_SUPABASE_PUBLISHABLE_KEY` for production Functions only. Use the existing full-site release process for the reviewed website commit.

5. Give the owner and authorized staff the intake URL at `/staff-sermon-notes.html`. Check both public pages, the current embed, archive links, and the Watch shortcut. Fetch each migrated same-domain booklet by its public URL and compare SHA-256 with the release output. Check that staff without the manage permission cannot submit. Exercise actual publishing and retention with synthetic records on an isolated target.

## Isolated hosted proof

Use the repository's branch-scoped acceptance setup. Pin a reviewed nonproduction Supabase project for the candidate branch in `config/platform/acceptance-targets.json`. Set `CHAMPION_PREVIEW_SUPABASE_URL` and `CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY` for both Builds and Functions, and `CHAMPION_SERMON_PREVIEW_BRANCH` to that same branch for Functions. Apply the candidate SQL there and provision a verified test account with the sermon notes permission. Use synthetic booklets and confirm the hosted sign-in callback for `/staff-sermon-notes.html` before exercising the form.
