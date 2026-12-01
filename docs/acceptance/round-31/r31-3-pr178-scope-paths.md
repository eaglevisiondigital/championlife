# Round 31 PR #178 Path B merge conditions

**NOT READY.** Condition 1 is **UNPROVEN** on exact Path B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. Condition 2 is **PROVEN** on the authenticated hold receipt and the fresh production lock readback. The two protected-file mismatches remain **DIAGNOSED-AND-OWNED**. PR #178 remains open and the merge gate remains closed. Path B's scope remains decided. [PR #178][pr]

| Merge gate | State | Evidence and closing action |
| --- | --- | --- |
| Condition 1, green CI on exact Path B | **UNPROVEN** | Fresh GitHub responses returned `state: pending, statuses: []`, `check_runs: []` and `workflow_runs: []` for candidate `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` and the equivalent test-merge commit `987cfb249799bb3e5e8b276457314d6b0ae2fce7`. Archived registration job `142204882552` and Outreach isolation job `142204883057` both checked out the exact candidate and exited 1 at `Protected production file: bessemer/index.html`. After the protected-baseline transition, the repository integration and CI owner must obtain green registration and isolation CI for the resulting exact four-file candidate. [Candidate check runs][candidate-checks] · [Candidate workflow runs][candidate-runs] · [Archived matrix][matrix] |
| Condition 2, authenticated production build hold | **PROVEN** | The authenticated project read listed published deploy `6b0c4de11dd24fb07cc5c9ef` as current. The authenticated deploy read returned `locked: true`, `state: ready`, `context: production`, `branch: main`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, and `published_at: 2026-11-29T16:08:16.452Z`. The standing authenticated December 1 receipt recorded “Auto Publishing Locked” and “Build status: Active.” The fresh connector responses expose the publishing lock and current deploy. The build-active setting is evidenced by the standing receipt. [Production deploy][production] · [Round 30 record][r30] |
| Protected-file pin conflict | **DIAGNOSED-AND-OWNED** | The same two protected files named in Round 30 fail today's exact inventory. The repository integration and CI owner owns a separately reviewed baseline transition that accepts only the approved exact source trees, preserves all 449 checks, and keeps the existing current-main tree green. The conflict stands until that transition and a green check on the exact candidate. No new David decision was identified. [Guard][guard] · [Current-main expectations][pins] |

## Round 30 record and present scope

GitHub returned Round 30's R30-3 branch at `6f543f896320288be21538350e5ab4e27287bea9`. The published handoff states “Exact-candidate CI is the surviving merge condition,” records the hold as **PROVEN**, and closes the pin diagnosis **Diagnosed-and-owned**. It states “Fresh Git tree comparison using the base inventory and current-main fixture overlay returned 449/449 on main, 447/449 on Path B and 447/449 on its equivalent GitHub test-merge tree.” Its rehearsal record quotes `25 Huntsville DOM/calendar checks passed`, `94 Phase C DOM checks passed` and a site-build pass on unmodified `6a6293a`. It records the earlier detached rehearsal with `66 minimal migration safety checks passed` after two pin substitutions. The original report provides the complete verbatim statements, job and rehearsal receipts and the two pin values. [Round 30 report][r30]

Fresh `git ls-remote` verified `refs/heads/main` at `b77be3c225f3abd687abb73a84e48e574ee6f977`, `refs/pull/178/head` at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` and `refs/pull/178/merge` at `987cfb249799bb3e5e8b276457314d6b0ae2fce7`. The PR REST read returned `state: open`, `merged: false` and `mergeable: true`. Its `base.sha` field returned older `f451e09370471ae769e45d8ba6077e87d4d9e89c`. The live main ref and the first parent of the current test-merge object independently returned `b77be3c225f3abd687abb73a84e48e574ee6f977`. The second parent returned the current PR head. [PR #178][pr] · [Main][main] · [Test-merge object][test-merge]

The exact candidate diff and current-main squash result cover these four paths. [Candidate][candidate]

- `bessemer/index.html`
- `huntsville/index.html`
- `huntsville/es/index.html`
- `tools/backend-tests/huntsville-minimal-safety.test.mjs`

Source commit `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` kept relationship registration and confirmation resources and removed automatic account creation, OTP, and registration markers from the three pages. Path A replayed those exact page blobs onto current main. Path B added the one safety test edit, which computes the expected whole Bessemer page from the baseline plus only the reviewed reader-link and registration edits. The diff from Path A to Path B contains only that test file. [Registration source][source] · [Path A][path-a] · [Candidate safety test][safety]

## Pin conflict and Bessemer closing form

**Pin conflict — DIAGNOSED-AND-OWNED.** The `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` integration introduced `tools/backend-tests/fixtures/nmi-current-main-protected.json`, whose `mainCommit` identifies `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. Its 35 path entries overlay the expected values in the 449-path inventory at `docs/NMI-CUTOVER-PROTECTED-FILES.json`. Both expected values match the source blobs at `c50b2ea` and today's main. The two candidate pages changed, and the inventory, overlay and guard are byte-identical between main and Path B. The Spanish Huntsville page changes within the approved scope and has no entry in the 449-path inventory. [Pin introduction][pin-commit] · [Base inventory][inventory] · [Override fixture][pins]

| Protected path | Expected and current-main Git blob | Path A, Path B and test-merge Git blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

The fresh `git ls-tree -rz` comparison of every stored path yielded `449/449` on main and `447/449` each on Path A, Path B and the GitHub test merge. The two unmatched paths are exactly the same pair as the pin conflict and Round 30's inventory. Updating two overlay values alone would make today's verified main bytes fail. Making the approved pages match the old pins would reverse the Path B change. The repository integration and CI owner must review and land a separate baseline transition that validates both exact source states while keeping all 449 assertions enforced. Verify the current-main and approved resulting tree each satisfy every assertion, verify a modified protected file still fails, then run registration and Outreach CI against the exact candidate on that reviewed base. This transition sits outside the four approved Path B files. [Round 30 diagnosis][r30] · [Guard][guard]

**Bessemer hash mechanism — DIAGNOSED-AND-OWNED.** The test initialization in `migration-order.mjs` calls `selectIntegrationMigrationOrder`, which invokes `verifyIntegrationInventory` before returning the migration order. The guard validates the base and overlay identities and the exact SQL inventory. Each ordinary protected file is compared using Git's SHA-1 blob algorithm over `blob <byte length>\0` followed by the full file contents. Explicit combined-mode Outreach-only SHA-256 pins are separate from this registration candidate. The two relevant fixture values are Git blob IDs of the baseline page bytes. The Bessemer pin appears before the Huntsville pin in the guard's iteration order, so the assertion exits at Bessemer and the complete tree inventory reveals the second mismatch. Path A and Path B have the same changed Bessemer bytes. The Path B safety test's separate whole-file allowance leaves this shared initialization guard in force. The same reviewed baseline transition and exact-head CI rerun own this diagnosis. [Migration-order entry point][migration-order] · [Guard][guard] · [Path B safety test][safety]

All four fresh archival log reads named their checkout and produced `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`, `actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1'`, `expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f'` and `Process completed with exit code 1.` Checkout, candidate identity and whitespace, Node setup and dependency installation succeeded in each job. [Archived matrix][matrix]

| Archived job | Exact checkout | State and failing step |
| --- | --- | --- |
| [Path A registration `142204883005`][a-reg] | `a006d81b6843c9b9d677b463683350b768858fc1` | Completed, failure. `Check registration browser DOM and site output` failed. |
| [Path A Outreach isolation `142204883020`][a-isolation] | `a006d81b6843c9b9d677b463683350b768858fc1` | Completed, failure. `Run the existing isolated Outreach test entry point` failed. |
| [Path B registration `142204882552`][b-reg] | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Completed, failure. `Check registration browser DOM and site output` failed. |
| [Path B Outreach isolation `142204883057`][b-isolation] | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Completed, failure. `Run the existing isolated Outreach test entry point` failed. |

The current PR-head checks read `Redirect rules` success `141368691233`, `Header rules` success `141368689137`, `Pages changed` neutral `141368687337`, `isolation` success `141368225450`, and `netlify/championlifechurch/deploy-preview` success. The archived successful isolation job log read `8f8c543e9f43d3208639b811c587f5ce1aa5b0bd` at checkout, based on the earlier `f451e09`. Those results are for the PR head and earlier test-merge context. The exact Path B candidate and equivalent current-main test merge have zero status entries, zero check runs and zero head-filtered workflow runs. [PR checks][pr-checks] · [Earlier isolation job][old-isolation] · [Exact candidate checks][candidate-checks]

## Fresh squash-tree rehearsal and local tests

`git merge-tree --write-tree b77be3c 94f0ec3` exited 0 and returned `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, identical to both the exact Path B source tree and current GitHub test-merge tree. `git diff --check b77be3c 6a6293a` exited 0 with empty output and the four-path diff matched. This verifies the content of a conflict-free squash against the current main and PR heads. The branch checkout remained isolated from the test tree. [Candidate][candidate] · [GitHub test merge][test-merge]

| Local command | Output and exit |
| --- | --- |
| Main `node tools/backend-tests/nmi-integration-inventory.test.mjs` | Exit 0. `PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected` |
| Path B `node tools/backend-tests/nmi-integration-inventory.test.mjs` | Exit 1. `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`, with actual and expected values matching the archived jobs. |
| Path B `node tools/backend-tests/huntsville-registration.dom.mjs` | Exit 0. `25 Huntsville DOM/calendar checks passed` |
| Path B `node tools/backend-tests/outreach-registration.dom.mjs` | Exit 0. `94 Phase C DOM checks passed` |
| Path B `node tools/backend-tests/site-build.test.mjs` | Exit 0. `PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection` |

## Hosted registration acceptance

The authenticated deploy read returned canonical deploy `6b0c22ecd8ca064a7ef8eff5`, `state: ready`, `context: deploy-preview`, `commit_ref: aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The Git diff of the three candidate pages against that source returned exit 0 with empty output. R31-2 probed the immutable host's three literal routes. Each returned `HTTP 000`, `CONNECT 403`, and `curl: (56) CONNECT tunnel failed, response 403`. The same routes are staged at position 3 in the hosted pack under the frontend acceptance owner once the environment-network owner enables the canonical host. [Canonical deploy][preview] · [R31-2 hosted pack][pack]

The fresh read of the archived Chromium job `141367651942` established the prior hosted outputs below. On each route the harness recorded “synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes.” A fresh rerun must capture HTTP response, locale, script digest and those same browser assertions with writes stubbed. [Archived Chromium job][hosted] · [Published acceptance harness][harness]

| Route | Archived status and locale | Archived registration script SHA-256 |
| --- | --- | --- |
| `/bessemer/` | HTTP 200, `en` | `f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9` |
| `/huntsville/` | HTTP 200, `en` | `c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5` |
| `/huntsville/es/` | HTTP 200, `es` | `63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e` |

[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[candidate]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[candidate-checks]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/check-runs
[candidate-runs]: https://api.github.com/repos/eaglevisiondigital/championlife/actions/runs?head_sha=6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[path-a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[r30]: https://github.com/eaglevisiondigital/championlife/blob/6f543f896320288be21538350e5ab4e27287bea9/docs/acceptance/round-30/r30-3-pr178-scope-paths.md
[source]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[a-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[a-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[old-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[pin-commit]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[inventory]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/NMI-CUTOVER-PROTECTED-FILES.json
[pins]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[migration-order]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/migration-order.mjs#L57
[safety]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/huntsville-minimal-safety.test.mjs
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[pack]: https://github.com/eaglevisiondigital/championlife/tree/codex/r31-2-hosted-acceptance/docs/acceptance/round-31
[hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
