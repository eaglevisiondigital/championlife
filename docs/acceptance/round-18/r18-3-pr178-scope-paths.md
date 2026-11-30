# Round 18 handoff R18-3 · PR #178 scope paths

## Round 17 record

The committed R17-3 record named Path A at `c487842c3819117e67c7af639b25d7db69c2cb75` and Path B at `d6f4f104e86746b992710e1f417eda6d5a4ca13b`. It closed both paths as **NOT PROVEN**. Its proof statements were “Hosted registration frontend acceptance stands for both candidates,” “The squash message simulation stands for both exact trees,” and “Authenticated production-build hold readback remains open.” It reported `Protected inventory 447/449 matched. Flagged 2/449.` and empty candidate CI reads for both paths. Its complete packaged decision is preserved verbatim in the linked committed section. [R17-3 proof and verdict][r17] · [R17-3 packaged decision][r17-decision]

The Round 18 record lead attempted `codex cloud status` for the Round 17 owner task and received `403 Forbidden`, `content-type=text/plain`, `body=Domain forbidden`. Any additions from the separate owner-task final remain a record gap for the task owner to recover from Codex task history. The GitHub commit supplies the published R17-3 record. [Committed R17-3 record][r17]

## Current candidates and scope

GitHub reported PR #178 `open`, `merged: false`, `draft: false`, `mergeable: true`, base branch `main`, and head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. GitHub's `refs/heads/main` was `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` at the opening read and advanced to `b77be3c225f3abd687abb73a84e48e574ee6f977` after the authorized PR #181 merge. I refreshed both candidates against that post-merge main. The current test-merge ref `987cfb249799bb3e5e8b276457314d6b0ae2fce7` has the new main and the PR head as its parents. The test-merge tree and a fresh `git merge-tree --write-tree` both equal the refreshed Path B tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`. The four filenames returned by GitHub confirm the live PR carries Path B. This corrects the bundle's description of Path A as the existing PR scope. [PR files][files] · [Test merge][test-merge] · [Main][main]

| Path | GitHub candidate commit | Exact diff from post-merge main |
| --- | --- | --- |
| A | `a006d81b6843c9b9d677b463683350b768858fc1` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`. [Path A][a] |
| B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | The same three pages and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. [Path B][b] |

Both candidate commits resolve independently on GitHub through `codex/r18-3-pr178-scope-paths`. The branch places the three-page commit on the new main and stacks the test-only commit on it, preserving both exact diffs from main on a single handoff branch. Both `git diff --check` commands exited `0`. The complete protected-file comparison read the Git trees and applied current main's inventory and overlay precedence. [Inventory guard][guard] · [Protected-path overlay][overlay]

```text
main b77be3c225f3abd687abb73a84e48e574ee6f977: Protected inventory 449/449 matched. Flagged 0/449.
A a006d81b6843c9b9d677b463683350b768858fc1: Protected inventory 447/449 matched. Flagged 2/449.
B 6a6293aabce1de20a1ca317ac58a8e37ee97fde0: Protected inventory 447/449 matched. Flagged 2/449.
bessemer/index.html expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

**Diagnosed and owned.** Both pins identify intentional registration edits in the English pages. The prior detached diagnostic reconciled only those fixture expectations: Path A reached `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at `huntsville-minimal-safety.test.mjs:53:10`. That assertion expects the production Bessemer blob with the three reviewed reader-link changes. Path B returned `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed`. These were diagnostic trees. The repository integration and CI owner must reconcile the two approved page pins through the base while preserving the other 447 protected checks, and arrange the legacy Bessemer assertion through the base for a three-file Path A. The owner must then refresh and run CI on the chosen exact candidate. A new base change is outside the sole merge authorized this round, and adding the inventory edits to either candidate would exceed its defined scope. [Earlier diagnostics][r17] · [Legacy assertion][legacy]

Path B updates an existing safety file. It builds expected Bessemer HTML from a pinned production Git blob, applies the prior reviewed reader links and the exact registration text and JavaScript substitutions, and compares the result against the full checked-out file. The surrounding test exercises the 22 baseline and two Huntsville migrations, transaction rollback, schema and data preservation, RLS, and least-privilege grants in PGlite against local SQL and Git fixtures. Isolated Outreach CI runs it via `npm test`, and `test:huntsville-safety` is its focused local command. [Path B test change][b] · [CI workflow][ci] · [Package scripts][scripts]

Both fresh local production-context builds printed `{"files":511,"context":"production","backend":"unchanged-production-default"}` for the shared fields. The three `cmp` checks per build passed, the test-file absence checks passed, and `diff -qr` between the two `dist` directories exited `0`. The Path B test file is outside the site publish output. [Site build and manifest][build]

## CI and hosted frontend acceptance

The current PR checks page returned HTTP `200`. It named `isolation` as “This job succeeded,” and `Header rules` and `Redirect rules` as “This check passed.” It named `Pages changed` as “This check was neutral” with “All files already uploaded by a previous deploy with the same commits.” GitHub's status connector separately returned `netlify/championlifechurch/deploy-preview: success`. The isolation job logged `66 minimal migration safety checks passed` and `HEAD is now at 8f8c543 Merge 94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f into f451e09370471ae769e45d8ba6077e87d4d9e89c`. That historical base precedes current main. The default GitHub check-run, status and workflow queries on each refreshed candidate SHA returned `{"total_count":0,"check_runs":[]}`, `{"statuses":[]}` and `{"total_count":0,"workflow_runs":[]}`. The handoff workflow separately checked out each exact candidate on a standard GitHub runner. The check-run SHA names the workflow commit, and each job verifies and logs the immutable candidate SHA before running tests. [Current PR checks][checks] · [Historical isolation job][isolation]

| Exact candidate | Registration DOM and site-output job | Existing Outreach `npm test` job |
| --- | --- | --- |
| A `a006d81b6843c9b9d677b463683350b768858fc1` | Failure, `142204883005`. [A registration][a-registration] | Failure, `142204883020`. [A isolation][a-isolation] |
| B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Failure, `142204882552`. [B registration][b-registration] | Failure, `142204883057`. [B isolation][b-isolation] |

Each GitHub job in run `46519722186` checked and logged the exact candidate identity and passed its whitespace check. Both registration jobs logged `PASS private fields never stored in browser storage` and `PASS public form and confirmation no DOM console errors` before the next command hit the guard. Each of the four jobs returned the same inventory failure and exited `1`. Both candidates therefore have fresh CI evidence and remain **NOT PROVEN** for green CI. The repository integration and CI owner owns the reconciliation above. [Exact-candidate CI run][candidate-ci]

```text
Candidate a006d81b6843c9b9d677b463683350b768858fc1 with tree 9a6ac29cc54cf9fbe5152a16959c68be4850a31d
Candidate 6a6293aabce1de20a1ca317ac58a8e37ee97fde0 with tree b7c38bf1c99b5902909e32e5c422a2513ce8ef98
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1',
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f',
Process completed with exit code 1.
```

**Hosted frontend acceptance stands for both candidates.** Netlify returned `id: 6b0c22ecd8ca064a7ef8eff5`, `state: ready`, `context: deploy-preview`, and `commit_ref: aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` for the archived immutable preview. Its named latest PR preview `6b0c2e8041f72628c8846224` also returned `ready` at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. For each candidate, all three `git diff --exit-code` comparisons over the form files exited `0`, against the archived deploy commit, harness commit `168ea7a43169c89ea6a1f6ebb413657779dae2aa`, and current PR head. GitHub job `141367651942`, run `46269716500`, returned these lines on a fresh log read. The job rendered the hosted frontend with Auth and inserts stubbed in Chromium and external writes blocked. The exact form equality carries that proof forward. [Archived Netlify deploy][preview] · [Latest PR preview][latest-preview] · [Archived Chromium job][hosted] · [Harness][harness]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

## Production-build hold

R17-3 proved the one-parent squash message input on the historical trees. Round 18 ran the same simulation fresh on both refreshed candidates against the post-merge main. Netlify documents `[skip netlify]` in a commit message for Git-triggered branch and production builds. The simulation output below proves the planned merge input on each tree. [R17-3 hold simulation][r17] · [Netlify skip documentation][skip]

```text
A tree=9a6ac29cc54cf9fbe5152a16959c68be4850a31d
Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]
B tree=b7c38bf1c99b5902909e32e5c422a2513ce8ef98
Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]
```

The current Netlify project read returned `currentDeploy.id: 6b0c4de11dd24fb07cc5c9ef`, `state: ready`. Its deploy detail returned `context: production`, `branch: main`, `build_id: 6b0c4de11dd24fb07cc5c9ed`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `skipped: null`, and `locked: null`. A fresh read of the five most recent Netlify deploys returned that one production record and four previews. The post-merge Netlify project read still reports `currentDeploy.id: 6b0c4de11dd24fb07cc5c9ef`, `state: ready`. Those surfaces expose the published deploy and omit the production-specific settings or a provider record that confirms the planned hold. **Named record gap:** the project owner David supplies authenticated production-build control readback or an equivalent Netlify skipped-production build record for the planned control. The authenticated readback remains **NOT PROVEN**. [Current production deployment][prod] · [David's four-step readback][readback]

## David's scope decision

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update already on the PR?

**Path A.** Squash the Bessemer and Huntsville English and Spanish pages to record the registration relationship, keep account access separate and retain the resource links. The archived hosted proof and planned squash marker simulation stand. The two base pins, legacy Bessemer assertion, green exact-candidate CI and authenticated hold readback remain open. The held squash records the source changes for the normal release path. Choosing A keeps the refreshed Path B commit and historical Path B ref available for review.

**Path B.** Squash the same three pages and the safety-test update. Future CI allows the exact reviewed Bessemer registration edits and checks the rest of the page against the expected full source. Both paths build the same 511 public files. The archived hosted proof and planned squash marker simulation stand. The two base pins, green exact-candidate CI and authenticated hold readback remain open. Choosing B keeps the refreshed Path A commit and historical Path A ref available for review.

The November 29 05:39 CST merge authorization and 09:23 CST production-build hold authorization stand. David's reply is the remaining scope decision. The approved held squash can execute on that choice once the named technical gates clear, using the existing authorization.

Reply **A** for the three pages or **B** for the three pages and the test.

### Merge readiness

- **A · NOT PROVEN.** Execution requires David's `A` and authenticated hold readback, plus the repository integration and CI owner's reconciliation of both protected pins and the legacy Bessemer assertion through the base, followed by green CI on the refreshed three-file candidate.
- **B · NOT PROVEN.** Execution requires David's `B` and authenticated hold readback, plus the repository integration and CI owner's reconciliation of both protected pins through the base, followed by green CI on the refreshed four-file candidate.

[r17]: https://github.com/eaglevisiondigital/championlife/blob/f6b5056e9f975a212491194aa56f449c67bed8cf/docs/acceptance/round-17/r17-3-pr178-scope-paths.md
[r17-decision]: https://github.com/eaglevisiondigital/championlife/blob/f6b5056e9f975a212491194aa56f449c67bed8cf/docs/acceptance/round-17/r17-3-pr178-scope-paths.md#davids-decision
[files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[candidate-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[a-registration]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[a-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[b-registration]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[overlay]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[legacy]: https://github.com/eaglevisiondigital/championlife/blob/a006d81b6843c9b9d677b463683350b768858fc1/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[ci]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml#L20
[scripts]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/package.json
[build]: https://github.com/eaglevisiondigital/championlife/tree/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/site-build
[isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[latest-preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c2e8041f72628c8846224
[hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback
