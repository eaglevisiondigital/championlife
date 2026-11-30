# Round 17 handoff R17-3 · PR #178 scope paths

## Round 16 record

The public Round 16 handoff records both candidate heads, both proof sets, and the full decision. Its conclusions were “**Hosted frontend acceptance stands for both candidates.**”, “**The squash message simulation stands on both exact trees.**”, and “**Authenticated production-build hold readback is still open.**” It assessed both candidates as “**NOT PROVEN.**” The Round 17 lead reported `codex cloud status` exited 1 with `403 Forbidden` and `Domain forbidden` for the separate owner task. The committed record is the source for Round 16 quotations. The task owner can recover any additions from the owner task final. [Round 16 record and decision][r16]

## GitHub scope and protected inventory

GitHub main read `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. PR #178 is open, ready for review and reported mergeable, with base `main` and head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Its live test-merge ref `464a3392c8cf32980bd07f4fabd1521b5fff02b7` names current main and that PR head as parents, and its tree equals Path B. The four files shown in the PR confirm it already carries Path B. [PR files][files] · [GitHub test merge][test-merge] · [Main][main]

| Path | Published candidate head | Exact diff against current main |
| --- | --- | --- |
| A | `codex/r14-3-pr178-path-a` · `c487842c3819117e67c7af639b25d7db69c2cb75` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`. [Candidate A][a] |
| B | `codex/r14-3-pr178-path-b` · `d6f4f104e86746b992710e1f417eda6d5a4ca13b` | The three pages and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. [Candidate B][b] |

Both candidates have current main as their sole parent. GitHub read back both branch heads, and both `git diff --check` commands exited 0. A fresh read-only comparison applied current main's protected-file inventory and overlay to all 449 paths on each tree. [Inventory guard][guard] · [Protected-path overlay][overlay]

```text
main: Protected inventory 449/449 matched. Flagged 0/449.
A: Protected inventory 447/449 matched. Flagged 2/449.
B: Protected inventory 447/449 matched. Flagged 2/449.
bessemer/index.html expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

Both flagged blobs contain the intentional English form edits. The Round 16 record quotes Path A's earlier two-pin diagnostic reaching a separate Bessemer assertion and reporting `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at `huntsville-minimal-safety.test.mjs:53:10`. That assertion permits the three reader-link changes. Path B's diagnostic with the same two pins reconciled returned `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed`. The repository integration/CI owner can clear the pins through an approved base change while preserving the other 447 checks. That owner also needs to reconcile the legacy assertion through the base for the three-file path and refresh and test each chosen candidate against the resulting base. Changing either candidate to carry the inventory update would exceed its named scope. [Round 16 diagnostics][r16] · [Path A legacy assertion][legacy]

Path B extends a whole-file equality assertion for Bessemer. It starts from the pinned production Git blob, applies the three reviewed reader-link replacements and the precise registration copy and JavaScript changes, then compares the result with the checked-out page. The surrounding suite uses an in-process PGlite database, Git blobs and local source fixtures to check the 22 baseline and two Huntsville migrations, rollback, schema and data preservation, RLS and least-privilege grants. The isolated Outreach workflow runs the suite through `npm test`, and `test:huntsville-safety` runs it locally. The earlier exact-tree builds each produced 511 files and `diff -qr` exited 0. The safety file is outside the production publish output. [Path B test diff][b] · [Isolation CI][ci] · [Build evidence][r16]

## CI and hosted acceptance

GitHub's combined-status read for the original PR head returned `netlify/championlifechurch/deploy-preview: success`. The separate Actions isolation run `46269897326` is successful and the job log says `66 minimal migration safety checks passed`. The job explicitly checked out `HEAD is now at 8f8c543 Merge 94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f into f451e09370471ae769e45d8ba6077e87d4d9e89c`. That base precedes current main. The Round 16 record also reports successful `Redirect rules` and `Header rules`, and neutral `Pages changed` with `All files already uploaded by a previous deploy with the same commits.` Both exact candidates returned `statuses: []` and `workflow_runs: []` from the connector. Fresh candidate CI remains open for each path and belongs to the repository integration/CI owner. [PR checks][checks] · [Isolation job][isolation] · [Round 16 check tally][r16]

