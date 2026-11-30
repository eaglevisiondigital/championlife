# R15-3 · PR #178 scope paths

## Round 14 record and current refs

R15-1 recovered the complete committed R14-3 record from GitHub at `3ffc7511e3def452a3d466a6fbeb1259e59ae2c3`. Its inventory diagnosis, candidate table, per-path proof results, and packaged decision are preserved verbatim in the linked sections. The owner-task final `6b0d6ac7` is a record gap. R15-1 received `403 Forbidden`, `content-type=text/plain`, `body=Domain forbidden` on the owner-task lookup. The task owner can supply the uncompressed final from Codex task history. The following R14-3 findings are directly recoverable from the committed record. [R14-3 complete record][r14-3] · [R14-3 inventory diagnosis and candidate proofs][r14-inventory] · [R14-3 archived decision text][r14-decision]

> The cause is item (i). The PR deliberately changes Bessemer's confirmation and guidance copy, removes the signup OTP call and registration writes to browser storage, and retains the relationship record insert and resource links. Both scope paths carry that exact Git diff. Main gained PR #180 after the branch point, so the shared migration-order module now evaluates the NMI integration guard when the safety test imports it. The guard compares the actual candidate blobs against its pinned production inventory, including an overlay pinned to the pre-#180 production commit. Its Bessemer expectation equals current main byte for byte. The flag identifies an intentional PR edit.

> A read-only comparison of all 449 guarded paths against each candidate returned `Protected inventory 447/449 matched. Flagged 2/449.`

> The archived hosted acceptance consequently stands for the unchanged form bytes on both refreshed paths.

> The proof establishes the candidate trees and documented marker input for both future squash commits. Actual production-side enforcement remains open.

GitHub returned `state: open`, `merged: false`, `draft: false`, `mergeable: true` on PR #178, head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Its changed-filenames read returned `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`, and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. This confirms R14-3's correction to the bundle's three-file description. The connector's PR base SHA is its historical merge base `f451e09370471ae769e45d8ba6077e87d4d9e89c`. The current test-merge ref `464a3392c8cf32980bd07f4fabd1521b5fff02b7` names `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` as first parent and `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` as second parent. Its tree `d07e816a3947fc6b5fc5707120e43da81d7a3106` equals Path B's tree. GitHub's `refs/heads/main` read returned `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, consistent with R15-2's PR #181 merge stop. Each Round 14 candidate already has that parent, so each stands on current main. [PR #178 files][prfiles] · [Current test merge][test-merge] · [Main][main]

| Path | GitHub branch and exact SHA | Changes from current main |
| --- | --- | --- |
| A | [`codex/r14-3-pr178-path-a`][path-a], `c487842c3819117e67c7af639b25d7db69c2cb75` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` |
| B | [`codex/r14-3-pr178-path-b`][path-b], `d6f4f104e86746b992710e1f417eda6d5a4ca13b` | The same three pages and `tools/backend-tests/huntsville-minimal-safety.test.mjs` |

GitHub Actions and combined-status reads on the original PR head returned four successes and one neutral. `Redirect rules` `141368691233`, `Header rules` `141368689137`, `isolation` `141368225450`, and `netlify/championlifechurch/deploy-preview` succeeded. The `Pages changed` check `141368687337` was neutral with “All files already uploaded by a previous deploy with the same commits.” This supersedes the literal “all passed” wording in the bundle. GitHub returned `total_count: 0`, `workflow_runs: []`, and `statuses: []` for each candidate head. The isolation run on the original PR logged `66 minimal migration safety checks passed`. A fresh green CI result on a candidate remains open. [Original-head check runs][gh-checks] · [Isolation run][isolation] · [Preview][preview]

## Path A · Three registration pages

`git diff --check HEAD^ HEAD` exited 0. Main's protected inventory matched `449/449`, and its `npm run test:huntsville-safety --prefix tools/backend-tests` exited 0 with `66 minimal migration safety checks passed`. The same command on Path A exited 1. The independent full inventory comparison checked every protected path and reported the following. [Protected inventory guard][guard] · [Path A tree][path-a]

```text
Protected inventory 447/449 matched. Flagged 2/449.
bessemer/index.html expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
```

A detached diagnostic changed only those two fixture expectations for the duration of the run. It reached the legacy Bessemer source test and exited 1 with `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at `huntsville-minimal-safety.test.mjs:53:10`. That assertion allows precisely the three previously reviewed reader-link changes. The repo integration/CI owner must reconcile both pinned page expectations and separately resolve that assertion without adding a fourth file to Path A, then record green CI against the resulting candidate on current main. [Legacy assertion][legacy] · [Round 14 diagnosis][r14-inventory]

