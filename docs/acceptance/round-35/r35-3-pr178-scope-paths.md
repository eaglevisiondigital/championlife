# Round 35 PR #178 Path B conditions

**NOT READY.** Exact-candidate CI is **UNPROVEN**. The authenticated publishing-hold receipt is **PROVEN** on the standing receipt and fresh deploy readback. The protected-file conflict is **DIAGNOSED-AND-OWNED** and remains open. PR #178 is open and unmerged. [PR #178][pr] · [Round 34 report][r34]

| Gate | Round 35 conditions statement |
| --- | --- |
| Condition 1, green CI on the exact Path B candidate | **UNPROVEN** on `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. The GitHub checks page returned “There are no checks for this commit.” The connector returned `statuses: []` and `workflow_runs: []`. The current tree-equivalent test merge returned “Workflow runs completed with no jobs” and the same empty arrays. The exact candidate’s local guard exited 1. [Candidate checks][exact-checks] · [Test-merge checks][merge-checks] |
| Condition 2, authenticated build-hold receipt | **PROVEN** on the standing authenticated “Auto Publishing Locked” and “Build status: Active” receipt plus the fresh production lock readback. The authenticated project response listed deploy `6b0c4de11dd24fb07cc5c9ef` as current and ready. Its deploy response returned `context: production`, `branch: main`, `commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `published_at: 2026-11-29T16:08:16.452Z` and `locked: true`. The build-active flag comes from the standing receipt. The connector did not expose a fresh build-active flag and the settings UI read failed with `net::ERR_TUNNEL_CONNECTION_FAILED`. [Standing receipt][r34] · [Current deploy][production] |
| Protected-file pin conflict | **DIAGNOSED-AND-OWNED.** The repository integration and CI owner owns a separately reviewed exact-source baseline transition that preserves the current-main checks and all 449 protected paths, followed by full green CI on the resulting exact four-file candidate. The review and any guard/fixture transition sit outside the four-file scope. The existing guard fails on the exact candidate. [Round 34 disposition][r34] · [Guard][guard] |

## Round 34 record and current rehearsal

Round 34 reported “The repository integration and CI owner owns a separately reviewed exact-source baseline transition that preserves the current-main checks and all 449 protected paths, followed by full green CI on the resulting exact four-file candidate.” The same report classified Bessemer **DIAGNOSED-AND-OWNED**, recorded “449/449 for main and the overlay anchor and 447/449 on Path A, Path B and the test merge,” and reported a rehearsal tree of `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`. The committed evidence resolves at `66117cc0ba16f7d05b1ad60c992926b938df1447`. [Round 34 report][r34]

Fresh GitHub ref reads returned main `b77be3c225f3abd687abb73a84e48e574ee6f977`, PR #178 head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` and GitHub test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7`. The test merge has those main and PR heads as its first and second parents. [Main][main] · [PR #178][pr] · [Test merge][test-merge]

`git merge-tree --write-tree b77be3c225f3abd687abb73a84e48e574ee6f977 94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` exited 0 and returned `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, equal to both the exact Path B candidate tree and test-merge tree. `git diff --check b77be3c 6a6293a` exited 0. The squash-result tree differs from main in four tracked paths. [Candidate][path-b]

- `bessemer/index.html`
- `huntsville/index.html`
- `huntsville/es/index.html`
- `tools/backend-tests/huntsville-minimal-safety.test.mjs`

The rehearsal verifies a clean application and expected squash-result tree. Path B scope is decided. The remaining action belongs to the repository integration and CI owner. [Candidate][path-b] · [PR files][files]

## Protected-file conflict and Bessemer ownership

The 449-entry production manifest anchors to Git commit `e3157f0afa3f563ab6560ca64c9049448f02c806`. The 35-path current-main overlay introduced by `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` pins values from `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. `git ls-tree -rz` comparison of every protected entry returned 449/449 on the production anchor with its manifest and 449/449 on main and the overlay anchor under the current overlay. Path A, Path B and the GitHub test merge each returned 447/449. The same two protected paths account for the inventory and candidate conflict. The Spanish page is outside the 449-path inventory. [Production manifest][manifest] · [Overlay][overlay] · [Overlay introduction][overlay-commit]

| Protected path | Expected current-main Git blob | Observed Path B and test-merge Git blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

Importing `migration-order.mjs` calls `selectIntegrationMigrationOrder`, which invokes `verifyIntegrationInventory` before test fixtures initialize. The guard checks composition identity, the exact physical and selected SQL inventories, and a Git blob SHA-1 over `blob <byte-length>\0` and the exact file bytes for the two HTML pages. It selects the current overlay’s expected value where an entry exists and uses the production manifest otherwise. The combined Outreach composition separately validates its frozen pages and SQL with SHA-256. The manifest, fixture, guard and migration-order module are byte-identical between main and the candidate. [Migration order][migration-order] · [Guard][guard]

The registration change `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` supplied the three changed registration pages. Path A replayed those bytes, and Path B kept the same registration source and added the reviewed safety-test change. The existing migration import fails at Bessemer first on both candidates before the registration/safety fixtures initialize. The full inventory comparison exposes Huntsville as the second mismatch. The four archived job logs were freshly reread and each printed “AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html” and “Process completed with exit code 1.” [Registration source][source] · [Archived matrix][matrix]

**Bessemer closes DIAGNOSED-AND-OWNED.** The repository integration and CI owner owns the separate baseline transition review. Retain the current-main overlay, preserve the 449 path names, and bind a distinct candidate profile to the verified exact base and four-file source. Derive the two candidate hashes from the reviewed registration source, with positive checks for the Spanish page and safety-test identity. Review profile selection, mixed-state rejection and activation for post-merge main. After that review and integration, rebase the four-file candidate, verify its scope and run the full registration, protected-file and Outreach isolation jobs on its exact head. The profile transition itself requires the separate review recorded in Round 34. [Round 34 disposition][r34] · [Guard][guard]

A fresh read-only comparison against immutable Git trees verified the proposed transition in a model. Current main matched 449/449 under the current profile. The candidate and equivalent test merge each matched 449/449 under the distinct candidate profile. Both cross-profile selections and a mixed state were rejected, and the Path A safety-test identity failed the Path B check. Replacing both expected hashes globally would cause current main to fail 447/449. The installed guard and pin fixture are unchanged. [Main][main] · [Candidate][path-b]

## Check evidence

| GitHub job | Exact checked-out head | Fresh result |
| --- | --- | --- |
| [142204882552][b-registration] | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Completed/failure at “Check registration browser DOM and site output.” |
| [142204883057][b-isolation] | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Completed/failure at “Run the existing isolated Outreach test entry point.” |
| [142204883005][a-registration] | `a006d81b6843c9b9d677b463683350b768858fc1` | Completed/failure at “Check registration browser DOM and site output.” |
| [142204883020][a-isolation] | `a006d81b6843c9b9d677b463683350b768858fc1` | Completed/failure at “Run the existing isolated Outreach test entry point.” |
| [141368225450][old-isolation] | `8f8c543e9f43d3208639b811c587f5ce1aa5b0bd` | Completed/success in workflow `46269897326` on an earlier merge. |

The distinct PR-head checks page lists Netlify Header rules, Redirect rules and Pages changed. The PR-head connector returned `netlify/championlifechurch/deploy-preview: success` and the historical workflow `46269897326` completed/success. [PR-head checks][pr-head-checks] · [Historical isolation job][old-isolation]

Local verification used Node `v24.22.3` and matching dependency lockfiles.

| Tree and command | Exit and output |
| --- | --- |
| Main `node tools/backend-tests/nmi-integration-inventory.test.mjs` | 0. “PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected” |
| Path B `node tools/backend-tests/nmi-integration-inventory.test.mjs` | 1. “AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html” with the expected and actual blobs listed above. |
| Path B `node tools/backend-tests/huntsville-minimal-safety.test.mjs` | 1. Same assertion before fixture initialization. |
| Path B `node tools/backend-tests/huntsville-registration.dom.mjs` | 0. “25 Huntsville DOM/calendar checks passed” |
| Path B `node tools/backend-tests/outreach-registration.dom.mjs` | 0. “94 Phase C DOM checks passed” |
| Path B `node tools/backend-tests/site-build.test.mjs` | 0. “PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection” |

## Hosted registration acceptance

**NOT PROVEN, DIAGNOSED-AND-OWNED.** Authenticated Netlify returned preview `6b0c22ecd8ca064a7ef8eff5`, `state: ready`, `context: deploy-preview`, `commit_ref: aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. A scoped Git diff confirmed that its three source pages are byte-identical to the Path B candidate. Each canonical route on that immutable host returned `CONNECT=403 HTTP=000 exit=56`. The reachable PR #181 preview returned HTTP 200 with the correct locale and campaign for all three routes, and all three trimmed inline script signatures differed from the candidate. [Canonical preview][preview] · [Candidate][path-b]

| Route | Locale and campaign | Expected candidate inline script SHA-256 | Observed on PR #181 preview |
| --- | --- | --- | --- |
| `/bessemer/` | `en`, `bessemer_al_2026` | `f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9` | `10d0dc5d105f83832763d41e2fe237957b91dfa196413df99fcdade61ae6c673` |
| `/huntsville/` | `en`, `huntsville_al_2026` | `c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5` | `791a442619d75c0464e1ae39c181f8e170de7eda1a409e70a725c75d3429a3dc` |
| `/huntsville/es/` | `es`, `huntsville_al_2026` | `63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e` | `5cd7907f3fc0a62f256b7312faf72cf6b3dd9798dec25ac31726c04eebe4b3a8` |

The archived harness replayed on a local loopback server using Chromium and the exact candidate pages, with requests to external origins and network writes intercepted. It exited 0 on all three routes and reported “synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes.” This is local acceptance evidence. [Archived harness][harness]

The replay remains at R35-2 pack position 3. The Cloud Environment network owner owns egress to the canonical immutable preview. Once reachable, the registration frontend acceptance owner owns the synthetic browser replay against the exact-candidate or page-equivalent host. Capture HTTP 200, locale, campaign, the corresponding script hash, error and retry, the relationship insert, confirmation and resource links, and zero OTP, storage or external writes on each route. [Round 34 staging record][r34] · [Archived harness][harness]

[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[r34]: https://github.com/eaglevisiondigital/championlife/blob/66117cc0ba16f7d05b1ad60c992926b938df1447/docs/acceptance/round-34/r34-3-pr178-scope-paths.md
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[path-b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[exact-checks]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/checks
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[merge-checks]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7/checks
[pr-head-checks]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f/checks
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[manifest]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/docs/NMI-CUTOVER-PROTECTED-FILES.json
[overlay]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[overlay-commit]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[migration-order]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/migration-order.mjs#L57
[source]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[b-registration]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[a-registration]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[a-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[old-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
