# R16-3 · PR #178 scope paths

## GitHub state and Round 15 record

GitHub reports PR #178 `open`, `merged: false`, `draft: false`, `mergeable: true`, base `main`, and head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Its changed-file inventory includes all three registration pages and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. The current PR therefore carries Path B. GitHub main is `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. GitHub's test merge `464a3392c8cf32980bd07f4fabd1521b5fff02b7` has that main commit and the PR head as parents, with a tree identical to Path B. [PR #178][pr] · [Live test-merge commit][test-merge] · [Main][main]

GitHub reads `codex/r15-3-pr178-scope-paths` at `57f723743c3b30189d36821c6c391995d5ebbafe`, which differs from the bundle's `3f54f9b` prefix. The committed Round 15 record contains both candidate heads, the per-path evidence, and the full decision text. It reports the original PR isolation check at `66 minimal migration safety checks passed` and the candidate diagnostics quoted below. The owner task's separate `10/10` tally and its check list are absent from that committed evidence. The Round 15 task owner can recover that result from the owner task final. [R15-3 evidence][r15] · [R15-3 decision verbatim][r15-decision]

| Path | Existing GitHub ref and exact head | Diff from current main |
| --- | --- | --- |
| A | `codex/r14-3-pr178-path-a` · `c487842c3819117e67c7af639b25d7db69c2cb75` | `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`. [Candidate A][a] |
| B | `codex/r14-3-pr178-path-b` · `d6f4f104e86746b992710e1f417eda6d5a4ca13b` | The same three pages plus `tools/backend-tests/huntsville-minimal-safety.test.mjs`. [Candidate B][b] |

GitHub `ls-remote` and each commit's parent confirm both candidates already stand on current main. Both `git diff --check` reads exited `0`. The original PR head has successful `Redirect rules`, `Header rules`, `isolation`, and `netlify/championlifechurch/deploy-preview`; `Pages changed` is neutral with `All files already uploaded by a previous deploy with the same commits.` On each candidate, GitHub returned `total_count: 0` for check runs, `statuses: []`, and `workflow_runs: []`. Candidate CI is **NOT PROVEN**. [PR checks][checks] · [Original isolation job][isolation]

## Protected-file inventory and safety test

The current read-only comparison checked every protected path using the base inventory and its current-main overlay. Both candidate trees change two pages that main's migration-order inventory still pins to the production snapshot. The Bessemer and Huntsville English edits are intentional registration changes. [Inventory guard][guard] · [Overlay][overlay]

```text
main: Protected inventory 449/449 matched. Flagged 0/449.
A: Protected inventory 447/449 matched. Flagged 2/449.
B: Protected inventory 447/449 matched. Flagged 2/449.
bessemer/index.html expected=b4406aa63b0e2b2832b5ed74f43b2bdea69df35f actual=7351ff55988644cf4fd53c9ce30375c211e55dc1
huntsville/index.html expected=35bd1f73473f54c48ce8fada01571570aa28c4b4 actual=8bd8215d759111c14aafcba9684c0c0de6ff5250
```

**Path A.** The Round 15 test on this exact tree exited `1` with `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html`. The detached diagnostic updated only the two fixture expectations and reached the separate legacy Bessemer assertion. It exited `1` with `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at `huntsville-minimal-safety.test.mjs:53:10`. The assertion allows the three prior reader-link changes only. The repository integration/CI owner must reconcile both pins, preserve the other 447 checks, and reconcile the legacy assertion through the base so Path A stays a three-file diff. Then the owner can refresh the candidate and run CI against it. [R15-3 Path A diagnostic][r15-a] · [Legacy assertion][a-test]

**Path B.** The same protected-file assertion fired on the exact four-file tree in Round 15. Its two-pin diagnostic then returned `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed`. The repository integration/CI owner must reconcile the two pins through the base so Path B stays a four-file diff, preserve the other 447 checks, and run CI on the refreshed candidate. [R15-3 Path B diagnostic][r15-b]

Path B's test change reads the pinned Bessemer Git blob, applies the three reviewed reader-link replacements and specific registration-only text and JavaScript replacements, and asserts equality with the entire checked-out page. The surrounding safety suite uses PGlite and Git and source fixtures to exercise the 22 baseline and two Huntsville migrations, rollback, schema and data preservation, RLS, and least-privilege grants. Outreach isolation runs it through `npm test`; `test:huntsville-safety` also runs it locally. Both fresh local production-context builds emitted `{"files":511,"context":"production","backend":"unchanged-production-default"}` for the shared fields. `cmp` verified the three page copies for each build, the test file was absent from both `dist` trees, and `diff -qr` between those trees exited `0`. [Path B test](https://github.com/eaglevisiondigital/championlife/commit/d6f4f104e86746b992710e1f417eda6d5a4ca13b) · [Outreach CI][ci]

## Hosted frontend acceptance and build-hold evidence

**Hosted frontend acceptance stands for both candidates.** Netlify returned `id: 6b0c22ecd8ca064a7ef8eff5`, `state: ready`, `context: deploy-preview`, `commit_ref: aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. All three checked-out page blobs in each candidate equal the pages in that deployed commit and harness commit `168ea7a43169c89ea6a1f6ebb413657779dae2aa`; each compared tree returned `git diff --exit-code` exit `0`. The archived harness uses the immutable URL, browser stubs for Auth and inserts, and aborts external requests. GitHub job `141367651942`, run `46269716500`, returned these archived hosted results. A direct GET from the current environment returned `curl: (56) CONNECT tunnel failed, response 403` and `HTTP 000`. The archive and exact page comparison establish the standing proof; a fresh browser rerun would require the environment owner to enable outbound HTTPS to the immutable preview or a hosted CI runner with access. [Netlify preview][preview] · [Archived GitHub job][chromium] · [Harness][harness]

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

