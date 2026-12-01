# R20-3 · PR #178 registration scope and merge readiness

## Round 19 record and fresh GitHub state

R19-3 closed its committed record with these words.

> The scope response is **A** for the three pages or **B** for the three pages and test. Both paths remain **NOT PROVEN** for merge readiness until their respective technical gates clear. PR #178 remained open and unmerged at the handoff readback.

Its complete decision and proof record are preserved on its verified branch. The separate owner-task final returned HTTP `403` to R20-1. The task owner can recover any additional scope reply or other text from that task's final in Codex task history. [R19-3 record][r19]

GitHub returned `state=open`, `merged=false`, `draft=false`, and `mergeable=true` for #178. The GitHub remote returned `b77be3c225f3abd687abb73a84e48e574ee6f977` for main, `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` for the PR head, and `987cfb249799bb3e5e8b276457314d6b0ae2fce7` for the PR test merge. A fresh local `git merge-tree --write-tree b77be3c 94f0ec3` returned the test-merge tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, matching Path B. GitHub's changed-filenames response listed all four Path B paths. [GitHub PR files][files] · [Main][main] · [Test merge][test-merge]

The PR head is `Remove the one-time hosted acceptance harness`, with parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. It deletes the temporary harness, restores `tools/backend-tests/package.json`, and leaves all three form files byte-identical to its parent. The Round 18 GitHub record already identifies `94f0ec3` as the PR head. The referenced `16e0a6543d08af6c924c1603b331166c534fcbaa` is the Round 18 evidence commit on the scope handoff branch. These records correct the supplied summary's description of a Round 19 head move and its description of Path A as the current PR scope. [PR head][head] · [Round 18 evidence commit][old-evidence] · [Round 18 candidate record][r18]

| Path | Candidate SHA and Git tree | Exact diff from current main | Required current-main CI |
| --- | --- | --- | --- |
| A | `a006d81b6843c9b9d677b463683350b768858fc1`, tree `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`. `git diff --check` exit `0`. | `Path A · registration` **failure** [142204883005][a-reg], `Path A · outreach-isolation` **failure** [142204883020][a-iso]. |
| B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`, tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | Same three pages plus `tools/backend-tests/huntsville-minimal-safety.test.mjs`. `git diff --check` exit `0`. | `Path B · registration` **failure** [142204882552][b-reg], `Path B · outreach-isolation` **failure** [142204883057][b-iso]. |

Both candidates were fetched by full SHA from GitHub and remain reachable from the verified Round 18 branch. Its Path A commit is based directly on current main and Path B stacks the test change onto A. The four GitHub logs were read again and verified both the exact candidate SHA and the candidate tree. Both registration jobs printed `PASS private fields never stored in browser storage` and `PASS public form and confirmation no DOM console errors` before failing. Each of the four jobs returned the same guard failure. [Candidate A][candidate-a] · [Candidate B][candidate-b] · [Exact-tree workflow][candidate-ci]

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1',
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f',
Process completed with exit code 1.
```

The GitHub status connector returned `statuses: []` for each exact candidate and `netlify/championlifechurch/deploy-preview: success` for the PR branch head. The PR head's `Isolated Outreach candidate` workflow run `46269897326` completed with `isolation: success`. The job log identifies its actual checkout as `HEAD is now at 8f8c543 Merge 94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f into f451e09370471ae769e45d8ba6077e87d4d9e89c`. Its successful check applies to that historical base. [PR checks][checks] · [Historical isolation job][historical]

## Protected page diagnosis

The prior diagnosis stands. R19-3 recorded the following closing and owner.

> The repository integration and CI owner owns a reviewed base reconciliation of both protected page pins. The reconciliation must preserve exact source checks and all 449 protected paths. For the three-file option the base must also reconcile a separate legacy Bessemer assertion in `huntsville-minimal-safety.test.mjs`, which currently expects the original Bessemer source with only three reviewed reader-link changes. Either candidate must be refreshed after the base reconciliation and pass the exact-tree CI jobs. Editing the overlay in either candidate would add a file outside its defined scope.

Fresh Git-tree comparison read all 449 pinned paths with the guard's current-main overlay precedence. Main and the deployed-file expectations remain stable across the PR #181 merge. Both candidates and the current PR test merge carry the same two changed protected pages. [Prior diagnosis][r19] · [Inventory guard][guard] · [Overlay][overlay]

```text
main b77be3c: Protected inventory 449/449 matched. Flagged 0/449.
A a006d81: Protected inventory 447/449 matched. Flagged 2/449.
B 6a6293a: Protected inventory 447/449 matched. Flagged 2/449.
PR test merge 987cfb2: Protected inventory 447/449 matched. Flagged 2/449.
bessemer/index.html expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
PR #181 protected pages and overlay diff exit 0
```

**Diagnosed and owned.** The overlay introduced by `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` pins the pre-registration English pages. The reviewed registration change originates in `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and reaches the two candidates through Path A. In Bessemer it updates the form and confirmation copy, retains the resources, and removes automated sign-in and registration-related browser storage. Huntsville English has the corresponding changes. Reconciling the inherited overlay inside either candidate would increase its approved file scope. The repository integration and CI owner owns the reviewed base reconciliation for both pins, preserving all exact source checks, and the base legacy assertion for A. After that, the same owner refreshes the exact candidate and obtains green registration and outreach-isolation CI. [Overlay commit][pin-commit] · [Registration commit][pages-commit] · [Legacy assertion][legacy]

Path B adjusts the existing safety test to build the complete expected Bessemer source from the pinned production Git blob, apply the precise reader-link and registration changes, and compare the entire file. The test also runs against local SQL and Git fixtures in PGlite, applying 22 baseline migrations and two Huntsville migrations to check transaction rollback, schema and data preservation, RLS, and least-privilege grants. Isolated Outreach CI calls it through `npm test`, and the local focused entry point is `npm run test:huntsville-safety`. The published site excludes the test. R19-3's production-context builds for both candidates returned `{"files":511,"context":"production","backend":"unchanged-production-default"}`, and `diff -qr` across the two output directories exited `0`. [Path B test diff][candidate-b] · [CI workflow][workflow] · [Recorded builds][r19]

## Hosted frontend acceptance

**PROVEN for the archived immutable frontend on both candidates.** Netlify returned `id=6b0c22ecd8ca064a7ef8eff5`, `state=ready`, `context=deploy-preview`, and `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. For each candidate, comparing the three registration files with the deploy source, the harness source `168ea7a43169c89ea6a1f6ebb413657779dae2aa`, and current PR head all produced `git diff --exit-code` exit `0`. The GitHub Chromium job was re-read and confirms the exact registered script, synthetic retry and success, expected relationship payload, preserved resource links, and the absence of OTP, storage, and external writes. The job stubbed Auth and insert calls in the browser. [Immutable deploy][deploy] · [Chromium log][browser]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

**One-pass replay for a fresh hosted check.** Round 20's branch is `BRANCH STILL EMPTY`. David owns the Publish action in R20-2 for the corrected hosts. For any replay after a candidate changes, use a preview containing that candidate's exact form scripts.

1. Compare the three form paths on A and B with the deploy and harness commits above. Recover `tools/backend-tests/registration-preview-acceptance.mjs` from `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. Round 20's six Git comparisons and `node --check` on that file exited `0`. Chromium was available at `/usr/bin/chromium`.
2. From the target environment, obtain HTTP `200` for `/bessemer/` on `6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`. Round 20 stopped here with `HTTP/1.1 403 Forbidden`, `curl: (56) CONNECT tunnel failed, response 403`, exit `56`. The archived proof remains applicable on unchanged files.
3. In a disposable checkout of the harness commit, install locked dependencies with `npm ci --ignore-scripts --prefix tools/backend-tests`. Change the single `const previewAlias = ...;` line to `const previewAlias = preview;` for this replay so its initial HTTP check uses the same immutable host as the three browser checks. The corrected allowlist names the immutable host. This one-line change passed `node --check` in Round 20. Run `CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs`. Capture deployment ID, exact commit/tree, and the three route-specific `PASS` lines shown above. Preserve its method interception and stubbed browser writes. [Harness source][harness]

## Production-build hold

The recorded simulation proved the planned hold marker on each exact candidate using this output. [Round 18 simulation][hold] · [Netlify skip documentation][skip]

```text
A tree=9a6ac29cc54cf9fbe5152a16959c68be4850a31d
B tree=b7c38bf1c99b5902909e32e5c422a2513ce8ef98
Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]
```

The fresh Netlify project read for `2b2af9ba-7001-4e96-9aef-44f012cc4397` reported `currentDeploy.id=6b0c4de11dd24fb07cc5c9ef`, `state=ready`. The deploy record reported `context=production`, `branch=main`, `build_id=6b0c4de11dd24fb07cc5c9ed`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `skipped=null`, and `locked=null`. The project connector exposes the published deploy and omits build settings. A shell read of the Netlify site API endpoint reached proxy `403 Forbidden`, curl exit `56`. **Named record gap.** David, as Netlify project owner, supplies the effective production-build control readback from the authenticated project settings or equivalent skipped-production evidence. The authenticated hold remains **NOT PROVEN** on both candidates. [Production deploy][production] · [Four-step readback][readback]

## David's scope decision

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?

**PATH A.** The three pages record registration as a ministry relationship, keep account access separate, and retain the resource links. Archived hosted frontend acceptance and the squash-marker simulation stand. Both protected pins, the legacy Bessemer assertion, green exact-tree CI, and the authenticated production-build hold readback remain open. A held squash puts the source changes on main for the normal release path. The Path B candidate stays available for review.

**PATH B.** The same three pages plus the existing safety-test update retain a full-source check for the reviewed Bessemer edits in future CI. Both paths produce the same 511 public files. Archived hosted frontend acceptance and the squash-marker simulation stand. Both protected pins, green exact-tree CI, and the authenticated production-build hold readback remain open. A held squash puts the source and CI changes on main for the normal release path. The Path A candidate stays available for review.

The November 29 05:39 CST merge authorization and 09:23 CST production-build hold authorization stand. David's word is the only remaining scope input. The approved held squash can execute on his choice once the documented technical gates clear, using the existing authorization. The active task and PR discussion supplied no scope word at the merge check. GitHub's discussion contained one Netlify deploy-preview bot comment. PR #178 remains open and unmerged.

Reply **A** for the three pages or **B** for the three pages and the test.

- **A · NOT PROVEN for merge readiness.** David's `A` and authenticated hold readback, plus the CI owner's reviewed base reconciliation of both pins and the legacy Bessemer assertion and green CI on the refreshed exact three-file candidate, are required before execution.
- **B · NOT PROVEN for merge readiness.** David's `B` and authenticated hold readback, plus the CI owner's reviewed base reconciliation of both pins and green CI on the refreshed exact four-file candidate, are required before execution.

[r19]: https://github.com/eaglevisiondigital/championlife/blob/1cacd5b53ea1d3b45c245c9ff3f69071725f3756/docs/acceptance/round-19/r19-3-pr178-scope-paths.md
[r18]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md
[old-evidence]: https://github.com/eaglevisiondigital/championlife/commit/16e0a6543d08af6c924c1603b331166c534fcbaa
[files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[head]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[candidate-a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[candidate-b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[candidate-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[a-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[a-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[overlay]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[pin-commit]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[pages-commit]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[legacy]: https://github.com/eaglevisiondigital/championlife/blob/a006d81b6843c9b9d677b463683350b768858fc1/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml#L20
[deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[hold]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#production-build-hold
[skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback
