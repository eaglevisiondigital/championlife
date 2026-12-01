# Round 32 PR #178 Path B conditions

**NOT READY.** Condition 1 is **UNPROVEN**. Condition 2 is **PROVEN** on the current authenticated lock read and standing authenticated build-state receipt. The protected-file conflict remains **DIAGNOSED-AND-OWNED**. GitHub reads PR #178 as open and unmerged. The selected scope remains Path B. [PR #178][pr]

| Gate | Finding and evidence |
| --- | --- |
| Condition 1, green exact-candidate CI | **UNPROVEN** on `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. GitHub returned `state: pending`, `statuses: []`, `check_runs: []` and `workflow_runs: []` for the exact candidate and the tree-equivalent GitHub test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7`. The local exact-candidate protected-file check exited 1 at Bessemer. The archived exact-candidate registration and Outreach isolation jobs `142204882552` and `142204883057` exited 1 at the same assertion. [Status][status] · [Check runs][checks] · [Actions runs][runs] · [Archived jobs][matrix] |
| Condition 2, authenticated production hold | **PROVEN.** The Netlify project returned `state: current`, deploy `6b0c4de11dd24fb07cc5c9ef`. Its authenticated deploy read returned `locked: true`, `state: ready`, `context: production`, `branch: main`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `published_at: 2026-11-29T16:08:16.452Z`. The standing December 1 authenticated receipt records “Auto Publishing Locked” and “Build status: Active.” The fresh connector confirms the published deploy and its lock. The active-build flag comes from the standing receipt. [Current deploy][production] · [Receipt][r31] |
| Protected-file pin conflict | **DIAGNOSED-AND-OWNED.** The repository integration and CI owner owns the separately reviewed baseline transition for the exact source trees. The transition must retain all 449 checks, keep current main green, and accept the resulting reviewed tree before exact-candidate registration and Outreach isolation CI. This work is outside the four-file Path B scope. The merge gate stays closed. [Round 31 disposition][r31] · [Guard][guard] |

## Round 31 record and exact candidate

The Round 31 report at `b105e8d531d93cdff00f7dcaa2b061a361357563` closed both the pin conflict and the Bessemer mechanism as **DIAGNOSED-AND-OWNED** and reported the merge gate as **NOT READY**. Its ownership statement reads “The repository integration and CI owner owns a separately reviewed baseline transition that accepts only the approved exact source trees, preserves all 449 checks, and keeps the existing current-main tree green.” It recorded `449/449` on main and `447/449` on Path A, Path B and their equivalent test-merge tree. Its rehearsal returned `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` and reported a clean whitespace check. Fresh Round 32 verification reproduced the inventory and rehearsal below. [Round 31 record][r31]

`git ls-remote` returned main `b77be3c225f3abd687abb73a84e48e574ee6f977`, PR head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` and PR test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7`. GitHub's PR response returned `state: open`, `merged: false`, `mergeable: true`. Its `base.sha` was `f451e09370471ae769e45d8ba6077e87d4d9e89c`. The live main ref and the test-merge object's first parent independently returned `b77be3c225f3abd687abb73a84e48e574ee6f977`. The test merge's second parent was `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. [Main][main] · [PR #178][pr] · [Test-merge object][test-merge]

`git merge-tree --write-tree b77be3c 94f0ec3` exited 0 and produced tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, equal to both the exact Path B candidate tree and GitHub's test-merge tree. `git diff --check b77be3c 6a6293a` exited 0. The exact diff contains `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. That rehearsal establishes the four-file tree and that it applies cleanly. CI remains open. [Candidate][candidate] · [Test merge][test-merge]

## Protected-file pins and Bessemer mechanism

The 449-path inventory uses expectations tied to production base `e3157f0afa3f563ab6560ca64c9049448f02c806`. Integration commit `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` added a 35-path overlay anchored to `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The integration guard and both pin files are byte-identical on main and Path B. Fresh `git ls-tree -rz` comparison returned `449/449` on main and `447/449` on Path A `a006d81b6843c9b9d677b463683350b768858fc1`, Path B, and the GitHub test merge. The two unmatched paths are exactly the two protected pins in the Round 31 conflict. Both expected blobs also match the named `c50b2ea` baseline. The changed Spanish Huntsville page is outside this specific inventory. [Inventory][inventory] · [Overlay][pins] · [Overlay introduction][pin-commit]

| Protected path | Current-main and expected Git blob | Path A, Path B and test-merge Git blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

**Bessemer mechanism — DIAGNOSED-AND-OWNED.** Importing `migration-order.mjs` calls `selectIntegrationMigrationOrder`, which invokes `verifyIntegrationInventory` after reading the composition and active migration selection. The guard validates the pin sources and exact SQL inventory and computes each ordinary page's Git SHA-1 blob ID over `blob <byte length>\0` and the full file bytes. The 35-path overlay supplies the two expected page IDs in the table. The separate combined-mode SHA-256 checks cover frozen Outreach staff pages. Bessemer appears before Huntsville and fails first; the full tree comparison reveals both. Path A and Path B carry identical Bessemer bytes from `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. Path B adds the Huntsville migration safety test's separate Bessemer expectation, which leaves the shared guard in force. The archived jobs all checked out one of those two candidates, so the guard rejected the same Bessemer bytes in each run. [Migration-order entry][migration-order] · [Guard][guard] · [Registration source][source] · [Archived matrix][matrix]

