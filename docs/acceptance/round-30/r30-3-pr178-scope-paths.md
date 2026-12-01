# Round 30 PR #178 Path B merge conditions

David's November 30 scope decision stands. “Let's go with Path B: merge the same three files plus one test file.” The selected current-main candidate is `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. [PR #178][pr] · [Candidate][b]

| Condition | State | Evidence and closing action |
| --- | --- | --- |
| Green CI on the exact Path B candidate | **UNPROVEN** | GitHub returned `statuses: []` and `workflow_runs: []` for the exact candidate and the current test-merge ref. The archived jobs that explicitly checked out the exact candidate, registration `142204882552` and Outreach isolation `142204883057`, both exit 1 on the Bessemer protected-file assertion. These are the same two jobs that R27-3, R28-3 and R29-3 cite. The repository integration and CI owner must complete a reviewed baseline transition that preserves all 449 exact checks, then obtain green registration and isolation CI on the resulting exact four-file candidate. [Candidate matrix][matrix] |
| Authenticated production build hold | **PROVEN** | The standing authenticated December 1 dashboard receipt reads “Auto Publishing Locked” and “Build status: Active.” R29-3 recorded it against this unchanged candidate. A fresh authenticated Netlify read returned deploy `6b0c4de11dd24fb07cc5c9ef`, `locked: true`, `state: ready`, `context: production`, `branch: main`, and commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The dashboard receipt supplies the build-active state. [Round 29 receipt][r29] · [Published deploy][production] |

R30-6 received the conditions above. Exact-candidate CI is the surviving merge condition. PR #178 is open, with no squash merge executed by this handoff. The repository integration and CI owner owns the closing action. This is an engineer-owned finding under the Round 30 weighting. [PR #178][pr]

## Round 29 record and fresh scope verification

R29-3 recorded Path B's green CI as **UNPROVEN** and the authenticated build hold as **PROVEN**. Its protection diagnosis closes “**Diagnosed-and-owned.** The repository integration and CI owner owns a separately reviewed base transition that accepts only approved exact source trees while enforcing all 449 protected paths.” The same main, PR head, candidate, protection expectations and failed job logs verify that conclusion in this round. The recorded combined statuses and pull-request workflow runs remained empty for the candidate and current test merge. [Round 29 record][r29]

GitHub returned `main` at `b77be3c225f3abd687abb73a84e48e574ee6f977` and PR #178 `open`, `merged: false`, `draft: false`, `mergeable: true`, with branch head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. The test-merge commit `987cfb249799bb3e5e8b276457314d6b0ae2fce7` has those two parents in that order. GitHub's test-merge tree, the candidate tree and local `git merge-tree --write-tree` each returned `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`. [Main][main] · [PR #178][pr] · [Test merge][test-merge] · [Candidate][b]

GitHub's PR diff and `git diff --name-only` against current main list the same four files. `git diff --check` on the candidate against current main exited `0` with empty output. The three pages retain the relationship submission, confirmation and resources and remove automatic account creation, OTP and registration browser markers. [PR files][files] · [Source change][registration]

- `bessemer/index.html`
- `huntsville/index.html`
- `huntsville/es/index.html`
- `tools/backend-tests/huntsville-minimal-safety.test.mjs`

The test file loads 22 exact baseline migrations and two Huntsville migrations in a disposable PGlite database. It compares schema and existing rows, checks transaction rollback, RLS and least-privilege grants, verifies the disabled draft creates zero waivers or grants, and protects public files. Its change builds the expected full Bessemer page from the pinned baseline and applies only the exact reviewed reader links and relationship registration edits before comparing the whole file. It runs via the isolated Outreach workflow and the focused local `test:huntsville-safety` command. The production publish inventory excludes it. [Test source][safety] · [CI workflow][outreach] · [Publish inventory][publish]

## Protected-file diagnosis

**Diagnosed-and-owned.** Source change `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` introduced the three page edits, replayed on current main at `a006d81b6843c9b9d677b463683350b768858fc1`. The earlier integration `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` introduced the older exact page expectations in `tools/backend-tests/fixtures/nmi-current-main-protected.json`. The inventory module uses that fixture for the current-main tests. The PR's safety-test edit preserves its separate whole-page assertion. Changing the fixture in Path B would exceed the four approved files. Changing only the fixture on main would reject the current main bytes. The repository integration and CI owner owns the reviewed baseline transition that accepts only the approved exact trees, with all 449 checks enforced. [Pin introduction][pins] · [Guard][guard] · [Round 29 diagnosis][r29]

Fresh Git tree comparison using the base inventory and current-main fixture overlay returned 449/449 on main, 447/449 on Path B and 447/449 on its equivalent GitHub test-merge tree. The two mismatches match the prior reports. [Round 27 inventory][r27] · [Round 28 inventory][r28] · [Round 29 inventory][r29]

| Protected file | Expected Git blob | Candidate and test-merge Git blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

In matrix `46519722186`, both Path B jobs passed checkout, Node setup, candidate identity and whitespace, and dependency installation. Registration job `142204882552` failed “Check registration browser DOM and site output,” with its isolation step skipped. Outreach isolation job `142204883057` failed “Run the existing isolated Outreach test entry point,” with its registration step skipped. Each printed the following after checking out the exact candidate. [Registration job][b-reg] · [Isolation job][b-isolation]

```text
Candidate 6a6293aabce1de20a1ca317ac58a8e37ee97fde0 with tree b7c38bf1c99b5902909e32e5c422a2513ce8ef98
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1'
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f'
Process completed with exit code 1.
```

The PR checks page returned HTTP 200 and exposed the following separate PR-head and preview results. The successful isolation job actually checked out merge `8f8c543e9f43d3208639b811c587f5ce1aa5b0bd` on the older base `f451e09370471ae769e45d8ba6077e87d4d9e89c`. The current-main matrix above is the exact Path B CI evidence. [PR checks][checks] · [Historical isolation job][old-isolation]

| PR head check | Result |
| --- | --- |
| Isolated Outreach candidate / isolation | Success, run `46269897326`, job `141368225450` on the earlier base |
| Netlify Header rules | Passed, check `141368689137` |
| Netlify Redirect rules | Passed, check `141368691233` |
| Netlify Pages changed | Neutral, check `141368687337`, “All files already uploaded by a previous deploy with the same commits.” |
| `netlify/championlifechurch/deploy-preview` | Success |

## Rehearsal and hosted evidence

Round 24's detached Path B rehearsal printed “66 minimal migration safety checks passed” after two exact pin substitutions. Round 25's pin-substituted Path B rehearsal passed the local backend workflow and produced 511 published files. Round 26 carried the same rehearsals and failed CI jobs. R27-3 and R28-3 recorded Huntsville DOM, Phase C DOM and site-build passes on unmodified Path B. R28-3 recorded the unmodified focused safety test stopping at the same Bessemer protection assertion. R29-3 verified the archived matrix and repeated those three passing targeted commands. No rehearsal displaced the archived exact-candidate matrix failure. [Round 29 rehearsal record][r29] · [Round 28 rehearsal record][r28]

This round ran the targeted checks on unmodified `6a6293a`, using the existing installed dependencies with the byte-identical lockfile. [Candidate][b]

| Local check | Result |
| --- | --- |
| `node tools/backend-tests/huntsville-registration.dom.mjs` | Exit 0, `25 Huntsville DOM/calendar checks passed` |
| `node tools/backend-tests/outreach-registration.dom.mjs` | Exit 0, `94 Phase C DOM checks passed` |
| `node tools/backend-tests/site-build.test.mjs` | Exit 0, `PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection` |

The archived hosted proof stands. Netlify still reports deploy `6b0c22ecd8ca064a7ef8eff5` ready at source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. A fresh Git diff of all three candidate form blobs against that source exited 0 with empty output. Archived Chromium job `141367651942` recorded HTTP 200 and locale `en` for `/bessemer/` and `/huntsville/`, and HTTP 200 and locale `es` for `/huntsville/es/`. All three reported “synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes.” Browser writes were stubbed. [Netlify preview][preview] · [Hosted browser job][hosted]

Fresh hosted replay is carried in R30-2's pack position 3. The network-access owner owns canonical preview reachability. The frontend acceptance owner compares the candidate form blobs against the served deployment and runs the published harness with its synthetic fixture against the accessible equivalent host, capturing the three route HTTP responses, locales, script hashes, relationship payload, retry, confirmation, resource links, and zero OTP, storage or external writes. [Harness][harness] · [Round 29 hosted staging][r29]

## Path A

Path A remains unchosen and unmerged at `a006d81b6843c9b9d677b463683350b768858fc1`. Both archived jobs failed the Bessemer pin. Its Round 24 detached rehearsal failed the legacy whole-file assertion after two exact pin substitutions. It stands as recorded. [Candidate][a] · [Path A jobs][matrix] · [Round 29 Path A record][r29]

[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[r27]: https://github.com/eaglevisiondigital/championlife/blob/a2ce873418a9deade31c70e4e3cce0502d3254da/docs/acceptance/round-27/r27-3-pr178-scope-paths.md
[r28]: https://github.com/eaglevisiondigital/championlife/blob/74b51ffe93dd223a24aff96d443bd7e6d425b661/docs/acceptance/round-28/r28-3-pr178-scope-paths.md
[r29]: https://github.com/eaglevisiondigital/championlife/blob/2c0f4201f9790becbbd0ac1a6108c1a12949be11/docs/acceptance/round-29/r29-3-pr178-scope-paths.md
[matrix]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[old-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[hosted]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[registration]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[pins]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[safety]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/huntsville-minimal-safety.test.mjs
[outreach]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml
[publish]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/site-build/public-files.json
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
