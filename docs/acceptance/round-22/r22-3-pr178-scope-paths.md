# R22-3 PR #178 scope and merge readiness

## Round 21 establishment and GitHub readback

The R21-3 branch record at `3540f1aa30edb35f3f05753155cfa1bf79d41df1` gives the full prior result and A/B package. Its closing diagnosis says “The repository integration and CI owner owns the reviewed base reconciliation for both pins, preserving all exact source checks, and the base legacy assertion for A.” Its two readiness verdicts were “A · NOT PROVEN for merge readiness” and “B · NOT PROVEN for merge readiness”. It states “The current task record contains no scope reply, and the GitHub discussion has one Netlify bot comment. PR #178 is open and unmerged.” The R22-1 owner-task lookup returned HTTP 403. The account that owns the previous Codex task can recover any additional final wording from the task record. [R21-3 record][r21]

GitHub returned `state=open`, `merged=false`, `draft=false`, `mergeable=true`, `head_sha=94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` and `changed_files=4`. The head removes the one-time hosted acceptance harness. The PR contains `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`, the Path B scope. The PR connector's `base_sha=f451e09370471ae769e45d8ba6077e87d4d9e89c` differs from the current main ref. The GitHub test merge has parents `b77be3c225f3abd687abb73a84e48e574ee6f977` and `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Its tree equals both `git merge-tree --write-tree b77be3c 94f0ec3` and Path B. [PR][pr] · [Current main][main] · [GitHub test merge][merge]

| Scope | Candidate SHA | Tree | Paths relative to current main |
| --- | --- | --- | --- |
| A | `a006d81b6843c9b9d677b463683350b768858fc1` | `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | The three registration HTML pages. [Candidate A][a] |
| B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | The same three pages and the Huntsville safety test. [Candidate B][b] |

GitHub served both candidate commits. A has current main as its parent and B has A as its parent. `git diff --check b77be3c <candidate>` exited 0 for each. The existing candidates still give both scopes against current main.

## Candidate CI and protected-file diagnosis

The GitHub Actions job list and the logs name the following four failures. Each log sets `CANDIDATE_SHA` to the exact candidate above and contains the same assertion and exit code. Neither candidate has a combined-status entry. The PR head does have a successful Netlify deploy-preview status. The historical `Isolated Outreach candidate` success ran against `8f8c543`, the PR merge with the previous `f451e09` base. The current candidate jobs remain red. [Candidate workflow][ci] · [Historical isolation job][historical] · [PR checks][checks]

| Candidate check | Job | Conclusion |
| --- | --- | --- |
| Path A registration | [142204883005][a-reg] | `failure` |
| Path A outreach-isolation | [142204883020][a-iso] | `failure` |
| Path B registration | [142204882552][b-reg] | `failure` |
| Path B outreach-isolation | [142204883057][b-iso] | `failure` |

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1',
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f',
Process completed with exit code 1.
```

A fresh Git-tree inventory used each tree's own protected manifest and current-main overlay precedence. The checked files and overlay did not change between `34b1bdce` and `b77be3c`. `git diff --exit-code` for the three forms and overlay returned 0. [Inventory guard][guard] · [Current-main overlay][pins]

```text
main b77be3c, tree b6ede1f32267325ca754826b81101f9da486bacb: 449/449 matched
Path A a006d81, tree 9a6ac29cc54cf9fbe5152a16959c68be4850a31d: 447/449 matched
Path B 6a6293a, tree b7c38bf1c99b5902909e32e5c422a2513ce8ef98: 447/449 matched
PR merge 987cfb2, tree b7c38bf1c99b5902909e32e5c422a2513ce8ef98: 447/449 matched
bessemer/index.html: expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html: expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

**Diagnosed-and-owned.** The R21 diagnosis stands against the same base, PR and candidate trees. `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` added pins for the English pages before the reviewed source in `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The source commit retains the registration relationship insert and resource links, updates copy and removes automatic sign-in and registration browser storage. Both scopes exclude the pin file. A also excludes the update to the separate Bessemer whole-file assertion, which still expects the earlier reader-link edits alone. The repository integration and CI owner owns a reviewed base reconciliation of both pins and, for A, the legacy assertion. It must preserve the exact checks, retain the chosen file scope, and produce green registration and outreach-isolation CI for the refreshed exact tree. [Overlay introduction][pin-change] · [Registration change][registration-change] · [Path A legacy assertion][legacy]

Fresh local `npm run test:huntsville-safety --prefix tools/backend-tests` exited 1 for both original candidate trees at `verifyIntegrationInventory`, before the separate whole-file assertion, with the Bessemer values above. A production-context *local* build on each exact checkout printed `"files":511,"context":"production","backend":"unchanged-production-default"`. `find dist -type f | wc -l` returned `511` on each and `diff -qr <A>/dist <B>/dist` returned 0.

B's test uses an in-memory PGlite database and repository SQL. It runs 22 baseline migrations and two Huntsville candidate migrations, and checks rollback, schema and data preservation, least-privilege grants and RLS, and a disabled draft campaign without waiver or user grants. Its changed assertion reconstructs the exact expected Bessemer page from the pinned production source with the reviewed reader-link and registration edits. The outreach isolation workflow runs it via `npm test`. The site's explicit publish inventory excludes the test, and the fresh A/B build comparison shows identical published files. [Path B test change][b] · [CI workflow][workflow] · [Site build][build]

## Hosted frontend acceptance

