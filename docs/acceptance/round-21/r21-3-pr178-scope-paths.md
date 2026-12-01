# R21-3 PR #178 scope and merge readiness

## Round 20 record and current GitHub state

The [Round 20 record][r20] closes with “Both paths remain **NOT PROVEN** for merge readiness” in its quotation of Round 19, then reissues the same A/B choices and records “The active task and PR discussion supplied no scope word at the merge check. GitHub's discussion contained one Netlify deploy-preview bot comment. PR #178 remains open and unmerged.” The committed record is the source for the full issued wording and path-specific evidence. R21-1's owner-task lookup returned HTTP 403 with `Domain forbidden`. The task owner owns recovery of any additional final text through Codex task history.

GitHub returned `state=open`, `merged=false`, `draft=false`, `mergeable=true`, `head_sha=94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`, and `changed_files=4`. Its changed-filenames endpoint showed the Path B scope. GitHub's PR connector still returned `base_sha=f451e09370471ae769e45d8ba6077e87d4d9e89c`. The current GitHub refs and the parents of its merge object establish the comparison base for this handoff. `refs/heads/main` is `b77be3c225f3abd687abb73a84e48e574ee6f977` and `refs/pull/178/merge` is `987cfb249799bb3e5e8b276457314d6b0ae2fce7`, with current main and `94f0ec3` as parents. `git merge-tree --write-tree b77be3c 94f0ec3` returned `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, equal to the GitHub merge tree and Path B. [PR files][files] · [Main][main] · [GitHub test merge][pr-merge]

`94f0ec3` is “Remove the one-time hosted acceptance harness,” with parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. It removes the temporary harness, restores the package test command, and preserves the three page blobs from its parent (`git diff --exit-code`, exit 0). The Round 18 GitHub record already identifies `94f0ec3` as the PR head and `16e0a65` as a scope evidence commit. The bundle's Round 19 head-move and three-file PR descriptions disagree with these records. [PR head][head] · [Round 18 record][r18] · [Round 18 evidence commit][old-evidence]

| Path | Candidate SHA and tree | Exact paths from current main |
| --- | --- | --- |
| A | `a006d81b6843c9b9d677b463683350b768858fc1` · `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`. [Candidate A][a] |
| B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` · `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | The three Path A paths plus `tools/backend-tests/huntsville-minimal-safety.test.mjs`. [Candidate B][b] |

Both commits resolved in GitHub, and `git diff --check b77be3c <candidate>` exited 0 for each. Path A's parent is current main, and Path B's parent is A. The existing candidates therefore supply both unchanged scopes on the current base.

## Exact candidate CI and protected Bessemer diagnosis

GitHub Actions run `46519722186` names all four candidate jobs. I reread each log and matched its `CANDIDATE_SHA` to the table above. Each job ended with `Process completed with exit code 1.` The candidate combined status lists are empty. The separate historical PR isolation success checked `8f8c543 Merge 94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f into f451e09370471ae769e45d8ba6077e87d4d9e89c`. The PR branch also has a successful Netlify preview status. [Exact candidate workflow][ci] · [Historical isolation job][historical] · [PR checks][pr-checks]

| Candidate job | GitHub result |
| --- | --- |
| Path A · registration | `failure` · [142204883005][a-reg] |
| Path A · outreach-isolation | `failure` · [142204883020][a-iso] |
| Path B · registration | `failure` · [142204882552][b-reg] |
| Path B · outreach-isolation | `failure` · [142204883057][b-iso] |

The original logs give the same assertion across all four jobs.

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1',
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f',
Process completed with exit code 1.
```

I compared each Git-tree blob to the 449-file protected inventory, applying the guard's current-main overlay precedence. The exact protected files and overlay were byte-identical through the PR #181 merge (`git diff --exit-code 34b1bdce b77be3c -- bessemer/index.html huntsville/index.html tools/backend-tests/fixtures/nmi-current-main-protected.json`, exit 0). [Inventory guard][guard] · [Current-main pins][pins]

```text
main b77be3c, tree b6ede1f32267325ca754826b81101f9da486bacb: 449/449 matched
Path A a006d81, tree 9a6ac29cc54cf9fbe5152a16959c68be4850a31d: 447/449 matched
Path B 6a6293a, tree b7c38bf1c99b5902909e32e5c422a2513ce8ef98: 447/449 matched
PR merge 987cfb2, tree b7c38bf1c99b5902909e32e5c422a2513ce8ef98: 447/449 matched
bessemer/index.html: expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html: expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

**Diagnosed-and-owned.** Round 20's closing stands against the unchanged trees. It says “The repository integration and CI owner owns the reviewed base reconciliation for both pins, preserving all exact source checks, and the base legacy assertion for A.” The overlay added by `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` pins the English pages before the changes sourced from `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. That change retains the relationship insert and resource links, revises the copy, and removes automatic sign-in and registration browser storage. Both candidate scopes exclude the overlay. A's scope also excludes the safety-test file, which still expects only the prior reader-link changes when it compares Bessemer's full source. An overlay edit here would expand either scope, and changing A's test expectation on its candidate would make it B in file scope. The integration and CI owner must review the base reconciliation for both exact pins and A's legacy assertion, preserve coverage of every protected path, refresh the chosen scope against the resulting base, and obtain green exact-tree registration and outreach-isolation jobs. [Round 20 diagnosis][r20] · [Overlay introduction][pin-change] · [Registration source change][registration-change] · [Path A legacy check][legacy]

Path B reconstructs the full expected Bessemer page from the pinned production Git blob, applies the specific three reader-link edits and reviewed relationship-only registration edits, then compares the whole file. The existing test uses an in-memory PGlite database and source SQL, runs 22 baseline plus two Huntsville migrations, and checks transaction rollback, existing data and schema preservation, RLS, least-privilege grants, and a disabled draft campaign without a waiver or user grant. The isolated outreach workflow invokes the test through `npm test`. The focused local command is `npm run test:huntsville-safety --prefix tools/backend-tests`. The Netlify publish pipeline uses an explicit public file inventory. Round 19 recorded production-context builds with 511 files per path and `diff -qr` exit 0 across their published files. [Path B test][b] · [CI workflow][outreach-workflow] · [Site build][site-build] · [Recorded builds][r19]

## Hosted frontend acceptance

**Archived immutable proof stands for both candidate form surfaces.** Fresh Netlify metadata returned `id=6b0c22ecd8ca064a7ef8eff5`, `state=ready`, `context=deploy-preview`, and `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The bundle's shorter host spelling omits the `e` in `8eff5`. All six `git diff --exit-code` comparisons of the three pages between A/B and the deployed commit, harness commit `168ea7a`, and current PR head `94f0ec3` exited 0. GitHub's archived Chromium log confirms hosted rendering and browser-isolated synthetic submissions. The harness intercepted writes and stubs the relationship insert and Auth calls. [Immutable deploy][preview] · [Chromium log][browser] · [Harness source][harness]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

**One-pass hosted replay when needed.** R21-2 read `network_policy.mode=restricted`, `state=enforced`, `allowed_hosts=[]`, and only the `package_managers` preset. The resulting branch is **STILL EMPTY**. David owns publishing the corrected championlife allowlist. The following replay was prepared through the same-Cloud network boundary.

1. Match the candidate to the three forms in the target immutable deploy and the harness checkout `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. Reuse `6b0c22ecd8ca064a7ef8eff5` while they remain byte-identical. The six current comparisons all exited 0.
2. In a disposable directory, extract the three pages, the locked backend package, and the harness from `168ea7a`. Set its `const previewAlias = preview;` line so the preflight uses the immutable host. `node --check` exited 0. `npm ci --ignore-scripts` initially hit `ENOENT` writing the default home cache. Running with a scratch `--cache` resolved it and installed 56 packages. The locked Playwright launched Chromium and rendered in-memory HTML, exiting 0.
3. GET `https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/bessemer/` and require HTTP 200. At this boundary the fresh Cloud result was `curl: (56) CONNECT tunnel failed, response 403`, `http_code=000 http_connect=403`, exit 56.
4. Once that GET succeeds, run `CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs` from the prepared scratch checkout. Preserve method interception and stubbed writes. Record deploy ID, source commit/tree, and the three path-specific PASS lines. A changed page needs a matching immutable deployment before crediting a refreshed candidate. [Immutable deploy][preview] · [Harness source][harness]

## Production-build hold

**The recorded squash-marker simulation still stands on both exact candidate trees.** The immutable Round 18 record reported the following, and the exact candidate and main trees were independently confirmed above. [Round 18 simulated hold][hold] · [Netlify skip behavior][skip]

```text
A tree=9a6ac29cc54cf9fbe5152a16959c68be4850a31d
B tree=b7c38bf1c99b5902909e32e5c422a2513ce8ef98
Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]
```

**Named record gap for the authenticated production-build control.** The fresh Netlify project read showed published deploy `6b0c4de11dd24fb07cc5c9ef`, `state=ready`. The deploy read confirmed `context=production`, `branch=main`, `build_id=6b0c4de11dd24fb07cc5c9ed`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=null` and `skipped=null`. The connector omits project build settings. A Cloud request to the Netlify site API returned `http_code=000 http_connect=403`, curl exit 56. David owns the authenticated project readback or equivalent skipped-production evidence, following the linked four steps. Verification at the eventual merge event remains required. [Current production deploy][production] · [Four-step hold readback][readback]

## David's scope decision

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?

**PATH A.** The three registration pages record a relationship, keep account access separate, and retain resources. The immutable browser evidence and squash-marker simulation stand. Exact-tree CI, the two protected pins, the legacy Bessemer assertion and the authenticated hold readback remain open. Once those clear, a held squash puts the three source updates on main for the normal release path. The Path B candidate stays available for review.

**PATH B.** The same pages plus the existing safety-test update retain a whole-file assertion that future CI maintainers update for any later reviewed Bessemer source change. Both paths yield identical published files in the archived build comparison. The immutable browser evidence and squash-marker simulation stand. Exact-tree CI, the two protected pins and the authenticated hold readback remain open. Once those clear, a held squash puts both source and CI changes on main for the normal release path. The Path A candidate stays available for review.

The November 29, 05:39 CST merge authorization and 09:23 CST production-build hold authorization stand. David's word remains the only scope input. The held squash may execute on that word as soon as the documented technical and hold gates pass under those existing authorizations. The current task record contains no scope reply, and the GitHub discussion has one Netlify bot comment. PR #178 is open and unmerged. [PR discussion][pr-discussion]

Reply **A** for the three pages or **B** for the three pages and the test.

- **A · NOT PROVEN for merge readiness.** David's `A` and authenticated hold readback, plus the repository integration and CI owner's reviewed reconciliation of both pins and the legacy Bessemer assertion and green CI on the refreshed exact three-file candidate, remain open.
- **B · NOT PROVEN for merge readiness.** David's `B` and authenticated hold readback, plus the repository integration and CI owner's reviewed reconciliation of both pins and green CI on the refreshed exact four-file candidate, remain open.

[r20]: https://github.com/eaglevisiondigital/championlife/blob/7a238fcd72977a3166824d787aee26c04fb68092/docs/acceptance/round-20/r20-3-pr178-scope-paths.md
[r19]: https://github.com/eaglevisiondigital/championlife/blob/1cacd5b53ea1d3b45c245c9ff3f69071725f3756/docs/acceptance/round-19/r19-3-pr178-scope-paths.md
[r18]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md
[old-evidence]: https://github.com/eaglevisiondigital/championlife/commit/16e0a6543d08af6c924c1603b331166c534fcbaa
[files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[pr-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[head]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[a-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[a-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[pr-checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[pins]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[pin-change]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[registration-change]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[legacy]: https://github.com/eaglevisiondigital/championlife/blob/a006d81b6843c9b9d677b463683350b768858fc1/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[outreach-workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml#L20
[site-build]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/site-build/build.mjs#L128
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[hold]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#production-build-hold
[skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback
[pr-discussion]: https://github.com/eaglevisiondigital/championlife/pull/178