**The squash message simulation stands on both exact trees.** Netlify documents `[skip netlify]` in a commit message as a production or branch build skip. The archived one-parent squash simulation checked both tree identities and the intended message. Current GitHub tree and parent reads agree with the simulation. [Netlify documentation][skip] · [Recorded simulation][r15-hold]

```text
A tree=f17ecff1cba4312ee4fbebb614029732a8c7c31c
Verified one-parent squash message for 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b: Record registration as a relationship only (#178) [skip netlify]
B tree=d07e816a3947fc6b5fc5707120e43da81d7a3106
Verified one-parent squash message for 34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b: Record registration as a relationship only (#178) [skip netlify]
```

**Authenticated production-build hold readback is still open.** The Netlify project read confirmed published deploy `6b0c4de11dd24fb07cc5c9ef`. Its deploy returned `ready`, `production`, branch `main`, build `6b0c4de11dd24fb07cc5c9ed`, commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked: null`, and `skipped: null`. Production still points at the commit before the `[skip netlify]` #180 merge. These fields establish the currently published build. The project read omits live build settings, so David owns the four-step readback in an authenticated Netlify session. [Current deploy][prod] · [Four-step readback][readback]

## David's decision

Should PR #178 carry only the three registration pages, or should it also carry the Huntsville safety-test update?

**Path A.** Squash the three relationship-only registration pages for Bessemer and Huntsville in English and Spanish. The archived hosted acceptance and squash message simulation stand. The repo integration/CI owner still needs to reconcile the two pins and legacy Bessemer assertion, then obtain candidate CI. The authenticated Netlify hold readback also stands open. Choosing A preserves the four-file candidate as an unmerged review record. The eventual held squash records the registration changes for the normal release path.

**Path B.** Squash the same three pages and the safety-test update already on PR #178. Future safety runs will allow the exact reviewed Bessemer registration changes and continue checking equality for all other Bessemer content. The test ships in neither public build. The archived hosted acceptance and squash message simulation stand. The repo integration/CI owner still needs to reconcile the two pins and obtain candidate CI, and the authenticated Netlify hold readback stands open. Choosing B preserves the three-file candidate as an unmerged review record.

The 05:39 merge authority and 09:23 production-build hold authorization stand. David's scope word is the only remaining scope decision. The authorized squash can proceed on that word without another approval round after the named technical gates clear.

Reply **A** for the three pages or **B** for the three pages and test.

## Merge readiness

- **Path A · NOT PROVEN.** Execution requires David's `A`, the repository integration/CI owner's two-pin reconciliation and separate legacy Bessemer assertion resolution with green candidate CI, and David's authenticated Netlify hold readback.
- **Path B · NOT PROVEN.** Execution requires David's `B`, the repository integration/CI owner's two-pin reconciliation with green candidate CI, and David's authenticated Netlify hold readback.

[pr]: https://github.com/eaglevisiondigital/championlife/pull/178
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/464a3392c8cf32980bd07f4fabd1521b5fff02b7
[main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[r15]: https://github.com/eaglevisiondigital/championlife/blob/57f723743c3b30189d36821c6c391995d5ebbafe/docs/acceptance/round-15/r15-3-pr178-scope-paths.md
[r15-decision]: https://github.com/eaglevisiondigital/championlife/blob/57f723743c3b30189d36821c6c391995d5ebbafe/docs/acceptance/round-15/r15-3-pr178-scope-paths.md#davids-decision
[r15-a]: https://github.com/eaglevisiondigital/championlife/blob/57f723743c3b30189d36821c6c391995d5ebbafe/docs/acceptance/round-15/r15-3-pr178-scope-paths.md#path-a--three-registration-pages
[r15-b]: https://github.com/eaglevisiondigital/championlife/blob/57f723743c3b30189d36821c6c391995d5ebbafe/docs/acceptance/round-15/r15-3-pr178-scope-paths.md#path-b--three-registration-pages-and-the-safety-test
[r15-hold]: https://github.com/eaglevisiondigital/championlife/blob/57f723743c3b30189d36821c6c391995d5ebbafe/docs/acceptance/round-15/r15-3-pr178-scope-paths.md#hosted-acceptance-and-production-build-hold
[a]: https://github.com/eaglevisiondigital/championlife/tree/c487842c3819117e67c7af639b25d7db69c2cb75
[b]: https://github.com/eaglevisiondigital/championlife/tree/d6f4f104e86746b992710e1f417eda6d5a4ca13b
[checks]: https://github.com/eaglevisiondigital/championlife/pull/178/checks
[isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[guard]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/nmi-integration-inventory.mjs#L49
[overlay]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/fixtures/nmi-current-main-protected.json
[a-test]: https://github.com/eaglevisiondigital/championlife/blob/c487842c3819117e67c7af639b25d7db69c2cb75/tools/backend-tests/huntsville-minimal-safety.test.mjs#L53
[ci]: https://github.com/eaglevisiondigital/championlife/blob/d6f4f104e86746b992710e1f417eda6d5a4ca13b/.github/workflows/outreach-isolation.yml#L20
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[chromium]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[harness]: https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs
[skip]: https://docs.netlify.com/deploy/deploy-types/deploy-previews/#skip-a-deploy-preview
[prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[readback]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#david-item-b--four-step-readback