**Archived immutable proof stands for both candidate form surfaces.** Netlify reread `id=6b0c22ecd8ca064a7ef8eff5`, `state=ready`, `context=deploy-preview`, `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The permalink uses `8eff5`, including the `e` omitted in the bundle spelling. All six `git diff --exit-code` comparisons of the three form files between A/B and the deployed commit, harness commit `168ea7a`, and PR head `94f0ec3` exited 0. GitHub's archived Chromium log reports the following for the deployed form bytes. The harness intercepted writes and stubbed the relationship insert and Auth calls. [Immutable deploy][preview] · [Chromium log][browser] · [Harness][harness]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

**One-pass replay when a candidate changes or the archived evidence needs refreshing.** R22-2 found **BRANCH STILL EMPTY** with `observations_current:true`, `mode:"restricted"`, `state:"enforced"`, and `allowed_hosts:[]`. David owns publishing the corrected championlife allowlist. Preparation reached step 3 in this Cloud environment.

1. Compare the candidate's three form blobs with `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. Require `git diff --exit-code` 0 to reuse immutable deploy `6b0c22ecd8ca064a7ef8eff5`. For changed blobs, first establish a corresponding immutable deployment and matching fixture.
2. Extract the three pages, locked backend package and harness from `168ea7a43169c89ea6a1f6ebb413657779dae2aa` into scratch. Set `const previewAlias = preview;` so the first request uses the immutable host. Install the locked packages or reuse packages installed from the identical lockfile. The Round 22 scratch harness returned `Harness syntax exit 0` and the installed Playwright 1.62.1 with `/usr/bin/chromium` printed `Playwright Chromium in-memory preflight PASS`.
3. GET `https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/bessemer/` using the environment's route. Require HTTP 200. The Round 22 result was `http_code=000 http_connect=403`, `curl: (56) CONNECT tunnel failed, response 403`, exit 56.
4. Once that GET returns 200, run `CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs` from scratch. Keep the request interception and stubbed writes. Capture the deploy ID, candidate SHA/tree and the result for each of Bessemer, Huntsville English and Huntsville Spanish, including HTTP status, language, relationship insert and absence of OTP, browser storage and external writes.

## Production-build hold

**The recorded squash-marker simulation stands on both exact candidate trees.** The Round 18 record gives the simulation below. Netlify documents `[skip netlify]` for Git-triggered production and branch builds. [Round 18 hold simulation][hold] · [Netlify skip behavior][skip]

```text
A tree=9a6ac29cc54cf9fbe5152a16959c68be4850a31d
B tree=b7c38bf1c99b5902909e32e5c422a2513ce8ef98
Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]
```

**Named record gap for authenticated production-build control.** The fresh Netlify championlifechurch project read reports the current published deploy as `6b0c4de11dd24fb07cc5c9ef`, `state=ready`. The detail shows `context=production`, `branch=main`, `build_id=6b0c4de11dd24fb07cc5c9ed`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=null` and `skipped=null`. That project endpoint omits build settings. David owns the authenticated project control readback or equivalent Netlify skipped-production evidence, following the recorded four steps. Verification at the merge event remains required. [Production deploy][production] · [Hold readback][readback]

## David's scope decision

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?

**PATH A.** The three registration pages record a relationship, keep account access separate, and retain resources. Archived immutable browser acceptance and the squash-marker simulation stand. Both protected English page pins, the legacy Bessemer whole-file assertion, green exact-tree CI, and the authenticated hold readback remain open. When these clear, the held squash puts the three pages on main for the normal release path. The Path B candidate stays available for review.

**PATH B.** The same pages plus the CI safety test keep an exact whole-file assertion with the reviewed registration edits. A later reviewed Bessemer source change may need an approved update to that assertion. Both paths produced identical published files in the local builds. Archived immutable browser acceptance and the squash-marker simulation stand. Both protected English page pins, green exact-tree CI, and the authenticated hold readback remain open. When these clear, the held squash puts the pages and test on main for the normal release path. The Path A candidate stays available for review.

The November 29, 05:39 CST merge and 09:23 CST hold authorizations stand. David's word is the only outstanding scope input. Once the named technical and hold gates clear, the held squash can run under those authorizations. The current task has no A/B reply, and the only GitHub discussion entry is a Netlify bot comment. PR #178 remains open and unmerged. [PR discussion][pr]

Reply **A** for the three pages or **B** for the three pages and the test.

- **A · NOT PROVEN for merge readiness.** David's `A` and authenticated hold readback, and the repository integration and CI owner's reviewed reconciliation of both pins and the legacy assertion followed by green CI on the exact three-file scope, remain outstanding.
- **B · NOT PROVEN for merge readiness.** David's `B` and authenticated hold readback, and the repository integration and CI owner's reviewed reconciliation of both pins followed by green CI on the exact four-file scope, remain outstanding.

[r21]: https://github.com/eaglevisiondigital/championlife/blob/3540f1aa30edb35f3f05753155cfa1bf79d41df1/docs/acceptance/round-21/r21-3-pr178-scope-paths.md
[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[a-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[a-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[b-reg]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[b-iso]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[pins]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/fixtures/nmi-current-main-protected.json
[pin-change]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[registration-change]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[legacy]: https://github.com/eaglevisiondigital/championlife/blob/a006d81b6843c9b9d677b463683350b768858fc1/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml#L20
[build]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/site-build/build.mjs#L128
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[hold]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#production-build-hold
[skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback
