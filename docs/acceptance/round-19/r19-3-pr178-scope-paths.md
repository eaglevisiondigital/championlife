# R19-3 · PR #178 registration scope and CI

## GitHub readback

Main is `b77be3c225f3abd687abb73a84e48e574ee6f977`. PR #178 is open and unmerged at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. The referenced `16e0a6543d08af6c924c1603b331166c534fcbaa` is a documentation commit on the Round 18 handoff branch. GitHub's test-merge ref `987cfb249799bb3e5e8b276457314d6b0ae2fce7` combines the observed main and PR head. Its tree and a local `git merge-tree --write-tree` both returned `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, the Path B tree. [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178) · [Test merge](https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7) · [Round 18 record](https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md)

| Path | Candidate and tree | Exact diff from main | Exact-candidate CI |
| --- | --- | --- | --- |
| A | `a006d81b6843c9b9d677b463683350b768858fc1`, `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` | Failed in [registration DOM and site output](https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005) and [Outreach isolation](https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020). |
| B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`, `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | The same three pages plus `tools/backend-tests/huntsville-minimal-safety.test.mjs` | Failed in [registration DOM and site output](https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552) and [Outreach isolation](https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057). |

Each of the four GitHub job logs identified its candidate tree and returned the same error.

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1',
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f',
Process completed with exit code 1.
```

The current PR head has a successful `Isolated Outreach candidate` Actions run `46269897326` and Netlify's successful preview status. Its Actions job tested an older base, `f451e09370471ae769e45d8ba6077e87d4d9e89c`. The four failures above are the tests against the exact current-main candidate trees. [PR checks](https://github.com/eaglevisiondigital/championlife/pull/178/checks) · [Historical isolation job](https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450)

## Protected-file diagnosis · diagnosed and owned

Commit `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` installed the current-main inventory overlay with the two pre-registration-change Git blob hashes. The PR #181 merge changed neither page nor the overlay. Path A introduces the Bessemer and Huntsville registration changes and Path B inherits them. For Bessemer, the diff changes the pre-submit and confirmation copy, keeps the resources, and removes sign-in email creation and browser storage on registration. The overlay still expects the original English-page bytes. The protected-file comparison read every pinned path in all three Git trees. Both candidate whitespace checks exited `0`. [Overlay](https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json) · [Candidate A](https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1) · [Candidate B](https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0)

```text
main: Protected inventory 449/449 matched. Flagged 0/449.
A: Protected inventory 447/449 matched. Flagged 2/449.
B: Protected inventory 447/449 matched. Flagged 2/449.
bessemer/index.html expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

The repository integration and CI owner owns a reviewed base reconciliation of both protected page pins. The reconciliation must preserve exact source checks and all 449 protected paths. For the three-file option the base must also reconcile a separate legacy Bessemer assertion in `huntsville-minimal-safety.test.mjs`, which currently expects the original Bessemer source with only three reviewed reader-link changes. Either candidate must be refreshed after the base reconciliation and pass the exact-tree CI jobs. Editing the overlay in either candidate would add a file outside its defined scope. [Inventory guard](https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49) · [Legacy Bessemer assertion](https://github.com/eaglevisiondigital/championlife/blob/a006d81b6843c9b9d677b463683350b768858fc1/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53)

Path B changes the legacy test to assemble expected Bessemer HTML from the pinned production Git blob, apply the exact reviewed reader and registration changes, and compare the complete source. The test also checks local PGlite migration and permission behavior from local fixtures. Isolated Outreach CI runs it through `npm test`, and `npm run test:huntsville-safety` is its focused local entry point. Both fresh local production-context site builds returned `{"files":511,"context":"production","backend":"unchanged-production-default"}`. The three page comparisons against the built files and the test-file exclusion checks passed in both builds. `diff -qr` between the two build outputs exited `0`. [Path B change](https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0) · [Workflow](https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml) · [Test scripts](https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/package.json)

## Hosted frontend and build hold

The archived Chromium job on immutable Netlify deployment `6b0c22ecd8ca064a7ef8eff5` recorded the following. Round 19 reread the logs and verified that all three page files in both candidates are byte-identical to the archived deploy commit `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`, the harness commit `168ea7a43169c89ea6a1f6ebb413657779dae2aa`, and the current PR head. The hosted frontend checks used stubbed writes and Auth. [Archived Chromium job](https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942) · [Immutable deployment](https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5)

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

On each exact candidate tree, Round 18's recorded simulation returned `Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]`. The Netlify project owner owns the outstanding authenticated readback of the production build hold. [Round 18 simulation](https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#production-build-hold)

## Merge readiness

Should PR #178 carry only the three registration pages or also carry the Huntsville safety-test update currently on the PR?

**Path A.** The three pages record registration as a ministry relationship, keep account access separate, and retain the resource links. The archived hosted frontend checks and squash-marker simulation stand for the exact candidate files. The two protected pins, legacy assertion, green exact-tree CI and authenticated hold readback remain open. A held squash adds these source changes to main for the regular release process. The Path B commit remains available for review.

**Path B.** The same pages plus the safety-test update maintain an exact source check for the reviewed Bessemer registration behavior. Both paths produce the same 511 published files. The archived hosted frontend checks and squash-marker simulation stand for this candidate. The two protected pins, green exact-tree CI and authenticated hold readback remain open. A held squash adds both the registration source changes and future CI coverage. The Path A commit remains available for review.

The scope response is **A** for the three pages or **B** for the three pages and test. Both paths remain **NOT PROVEN** for merge readiness until their respective technical gates clear. PR #178 remained open and unmerged at the handoff readback.
