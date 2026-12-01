# Round 36 PR #178 Path B conditions

**DO NOT EXECUTE.** The exact Path B candidate lacks full green CI. The protected-file conflict remains **DIAGNOSED-AND-OWNED**. The authenticated publishing-hold receipt remains **PROVEN**. GitHub reports PR #178 open and unmerged. [PR #178][pr] · [Exact candidate checks][candidate-checks] · [Netlify production deploy][production]

## Round 35 starting record

R35-3 recorded “**NOT READY.** Exact-candidate CI is **UNPROVEN**. The authenticated publishing-hold receipt is **PROVEN** on the standing receipt and fresh deploy readback. The protected-file conflict is **DIAGNOSED-AND-OWNED** and remains open. PR #178 is open and unmerged.” Its conflict disposition was “**DIAGNOSED-AND-OWNED.** The repository integration and CI owner owns a separately reviewed exact-source baseline transition that preserves the current-main checks and all 449 protected paths, followed by full green CI on the resulting exact four-file candidate. The review and any guard/fixture transition sit outside the four-file scope. The existing guard fails on the exact candidate.” Round 35 left Path B selected and unready. Path A is unselected and its archived guard checks also failed. The Round 35 Bessemer closing form assigned the separate review to the repository integration and CI owner. [Round 35 report][prior]

## Protected-file conflict

Main is `b77be3c225f3abd687abb73a84e48e574ee6f977`. PR #178 has open head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. The GitHub test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7` has those two commits as parents. Its tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` equals the exact Path B candidate at `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` and the fresh `git merge-tree --write-tree` rehearsal. `git diff --check` exited 0. The candidate changes `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs` against main. [Main][main] · [PR files][files] · [Test merge][merge] · [Path B][candidate]

The migration-order import calls `selectIntegrationMigrationOrder`, which enforces the installed protected-file inventory before registration or safety fixtures initialize. The guard computes SHA-1 over the Git blob header `blob <byte-length>\0` and exact bytes. It selects the current-main overlay value when present and the production manifest otherwise. The overlay anchors to `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The separate Outreach composition applies its frozen SHA-256 checks to the designated staff files and SQL inventory. All guard, inventory and reference files are identical between main and Path B. [Guard][guard] · [Migration order][order] · [Manifest][manifest] · [Overlay][overlay]

| Protected path | Expected current-main Git blob | Observed Path B and test-merge Git blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

The original production tree matched 449/449 against the production manifest. Current main and the overlay anchor matched 449/449 under the installed overlay. Path A, Path B and the test merge matched 447/449, with the same two mismatches. The three HTML blobs match the reviewed registration source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The Spanish page blob `0da77471e0f69f1d3f932579e0dbccce88a30ff4` is outside the 449-path inventory. The separate safety-test match is `0f7931808582e2fb77404d090242c55c40a72bdf` on Path B and the test merge. Path A has a different safety-test blob. [Registration source][source] · [Path A][path-a] · [Path B][candidate] · [Test merge][merge]

**Bessemer and the two-file pin conflict close DIAGNOSED-AND-OWNED.** The repository integration and CI owner owns a separately reviewed baseline transition. The exact-source review inputs are the current-main and Path B trees above, the two reviewed registration blobs, and the Spanish and safety-test identities. A read-only comparison matched 449/449 on main under the existing overlay and 449/449 on Path B and the test merge under a distinct proposed profile. The opposite profile failed both trees. Each one-page mixed tree failed both profiles. Review explicit profile selection and post-merge activation, retaining the current-main overlay and all 449 checks, then integrate the separately reviewed transition and run the full required set on the resulting exact four-file candidate. The review and transition sit outside the approved four-file scope. [Round 35 ownership and transition][prior] · [Installed guard][guard]

## Round 36 conditions issued to R36-6

**CONDITION 1 — UNPROVEN.** The exact Path B candidate is `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. GitHub's checks page returned HTTP 200 and “There are no checks for this commit.” The connector read `statuses: []` and `workflow_runs: []`. The equivalent GitHub test merge's checks page returned HTTP 200 and “Workflow runs completed with no jobs.” Both connector arrays were empty there as well. The four archived matrix jobs below still show failure and freshly retrieved logs identify the checked-out SHA, “AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html” and “Process completed with exit code 1.” The exact-head read surfaced zero new run or job IDs. [Exact candidate checks][candidate-checks] · [Test-merge checks][merge-checks] · [Archived matrix][matrix]

| Archived CI check | Checked-out head | Fresh read of archived conclusion |
| --- | --- | --- |
| [142204882552][b-registration] Path B registration | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Failure at “Check registration browser DOM and site output.” |
| [142204883057][b-isolation] Path B Outreach isolation | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Failure at “Run the existing isolated Outreach test entry point.” |
| [142204883005][a-registration] Path A registration | `a006d81b6843c9b9d677b463683350b768858fc1` | Failure at “Check registration browser DOM and site output.” |
| [142204883020][a-isolation] Path A Outreach isolation | `a006d81b6843c9b9d677b463683350b768858fc1` | Failure at “Run the existing isolated Outreach test entry point.” |

The separate PR-head checks page lists `Header rules - championlifechurch` passed, `Redirect rules - championlifechurch` passed and `Pages changed - championlifechurch` neutral. The connector lists `netlify/championlifechurch/deploy-preview` success and historical `Isolated Outreach candidate` workflow `46269897326` completed/success. Its isolation job `141368225450` checked out earlier test merge `8f8c543e9f43d3208639b811c587f5ce1aa5b0bd`. [PR-head checks][pr-checks] · [Historical isolation job][old-job]

**CONDITION 2 — PROVEN.** The standing authenticated dashboard receipt reads “Auto Publishing Locked” and “Build status: Active.” The fresh authenticated Netlify connector confirms published deploy `6b0c4de11dd24fb07cc5c9ef` as current, ready, `context: production`, `branch: main`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `published_at: 2026-11-29T16:08:16.452Z` and `locked: true`. The project connector omits build settings, so Active rests on the standing dashboard receipt. [Standing receipt record][prior] · [Current production deploy][production]

**PIN CONFLICT — DIAGNOSED-AND-OWNED.** The installed protected-page check still fails on Path B. The repository integration and CI owner holds the separate reviewed transition and the subsequent full exact-candidate CI run. [Guard][guard] · [Exact candidate][candidate]

**MERGE INSTRUCTION — DO NOT EXECUTE.** Condition 1 remains unproven and the pin conflict remains uncleared. The Path B scope decision stands decided. [Round 35 decision record][prior] · [PR #178][pr]

## Local verification

The smoke checks ran under Node `v24.22.3`, with the same dependency lockfile in the observed and candidate checkouts. [Main][main] · [Exact candidate][candidate]

| Git revision and check | Exit and output |
| --- | --- |
| Main `node tools/backend-tests/nmi-integration-inventory.test.mjs` | 0. “PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected” |
| Path B `node tools/backend-tests/nmi-integration-inventory.test.mjs` | 1. “AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html” |
| Path B `node tools/backend-tests/huntsville-minimal-safety.test.mjs` | 1. Same assertion during migration-order import. |
| Path B `node tools/backend-tests/huntsville-registration.dom.mjs` | 0. “25 Huntsville DOM/calendar checks passed” |
| Path B `node tools/backend-tests/outreach-registration.dom.mjs` | 0. “94 Phase C DOM checks passed” |
| Path B `node tools/backend-tests/site-build.test.mjs` | 0. “PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection” |

[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[prior]: https://github.com/eaglevisiondigital/championlife/blob/d84d8225352e0942457a40000fb12cb3c4080e01/docs/acceptance/round-35/r35-3-pr178-scope-paths.md
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[candidate]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[candidate-checks]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/checks
[path-a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[merge-checks]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7/checks
[pr-checks]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f/checks
[source]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[order]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/migration-order.mjs#L57
[manifest]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/NMI-CUTOVER-PROTECTED-FILES.json
[overlay]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[b-registration]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[a-registration]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[a-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[old-job]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
