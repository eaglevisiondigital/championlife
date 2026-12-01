# R26-3 PR #178 scope and readiness

Path B is the decided scope. It contains `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`, and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. GitHub returned the same four filenames, `open`, `draft=false`, `merged=false`, and `mergeable=true`. The PR head is `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. [PR #178][pr]

## Current-main candidate and historical evidence

GitHub advertised `refs/heads/main=b77be3c225f3abd687abb73a84e48e574ee6f977`, `refs/pull/178/head=94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`, and `refs/pull/178/merge=987cfb249799bb3e5e8b276457314d6b0ae2fce7`. The test-merge ref has current `main` and the PR head as its parents. Its tree and the local `git merge-tree --write-tree b77be3c 94f0ec3` result are `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, equal to exact Path B `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`. The PR metadata connector returned base SHA `f451e09370471ae769e45d8ba6077e87d4d9e89c`, which is the base of the historical successful isolation run. The current test-merge ref supplies the current-base ancestry. `git diff --check b77be3c 6a6293a` exited `0`. [Main][main] · [Test merge][merge] · [Path B][b]

R25-3's four-file finding was “PR #178 carries Path B’s four files.” Its conclusion was “B · NOT PROVEN for merge readiness,” with two-pin reconciliation, green exact-scope CI, authenticated hold, and the then-pending scope ruling. Its prior decision text was “Should PR #178 carry only the three registration pages or include the Huntsville safety-test update currently on the PR?” The Round 26 input resolves that prior decision. The R25-3 report preserves both earlier scope records, the full detached rehearsals, and the archived hosted output. [R25-3][r25]

| Candidate | GitHub commit | Exact tree | Registration job | Outreach isolation job |
| --- | --- | --- | --- | --- |
| A | `a006d81b6843c9b9d677b463683350b768858fc1` | `9a6ac29cc54cf9fbe5152a16959c68be4850a31d` | `completed/failure` at “Check registration browser DOM and site output” [142204883005][ar] | `completed/failure` at “Run the existing isolated Outreach test entry point” [142204883020][ai] |
| B | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` | `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` | `completed/failure` at “Check registration browser DOM and site output” [142204882552][br] | `completed/failure` at “Run the existing isolated Outreach test entry point” [142204883057][bi] |

Fresh GitHub run/job and job-log reads identified each checked-out candidate and the same failure across all four jobs. The separate Path B combined-status and pull-request-workflow queries returned `statuses: []` and `workflow_runs: []`. The GitHub test-merge ref also returned `workflow_runs: []`. The live PR head's Netlify deploy-preview status is `success`. Its historical Actions run `46269897326`, job `141368225450`, is `completed/success`; the log shows checkout of historical merge tree commit `8f8c543e9f43d3208639b811c587f5ce1aa5b0bd` on the earlier base. Neither historical check resolves the current-main Path B failures. [Candidate matrix][ci] · [Historical isolation job][historical]

## Closing form

**Diagnosed-and-owned.** R25-3 recorded “The protection under `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` pins the old Bessemer and Huntsville English pages in `tools/backend-tests/fixtures/nmi-current-main-protected.json`. The known page change comes from `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`.” The touching commit changes the Bessemer, Huntsville English, and Huntsville Spanish forms. The diff removes automatic account claims, OTP requests and registration storage in the browser and retains the registration relationship, confirmation, and resource links. Both current-main candidates carry those same form blobs. The fixture is outside the decided PR scope. The repository integration and CI owner owns a reviewed transition that makes the current base and the authorized Path B transition valid with all 449 exact protected entries enforced, then obtains successful registration and Outreach isolation jobs on the resulting exact candidate. A pin-only update on the current base fails the same protection in reverse. An atomic change with the fixture in PR #178 would add a fifth path. The engineer-owned CI condition therefore remains a finding against the Round 26 weighting. [R25-3][r25] · [Pin introduction][pin] · [Registration diff][source]

```text
main: 449/449 match
Path A: 447/449 match
Path B: 447/449 match
GitHub test-merge tree: 447/449 match
bessemer/index.html expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

All four Actions logs printed `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html` with the Bessemer blobs above and `Process completed with exit code 1.` The independent Git-object inventory identifies Huntsville as the second mismatch. The Round 24 detached B proof printed `66 minimal migration safety checks passed` after the two pin substitutions. The Round 25 detached B work recorded a successful local backend workflow and a 511-file production artifact. Its scratch inventory preserved all 449 paths with the two new exact blobs. Both are evidence for the reviewed transitions, on scratch trees. R25-3's scratch A registration sequence also completed after both substitutions, but the independent legacy Bessemer whole-file check in the Round 24 A rehearsal exited `1`. [R24-3][r24] · [R25-3][r25]

