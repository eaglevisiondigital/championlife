# R25-3 PR #178 scope and readiness

## Round 24 evidence and current scope

R24-3 closed the diagnosis as “**Diagnosed-and-owned.** The Round 23 diagnosis stands on the same main and candidate trees.” Its owner and action were “The repository integration and CI owner holds the base reconciliation. Review the two hash transitions above with the documented registration changes. Arrange a reviewed base transition that preserves all 449 exact protections and remains green on the landed base. Path A also needs the independent whole-file assertion reconciled through that base.” R24-3 recorded A and B as “NOT PROVEN for merge readiness”, no A/B choice in its task inputs, and the question “Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?” The complete decision package and handoff are in the committed report. R25-1 received HTTP 403 `Domain forbidden` on the Round 24 owner route, with CONNECT 200, so its owner-only final remains a named record gap. The owner of the Round 24 task can supply the submitted final transcript. [R24-3][r24] · [R23-3][r23]

GitHub returned `main=b77be3c225f3abd687abb73a84e48e574ee6f977` and PR #178 `open`, `merged=false`, `draft=false`, `mergeable=true`, head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. The PR connector still reports base SHA `f451e09370471ae769e45d8ba6077e87d4d9e89c`. GitHub's test-merge ref `987cfb249799bb3e5e8b276457314d6b0ae2fce7` has current main and the current PR head as its parents and equals Path B's tree. Local `git merge-tree --write-tree origin/main origin/pr/178` returned the same tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`. `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` is the earlier registration commit on that PR and the immutable historical preview source, followed by `5f541c3`, `168ea7a` and `94f0ec3`. The Round 24 reconciliation stands. [PR #178][pr] · [main][main] · [Test merge][merge] · [Registration source][source]

| Path | Exact GitHub candidate | Tree | Changed paths against main |
| --- | --- | --- | --- |
| A | `a006d81b6843c9b9d677b463683350b768858fc1` | `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` |
| B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | Same three pages plus `tools/backend-tests/huntsville-minimal-safety.test.mjs` |

Both candidates fetched by full SHA from GitHub. A is a child of current main, B is a child of A, and `git diff --check b77be3c <candidate>` exited `0` for both. R24-3’s four-file finding stands: “PR #178 carries Path B’s four files.” [Path A][a] · [Path B][b] · [PR files][files]

## Exact-head checks and diagnosis

Both candidate combined-status responses contained `statuses: []` and their PR workflow queries contained `workflow_runs: []`. The separate exact-candidate matrix job logs named the correct candidate SHA in each job and gave the four results below. The historical PR-head evidence remains `netlify/championlifechurch/deploy-preview: success` at `94f0ec3…` and `Isolated Outreach candidate / isolation: success` for run `46269897326`. Its job log checked out `8f8c543e9f43d3208639b811c587f5ce1aa5b0bd`, merging the PR head into the earlier base `f451e09370471ae769e45d8ba6077e87d4d9e89c`. The current-main candidate trees have the following CI conclusions. [Candidate run][ci] · [PR checks][checks] · [Historical isolation run][historical]

| Exact candidate | Registration | Outreach isolation |
| --- | --- | --- |
| A | `completed/failure` at “Check registration browser DOM and site output” [Job 142204883005][ar] | `completed/failure` at “Run the existing isolated Outreach test entry point” [Job 142204883020][ai] |
| B | `completed/failure` at “Check registration browser DOM and site output” [Job 142204882552][br] | `completed/failure` at “Run the existing isolated Outreach test entry point” [Job 142204883057][bi] |

All four logs returned the same assertion.

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1'
expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f'
Process completed with exit code 1.
```

The R24 published record reports main `449/449` and A and B `447/449`. The fresh Git-object inventory and unchanged runtime verifier confirm both mismatches and the inverse mismatch if the pin update alone reaches main.

```text
main current pins: 449/449 match
main reviewed replacement pins: 447/449 match
A current pins: 447/449 match
A reviewed replacement pins: 449/449 match
B current pins: 447/449 match
B reviewed replacement pins: 449/449 match
bessemer/index.html: expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html: expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

**Diagnosed-and-owned.** The protection under `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` pins the old Bessemer and Huntsville English pages in `tools/backend-tests/fixtures/nmi-current-main-protected.json`. The known page change comes from `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. Bessemer and Huntsville still record the ministry relationship and retain the confirmation and resource links. Their form source removes the automatic account claim, OTP request and browser registration storage. The exact two new blobs above are on both candidates and the archived preview. The observed baseline, pin introduction and page bytes agree with Round 24's diagnosis. [Pin introduction][pin] · [Guard][guard] · [Registration diff][source]

The fixture can carry the new exact bytes with all 449 pins enforced, as verified in detached worktrees. A fixture-only change would fail the current main's guard, and adding the fixture to either candidate changes its prescribed file scope. Path A also keeps an independent whole-file Bessemer assertion for the old page plus its three reviewed King Kind reader links. The repository integration and CI owner owns a reviewed reconciliation for the verified transition with all 449 protections retained, including A's independent assertion if A is selected, then exact-head registration and outreach-isolation CI on the scoped result. The standing merge gate permits only the selected three- or four-file PR #178 scope, leaving this engineer-side gate open on both paths against the round’s must-close objective. [Path A assertion][legacy] · [Path B assertion][b-assert]

### Detached reconciliation evidence

R23-3 rehearsed the two-pin repair on detached B at `6a6293a…`. The full local backend workflow completed across `npm test --prefix tools/backend-tests` and the recovered `npm run test:gate0 --prefix tools/backend-tests` after fetching the two pinned source histories. The Gate 0 grades were 82 upgrade, 43 unified security, 14 combined scope, 86 shared-shell DOM and 59 composition/build. Its native PostgreSQL 17.12 results were `test:concurrency` with 120 accepted, 15 counted rejects and 20 idempotent retries, `test:volunteer-native` with 60 checks, `test:team-travel:native` with 64 plus 14, 14, 10 and 39 checks, `test:volunteer-p0:revocation` with 7 checks, and `test:team-delivery:native` with 24 concurrency/recovery checks. [R23-3 rehearsal][r23]

R24-3 rehearsed just the two pin substitutions on detached A at `a006d81…` and B at `6a6293a…` and recorded `PASS NMI inventory guards: 19 checks; nmi; 449 protected paths; 42 exact SQL; malformed/wrong pins, changed files and extra SQL rejected` on each. A reached `huntsville-minimal-safety.test.mjs:53:10` and failed the legacy exact-file assertion with exit `1`. B returned `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed` with exit `0` on the pin-reconciled scratch tree. This proof covers the test's schema, data, transaction, privilege and exact source assertions listed below. [R24-3 rehearsal][r24]

R25-3 verified both replacement hashes against the same immutable hosted source, then tested the two-entry fixture substitution in detached copies of A and B. The unchanged verifier accepted every compatible 449-entry inventory and rejected both the inverse-state Bessemer pin and a corrupt Huntsville pin independently on main, A and B. `git diff --numstat` showed `2  2  tools/backend-tests/fixtures/nmi-current-main-protected.json` for each scratch candidate.

The A scratch registration job sequence exited `0`. It reported `PASS NMI inventory guards: 19 checks`, `25 Huntsville DOM/calendar checks passed`, `109 Huntsville form hotfix checks passed`, `94 Phase C DOM checks passed`, and `PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection`. The production artifact command printed `"files":511,"context":"production","backend":"unchanged-production-default"`.

The B scratch `npm test --prefix tools/backend-tests` and production build exited `0`. The test printed `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration`, `66 minimal migration safety checks passed`, `82 Gate 0 upgrade/regression checks passed`, `43 unified role/security checks passed`, `14 combined finance/Outreach scope checks passed`, `86 Gate 0 shared-shell DOM checks passed` and `59 Gate0 composition/build checks passed`. The two production builds each reported 511 files. Their published path inventories matched, each of the three built forms had exactly its candidate source bytes, and the safety test file was absent from each. These results apply to the two-entry detached rehearsals. The exact GitHub candidates remain on the original pins and their CI conclusions stand.

Path B’s updated test checks the 22 baseline and two Huntsville migrations in disposable PGlite. It verifies preserved schema and data, rollback, RLS, least-privilege grants, disabled draft registration and zero waivers or user grants. It derives the exact Bessemer page from the pinned baseline plus the reader links and the reviewed relationship-only edits. `.github/workflows/outreach-isolation.yml` runs it through the backend `npm test` entry point. Its file is outside the Netlify publish inventory. [Test file][b-assert] · [Outreach workflow][workflow] · [Publish inventory][inventory]

## Hosted frontend and production-build hold

A, B, the PR head and immutable preview source have the same three form blobs. The archived Chromium job used stubbed writes and the recorded Netlify deploy `6b0c22ecd8ca064a7ef8eff5`, `ready`, `deploy-preview`, source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The archived frontend proof therefore stands on both exact scopes. The browser harness observed synthetic inserts through its stubs and captured zero real writes. [Immutable preview][preview] · [Chromium job][browser] · [Harness source][harness]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

On R25-2's **BRANCH STILL EMPTY**, each fresh GET of `/bessemer/`, `/huntsville/` and `/huntsville/es/` on the immutable preview returned `curl: (56) CONNECT tunnel failed, response 403`, `connect=403 origin=000`, exit `56`. David owns publishing the scoped allowlist. The R25-2 pack receives both candidates, the immutable deploy and harness refs, the three exact routes with `Synthetic Round Two` / `synthetic@example.test` / `learn_more` / consent, and the archived proof assertions to replay after the boundary clears. Confirm candidate/deploy agreement with `git diff --exit-code <candidate> <deploy-source> -- bessemer/index.html huntsville/index.html huntsville/es/index.html`. With access, target the immutable host in the scratch harness and execute `NODE_USE_ENV_PROXY=1 CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs`. If form blobs change, use an immutable deploy serving the newly verified source. [Immutable preview][preview] · [Staging source][r24] · [Harness source][harness]

R18's simulations stand on the same Git trees. Each returned `Verified one-parent squash message for b77be3c225f3abd687abb73a84e48e574ee6f977: Record registration as a relationship only (#178) [skip netlify]`. R25's project readback confirms production deploy `6b0c4de11dd24fb07cc5c9ef` is current and ready. R24's deploy detail recorded `branch=main`, build `6b0c4de11dd24fb07cc5c9ed`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=null`, `skipped=null`. **Named record gap.** David owns supplying an authenticated readback from the production project controls or an equivalent authenticated skipped-production receipt. The merge operator verifies it in force on the selected squash at the merge event. [R18 hold simulation][r18] · [Netlify production deploy][prod]

## David’s scope decision

The current task inputs contain no A/B selection and the fresh PR discussion shows a single Netlify bot comment. The scope choice remains pending. [PR #178 discussion][pr]

Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?

**PATH A.** Merge the Bessemer, Huntsville English and Huntsville Spanish registration pages. The archived hosted frontend proof and squash-message simulation stand. The repository integration and CI owner must reconcile both pins and the independent whole-file assertion and obtain green exact-scope CI, and the production hold must be verified. The registration pages ship later on the normal release path. Path B's candidate remains available for review.

**PATH B.** Merge the same three pages and the Huntsville safety-test update. The archived hosted frontend proof and squash-message simulation stand. The test verifies the exact reviewed Bessemer source, so future reviewed Bessemer changes may require updating the assertion. The repository integration and CI owner must reconcile both pins and obtain green exact-scope CI, and the production hold must be verified. The registration pages ship later on the normal release path. Path A's candidate remains available for review.

The 2026-11-29 05:39 CST merge and 09:23 CST production-build hold authorizations stand. David’s reply supplies the remaining scope input. Once the applicable CI and hold gates clear, the authorized squash can execute on that reply.

Reply **A** for the three pages. Reply **B** for the three pages and the test.

- **A · NOT PROVEN for merge readiness.** Execution requires David's `A` and authenticated hold readback, and the repository integration and CI owner's two-pin and legacy assertion reconciliation followed by green CI on the exact three-file scope.
- **B · NOT PROVEN for merge readiness.** Execution requires David's `B` and authenticated hold readback, and the repository integration and CI owner's two-pin reconciliation followed by green CI on the exact four-file scope.

[r24]: https://github.com/eaglevisiondigital/championlife/blob/7d802fe5dce5b17624732d5b444136c1e0cb198b/docs/acceptance/round-24/r24-3-pr178-scope-paths.md
[r23]: https://github.com/eaglevisiondigital/championlife/blob/992d2d66cc1819af2d9e6fbf4662070d595a6c6e/docs/acceptance/round-23/r23-3-pr178-scope-paths.md
[r18]: https://github.com/eaglevisiondigital/championlife/blob/06c11433be3a2745cde03fc3c579b0742bf88db3/docs/acceptance/round-18/r18-3-pr178-scope-paths.md#production-build-hold
[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[source]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[ar]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[ai]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[br]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[bi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[pin]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[guard]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/backend-tests/nmi-integration-inventory.mjs#L49
[legacy]: https://github.com/eaglevisiondigital/championlife/blob/a006d81b6843c9b9d677b463683350b768858fc1/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[b-assert]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/huntsville-minimal-safety.test.mjs
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml
[inventory]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/tools/site-build/public-files.json
[browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
