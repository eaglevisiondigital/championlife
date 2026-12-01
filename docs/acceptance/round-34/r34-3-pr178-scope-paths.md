# Round 34 PR #178 Path B conditions

**NOT READY.** Exact-candidate CI is **UNPROVEN**. The authenticated publishing hold is **PROVEN**. The protected-file conflict is **DIAGNOSED-AND-OWNED** and remains open. [PR #178][pr] · [Exact candidate][path-b] · [Round 33 report][r33]

| Gate | Round 34 statement |
| --- | --- |
| Condition 1, green CI on the exact Path B candidate | **UNPROVEN** on `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. GitHub returned “There are no checks for this commit,” `statuses: []` and `workflow_runs: []`. The current tree-equivalent test merge returned “Workflow runs completed with no jobs” and the same empty connector arrays. Archived Path B jobs `142204882552` and `142204883057` returned completed/failure at the protected-file assertion. The same assertion exited 1 locally on the unchanged candidate. [Exact checks][exact-checks] · [Test-merge checks][merge-checks] · [Archived jobs][matrix] |
| Condition 2, authenticated build hold | **PROVEN.** Netlify returned current production deploy `6b0c4de11dd24fb07cc5c9ef`, `state: ready`, `context: production`, `branch: main`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `published_at: 2026-11-29T16:08:16.452Z` and `locked: true`. The standing authenticated December 1 readback records “Auto Publishing Locked” and “Build status: Active.” The fresh connector read confirms the published commit and publishing lock. The build-active flag is evidenced by the standing readback. [Netlify deploy][production] · [Standing receipt][r33] |
| Protected-file pin conflict | **DIAGNOSED-AND-OWNED.** The repository integration and CI owner owns a separately reviewed exact-source baseline transition that preserves the current-main checks and all 449 protected paths, followed by full green CI on the resulting exact four-file candidate. The existing guard fails on the exact candidate. The transition review and change to the guard or pin fixture lie outside the four-file scope. [Round 33 disposition][r33] · [Guard][guard] |

## Round 33 record and fresh rehearsal

Round 33 reported “Condition 1 is **UNPROVEN**. Condition 2 is **PROVEN** from the current authenticated production deploy lock and the standing authenticated build-state receipt. The protected-file conflict remains **DIAGNOSED-AND-OWNED**.” It assigned the repository integration and CI owner “a separately reviewed exact-source baseline transition that preserves the current-main checks and all 449 protected paths, followed by green CI on the resulting exact four-file candidate.” It also reported that its rehearsal returned tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, and that its protected inventory returned “449/449 on main and the overlay base, and 447/449 on Path A, Path B and the GitHub test merge.” These records resolve at `f4314607c63d1995292300cfe821ecfb681f3cd4`. [Round 33 report][r33]

GitHub’s main ref returned `b77be3c225f3abd687abb73a84e48e574ee6f977`. PR #178’s page returned HTTP 200 with `"state":"OPEN"` and its pull ref resolved to `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. GitHub's test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7` has those main and PR commits as its respective first and second parents. The current PR head and the exact current-main candidate are distinct commits. [Main][main] · [PR #178][pr] · [Test merge][test-merge]

Fresh `git merge-tree --write-tree b77be3c225f3abd687abb73a84e48e574ee6f977 94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` exited 0 and returned `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`. The exact Path B commit and GitHub’s test merge both have that tree. `git diff --check b77be3c 6a6293a` exited 0 with empty output. The resulting tree differs from main in four tracked paths.

- `bessemer/index.html`
- `huntsville/index.html`
- `huntsville/es/index.html`
- `tools/backend-tests/huntsville-minimal-safety.test.mjs`

The rehearsal verifies clean application and the squash-result tree. The conditions above govern the merge. Path B is already decided and there is no new David decision in this handoff. [Exact candidate][path-b] · [PR files][files]

## Pin conflict and Bessemer diagnosis

**DIAGNOSED-AND-OWNED.** The inventory manifest contains 449 paths anchored to `e3157f0afa3f563ab6560ca64c9049448f02c806`. PR #180's integration commit `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` supplied the 35-path current-main overlay, whose anchor is `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The manifest, overlay, guard and migration-order module are byte-identical on main and Path B. Fresh read-only comparison of every entry with `git ls-tree -rz` returned 449/449 for main and the overlay anchor and 447/449 on Path A, Path B and the test merge. The two inventory mismatches are the same two protected-file pins. The Spanish page is outside this inventory. [Base manifest][inventory] · [Current-main overlay][pins] · [Overlay introduction][pin-commit]

| Protected path | Current-main expected Git blob | Path B and test-merge Git blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

Importing `migration-order.mjs` calls `selectIntegrationMigrationOrder`, which calls `verifyIntegrationInventory` before fixture initialization. The guard checks composition identity and the exact SQL inventory. For these two public pages it computes a Git blob SHA-1 over `blob <byte length>\0` followed by the complete file bytes. It expects the current-main overlay value for each page. For other protected paths the expected value comes from the same overlay when present and otherwise the production manifest. The combined Outreach composition retains separate SHA-256 assertions for frozen staff files and SQL. The registration change `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` supplied the three changed registration pages. Path A replayed those changes, and Path B retains the same registration bytes and adds the reviewed safety-test change. Bessemer is checked first and aborts the guard in all four archived jobs, while the full inventory comparison exposes Huntsville. The separate whole-page safety assertion in the fourth file runs after this shared guard. [Migration order][migration-order] · [Guard][guard] · [Registration source][source] · [Archived jobs][matrix]

The repository integration and CI owner must separately review the baseline transition before landing it through the repository’s normal integration process. This round verified the following read-only transition model against the immutable Git trees.

1. Retain the exact 449-path manifest and the existing `c50b2ea` overlay for current main. Derive a separate candidate profile with the same 449 path names and the two new pinned values independently read from the registration source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. Bind the candidate profile to the byte-exact Spanish page from that same source and the byte-exact Path B safety test. Keep both composition and SQL checks intact.
2. Select an explicit source profile using the trusted CI workflow’s verified source identity. The current-main job uses its current profile. A Path B rehearsal uses the new profile only for the reviewed four-file source applied to the verified main. Validate the exact base and source trees before testing. Reject an unknown source identity, cross-profile file contents and mixed pin sets. Publish the activation plan for the post-merge main job in the same separate integration review.
3. Review the transition with current-main, Path B, cross-selection, mixed-state and Path A cases. Land the reviewed transition through the authorized integration process. Rebase the four-file candidate onto that baseline, reverify the four-file diff and run the complete registration, protected-file and Outreach isolation jobs on its exact new head. Require green results before reissuing the merge conditions.

The model returned “legacy 449/449, Path B 449/449, equivalent test merge 449/449, both cross-profile selections rejected, mixed pins rejected, Path A rejected by safety-file identity.” An unconditional two-value replacement rejects current main at those same two paths. The model read Git objects without changing the installed guard, pins or PR. The actual candidate’s guard still exits 1. [Current-main overlay][pins] · [Guard][guard] · [Exact candidate][path-b]

## Check evidence

GitHub’s archived matrix belongs to workflow SHA `876329f815bea8b4bb3bd2d87c3e05cf31ba8306`. Its four job logs identify the checked-out candidate, print `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`, and end with “Process completed with exit code 1.” [Archived matrix][matrix]

| Job | Checked-out candidate | State and failed step |
| --- | --- | --- |
| [142204882552][b-reg] | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Completed/failure, “Check registration browser DOM and site output” |
| [142204883057][b-isolation] | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Completed/failure, “Run the existing isolated Outreach test entry point” |
| [142204883005][a-reg] | `a006d81b6843c9b9d677b463683350b768858fc1` | Completed/failure, “Check registration browser DOM and site output” |
| [142204883020][a-isolation] | `a006d81b6843c9b9d677b463683350b768858fc1` | Completed/failure, “Run the existing isolated Outreach test entry point” |

The PR-head check view still lists Netlify Header rules `141368689137` passed, Redirect rules `141368691233` passed and Pages changed `141368687337` neutral. GitHub’s connector returned `netlify/championlifechurch/deploy-preview: success` and workflow `46269897326` completed/success. The latter’s isolation job `141368225450` checked out older merge `8f8c543e9f43d3208639b811c587f5ce1aa5b0bd`. These results concern the PR head and older merge. [PR checks][pr-checks] · [Historical isolation job][old-isolation]

Local verification ran on Node `v24.22.3` in separate worktrees. The candidate test dependency lockfile matched the installed checkout byte-for-byte. [Main][main] · [Exact candidate][path-b]

| Tree and command | Exit and output |
| --- | --- |
| Main `node tools/backend-tests/nmi-integration-inventory.test.mjs` | 0. “PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected” |
| Path B `node tools/backend-tests/nmi-integration-inventory.test.mjs` | 1. “AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html”, actual `7351ff55988644cf4fd53c9ce30375c211e55dc1`, expected `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` |
| Path B `node tools/backend-tests/huntsville-minimal-safety.test.mjs` | 1. Same assertion before fixture initialization |
| Path B `node tools/backend-tests/huntsville-registration.dom.mjs` | 0. “25 Huntsville DOM/calendar checks passed” |
| Path B `node tools/backend-tests/outreach-registration.dom.mjs` | 0. “94 Phase C DOM checks passed” |
| Path B `node tools/backend-tests/site-build.test.mjs` | 0. “PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection” |

## Hosted registration acceptance

Authenticated Netlify returned deploy `6b0c22ecd8ca064a7ef8eff5`, state `ready`, context `deploy-preview` and commit `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The scoped Git comparison of its three registration pages with Path B exited 0 with empty output. R34-2's current environment probe returned proxy CONNECT 403, curl exit 56 and HTTP 000 on all three canonical routes. The **NOT PROVEN** hosted replay remains in R34-2’s existing pack at position 3. The Cloud Environment network owner owns canonical host egress. The registration frontend acceptance owner owns the synthetic browser replay against the reachable exact-candidate or page-equivalent host. [Netlify deploy][preview] · [Archived hosted job][hosted]

| Route | Expected evidence |
| --- | --- |
| `/bessemer/` | HTTP 200, locale `en`, campaign `bessemer_al_2026`, script SHA-256 `f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9` |
| `/huntsville/` | HTTP 200, locale `en`, campaign `huntsville_al_2026`, script SHA-256 `c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5` |
| `/huntsville/es/` | HTTP 200, locale `es`, campaign `huntsville_al_2026`, script SHA-256 `63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e` |

Run the archived browser harness with synthetic writes intercepted. Capture error and retry, the relationship insert, confirmation and resource links, and zero OTP, storage or external writes on each route. [Archived harness][harness] · [Archived hosted job][hosted]

[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[path-b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[exact-checks]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/checks
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[merge-checks]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7/checks
[r33]: https://github.com/eaglevisiondigital/championlife/blob/f4314607c63d1995292300cfe821ecfb681f3cd4/docs/acceptance/round-33/r33-3-pr178-scope-paths.md
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[a-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[a-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[old-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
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
