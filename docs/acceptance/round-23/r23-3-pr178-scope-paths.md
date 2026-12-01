# R23-3 PR #178 merge scope and readiness

## Round 22 record and current GitHub evidence

R22-3 closed the hash diagnosis as “**Diagnosed-and-owned.** The R21 diagnosis stands against the same base, PR and candidate trees.” Its closing action was “The repository integration and CI owner owns a reviewed base reconciliation of both pins and, for A, the legacy assertion. It must preserve the exact checks, retain the chosen file scope, and produce green registration and outreach-isolation CI for the refreshed exact tree.” It ended with “A · NOT PROVEN for merge readiness” and “B · NOT PROVEN for merge readiness.” The earlier decision question was “Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?” The tracked R22 handoff contains the rest of that exact package. [Round 22 record][r22]

GitHub returned PR #178 as open, unmerged, non-draft and mergeable, with head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. The four reported paths were `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. The main ref read back `b77be3c225f3abd687abb73a84e48e574ee6f977`. The PR connector still lists base `f451e09370471ae769e45d8ba6077e87d4d9e89c`. GitHub’s test-merge ref `987cfb249799bb3e5e8b276457314d6b0ae2fce7` has current main and PR head as parents. Its tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` equals Path B and local `git merge-tree --write-tree b77be3c 94f0ec3`. [PR][pr] · [Main][main] · [GitHub test merge][merge]

| Path | GitHub candidate fetched by full SHA | Git tree | Scope against current main |
| --- | --- | --- | --- |
| A | `a006d81b6843c9b9d677b463683350b768858fc1` | `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | Three form pages. |
| B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | Three form pages and the Huntsville safety test. |

`git diff --check b77be3c <candidate>` exited 0 on both. A is a child of current main, and B is a child of A. [Path A][a] · [Path B][b]

## Protected pages and CI

GitHub Actions reported these four jobs as `failure`. Each log echoed its exact `CANDIDATE_SHA` and reached the same assertion. GitHub’s combined-status records for A and B both returned `statuses: []`. PR head `94f0ec3` shows successful `netlify/championlifechurch/deploy-preview`. Its historical isolation job ran on merge commit `8f8c543` with the earlier base. [Candidate run][ci] · [PR checks][checks] · [Historical isolation check][historical]

| Candidate | Registration | Outreach isolation |
| --- | --- | --- |
| A | [142204883005 · failure][a-reg] | [142204883020 · failure][a-iso] |
| B | [142204882552 · failure][b-reg] | [142204883057 · failure][b-iso] |

```
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1'
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f'
Process completed with exit code 1.
```

Reading the Git trees with each tree’s 449-entry protected inventory and its current-main overlay gave the following.

```
b77be3c: 449/449 matched
a006d81: 447/449 matched
6a6293a: 447/449 matched
bessemer/index.html: expected b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual 7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html: expected 35bd1f73473f54c48ce8fada01571570aa28c4b4 actual 8bd8215d759111c14aafcba9684c0c0de6ff5250
```

**Diagnosed-and-owned.** `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` landed the current-main pins for the older English pages. `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` supplied the reviewed form change behind both candidates. Its Bessemer diff replaces the claim that registration creates a discipleship account with relationship-only copy, preserves the relationship insert and resource links, and removes automatic OTP and browser registration storage. The two pin entries intentionally identify the current main bytes, which accounts for main passing 449/449 while either unchanged candidate mismatches. The repository integration and CI owner owns reviewed reconciliation of the two pin entries with the approved form bytes and Path A’s separate exact-file assertion, followed by registration and outreach-isolation CI on each eligible scope. Updating the pins by themselves would create the inverse mismatch on current main. The exact requested candidate scopes exclude the pin overlay, and A also excludes the assertion update. [Pin introduction][pin-change] · [Registration source][registration-change] · [Path A assertion][legacy]

**Rehearsal before review.** On detached copies of each candidate, we updated only the two exact overlay entries shown above. `node tools/backend-tests/nmi-integration-inventory.test.mjs` exited 0 on B and printed `PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected`. On A, `npm run test:huntsville-safety --prefix tools/backend-tests` advanced past the pin and exited 1 at `huntsville-minimal-safety.test.mjs:53:10` with `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal`. The legacy assertion reconstructs the protected Bessemer page from the original source with only the three approved King Kind reader-link changes. On B the matching test reported `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed`. These are local results on pin-reconciled copies. The requested candidate scopes still need a reviewed integration path and green GitHub jobs. [Inventory guard][guard] · [Safety test in B][b]

B's test uses an in-memory PGlite database and the repository SQL to check 22 exact baseline migrations and two Huntsville candidate migrations, preservation and rollback, RLS and least-privilege grants, a disabled draft campaign, and zero waivers or user grants. Its change is the Bessemer source assertion, which reconstructs and compares the entire file with exactly the earlier reader links and the relationship-only edits. The outreach-isolation workflow invokes the test through `npm test`. It lives outside the production publish inventory and contributes no runtime behavior. `CONTEXT=production node tools/site-build/build.mjs` printed `"files":511,"context":"production","backend":"unchanged-production-default"` for both candidates. The resulting `dist` directories matched byte for byte using `diff -qr`. [Workflow][workflow] · [Build inventory][build]

The five native workflow commands also passed on the reconciled B scratch copy under PostgreSQL 17.12. `test:concurrency` initially failed to spawn `psql`. The corresponding Debian 17.12 client supplied it, and the recovered run passed the exact 120 accepted and 15 counted rejects, one intake for 20 idempotent retries, and both normalized contact caps. `test:volunteer-native` printed `60 volunteer database/security/native concurrency checks passed`. `test:team-travel:native` printed `64 Team/travel checks passed (native PostgreSQL)` and counts of 14, 14, 10, and 39 for its other four stages. `test:volunteer-p0:revocation` printed `7 independent native P0 blocked-settings/revocation checks passed`. `test:team-delivery:native` printed `24 independent native notification concurrency/recovery checks passed`.

The reconciled B scratch `npm test --prefix tools/backend-tests` reached the final Gate 0 stage after the preceding test commands passed. The environment checkout lacked the pinned Outreach and NMI history required by that fixture. After fetching `bff9612ac9385cf963c5e7e41f9091da7af86cf0` and `d82ed7fdb049389ae43d50a2ceb1ac300665a7cc` from GitHub, the targeted `npm run test:gate0 --prefix tools/backend-tests` completed with 82 upgrade, 43 unified security, 14 combined scope, 86 shared-shell DOM, and 59 composition/build checks. The two runs together exercise the full local backend workflow on the reconciled B scratch copy. [Gate 0 fixture][gate0]

## Hosted form evidence and replay boundary

**Archived immutable evidence stands on both form scopes.** Netlify returned `id=6b0c22ecd8ca064a7ef8eff5`, `state=ready`, `context=deploy-preview`, and `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. Git matched each full form file on A, B, the immutable deploy, the harness and PR #178. The three matching Git blobs were Bessemer `7351ff55988644cf4fd53c9ce30375c211e55dc1`, Huntsville English `8bd8215d759111c14aafcba9684c0c0de6ff5250` and Huntsville Spanish `0da77471e0f69f1d3f932579e0dbccce88a30ff4`. The retrieved Chromium log says the following. The test stubs writes and makes no real user, registration, or OTP change. [Immutable deploy][preview] · [GitHub Chromium job][browser] · [Harness][harness]

```
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

Replay procedure for fresh hosted confirmation or a candidate whose form files change. R23-2 started on **BRANCH STILL EMPTY**. The fresh run reached step 3.

1. Compare the candidate’s three forms with deploy commit `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and harness ref `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. Require `git diff --exit-code` on the three paths before reusing that exact deployment. For changed files, resolve the corresponding immutable deployment and checked-out fixture first.
2. Extract the three forms, the locked backend package and `tools/backend-tests/registration-preview-acceptance.mjs` from the harness ref into scratch. Install the locked dependencies and direct `previewAlias` to `preview` in scratch. This round returned `harness syntax=0` and `Playwright Chromium in-memory preflight PASS`.
3. GET `https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/bessemer/` and require HTTP 200. This is the corrected immutable hostname. The fresh request returned `http_connect=403 http_code=000` and `curl: (56) CONNECT tunnel failed, response 403`. David owns publishing the scoped allowlist.
4. Run `CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs` from the scratch root. Capture the candidate SHA and tree, Netlify deploy ID, and one line per route with HTTP 200, matching script hash, correct language and relationship insert, retry, confirmation and resource links, with zero real writes, OTP, or registration browser storage.

## Production build hold

The R18 squash-marker simulations stand on the same current main and candidate trees. They reported `A tree=9a6ac29cc54cf9fbe5152a16959c68be4850a31d`, `B tree=b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, and `Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]` for each. [R18 simulations][hold] · [Netlify skip mechanism][skip]

**Authenticated hold readback gap.** Netlify shows the published deploy `6b0c4de11dd24fb07cc5c9ef`, `state=ready`, `context=production`, `branch=main`, build `6b0c4de11dd24fb07cc5c9ed` and source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, with `locked=null` and `skipped=null`. The project response provides the deploy status. David owns readback from the authenticated project controls or equivalent skipped-production build evidence for the planned hold. The merge operator must verify the hold at the merge event. [Netlify production deploy][production]

## David’s scope decision

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?

**PATH A.** Merge the Bessemer, Huntsville English, and Huntsville Spanish registration pages. Their archived hosted form evidence and squash-message simulation stand. This carries the relationship-only forms into main after reviewed reconciliation of the pins and existing Bessemer assertion, green CI on the exact scope, and hold verification. The forms ship on the normal release path. Path B’s commit stays available for review.

**PATH B.** Merge the same three pages plus the Huntsville safety-test update. The change makes its whole-file assertion account for the relationship-only form and preserves the existing exact checks. Future reviewed Bessemer edits may require updating that CI assertion. Hosted form evidence and the squash-message simulation stand. The protected pins still need reviewed reconciliation, green CI on the exact scope, and hold verification. The forms ship on the normal release path. Path A’s commit stays available for review.

The November 29 05:39 CST merge and 09:23 CST hold authorizations stand. David’s A/B reply is the only outstanding scope input. The named technical and hold gates must also clear before a held squash can execute. The A/B decision is pending in the task record. The GitHub discussion returned a single Netlify bot comment. PR #178 remains open and unmerged. [PR discussion][pr]

Reply **A** for the three pages or **B** for the three pages and the test.

- **A · NOT PROVEN for merge readiness.** David owns the A/B reply and authenticated hold readback. Repository integration and CI owns reconciliation of both pins and the older whole-file assertion, then green CI on the exact three-file scope.
- **B · NOT PROVEN for merge readiness.** David owns the A/B reply and authenticated hold readback. Repository integration and CI owns reconciliation of both pins, then green CI on the exact four-file scope.

[r22]: https://github.com/eaglevisiondigital/championlife/blob/74bbd3a08d6f6ccea689b5a31c8618c158ca0019/docs/acceptance/round-22/r22-3-pr178-scope-paths.md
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
[checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[pin-change]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[registration-change]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[legacy]: https://github.com/eaglevisiondigital/championlife/blob/a006d81b6843c9b9d677b463683350b768858fc1/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml
[gate0]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/gate0.fixture.mjs
[build]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/site-build/public-files.json
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[hold]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#production-build-hold
[skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
