# Round 12 PR #178 merge readiness

PR #178 remains open at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. The test-file scope decision and proof of a production-build hold are outstanding. No merge or deploy was performed by this handoff. [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178)

## Prior evidence

- The Round 11 registration-hold branch resolves to the PR head and contributes no additional commit to the PR. The review discussion contains Netlify's ready-preview record and no human decision. A prior extraction, mechanism-by-mechanism hold account, quoted scope decision, or numbered session procedure could not be recovered. [Round 11 ref](https://github.com/eaglevisiondigital/championlife/tree/r11-3-registration-hold) · [PR discussion](https://github.com/eaglevisiondigital/championlife/pull/178#issuecomment-7256273099)
- The archived Chromium job at `168ea7a43169c89ea6a1f6ebb413657779dae2aa` ran the one-time harness on the hosted Netlify pages with a browser-local Auth and database response fixture. The three form files are byte-identical between that commit and the current head. [Archived job](https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942)
- The new deploy record for the current head is `6b0c2e8041f72628c8846224`, ready in the `deploy-preview` context. A new GET of both this immutable preview and the immutable preview used in the old test returned `curl: (56) CONNECT tunnel failed, response 403`, `HTTP 000`. The earlier Chromium run is the hosted acceptance record. [Current head preview](https://app.netlify.com/projects/championlifechurch/deploys/6b0c2e8041f72628c8846224)

Archived output, with log timestamp prefixes removed:

```text
PASS GET https://deploy-preview-178--championlifechurch.netlify.app/bessemer/ reached Netlify (HTTP 200)
PASS /bessemer/ HTTP 200, lang=en, registration script matched SHA-256 f29af1e813a5b8d50d0f0b749f5093a53314c1c627eba887e7288e5cb62d8ad9, bessemer_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/ HTTP 200, lang=en, registration script matched SHA-256 c7bbace33c268b70ba7b7501074dcd4c78804ee6571c9a2e0157e463226d8db5, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
PASS /huntsville/es/ HTTP 200, lang=es, registration script matched SHA-256 63994940caeac7f31880f01c647fa2107980eeee75eb77a21c061b1d9525115e, huntsville_al_2026: synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes
```

## Refresh

At the handoff's initial comparison, GitHub main was `c50b2eafa66a0de36b643efdb0c263828c6d60e1` and the PR branch was four commits ahead and one behind. The one upstream commit changed only the Minden-specific intake form scripts and their DOM test. `git merge-tree --write-tree` completed without conflict and `git diff --check` exited 0. Only `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` and `tools/backend-tests/huntsville-minimal-safety.test.mjs` are in the PR diff. [Comparison](https://github.com/eaglevisiondigital/championlife/compare/c50b2eafa66a0de36b643efdb0c263828c6d60e1...94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f)

Isolated Outreach candidate completed successfully. Its stdout includes `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed`. The same targeted test passed locally on the PR head. Netlify's deploy-preview status and Redirect rules and Header rules check runs each succeeded. The fifth result was the nonblocking neutral [Pages changed - championlifechurch check](https://github.com/eaglevisiondigital/championlife/runs/141368687337). Netlify returned “All files already uploaded by a previous deploy with the same commits.” The GitHub branch endpoint reported legacy branch protection disabled with no required check contexts. The neutral check establishes file reuse in the preview. [Head CI](https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450)

## Scope decision for the safety test

This is a fresh determination from the diff and a local experiment:

- **Include `tools/backend-tests/huntsville-minimal-safety.test.mjs`.** The test continues to enforce exact equality with the Bessemer baseline except for the three reviewed reader-link changes and the relationship-only registration edits. Current test output was `66 minimal migration safety checks passed`.
- **Exclude `tools/backend-tests/huntsville-minimal-safety.test.mjs`.** The application diff contains only the three registration HTML files. The old exact Bessemer assertion would remain and rejects the relationship-only edits. Combining the three HTML files with the unchanged main test returned exit 1 and `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at that test's line 53. Exclusion requires separately resolving the assertion and obtaining a green head before merge. [Test change](https://github.com/eaglevisiondigital/championlife/commit/5f541c35041fa896cbc055d61ee5a635e25c54b9)

## Production hold proof

Netlify's current published build at the time of the hold decision was `6b0c4de11dd24fb07cc5c9ef`, branch `main`, state `ready`, context `production`, commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, and title “Apply approved household consent to Minden preregistration.” The deploy listing also showed no active deployments. [Published build](https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef)

1. **Production build settings.** The repository has no production ignore rule in `netlify.toml`. The connected Netlify project response lacks build settings. Both direct API and dashboard readback returned `curl: (56) CONNECT tunnel failed, response 403`, `HTTP 000`. Hold unproven. [Netlify ignore-build reference](https://docs.netlify.com/build/configure-builds/ignore-builds/)
2. **Branch and deploy controls.** The connector returned production branch `main` and ready previews, with no effective branch-control readback. The documented site-wide `Stopped builds` setting would disable Deploy Previews and branch deploys as well as production. Hold unproven. [Netlify build status reference](https://docs.netlify.com/build/configure-builds/stop-or-activate-builds/)
3. **Deploy lock.** Published metadata returned `locked: null`. Netlify's deploy lock freezes publishing while allowing builds, which would not satisfy the requested build hold. [Netlify lock reference](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#locked-deploys)
4. **Production `[skip netlify]`.** Netlify documents the marker on branch or production commits. Historical main candidates `02b228e`, `058030c`, `b2a0b40` and `9198ff9` contain the marker and returned no GitHub commit statuses. The connected deploy listing did not supply a matching skipped production record. Hold unproven. [Netlify deploy skip reference](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#skip-a-deploy)

## David's authenticated Netlify session

1. Open the `championlifechurch` project, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, and filter **Deploys** to **Production**. Record the live deploy ID and commit SHA. Preserve the current published deploy while checking the hold controls. [Deploys](https://app.netlify.com/projects/championlifechurch/deploys)
2. Open **Project configuration → Developer settings → Continuous deployment**. Read back and capture the current **Build settings** and **Branches and deploy contexts** before any change, including the original production branch and preview status. If the site exposes a production-only build suppression control, set production builds for `main` to **Stopped** and keep Deploy Previews active. Save, reopen the configuration, and capture both values. A site-wide stop or a publish lock does not supply this production-only proof. [Project configuration](https://app.netlify.com/projects/championlifechurch/configuration/deploys)
3. If the production-only control is unavailable, filter **Deploys** to **Production** and **Unsuccessful** and inspect the historical `main` candidates above. A screenshot or deploy URL with the production context, full commit SHA and a skipped-for-`[skip netlify]` reason proves the alternative. The engineer can then put `[skip netlify]` in the intended squash commit and verify the build remains held. If neither control nor logged production proof is available, keep the PR held. [Deploy filtering reference](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#find-a-deploy)
4. Provide the readback with the project name, production branch, and either **Stopped** for production with previews active or the matching historical production skip reason. Also capture the **Production** list with the same live deploy and no new production build. If configuration was changed, retain the before-state so it can be restored when restoring will not itself trigger a deploy.

The remaining decision is whether to include the safety-test change, together with authenticated evidence of a production-build hold. An exclusion decision also leaves the reproduced CI incompatibility to resolve before merging.
