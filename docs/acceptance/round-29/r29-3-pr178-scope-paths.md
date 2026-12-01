# Round 29 registration merge conditions

David’s November 30, 2026 scope ruling stands. “Let's go with Path B: merge the same three files plus one test file.” [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178)

## Conditions for R29-6

Selected Path B candidate: `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. [Exact candidate](https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0)

| Condition | State | Evidence and closing action |
| --- | --- | --- |
| Green CI on the exact Path B candidate | **UNPROVEN** | GitHub returned `statuses: []` and `workflow_runs: []` for the exact SHA. Registration job `142204882552` and Outreach isolation job `142204883057` checked out that SHA and both failed the exact Bessemer protection assertion. R27 and R28 cite these same two archived failures. The repository integration and CI owner must complete the reviewed exact protection baseline transition below and obtain green registration and isolation CI on the resulting exact four-file candidate. [Candidate matrix](https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186) |
| Authenticated production build hold | **PROVEN** | The December 1 dashboard receipt reads “Auto Publishing Locked” and “Build status: Active.” Fresh authenticated project and site-scoped deploy reads confirm the same published deploy `6b0c4de11dd24fb07cc5c9ef`, `ready`, `locked: true`, production branch `main`, commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, published November 29 at 10:08:16 a.m. CST. The project dashboard receipt supplies the build status. [Published deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef) |

The gate remains closed on exact-candidate CI. This is an engineer-owned finding against Round 29’s goal. The repository integration and CI owner owns the closing action. [Round 28 handoff](https://github.com/eaglevisiondigital/championlife/blob/74b51ffe93dd223a24aff96d443bd7e6d425b661/docs/acceptance/round-28/r28-3-pr178-scope-paths.md)

## Scope and GitHub readback

At the round start, GitHub returned `main` at `b77be3c225f3abd687abb73a84e48e574ee6f977` and PR #178 open and unmerged at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. The GitHub test-merge ref `987cfb249799bb3e5e8b276457314d6b0ae2fce7` has those two parents in that order. Its tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` matches the exact Path B tree and the result of `git merge-tree --write-tree b77be3c 94f0ec3`. The test-merge ref returned zero combined statuses and zero pull-request workflow runs. The PR head returned the successful Netlify preview status and historical isolation run `46269897326` with successful job `141368225450`. The recorded checkout for that historical job was `8f8c543e9f43d3208639b811c587f5ce1aa5b0bd` on the earlier base. [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178) · [Test merge](https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7) · [Historical isolation job](https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450)

`git diff --name-only` against the verified `main` returned these four files for both Path B and the GitHub test merge. `git diff --check b77be3c 6a6293a` exited `0` with empty output.

- `bessemer/index.html`
- `huntsville/index.html`
- `huntsville/es/index.html`
- `tools/backend-tests/huntsville-minimal-safety.test.mjs`

Path B’s test replays 22 pinned baseline migrations and two Huntsville migrations in disposable PGlite. It checks the schema delta, preserved data and objects, rollback, RLS, grants, the disabled draft, and exact protected files. The edit retains a whole-file Bessemer comparison by constructing the expected source from the original baseline, the approved King Kind reader links, and the reviewed relationship-only changes. The Outreach isolation workflow calls it via `npm test --prefix tools/backend-tests`. The publish inventory excludes it. [Test](https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/huntsville-minimal-safety.test.mjs) · [Workflow](https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml) · [Publish inventory](https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/site-build/public-files.json)

## Protected-page diagnosis