The safe closing action carried from Round 31 is a separately reviewed baseline transition owned by repository integration and CI. Verify both approved source trees satisfy every protected-path assertion in their applicable baseline state, independently verify that changed protected bytes still fail, and then record green CI against the exact four-file candidate based on the reviewed transition. A direct overlay replacement would make today's main fail on these same pages. The two pin identities and Path B scope are established. [Round 31 disposition][r31]

## Job and local test evidence

| Archived job | Exact checkout in the log | Result |
| --- | --- | --- |
| [Path A registration `142204883005`][a-reg] | `a006d81b6843c9b9d677b463683350b768858fc1` | Completed, failure in `Check registration browser DOM and site output`. |
| [Path A Outreach isolation `142204883020`][a-isolation] | `a006d81b6843c9b9d677b463683350b768858fc1` | Completed, failure in `Run the existing isolated Outreach test entry point`. |
| [Path B registration `142204882552`][b-reg] | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Completed, failure in `Check registration browser DOM and site output`. |
| [Path B Outreach isolation `142204883057`][b-isolation] | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Completed, failure in `Run the existing isolated Outreach test entry point`. |

All four archived logs freshly returned `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html` and `Process completed with exit code 1`. The four archived jobs were filed under the workflow SHA `876329f815bea8b4bb3bd2d87c3e05cf31ba8306`, with each test checkout recorded in its log. The current PR head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` returned successful `Redirect rules` (`141368691233`), `Header rules` (`141368689137`), `isolation` (`141368225450`) and `netlify/championlifechurch/deploy-preview` (`60147646862`), plus neutral `Pages changed` (`141368687337`). Those checks are marked against the PR head. The exact candidate and equivalent current-main test merge have zero check runs, zero head-filtered Actions runs, and zero status entries. [Archived workflow][matrix] · [PR checks][pr-checks] · [Exact check runs][checks]

Fresh local runs used Node `v22.23.5`.

| Tree and command | Exit and output |
| --- | --- |
| Main `node tools/backend-tests/nmi-integration-inventory.test.mjs` | 0. `PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected` |
| Path B `node tools/backend-tests/nmi-integration-inventory.test.mjs` | 1. `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`; actual `7351ff55988644cf4fd53c9ce30375c211e55dc1`; expected `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f`. |
| Path B `node tools/backend-tests/huntsville-registration.dom.mjs` | 0. `25 Huntsville DOM/calendar checks passed` |
| Path B `node tools/backend-tests/outreach-registration.dom.mjs` | 0. `94 Phase C DOM checks passed` |
| Path B `node tools/backend-tests/site-build.test.mjs` | 0. `PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection` |

## Hosted registration proof

Netlify returned canonical deploy `6b0c22ecd8ca064a7ef8eff5`, `state: ready`, `context: deploy-preview` and `commit_ref: aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The scoped diff against the candidate on the three registration files exited 0 with empty output. R32-2's fresh GETs for `/bessemer/`, `/huntsville/` and `/huntsville/es/` on `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app` each returned `HTTP 000`, `CONNECT 403` and curl exit 56. The Cloud Environment network owner owns the egress route. The registration frontend acceptance owner retains pack position 3. [Canonical deploy][preview] · [Pack baseline][pack]

| Route | Archived hosted check `141367651942` and staged expected evidence |
| --- | --- |
| `/bessemer/` | HTTP 200, `en`, `bessemer_al_2026`, registration script SHA-256 `f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9`. |
| `/huntsville/` | HTTP 200, `en`, `huntsville_al_2026`, registration script SHA-256 `c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5`. |
| `/huntsville/es/` | HTTP 200, `es`, `huntsville_al_2026`, registration script SHA-256 `63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e`. |

On each route, the archived run recorded synthetic error and retry, correct relationship insert, confirmation and resource links, and zero OTP, storage or external writes. The staged rerun uses the audited harness with intercepted synthetic writes and records those observations again on the eligible surface. Current hosted acceptance remains **NOT PROVEN**. [Archived hosted job][hosted] · [Published harness][harness]

[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[candidate]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[r31]: https://github.com/eaglevisiondigital/championlife/blob/b105e8d531d93cdff00f7dcaa2b061a361357563/docs/acceptance/round-31/r31-3-pr178-scope-paths.md
[status]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/status
[checks]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/check-runs
[runs]: https://api.github.com/repos/eaglevisiondigital/championlife/actions/runs?head_sha=6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[source]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[a-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[a-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[pin-commit]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[inventory]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/NMI-CUTOVER-PROTECTED-FILES.json
[pins]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[migration-order]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/migration-order.mjs#L57
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[pack]: https://github.com/eaglevisiondigital/championlife/blob/189b8e8ce7ddfddc9487ddefa786dc7a817397ea/docs/acceptance/round-31/r31-2-hosted-acceptance.md
[hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
