# R24-3 PR #178 scope and readiness

## Round 23 and current GitHub evidence

The [published R23-3 record][r23] closed the pin diagnosis as **Diagnosed-and-owned**. It says “The repository integration and CI owner owns reviewed reconciliation of the two pin entries with the approved form bytes and Path A’s separate exact-file assertion, followed by registration and outreach-isolation CI on each eligible scope.” It closed A and B as “NOT PROVEN for merge readiness,” credited the archived hosted form proof and squash-message simulations, and identified the authenticated hold readback as a gap. Its full scope question and package remain in the linked record. R24-1’s owner-task route returned HTTP 403 `Domain forbidden`. The published record establishes the handoff. The owner-only final remains a record gap.

GitHub’s `refs/heads/main` returned `b77be3c225f3abd687abb73a84e48e574ee6f977`. The [PR][pr] remains open and unmerged. Both the registration branch and `refs/pull/178/head` returned `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. The connector named `f451e09370471ae769e45d8ba6077e87d4d9e89c` as the PR’s base SHA. The GitHub [test merge][merge] `987cfb249799bb3e5e8b276457314d6b0ae2fce7` directly names current main and the PR head as its parents. Its tree equals Path B and the fresh local `git merge-tree --write-tree b77be3c 94f0ec3` returned the same tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`. The interim `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` is the earlier [registration commit][registration] and Netlify’s immutable preview source. Git confirms it is an ancestor of the current ref, followed by `5f541c3`, `168ea7a`, and `94f0ec3`.

| Path | GitHub candidate | Git tree | Exact diff against current main |
| --- | --- | --- | --- |
| A | [`a006d81b6843c9b9d677b463683350b768858fc1`][a] | `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`. |
| B | [`6a6293aabce1de20a1ca317ac58a8e37ee97fde0`][b] | `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | The same pages and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. [PR files][files] |

Both candidate objects fetched by full SHA from GitHub. A follows current main. B adds the test commit onto A. `git diff --check b77be3c <candidate>` exited `0` for both. PR #178 carries Path B’s four files. Its direct head records `netlify/championlifechurch/deploy-preview: success`, and the historical isolation run succeeded on an earlier base. GitHub’s combined-status and pull-request workflow queries for the exact candidates returned `statuses: []` and no associated PR workflow runs. The separately scheduled [exact-candidate run][ci] checked out both SHAs. Fresh GitHub job and log reads returned the recorded statuses below.

| Candidate | Registration job | Outreach-isolation job |
| --- | --- | --- |
| A | [142204883005][ar] `completed/failure` | [142204883020][ai] `completed/failure` |
| B | [142204882552][br] `completed/failure` | [142204883057][bi] `completed/failure` |

All four log records name the intended `CANDIDATE_SHA` and show this assertion and exit result.

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1'
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f'
Process completed with exit code 1.
```

## Protection diagnosis and closing action

The fresh inventory compared all 449 protected Git paths on each tree using the test’s inventory and current-main overlay. A and B produce the same two mismatches. The current main runtime inventory test also passed.

```text
b77be3c 449/449 protected paths match
a006d81 447/449 protected paths match
6a6293a 447/449 protected paths match
bessemer/index.html: expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html: expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected
```

**Diagnosed-and-owned.** The Round 23 diagnosis stands on the same main and candidate trees. The [pin introduction][pin] binds the older English Bessemer and Huntsville pages. The [registration commit][registration] introduces the verified candidate bytes: the form still records the relationship and offers the same resources. It removes automatic account creation, OTP and registration data stored in the browser. These two exact reviewed page changes conflict with the current pins. Updating the overlay alone on main would reverse the mismatch. Adding the overlay to A or B would exceed each path’s exact file list. Path A also carries the existing independent whole-file Bessemer assertion, which accepts the baseline plus three King Kind reader links.

The repository integration and CI owner holds the base reconciliation. Review the two hash transitions above with the documented registration changes. Arrange a reviewed base transition that preserves all 449 exact protections and remains green on the landed base. Path A also needs the independent whole-file assertion reconciled through that base. Refresh the exact requested candidate from the approved base, confirm its file list, then run the registration and outreach-isolation jobs against the resulting SHA and retain each job receipt. The scope under review and the bundle’s sole permitted merge preclude landing a separate base change during R24. Both paths therefore carry engineer-side merge readiness findings.

Round 23 rehearsed the two-entry reconciliation, the safety and native checks on B, and the remaining Gate 0 tests after fetching the pinned history. For R24 I applied just those two exact blob changes to detached scratch copies. The guard printed the same `PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected` on both copies. On A `test:huntsville-safety` advanced to the legacy whole-file assertion and exited `1` at `huntsville-minimal-safety.test.mjs:53:10` with `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal`. On B the same test exited `0` with `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed`. These outputs are scratch rehearsal evidence. The jobs in the table establish CI status for the exact candidate objects. [Round 23 rehearsal][r23]

Path B’s test exercises 22 baseline and two Huntsville migrations against disposable in-memory PGlite. It checks schema and data preservation, transactional rollback, RLS and least-privilege grants, a disabled draft and absence of waiver or user grants. Its updated assertion checks the whole Bessemer page from a pinned production Git blob after exact reader-link and registration substitutions. The outreach-isolation workflow invokes the file through `npm test`. A focused check is `npm run test:huntsville-safety --prefix tools/backend-tests`. `CONTEXT=production node tools/site-build/build.mjs` built both unchanged candidates with `"files":511,"context":"production","backend":"unchanged-production-default"`. The three pages matched their built copies, the test file was absent from `dist`, and the A/B outputs were byte-identical. [Workflow][workflow] · [Path B][b]

## Hosted frontend proof and replay

Netlify returned `id=6b0c22ecd8ca064a7ef8eff5`, `state=ready`, `context=deploy-preview`, `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and the immutable permalink below. Fresh Git reads showed that A, B, the preview source, the harness ref and the PR head have the same three form blobs.

```text
bessemer/index.html     7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html   8bd8215d759111c14aafcba9684c0c0de6ff5250
huntsville/es/index.html 0da77471e0f69f1d3f932579e0dbccce88a30ff4
```

The archived [Chromium log][browser] documents the same frontend code served remotely on all three routes. The harness uses only synthetic data and stubs all writes. The frontend evidence stands for the verified form bytes on both paths.

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

R24-2 determined **BRANCH STILL EMPTY**. The staged replay dry run passed through syntax and local Chromium setup and stopped at the hosted GET for every route.

1. Compare the final candidate and Netlify deploy source on the three form paths with `git diff --exit-code`. Fetch the corresponding immutable deployment and fixture again if any path has changed.
2. Extract the three forms, lockfile and harness into scratch from `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. Install the locked dependencies with `npm ci --ignore-scripts --prefix tools/backend-tests`. In scratch, point the harness’s `previewAlias` to `preview` to use the immutable allowlisted host. The local setup verified `playwright@1.62.1`, `immutable-host replay harness syntax=0` and `Playwright Chromium in-memory preflight PASS`. [Harness][harness]
3. GET `/bessemer/`, `/huntsville/` and `/huntsville/es/` at `https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app`. For each, R24 saw `curl: (56) CONNECT tunnel failed, response 403`, `http_connect=403 http_code=000`. David owns publishing the corrected custom allowlist. [Immutable Netlify deploy][preview]
4. With HTTP 200, run `NODE_USE_ENV_PROXY=1 CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs` from that scratch checkout. Input is the harness’s `Synthetic Round Two` fixture with `synthetic@example.test`, `learn_more` and consent. Record the exact candidate and immutable deploy, then capture the same HTTP, language, script-hash, relationship, retry, confirmation, resource-link and zero-write assertions shown above per route.

## Build hold and decision

The R18 one-parent squash simulations stand for both exact trees. Each printed `Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]`. The fresh Netlify deploy detail for `6b0c4de11dd24fb07cc5c9ef` returned `state=ready`, `context=production`, `branch=main`, `build_id=6b0c4de11dd24fb07cc5c9ed`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=null` and `skipped=null`. It establishes the published deploy state. **Named record gap:** David owns the authenticated production-context readback or an equivalent skipped-production build record. The merge operator verifies the hold in force at the merge event. [R18 simulations][r18] · [Netlify production deploy][production]

The current task inputs contain no A/B selection. The fresh PR discussion returned a single Netlify bot comment. [PR discussion][pr]

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?

**PATH A.** Merge the Bessemer, Huntsville English and Huntsville Spanish pages. Both the archived frontend proof and squash-message simulation stand. Carry the registration changes into main once the protected pins and existing whole-file assertion are reconciled, exact-scope CI is green and the production hold is verified. The pages ship on the normal release path. Path B’s candidate remains available for review.

**PATH B.** Merge the same pages plus the Huntsville safety-test update. Both the archived frontend proof and squash-message simulation stand. The test verifies the exact reviewed Bessemer source, and future reviewed Bessemer changes may require maintaining that assertion. Carry the changes into main once the protected pins are reconciled, exact-scope CI is green and the production hold is verified. The pages ship on the normal release path. Path A’s candidate remains available for review.

The November 29 05:39 CST merge and 09:23 CST production-build hold authorizations stand. David’s reply is the remaining scope decision. The held squash can execute under those authorizations after the applicable technical and hold gates clear.

Reply **A** for the three pages. Reply **B** for the three pages and the test.

- **A · NOT PROVEN for merge readiness.** Execution requires David’s `A` and authenticated hold readback, plus the repository integration and CI owner’s reviewed reconciliation of both pins and the legacy assertion through the base followed by green CI on the exact three-file scope.
- **B · NOT PROVEN for merge readiness.** Execution requires David’s `B` and authenticated hold readback, plus the repository integration and CI owner’s reviewed reconciliation of both pins through the base followed by green CI on the exact four-file scope.

[r23]: https://github.com/eaglevisiondigital/championlife/blob/992d2d66cc1819af2d9e6fbf4662070d595a6c6e/docs/acceptance/round-23/r23-3-pr178-scope-paths.md
[r18]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#production-build-hold
[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[ar]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[ai]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[br]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[bi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[pin]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[registration]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml
[browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