**Hosted registration frontend acceptance stands for both candidates.** Netlify returned `id: 6b0c22ecd8ca064a7ef8eff5`, `state: ready`, `context: deploy-preview`, and `commit_ref: aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. Current `git diff --exit-code` comparisons on all three form files, between each candidate and both that deploy commit and harness commit `168ea7a43169c89ea6a1f6ebb413657779dae2aa`, each exited 0. GitHub job `141367651942` in run `46269716500` recorded the following from the immutable hosted preview. Browser Auth and inserts were stubbed, and the harness blocked external writes. [Netlify deploy][preview] · [Hosted job][hosted] · [Harness][harness]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

This task's direct GET to the immutable preview at `/bessemer/` exited 56 with `curl: (56) CONNECT tunnel failed, response 403` and `HTTP 000`. A fresh hosted browser run would require the environment owner to enable outbound HTTPS to `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` in effect or the CI owner to supply an authorized hosted runner with that reachability. The archived run and byte comparisons establish the frontend proof recorded above. [Immutable preview][immutable]

## Production-build hold

**The squash message simulation stands for both exact trees.** Netlify documents the commit message marker for skipping branch and production builds. The current parents and trees match the archived one-parent simulations. [Netlify deploy skip][skip] · [Saved simulation][r16]

```text
A tree=f17ecff1cba4312ee4fbebb614029732a8c7c31c
Verified one-parent squash message for 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b: Record registration as a relationship only (#178) [skip netlify]
B tree=d07e816a3947fc6b5fc5707120e43da81d7a3106
Verified one-parent squash message for 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b: Record registration as a relationship only (#178) [skip netlify]
```

**Authenticated production-build hold readback remains open.** The project endpoint returned `currentDeploy.id: 6b0c4de11dd24fb07cc5c9ef`, `state: ready`. The deploy endpoint returned `context: production`, `branch: main`, `build_id: 6b0c4de11dd24fb07cc5c9ed`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked: null`, and `skipped: null`. This identifies the published production build. The project connector omits live build settings. David owns the four-step authenticated settings or equivalent historical skipped-build readback. [Current production deploy][prod] · [Readback procedure][readback]

## David's decision

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update already on the PR?

**Path A.** Carry only the Bessemer and Huntsville English and Spanish HTML changes. They record the registration relationship, keep account access a separate step and retain the resource links. Archived hosted acceptance and the squash marker simulation stand. The base inventory and legacy Bessemer assertion need reconciliation, followed by fresh candidate CI and the authenticated build-hold readback. After a held squash, the registration changes can ship by the normal release path. Preserve the Path B head as an unmerged review record.

**Path B.** Carry the same three pages and the safety-test update. The test permits the exact reviewed Bessemer registration edits and continues to check the rest of the page for equality. Both paths produce the same public build. Archived hosted acceptance and the squash marker simulation stand. The base inventory needs reconciliation, followed by fresh candidate CI and the authenticated build-hold readback. The four-file scope retains the test adjustment for subsequent CI runs. Preserve the Path A head as an unmerged review record.

The recorded 05:39 merge authority and 09:23 build-hold authorization stand. The scope reply is the remaining scope decision. The chosen held squash can proceed after the technical gates clear, under the recorded authority.

Reply **A** for the three pages or **B** for the three pages and test.

## Merge readiness

- **Path A · NOT PROVEN.** The repository integration/CI owner must reconcile both protected pins and the legacy Bessemer assertion through the base, then record green CI on the three-page candidate. David supplies the authenticated hold readback and scope reply `A`.
- **Path B · NOT PROVEN.** The repository integration/CI owner must reconcile both protected pins through the base and record green CI on the four-file candidate. David supplies the authenticated hold readback and scope reply `B`.

[r16]: https://github.com/eaglevisiondigital/championlife/blob/f637ea9746a8c07ee075959865c2cac73473401b/docs/acceptance/round-16/r16-3-pr178-scope-paths.md
[files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/464a3392c8cf32980bd07f4fabd1521b5fff02b7
[main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[a]: https://github.com/eaglevisiondigital/championlife/tree/c487842c3819117e67c7af639b25d7db69c2cb75
[b]: https://github.com/eaglevisiondigital/championlife/commit/d6f4f104e86746b992710e1f417eda6d5a4ca13b
[guard]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/nmi-integration-inventory.mjs#L49
[overlay]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/fixtures/nmi-current-main-protected.json
[legacy]: https://github.com/eaglevisiondigital/championlife/blob/c487842c3819117e67c7af639b25d7db69c2cb75/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[ci]: https://github.com/eaglevisiondigital/championlife/blob/d6f4f104e86746b992710e1f417eda6d5a4ca13b/.github/workflows/outreach-isolation.yml#L20
[checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[immutable]: https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app
[skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback
