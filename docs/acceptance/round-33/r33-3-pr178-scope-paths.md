# Round 33 PR #178 Path B conditions

**NOT READY.** Condition 1 is **UNPROVEN**. Condition 2 is **PROVEN** from the current authenticated production deploy lock and the standing authenticated build-state receipt. The protected-file conflict remains **DIAGNOSED-AND-OWNED**. PR #178 remains open and unmerged with the previously decided Path B scope. [Pull request][pr]

| Gate | Round 33 evidence |
| --- | --- |
| Condition 1, green CI on the exact Path B candidate | **UNPROVEN** on `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. GitHub's exact candidate checks page reads “There are no checks for this commit.” Its combined status and pull-request workflow responses returned `statuses: []` and `workflow_runs: []`. The tree-equivalent test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7` returned the same empty connector arrays and its checks page reads “Workflow runs completed with no jobs.” The archived exact-candidate registration job `142204882552` and Outreach isolation job `142204883057` both completed with failure at the Bessemer protected-file assertion. The fresh exact-candidate local check reproduced exit 1 at that assertion. [Exact checks][checks] · [Test merge checks][test-merge-checks] · [Archived matrix][matrix] |
| Condition 2, authenticated production hold | **PROVEN.** Fresh authenticated project read returned `state: current`, deploy `6b0c4de11dd24fb07cc5c9ef`. The deploy read returned `locked: true`, `state: ready`, `context: production`, `branch: main`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `published_at: 2026-11-29T16:08:16.452Z`. The standing authenticated December 1 receipt reads “Auto Publishing Locked” and “Build status: Active.” The connector confirms the current deploy and lock. The standing receipt is the evidence for the build-active flag. [Production deploy][production] · [Standing receipt][r32] |
| Protected-file pin conflict | **DIAGNOSED-AND-OWNED.** The repository integration and CI owner owns a separately reviewed exact-source baseline transition that preserves the current-main checks and all 449 protected paths, followed by green CI on the resulting exact four-file candidate. The working guard cannot adopt these two new values through its existing single current-main overlay while still accepting current main. The transition requires review outside this PR's four-file scope. The merge gate remains closed. [Round 32 disposition][r32] · [Guard][guard] |

## Round 32 record and fresh scope

The pushed Round 32 report was retrieved at `acdf446a531889a4dc1f7c47a9b82093b6a77b47`. It states “**NOT READY.** Condition 1 is **UNPROVEN**. Condition 2 is **PROVEN** on the current authenticated lock read and standing authenticated build-state receipt. The protected-file conflict remains **DIAGNOSED-AND-OWNED**.” Its pin disposition reads “The repository integration and CI owner owns the separately reviewed baseline transition for the exact source trees. The transition must retain all 449 checks, keep current main green, and accept the resulting reviewed tree before exact-candidate registration and Outreach isolation CI. This work is outside the four-file Path B scope. The merge gate stays closed.” The Bessemer diagnosis is likewise labeled “**Bessemer mechanism — DIAGNOSED-AND-OWNED.**” Its rehearsal and inventory were reproduced below. [Round 32 report][r32]

GitHub's main ref is `b77be3c225f3abd687abb73a84e48e574ee6f977`. The PR API returned `state: open`, `merged: false`, `mergeable: true`, head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`, and test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7`. The PR API's `base.sha` was still `f451e09370471ae769e45d8ba6077e87d4d9e89c`. The live main ref and test merge's first parent independently identify the current base as `b77be3c225f3abd687abb73a84e48e574ee6f977`. The test merge's second parent is the observed PR head. [Main][main] · [Pull request][pr] · [Test merge][test-merge]

Fresh rehearsal `git merge-tree --write-tree b77be3c 94f0ec3` exited 0 and returned `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, the tree of both the published Path B candidate and GitHub's test merge. `git diff --check b77be3c 6a6293a` exited 0 with no output. The tree difference is exactly `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. The rehearsal establishes clean application and the exact squash-result tree. CI and hosted acceptance are separate gates, and this handoff performed no merge. [Path B][b] · [Test merge][test-merge]

## Pin conflict and Bessemer mechanism

Both mismatches are the exact pair reported unmatched at 447/449. The base inventory has 449 entries anchored to `e3157f0afa3f563ab6560ca64c9049448f02c806`. Commit `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` introduced the 35-path current-main overlay anchored to `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The guard, base inventory and overlay are byte-identical between main and Path B. A fresh `git ls-tree -rz` comparison returned 449/449 on main and the overlay base, and 447/449 on Path A, Path B and the GitHub test merge. The Spanish Huntsville page is outside this inventory. [Base inventory][inventory] · [Overlay][pins] · [Overlay introduction][pin-commit]

| Protected file | Expected Git blob on current main | Actual Git blob on both candidates and test merge |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

**Bessemer — DIAGNOSED-AND-OWNED.** Importing `migration-order.mjs` calls `selectIntegrationMigrationOrder`, which calls `verifyIntegrationInventory`. The guard verifies composition and the exact SQL inventory and computes a Git blob SHA-1 over the bytes `blob <byte length>\0` followed by the full file bytes. It compares the result to the 35-path overlay value when one exists, otherwise to the base inventory. Combined composition also checks locked Outreach staff files with SHA-256. The two HTML pages select the current-main overlay. The three registration edits from `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` were replayed on Path A, and Path B retains those same HTML bytes and adds the separate Huntsville safety test change. The safety test does not alter the shared pinned inventory. Bessemer is checked first and throws, so the job logs stop there. The full tree comparison exposes Huntsville. Both candidate trees have the identical changed Bessemer bytes, so all four archived jobs hit the same assertion. [Migration order][migration-order] · [Guard][guard] · [Registration source][source] · [Archived matrix][matrix]

The existing mechanism uses the same overlay for both current-main migration selections. An exact two-value substitution was evaluated against the immutable Git trees and would reject both files on the present main baseline. A direct candidate-path revert would remove the approved registration edits. The repository integration and CI owner must land a separately reviewed baseline transition that binds the correct inventory to the intended source tree, keeps all 449 assertions for both approved tree states, and rejects unreviewed byte changes. Then the owner can rebase the four-file candidate and collect fresh green registration, Outreach isolation and protected-file checks on its exact head. The commit documents the action without altering either pin or the guard. The Path B scope remains decided and there is no new David decision in this handoff. [Round 32 ownership][r32] · [Guard][guard]

## Checks

The archived workflow jobs were freshly read and their logs confirm the exact checked-out candidate, the assertion and exit 1. The archive sits under workflow SHA `876329f815bea8b4bb3bd2d87c3e05cf31ba8306`, distinct from the checked-out candidates. [Archived matrix][matrix]

| Job | Candidate | Returned state and failed step |
| --- | --- | --- |
| [142204883005][a-reg] | Path A `a006d81b6843c9b9d677b463683350b768858fc1` | Completed, failure in “Check registration browser DOM and site output” |
| [142204883020][a-isolation] | Path A `a006d81b6843c9b9d677b463683350b768858fc1` | Completed, failure in “Run the existing isolated Outreach test entry point” |
| [142204882552][b-reg] | Path B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Completed, failure in “Check registration browser DOM and site output” |
| [142204883057][b-isolation] | Path B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Completed, failure in “Run the existing isolated Outreach test entry point” |

All four jobs returned `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html` and “Process completed with exit code 1.” Fresh PR-head reads return the successful preview commit status, completed/success for “Isolated Outreach candidate” run `46269897326`, passed “Header rules” `141368689137` and “Redirect rules” `141368691233`, and neutral “Pages changed” `141368687337`. Those PR-head records are on a different head from exact Path B. Path A remains unchosen and has the same unresolved pin failure. [PR checks][pr-checks] · [Exact checks][checks]

Local verification used Node `v24.22.3`, the existing installed dependencies, and the identical lockfile on plain Path B. The candidate worktree left pin and source bytes unchanged. [Path B][b]

| Tree and command | Exit and output |
| --- | --- |
| Main `node tools/backend-tests/nmi-integration-inventory.test.mjs` | 0, `PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected` |
| Path B `node tools/backend-tests/nmi-integration-inventory.test.mjs` | 1, `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`, actual `7351ff55988644cf4fd53c9ce30375c211e55dc1`, expected `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` |
| Path B `node tools/backend-tests/huntsville-minimal-safety.test.mjs` | 1, same assertion and values before migration checks |
| Path B `node tools/backend-tests/huntsville-registration.dom.mjs` | 0, `25 Huntsville DOM/calendar checks passed` |
| Path B `node tools/backend-tests/outreach-registration.dom.mjs` | 0, `94 Phase C DOM checks passed` |
| Path B `node tools/backend-tests/site-build.test.mjs` | 0, `PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection` |

## Hosted registration remainder

Netlify returned deploy `6b0c22ecd8ca064a7ef8eff5`, `state: ready`, `context: deploy-preview`, `commit_ref: aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. A scoped Git diff of its three registration pages against Path B returned empty output. R33-2's fresh allowlist and probes established the partial state and blocked the canonical registration preview with proxy CONNECT 403. Hosted registration acceptance remains **NOT PROVEN**, and the evidence below was handed to R33-2 for the existing registration proof at pack position 3. The Cloud Environment network owner owns canonical preview egress. The registration frontend acceptance owner owns the run against the eligible exact-candidate or post-merge-equivalent host. [Preview][preview] · [Round 32 pack][pack]

| Route | Inputs and expected evidence |
| --- | --- |
| `/bessemer/` | HTTP 200, `en`, campaign `bessemer_al_2026`, script SHA-256 `f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9` |
| `/huntsville/` | HTTP 200, `en`, campaign `huntsville_al_2026`, script SHA-256 `c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5` |
| `/huntsville/es/` | HTTP 200, `es`, campaign `huntsville_al_2026`, script SHA-256 `63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e` |

The published harness intercepts synthetic writes and records error and retry, relationship insert, confirmation and resource links, and zero OTP, storage or external writes for all three routes. Archived job `141367651942` is the historical reference. [Published harness][harness] · [Archived hosted job][hosted]

[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[checks]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/checks
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[test-merge-checks]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7/checks
[r32]: https://github.com/eaglevisiondigital/championlife/blob/acdf446a531889a4dc1f7c47a9b82093b6a77b47/docs/acceptance/round-32/r32-3-pr178-scope-paths.md
[pack]: https://github.com/eaglevisiondigital/championlife/tree/4c3caf639a8601a19407de1f7a6455f68b289eb6/docs/acceptance/round-32
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[a-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[a-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[inventory]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/NMI-CUTOVER-PROTECTED-FILES.json
[pins]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[pin-commit]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[migration-order]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/migration-order.mjs#L57
[source]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