The authenticated build-hold readback remains open. The previously simulated marker matches this exact candidate, and the archived hosted acceptance stands for all three page bytes. See the quoted evidence below. [Round 14 hold proof][r14-hosted] · [Archived Chromium job][chromium]

## Path B · Three registration pages and the safety test

`git diff --check HEAD^ HEAD` exited 0. In a fresh detached run, `npm run test:huntsville-safety --prefix tools/backend-tests` also exited 1 with `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`. Its independent full comparison returned the same `Protected inventory 447/449 matched. Flagged 2/449.` and both identical expected and actual blob pairs quoted for Path A. The detached diagnostic overlay for the two expectations only then exited 0 with the following. The published candidate ref retains its exact four-file scope. The repo integration/CI owner must reconcile those pinned page expectations while preserving the other 447 checks, then record green CI against the resulting candidate on current main. [Path B tree][path-b] · [Protected inventory guard][guard]

```text
PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration
66 minimal migration safety checks passed
```

The added file change extends a byte-equality assertion for `bessemer/index.html`. It builds expected content from the pinned production Git blob, applies the three reviewed reader-link replacements plus exact relationship-only copy and JavaScript replacements, and checks the checked-out file against that expectation. The surrounding suite uses an in-process PGlite database and on-disk source and Git fixtures. It exercises the exact 22 baseline and two Huntsville migrations, transaction rollback, schema and data preservation, expected tables and functions, RLS, and least-privilege grants. `Isolated Outreach candidate` runs the suite through `npm test`, and `test:huntsville-safety` runs it locally. The test lives outside the publish manifest. Both local production-context builds emitted `"files":511` and `"backend":"unchanged-production-default"`. The test-file absence checks and the three source-to-output byte comparisons all passed, and `diff -qr` between the two `dist` trees exited 0. [Path B test diff][path-b-commit] · [Outreach CI][outreach-ci] · [Build public manifest][manifest]

The authenticated build-hold readback remains open. The previously simulated marker matches this exact candidate, and the archived hosted acceptance stands for all three page bytes. See the quoted evidence below. [Round 14 hold proof][r14-hosted] · [Archived Chromium job][chromium]

## Hosted acceptance and production-build hold

Netlify's fresh deploy read returned `id: 6b0c22ecd8ca064a7ef8eff5`, `state: ready`, `context: deploy-preview`, and `commit_ref: aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` for the immutable preview. This resolves the deploy lookup R14-4 reported as `Failed to fetch API: 404`. For each candidate, `git diff --exit-code` over all three pages against that deploy commit and against harness commit `168ea7a43169c89ea6a1f6ebb413657779dae2aa` exited 0. The hosted form proof therefore stands for both heads through exact source equality. The archived runner rendered real hosted pages and stubbed auth and inserts inside the browser so the synthetic submission could prove the UI behavior with no external write. The downloaded GitHub hosted job `141367651942`, run `46269716500`, returned these exact PASS lines. [Immutable hosted preview][immutable] · [Netlify deploy detail][preview] · [Hosted Chromium job][chromium] · [Archived harness][harness]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

David's 09:23 CST authorization covers the eventual squash event. Netlify documents `[skip netlify]` anywhere in a Git commit message as a way to skip a production or branch deploy. R14-3's one-parent squash simulation stands on both exact heads and verified these inputs. [Netlify skip documentation][netlify-skip] · [R14-3 simulation record][r14-hosted]

```text
A tree=f17ecff1cba4312ee4fbebb614029732a8c7c31c
Verified one-parent squash message for 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b: Record registration as a relationship only (#178) [skip netlify]
B tree=d07e816a3947fc6b5fc5707120e43da81d7a3106
Verified one-parent squash message for 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b: Record registration as a relationship only (#178) [skip netlify]
```

The current Netlify project read returned `currentDeploy.id: 6b0c4de11dd24fb07cc5c9ef`, `state: ready`. The deploy detail returned `context: production`, `branch: main`, `build_id: 6b0c4de11dd24fb07cc5c9ed`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked: null`, and `skipped: null`. These fields verify the published deploy. The project endpoint excludes live build settings. R14-4's read of the settings and site API returned `curl: (56) CONNECT tunnel failed, response 403`, `HTTP 000`, exit `56`. The authenticated Netlify production-specific control or equivalent historical skip record remains a named gap. David owns that readback in his Netlify session under the four-step procedure. [Current production deploy][prod] · [R14-4 production-build hold readback][r14-hold] · [David's four-step procedure][readback]

## David's decision

Should PR #178 carry only the three registration pages, or should it also carry the Huntsville safety-test update?

**Path A.** Squash the three Bessemer and Huntsville English and Spanish registration HTML changes to record a relationship and keep account creation as a separate step. Archived hosted acceptance stands, and the planned squash marker passed simulation. The two inventory pins, older Bessemer assertion, green candidate CI, and authenticated Netlify readback remain open. The eventual held squash records the code and the pages publish through the normal release path. If you choose A, retain the Path B head as an unmerged review record.

**Path B.** Squash the same three pages and the safety-test update already on PR #178. Future CI permits the exact reviewed Bessemer registration edits and enforces equality for all other Bessemer content. The added test stays in the test suite, and both paths generate the same 511-file site build. Archived hosted acceptance stands, and the squash marker passed simulation. The two inventory pins, green candidate CI, and authenticated Netlify readback remain open. If you choose B, retain the Path A head as an unmerged review record.

David's November 29 05:39 CST merge authority and 09:23 CST production-build hold authorization already stand. This is the only remaining scope decision. The authorized squash can proceed on David's word without another approval round once the named technical gates clear.

Reply **A** for the three pages or **B** for the three pages and test.

## Merge readiness

- **Path A.** Execution requires David's `A`, the repo integration/CI owner's two protected-pin reconciliation and separate legacy Bessemer assertion resolution with fresh green CI on the three-page candidate, and David's authenticated Netlify hold readback.
- **Path B.** Execution requires David's `B`, the repo integration/CI owner's two protected-pin reconciliation with fresh green CI on the four-file candidate, and David's authenticated Netlify hold readback.

[r14-3]: https://github.com/eaglevisiondigital/championlife/blob/3ffc7511e3def452a3d466a6fbeb1259e59ae2c3/docs/acceptance/round-14/r14-3-pr178-scope-paths.md
[r14-inventory]: https://github.com/eaglevisiondigital/championlife/blob/3ffc7511e3def452a3d466a6fbeb1259e59ae2c3/docs/acceptance/round-14/r14-3-pr178-scope-paths.md#github-scope-and-protected-inventory
[r14-hosted]: https://github.com/eaglevisiondigital/championlife/blob/3ffc7511e3def452a3d466a6fbeb1259e59ae2c3/docs/acceptance/round-14/r14-3-pr178-scope-paths.md#hosted-registration-acceptance-and-build-hold
[r14-decision]: https://github.com/eaglevisiondigital/championlife/blob/3ffc7511e3def452a3d466a6fbeb1259e59ae2c3/docs/acceptance/round-14/r14-3-pr178-scope-paths.md#davids-decision
[r14-hold]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#3-production-build-hold-readback
[readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback
[prfiles]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[gh-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/464a3392c8cf32980bd07f4fabd1521b5fff02b7
[main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[path-a]: https://github.com/eaglevisiondigital/championlife/tree/c487842c3819117e67c7af639b25d7db69c2cb75
[path-b]: https://github.com/eaglevisiondigital/championlife/tree/d6f4f104e86746b992710e1f417eda6d5a4ca13b
[path-b-commit]: https://github.com/eaglevisiondigital/championlife/commit/d6f4f104e86746b992710e1f417eda6d5a4ca13b
[guard]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/nmi-integration-inventory.mjs#L49
[legacy]: https://github.com/eaglevisiondigital/championlife/blob/c487842c3819117e67c7af639b25d7db69c2cb75/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[outreach-ci]: https://github.com/eaglevisiondigital/championlife/blob/d6f4f104e86746b992710e1f417eda6d5a4ca13b/.github/workflows/outreach-isolation.yml#L20
[manifest]: https://github.com/eaglevisiondigital/championlife/blob/d6f4f104e86746b992710e1f417eda6d5a4ca13b/tools/site-build/public-files.json
[isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[chromium]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[immutable]: https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[netlify-skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
