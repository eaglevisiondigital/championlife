# Round 27 PR #178 scope and CI

The selected Path B includes `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`, and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. GitHub shows PR #178 open and unmerged at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Its current test-merge ref `987cfb249799bb3e5e8b276457314d6b0ae2fce7` has parents `b77be3c225f3abd687abb73a84e48e574ee6f977` and `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Its tree is `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, which matches Path B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` and local `git merge-tree --write-tree`. `git diff --check` passed on the four-file delta. [PR #178][pr] · [Candidate][b] · [Test merge][merge]

## Exact candidate CI

| Candidate | Registration DOM and site output | Outreach isolation |
| --- | --- | --- |
| A `a006d81b6843c9b9d677b463683350b768858fc1` | Failure, job [142204883005][ar] | Failure, job [142204883020][ai] |
| B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | Failure, job [142204882552][br] | Failure, job [142204883057][bi] |

The candidate matrix logs show the exact SHA in each job and `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`, followed by exit code `1`. Both candidate jobs passed checkout, Node setup, identity and whitespace checks, and package installation. The current test-merge ref and Path B returned no combined statuses or pull-request workflow runs. The PR head has a successful preview status and a historical isolation job that checked out `8f8c543e9f43d3208639b811c587f5ce1aa5b0bd` using the earlier base `f451e09370471ae769e45d8ba6077e87d4d9e89c`. **Green CI on current-main Path B remains UNPROVEN.** [Candidate matrix][ci] · [Historical isolation][historical]

## Protected-page diagnosis

**Diagnosed-and-owned.** The Round 26 closure is current. `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` pins the old Bessemer and Huntsville English pages in `tools/backend-tests/fixtures/nmi-current-main-protected.json`. `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` keeps the registration relationship and resources while removing automatic account, OTP and registration storage behavior. The fresh Git-object comparison used the 449-path baseline with the current-main fixture applied. [Round 26 record][r26] · [Pin introduction][pin] · [Registration change][source]

| Tree | Current pins | With two candidate pins |
| --- | --- | --- |
| Current main | 449/449 | 447/449 |
| Path A | 447/449 | 449/449 |
| Path B | 447/449 | 449/449 |
| Current GitHub test merge | 447/449 | 449/449 |

| Protected path | Expected Git blob | Candidate Git blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

The repository integration and CI owner must review the base transition with all 449 exact protections enforced, then obtain green registration and isolation jobs on the resulting exact Path B candidate. A main-only pin update fails against the present main bytes. Putting the fixture in PR #178 adds a fifth path. The Round 24 detached Path B rehearsal passed 66 checks after the fixture substitution. Round 25 recorded detached full-backend coverage and a 511-file artifact after that substitution. Those runs apply to the rehearsed trees. [Round 26 record][r26] · [Guard][guard]

## Local and archived frontend evidence

Independent local checks on unmodified Path B passed 25 Huntsville DOM and calendar checks, 94 Phase C DOM checks, and the site build test. The archived Chromium run passed all three routes using stubbed writes. The archived deployment's source matches the complete Path B form blobs. Fresh requests to the immutable host returned `CONNECT=403 HTTP=000 exit=56`. The archived harness syntax and local Chromium preflight passed. [Archived Chromium job][browser] · [Harness][harness]

Path B's test replays 22 pinned baseline migrations and two Huntsville migrations in disposable PGlite. It checks preservation and rollback, exact schema, least-privilege grants, RLS, disabled draft registration, zero waivers or grants, and exact approved page source. The selected edit extends the exact Bessemer assertion for the registration change. Outreach isolation CI invokes the test through `npm test --prefix tools/backend-tests`. The production publish inventory omits it. [Test source][test] · [Workflow][workflow] · [Public files][public]

Path A stays unchosen and unmerged at its recorded commit. Its current-main jobs failed as shown above, and the Round 24 detached rehearsal reached and failed the legacy Bessemer whole-file assertion. PR #178 remains open with the exact-candidate CI gate unresolved. [Path A][a] · [Round 26 record][r26]

[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[ar]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[ai]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[br]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[bi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[r26]: https://github.com/eaglevisiondigital/championlife/blob/bf5ae028993f5a6cb2c8a9ac1535e13f361022ac/docs/acceptance/round-26/r26-3-pr178-scope-paths.md
[pin]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[source]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[test]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/huntsville-minimal-safety.test.mjs
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml
[public]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/site-build/public-files.json