Fresh local checks used Node `v22.23.5` and exact Path B with its unmodified pins. `huntsville-registration.dom.mjs` exited `0` with `25 Huntsville DOM/calendar checks passed`. `outreach-registration.dom.mjs` exited `0` with `94 Phase C DOM checks passed`. `site-build.test.mjs` exited `0` with `PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection`. `huntsville-form-hotfix.test.mjs` and the selected `huntsville-minimal-safety.test.mjs` exited `1` at the known inventory mismatch during module initialization. No CI job was rerun on an unchanged candidate.

The included safety test attempts 22 pinned baseline and two Huntsville migrations in disposable PGlite. It asserts transaction rollback, exact schema and preserved data, RLS and least-privilege grants, disabled draft registration, no waiver or user grant creation, and exact preserved page source including the reviewed Bessemer links and registration changes. It runs in `.github/workflows/outreach-isolation.yml` through `npm test --prefix tools/backend-tests` and is absent from the production publish inventory. [Test source][b-assert] · [Workflow][workflow] · [Public files][public]

## Hosted frontend

The archived Chromium job checked the immutable preview `6b0c22ecd8ca064a7ef8eff5` on source `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. `git diff --exit-code 6a6293a aa33729e -- bessemer/index.html huntsville/index.html huntsville/es/index.html` exited `0`. As R25-3 recorded, the three checks passed HTTP `200` in `en`, `en`, and `es` with the expected campaign, synthetic error and retry, relationship insert through stubs, confirmation/resource links, and zero OTP, storage, or external writes. [R25-3][r25] · [Archived Chromium job][browser]

Fresh HEAD requests from this task returned `curl: (56) CONNECT tunnel failed, response 403`, `proxy=403 origin=000 exit=56`, for each of `/bessemer/`, `/huntsville/`, and `/huntsville/es/` on the immutable host. The R26-2 replay inputs are the immutable deploy and source above, the exact candidate, and the scratch harness at `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. After the environment owner clears the immutable host, compare the three deploy-source and candidate form blobs, then execute `NODE_USE_ENV_PROXY=1 CHROME_BINARY=/usr/bin/chromium node tools/backend-tests/registration-preview-acceptance.mjs` in the scratch harness with its synthetic fixture. Expect the archived per-route outcomes and zero actual writes. [Immutable preview][preview] · [Harness source][harness]

## Conditions for R26-6

Path B is decided. On `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`:

1. **Green CI on the exact Path B candidate — UNPROVEN.** GitHub recorded Path B registration and Outreach isolation as `completed/failure` on the current-main candidate in run `46519722186`. Both failures originate at the Bessemer protected-page hash, and the inventory also identifies the Huntsville English mismatch. The repository integration and CI owner must reconcile the exact pins under the preserved scope and obtain green full candidate CI. The four archived jobs are accounted for above. [Candidate matrix][ci]
2. **Authenticated production-build hold — UNPROVEN.** The current authenticated Netlify connector read returned production deploy `6b0c4de11dd24fb07cc5c9ef`, `state=ready`, `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true`, `updated_at=2026-12-01T06:12:32.111Z`. The supplied prior operator readback says “Auto Publishing Locked” and records builds as active. That evidence establishes the publication lock. The bundle requires a hold preventing an unplanned production build. The authenticated project response does not expose build settings, and an authenticated stopped-build or equivalent skipped-production receipt on the exact merge event is unavailable. The Netlify project operator and merge operator own establishing that receipt and verifying it in force at the authorized merge event. [Production deploy][prod] · [Netlify deploy controls][netlify]

Either condition prevents R26-6 from executing the squash. Path A is unchosen and unmerged. Its recorded exact commit remains retrievable by SHA, with the detached rehearsal and failed exact-candidate jobs stated above. Its branches and protections were left in place. [Path A][a]

[r24]: https://github.com/eaglevisiondigital/championlife/blob/7d802fe5dce5b17624732d5b444136c1e0cb198b/docs/acceptance/round-24/r24-3-pr178-scope-paths.md
[r25]: https://github.com/eaglevisiondigital/championlife/blob/a0b9440a0817f6ad5cf4a3c8b69b6e2f5261c27c/docs/acceptance/round-25/r25-3-pr178-scope-paths.md
[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[source]: https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632
[a]: https://github.com/eaglevisiondigital/championlife/commit/a006d81b6843c9b9d677b463683350b768858fc1
[b]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186
[ar]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883005
[ai]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883020
[br]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204882552
[bi]: https://github.com/eaglevisiondigital/championlife/actions/runs/46519722186/job/142204883057
[historical]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[pin]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[b-assert]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/backend-tests/huntsville-minimal-safety.test.mjs
[workflow]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/.github/workflows/outreach-isolation.yml
[public]: https://github.com/eaglevisiondigital/championlife/blob/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/tools/site-build/public-files.json
[browser]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[netlify]: https://docs.netlify.com/deploy/deploy-overview/
