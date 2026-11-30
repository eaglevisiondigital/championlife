# R14-3 PR #178 scope paths

Both candidate branches are published and independently read back from GitHub. PR #178 remains open at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` and GitHub main remains `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. GitHub reports `state: open`, `merged: false`, `mergeable: true`, and `draft: false`. R14-2 confirmed its hosted gate stopped the #179 completion and main stayed at this head. [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178) · [Main baseline](https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b)

## Round 13 record

R14-1 and R14-3 independently established the committed R13-4 record at GitHub-verified head `0262adc00d86a692aef25440003d5fd6af135c23`. R14-1's owner-task lookup for `6b0cf5aa-9a7c-83ea-a980-0f6dbee43011` returned `403 Forbidden … body=Domain forbidden`, leaving the owner final unavailable. The following text is from the committed R13-4 record. [R13-4 registration merge hold](https://github.com/eaglevisiondigital/championlife/blob/0262adc00d86a692aef25440003d5fd6af135c23/docs/acceptance/round-13/r13-4-registration-hold.md)

> **Include `tools/backend-tests/huntsville-minimal-safety.test.mjs`.** The test continues to enforce exact equality with the Bessemer baseline except for the three reviewed reader-link changes and the relationship-only registration edits. Current test output was `66 minimal migration safety checks passed`.
>
> **Exclude `tools/backend-tests/huntsville-minimal-safety.test.mjs`.** The application diff contains only the three registration HTML files. The old exact Bessemer assertion would remain and rejects the relationship-only edits. Combining the three HTML files with the unchanged main test returned exit 1 and `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at that test's line 53. Exclusion requires separately resolving the assertion and obtaining a green head before merge.

R13-4 preserved the four mechanism results from R12 in order. “Hold unproven.” “Hold unproven.” “Netlify's deploy lock freezes publishing while allowing builds, which would not satisfy the requested build hold.” “Hold unproven.” Its own production readback concluded “No production-specific hold has been proven.” The R13-4 failed integration output was `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`, actual `7351ff55988644cf4fd53c9ce30375c211e55dc1`, expected `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f`.

> Squash merge requires the recorded scope ruling, authenticated production-build hold evidence, and a green candidate on current main after reconciliation of the protected source inventory. An exclusion decision also requires resolving the older Bessemer assertion for the three-file candidate.

## GitHub scope and protected inventory

GitHub's PR changed-filenames read returned four paths. This agrees with the committed R13-4 record and corrects the bundle's three-file description of the existing PR. The test is included in the existing PR diff. GitHub's PR metadata returned `base_sha: f451e09370471ae769e45d8ba6077e87d4d9e89c`, the same as the independently computed merge base. The fetched GitHub test-merge commit `464a3392c8cf32980bd07f4fabd1521b5fff02b7` explicitly names current main as first parent and `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` as second. Its tree `d07e816a3947fc6b5fc5707120e43da81d7a3106` exactly equals the fresh local merge-tree result and Path B's tree. [GitHub comparison](https://github.com/eaglevisiondigital/championlife/compare/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b...94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f)

| Path | GitHub branch and read-back | Exact changes from current main |
| --- | --- | --- |
| A | [`codex/r14-3-pr178-path-a`](https://github.com/eaglevisiondigital/championlife/tree/codex/r14-3-pr178-path-a), `c487842c3819117e67c7af639b25d7db69c2cb75` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` |
| B | [`codex/r14-3-pr178-path-b`](https://github.com/eaglevisiondigital/championlife/tree/codex/r14-3-pr178-path-b), `d6f4f104e86746b992710e1f417eda6d5a4ca13b` | The three Path A files plus `tools/backend-tests/huntsville-minimal-safety.test.mjs` |

Both exact heads passed `git diff --check`. On current main, `npm run test:huntsville-safety --prefix tools/backend-tests` exited 0 with `66 minimal migration safety checks passed`. Both candidate heads exited 1 with the same content failure before the Bessemer-specific test code executes.

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
    at verifyIntegrationInventory (.../tools/backend-tests/nmi-integration-inventory.mjs:68:15)
  actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1'
  expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f'
```

The cause is item (i). The PR deliberately changes Bessemer's confirmation and guidance copy, removes the signup OTP call and registration writes to browser storage, and retains the relationship record insert and resource links. Both scope paths carry that exact Git diff. Main gained PR #180 after the branch point, so the shared migration-order module now evaluates the NMI integration guard when the safety test imports it. The guard compares the actual candidate blobs against its pinned production inventory, including an overlay pinned to the pre-#180 production commit. Its Bessemer expectation equals current main byte for byte. The flag identifies an intentional PR edit. [PR diff](https://github.com/eaglevisiondigital/championlife/pull/178/files) · [Guard](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/nmi-integration-inventory.mjs#L49)

A read-only comparison of all 449 guarded paths against each candidate returned `Protected inventory 447/449 matched. Flagged 2/449.` The other flag on both is `huntsville/index.html`, expected `35bd1f73473f54c48ce8fada01571570aa28c4b4`, actual `8bd8215d759111c14aafcba9684c0c0de6ff5250`. In separate detached diagnostic worktrees, substituting just those two expected hashes proved the following:

- Path A exits 1 with `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at `huntsville-minimal-safety.test.mjs:53:10`. The unchanged legacy Bessemer assertion permits the three exact King Kind reader-link changes only.
- Path B exits 0 with `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed`.

The diagnostic overlay has no published ref. The repo integration/CI owner needs to reconcile those two expectations narrowly, preserve the other 447 protected comparisons, and obtain fresh green checks for the eventual selected tree. Path A also needs a separate resolution of the legacy assertion while preserving its three-file PR scope.

Path B's test runs against an in-process PGlite database and checked-out Git/source files. It checks the exact 22 migration baselines plus two Huntsville migrations, transactional rollback and preservation, expected tables and RPCs, RLS and least-privilege grants, and reviewed production-source preservation. Its only change narrows the Bessemer equality exception to the three previously reviewed reader links and exact registration-only replacements. GitHub CI runs it through the Outreach isolation workflow's `npm test` and it can also run locally as `test:huntsville-safety`. Both local `CONTEXT=production node tools/site-build/build.mjs` runs reported `files: 511` and `backend: unchanged-production-default`. The test file was absent from both output directories, both builds reproduced the three source pages byte for byte, and recursive comparison of the two output trees exited 0. [Path B test diff](https://github.com/eaglevisiondigital/championlife/commit/d6f4f104e86746b992710e1f417eda6d5a4ca13b) · [Outreach CI](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/.github/workflows/outreach-isolation.yml)

## Hosted registration acceptance and build hold

GitHub returned archived isolation job `141368225450` on run `46269897326` with conclusion `success`. Its downloaded log contains `66 minimal migration safety checks passed`. The current PR head's combined-status read also returned `netlify/championlifechurch/deploy-preview: success`. GitHub returned `workflow_runs: []` and `statuses: []` for each refreshed candidate head. [Archived isolation CI](https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450)

Netlify independently read back ready immutable preview `6b0c22ecd8ca064a7ef8eff5` as deploy-preview on original PR commit `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. GitHub returned these lines from the archived hosted Chromium job. [Archived Chromium CI](https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942) · [Archived Netlify deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5)

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

On each candidate, comparing all three pages against the immutable deployed commit and harness commit `168ea7a43169c89ea6a1f6ebb413657779dae2aa` with `git diff --exit-code` returned exit 0 for both comparisons. The archived hosted acceptance consequently stands for the unchanged form bytes on both refreshed paths. The harness uses browser-local database and Auth stubs and blocks external writes. A fresh request to the same archived preview returned `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000`. A fresh hosted rerun, if needed, belongs to the hosted acceptance engineer on a runner with access to the immutable preview. [Archived harness](https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs)

Netlify documents that a Git-triggered branch or production deploy is skipped when its commit message includes `[skip netlify]`. Each published candidate has that marker. A disposable Git object simulated each candidate as a one-parent squash of its exact tree onto verified main with the intended final message. Neither object was added to a branch. Both marker assertions and tree/parent checks exited 0. [Netlify skip procedure](https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview)

```text
A tree=f17ecff1cba4312ee4fbebb614029732a8c7c31c
Verified one-parent squash message for 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b: Record registration as a relationship only (#178) [skip netlify]
B tree=d07e816a3947fc6b5fc5707120e43da81d7a3106
Verified one-parent squash message for 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b: Record registration as a relationship only (#178) [skip netlify]
```

The proof establishes the candidate trees and documented marker input for both future squash commits. Actual production-side enforcement remains open. After both pushes, Netlify still showed live production deploy `6b0c4de11dd24fb07cc5c9ef`, ready, production/main, build `6b0c4de11dd24fb07cc5c9ed`, commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked: null`, `skipped: null`, and the deploy list reported `hasActiveDeploys: false`. The project connector omits live build settings. R14-4's read-only project API and settings page requests both returned `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000`. David's authenticated Netlify session owns the four-step readback in R14-4. His 09:23 hold authorization covers the later merge event. [Current Netlify production deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef) · [Recorded four-step readback](https://github.com/eaglevisiondigital/championlife/blob/0262adc00d86a692aef25440003d5fd6af135c23/docs/acceptance/round-13/r13-4-registration-hold.md#outstanding-decision-and-session-procedure)

## David's decision

Should PR #178 carry only the three registration pages, or should it also carry the Huntsville safety-test update?

**Path A.** The merge records relationship-only registration on Bessemer and Huntsville in English and Spanish. It keeps the existing safety test in the PR base. The archived hosted Chromium acceptance applies to the identical page bytes and the planned squash marker passed simulation. The two protected expectations and the legacy Bessemer assertion still require engineer resolution. If chosen, keep the Path B head as a review record and leave it unmerged.

**Path B.** The merge carries those same three pages and the safety-test update already on PR #178. Future CI permits the exact reviewed Bessemer registration edits and continues to enforce equality for other Bessemer content. Both paths produce the same 511-file local build. The archived hosted Chromium acceptance applies to the identical page bytes and the planned squash marker passed simulation. The two protected expectations still require engineer resolution. If chosen, keep the Path A head as a review record and leave it unmerged.

The 05:39 merge authority and 09:23 production-build hold authorization stand. The scope word is the only remaining **scope decision**. Execution still requires the technical gates below and the authenticated Netlify readback (David item (b)). The eventual approved squash uses the held build mechanism. Registration publication follows the normal release path.

Reply **A** for the three registration pages or **B** for the three pages plus the test.

## Merge readiness

- **Path A** needs David's `A`, the repo integration/CI owner's two-path protected-inventory reconciliation and separate legacy Bessemer assertion resolution with fresh green checks, and David's authenticated Netlify hold readback.
- **Path B** needs David's `B`, the repo integration/CI owner's two-path protected-inventory reconciliation with fresh green checks, and David's authenticated Netlify hold readback.