R28-3’s published closing form says “**Diagnosed-and-owned.** The repository integration and CI owner owns the reviewed baseline transition and green CI follow-through.” It records green CI as **UNPROVEN** and the authenticated hold as **PROVEN**. It carries the earlier registration and isolation failures on the same candidate head. The fresh Git tree and authenticated provider reads agree. [R28-3 record](https://github.com/eaglevisiondigital/championlife/blob/74b51ffe93dd223a24aff96d443bd7e6d425b661/docs/acceptance/round-28/r28-3-pr178-scope-paths.md)

The underlying current-main exact pins were introduced at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` in `tools/backend-tests/fixtures/nmi-current-main-protected.json`. Registration source commit `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` removes automatic account creation, OTP requests, and browser registration markers while keeping registration relationships, confirmation, and resource links. The three form changes were replayed at `a006d81b6843c9b9d677b463683350b768858fc1`. Comparing all protected Git tree blob IDs against the baseline and current-main overrides returned `449/449` on `main` and `447/449` on Path B and its equivalent test-merge tree. The same two paths disagreed in Round 28. [Pin introduction](https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b) · [Registration source](https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632) · [Exact guard](https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49)

| Protected file | Expected Git blob | Candidate Git blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

Both candidate jobs passed setup, checkout, Node setup, candidate identity and whitespace, and dependency installation. Registration’s “Check registration browser DOM and site output” and isolation’s “Run the existing isolated Outreach test entry point” each printed `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`, actual `7351ff55988644cf4fd53c9ce30375c211e55dc1`, expected `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f`, and `Process completed with exit code 1.` Each job’s other suite step was skipped. [Registration job](https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552) · [Outreach isolation job](https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057)

**Diagnosed-and-owned.** The repository integration and CI owner owns a separately reviewed base transition that accepts only approved exact source trees while enforcing all 449 protected paths. The published candidate amendments sit in the three registration forms and the Huntsville safety test. The earlier exact inventory check reads its expected values from a separate fixture. Substituting the new values directly into that fixture would add a fifth Path B file, and changing the fixture alone on current `main` would reject the current page bytes. The owner must reconcile the base and candidate under the existing protection, then obtain green registration and Outreach isolation CI on the resulting exact four-file head. [Exact guard](https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49)

## Rehearsals and fresh targeted checks

Round 24’s detached B rehearsal printed `66 minimal migration safety checks passed` after substituting two exact pins. Round 25’s pin-substituted B rehearsal passed its full local backend workflow and built a 511-file production artifact. Round 26 carried those rehearsals and the exact published candidate’s failed jobs. R27 and R28 recorded the Huntsville DOM, Phase C DOM, and site-build passes on unmodified Path B. R28 also recorded the focused safety test stopping in the prior inventory assertion with the same Bessemer blobs and exit `1`. The failed matrix was read from GitHub without a repeat run. [Round 24](https://github.com/eaglevisiondigital/championlife/blob/7d802fe5dce5b17624732d5b444136c1e0cb198b/docs/acceptance/round-24/r24-3-pr178-scope-paths.md) · [Round 25](https://github.com/eaglevisiondigital/championlife/blob/a0b9440a0817f6ad5cf4a3c8b69b6e2f5261c27c/docs/acceptance/round-25/r25-3-pr178-scope-paths.md) · [Round 26](https://github.com/eaglevisiondigital/championlife/blob/bf5ae028993f5a6cb2c8a9ac1535e13f361022ac/docs/acceptance/round-26/r26-3-pr178-scope-paths.md) · [Round 27](https://github.com/eaglevisiondigital/championlife/blob/a2ce873418a9deade31c70e4e3cce0502d3254da/docs/acceptance/round-27/r27-3-pr178-scope-paths.md)

| Local command on unmodified `6a6293a` | Output |
| --- | --- |
| `node tools/backend-tests/huntsville-registration.dom.mjs` | Exit `0`, `25 Huntsville DOM/calendar checks passed` |
| `node tools/backend-tests/outreach-registration.dom.mjs` | Exit `0`, `94 Phase C DOM checks passed` |
| `node tools/backend-tests/site-build.test.mjs` | Exit `0`, `PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection` |

## Hosted frontend

Archived Chromium job `141367651942` returned HTTP `200` for `/bessemer/`, `/huntsville/`, and `/huntsville/es/` with their expected locales. Every path logged “synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes.” The harness intercepted writes. A fresh site-scoped read returned deploy `6b0c22ecd8ca064a7ef8eff5` as `ready` at source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. All three form blobs match Path B. [Archived Chromium job](https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942)

Fresh HEAD requests returned `CONNECT=403 HTTP=000 exit=56` on all three routes on the canonical immutable host `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`. The literal alternate `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app` returned the same. The fresh hosted replay is staged at R29-2 pack position 3. The Cloud environment network-access owner clears the canonical immutable host. The frontend acceptance owner verifies candidate form blobs and runs `NODE_USE_ENV_PROXY=1 CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs` at harness commit `168ea7a43169c89ea6a1f6ebb413657779dae2aa`, capturing the three route responses, locales, script hashes, relationship payload, retry, confirmation, resource links, and zero OTP, storage, or external writes. [Harness](https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs)

## Path A

Path A stands unchosen and unmerged at `a006d81b6843c9b9d677b463683350b768858fc1`, retrievable by SHA. R28 records both of its exact-candidate jobs failed the Bessemer pin. Its Round 24 detached rehearsal failed the legacy Bessemer whole-file assertion after the two exact pin substitutions. [Path A](https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1) · [Registration job](https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005) · [Outreach isolation job](https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020)
