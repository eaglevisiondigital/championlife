# Round 13 registration merge hold

PR #178 remains open. The registration acceptance stands for the unchanged form sources. The test-file scope ruling and evidence of a production-build hold are outstanding. The simulated merge also fails an integration check introduced by PR #180. [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178)

## Round 12 record

The original Round 12 task and the five predecessor task lookups each returned `403 Forbidden` with the body `Domain forbidden`. The original task text and the verbatim R11-3 extraction therefore remain unverified. The two Round 12 registration branches were independently read back at `8924345290ee5a3770d57587102d2b8691db5714` and `9dc14ac17dc61733c34a2ac124c202f06f9e8f9d`. Their committed reports identify the later scope experiment, the mechanism-by-mechanism hold results and the session instructions. The consolidated Round 12 record cites the former registration branch. [Round 12 readiness](https://github.com/eaglevisiondigital/championlife/blob/8924345290ee5a3770d57587102d2b8691db5714/docs/PR-178-ROUND-12-READINESS.md) · [Other Round 12 registration closeout](https://github.com/eaglevisiondigital/championlife/blob/9dc14ac17dc61733c34a2ac124c202f06f9e8f9d/docs/R12-4-REGISTRATION-CLOSEOUT.md) · [Round 12 consolidation](https://github.com/eaglevisiondigital/championlife/blob/df9462be46ced9ecbc923fb6b95a88fb09ff0df8/docs/acceptance/r12-10-round12-closeout.md)

Round 12 reported these hold conclusions for production build settings, branch and deploy controls, deploy lock, and the production skip marker, respectively. “Hold unproven.” “Hold unproven.” “Netlify's deploy lock freezes publishing while allowing builds, which would not satisfy the requested build hold.” “Hold unproven.” The report described the archive as follows. “The earlier Chromium run is the hosted acceptance record.” Its closing remainder was “The remaining decision is whether to include the safety-test change, together with authenticated evidence of a production-build hold. An exclusion decision also leaves the reproduced CI incompatibility to resolve before merging.” [Round 12 readiness](https://github.com/eaglevisiondigital/championlife/blob/8924345290ee5a3770d57587102d2b8691db5714/docs/PR-178-ROUND-12-READINESS.md)

## GitHub readiness

After R13-1 stopped before the integration merge, GitHub still reported `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` and PR #178 at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. It remains open, ready for review and mergeable. On `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, GitHub comparison and local Git each found the PR four commits ahead and two behind. The two main-only commits are `c50b2eafa66a0de36b643efdb0c263828c6d60e1` (Minden preregistration) and `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` (PR #180). `git diff --check` exited 0, and `git merge-tree --write-tree` exited 0 with tree `d07e816a3947fc6b5fc5707120e43da81d7a3106`. The only changed files are `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`, and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. [GitHub comparison](https://github.com/eaglevisiondigital/championlife/compare/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b...94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f)

| Exact-head check | Result |
| --- | --- |
| [Isolated Outreach candidate / isolation](https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450) | Success. Job output includes `66 minimal migration safety checks passed`. |
| [Redirect rules](https://github.com/eaglevisiondigital/championlife/runs/141368691233) | Success. `All redirect rules processed without errors.` |
| [Header rules](https://github.com/eaglevisiondigital/championlife/runs/141368689137) | Success. `All header rules processed without errors.` |
| [Deploy Preview](https://deploy-preview-178--championlifechurch.netlify.app) | Success. |
| [Pages changed - championlifechurch](https://github.com/eaglevisiondigital/championlife/runs/141368687337) | Neutral. `All files already uploaded by a previous deploy with the same commits.` |

The fifth check is informational under the recorded gate. The PR read-back returned `mergeable_state: clean`, and a separate branch-protection lookup returned `403 Resource not accessible by integration`. [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178)

A disposable PR-head checkout returned `66 minimal migration safety checks passed` and exit 0 for `npm run test:huntsville-safety --prefix tools/backend-tests`. Substituting just the old test file from current main returned exit 1 and `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at line 53. The GitHub discussion contains the Netlify preview notification, and no scope decision is present there. [Test change](https://github.com/eaglevisiondigital/championlife/commit/5f541c35041fa896cbc055d61ee5a635e25c54b9) · [PR discussion](https://github.com/eaglevisiondigital/championlife/pull/178)

### Current-main integration test

Git produces the candidate tree without textual conflicts. Unmodified `main` at `34b1bdce` returned `66 minimal migration safety checks passed` and exit 0. Applying the four PR paths exactly as in merge tree `d07e816a3947fc6b5fc5707120e43da81d7a3106` and re-running the same command returned exit 1 before the registration assertions:

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual:   7351ff55988644cf4fd53c9ce30375c211e55dc1
expected: b4406aa63b0e2b2832b5ed74f43b2bdea69df35f
at verifyIntegrationInventory (tools/backend-tests/nmi-integration-inventory.mjs:68:15)
```

PR #180's migration helper imports the inventory check and applies a fixed Git blob hash to each of 449 protected files. The registration change intentionally changes two paths in that inventory, `bessemer/index.html` and `huntsville/index.html`. The resulting integration suite fails on that candidate. A reviewed, narrowly scoped reconciliation of the protected expectations is required outside the existing four-file PR scope. [Inventory implementation](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/nmi-integration-inventory.mjs#L49) · [Protected source inventory](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/fixtures/nmi-current-main-protected.json)

## Hosted frontend acceptance

Direct GitHub Actions log retrieval independently verified the hosted Chromium run at workflow `46269716500`, job `141367651942`. The run fetched and submitted the current behavior against hosted pages with simulated browser-local Auth and database responses. The hosted PASS lines were as follows. [Archived job](https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942)

```text
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

Netlify ties the harness's immutable deploy `6b0c22ecd8ca064a7ef8eff5` to `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632` and current ready deploy `6b0c2e8041f72628c8846224` to `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. No differences in the three form paths were found with `git diff --exit-code` from either the harness commit `168ea7a43169c89ea6a1f6ebb413657779dae2aa` or the originally deployed commit to the current head. This establishes historical acceptance for the unchanged page sources. The fresh HEAD checks for all three form paths on the pinned current preview returned `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000`, so no fresh hosted acceptance ran. [Harness](https://github.com/eaglevisiondigital/championlife/blob/168ea7a43169c89ea6a1f6ebb413657779dae2aa/tools/backend-tests/registration-preview-acceptance.mjs) · [Archived deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5) · [Current preview](https://app.netlify.com/projects/championlifechurch/deploys/6b0c2e8041f72628c8846224)

## Production evidence

The currently published `championlifechurch` deployment is `6b0c4de11dd24fb07cc5c9ef`, state ready, branch `main`, context production, build `6b0c4de11dd24fb07cc5c9ed`, commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The latest five deployments included the current production deploy and four previews. The connector reported zero active deploys. The public site remains mapped to the pre-#180 build. [Current production deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef) · [Deploy history](https://app.netlify.com/projects/championlifechurch/deploys)

1. Production build settings. The tracked `netlify.toml` has a normal build command and no production ignore rule. Netlify's connected project record does not expose live build settings. Direct read-only requests to the site configuration API and dashboard both ended at `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000`.
2. Branch/deploy controls. The connected records establish the production branch and ready previews. Live branch controls could not be read back. Netlify documents the build-status stop as site-wide. [Build status](https://docs.netlify.com/build/configure-builds/stop-or-activate-builds/)
3. Deploy lock. The currently published deploy returned `locked: null`. The documented lock stops automatic publication while builds still run. [Deploy locks](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#locked-deploys)
4. Production skip marker. GitHub main commit `34b1bdce` carried `[skip netlify]` and the current published deploy predates it. The retrieved deployment list has no production skip tied to that commit. The unsuccessful list exposed production skips `6b032ba10da4112d6bdda671` and `6b0328a092d58db9dfb944ad`, but their commits `2cd4525b` and `2cab1bd8` do not carry the marker, and both records reported `skipped_log: null`. No production-specific hold has been proven. [PR #180 merge](https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b) · [First unrelated skip](https://app.netlify.com/projects/championlifechurch/deploys/6b032ba10da4112d6bdda671) · [Second unrelated skip](https://app.netlify.com/projects/championlifechurch/deploys/6b0328a092d58db9dfb944ad)

## Outstanding decision and session procedure

The Round 12 record states the options in these words. [Round 12 consolidation](https://github.com/eaglevisiondigital/championlife/blob/df9462be46ced9ecbc923fb6b95a88fb09ff0df8/docs/acceptance/r12-10-round12-closeout.md#pr-178-safety-test-and-production-build-hold)

> **Include `tools/backend-tests/huntsville-minimal-safety.test.mjs`.** The test continues to enforce exact equality with the Bessemer baseline except for the three reviewed reader-link changes and the relationship-only registration edits. Current test output was `66 minimal migration safety checks passed`.
>
> **Exclude `tools/backend-tests/huntsville-minimal-safety.test.mjs`.** The application diff contains only the three registration HTML files. The old exact Bessemer assertion would remain and rejects the relationship-only edits. Combining the three HTML files with the unchanged main test returned exit 1 and `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at that test's line 53. Exclusion requires separately resolving the assertion and obtaining a green head before merge.

The Round 12 authenticated-session procedure follows verbatim. Its historical main candidates are `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. [Round 12 readiness](https://github.com/eaglevisiondigital/championlife/blob/8924345290ee5a3770d57587102d2b8691db5714/docs/PR-178-ROUND-12-READINESS.md#davids-authenticated-netlify-session)

> 1. Open the `championlifechurch` project, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, and filter **Deploys** to **Production**. Record the live deploy ID and commit SHA. Preserve the current published deploy while checking the hold controls. [Deploys](https://app.netlify.com/projects/championlifechurch/deploys)
> 2. Open **Project configuration → Developer settings → Continuous deployment**. Read back and capture the current **Build settings** and **Branches and deploy contexts** before any change, including the original production branch and preview status. If the site exposes a production-only build suppression control, set production builds for `main` to **Stopped** and keep Deploy Previews active. Save, reopen the configuration, and capture both values. A site-wide stop or a publish lock does not supply this production-only proof. [Project configuration](https://app.netlify.com/projects/championlifechurch/configuration/deploys)
> 3. If the production-only control is unavailable, filter **Deploys** to **Production** and **Unsuccessful** and inspect the historical `main` candidates above. A screenshot or deploy URL with the production context, full commit SHA and a skipped-for-`[skip netlify]` reason proves the alternative. The engineer can then put `[skip netlify]` in the intended squash commit and verify the build remains held. If neither control nor logged production proof is available, keep the PR held. [Deploy filtering reference](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#find-a-deploy)
> 4. Provide the readback with the project name, production branch, and either **Stopped** for production with previews active or the matching historical production skip reason. Also capture the **Production** list with the same live deploy and no new production build. If configuration was changed, retain the before-state so it can be restored when restoring will not itself trigger a deploy.

Squash merge requires the recorded scope ruling, authenticated production-build hold evidence, and a green candidate on current main after reconciliation of the protected source inventory. An exclusion decision also requires resolving the older Bessemer assertion for the three-file candidate.
