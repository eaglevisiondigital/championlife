# Round 12 PR #180 checkout and code merge

## Round 11 record

The full Round 11 task `6b0cd995` was unavailable in this execution context. The following is the attributable GitHub record.

The PR's Round 11 section names the evidence branch `r11-1-checkout-readiness` and confirms the branch and ready, mergeable PR both at `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb` against `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. It records success for runs 46308221526, 46308221688, and 46308221580. [Round 11 PR record](https://github.com/eaglevisiondigital/championlife/pull/180) · [Round 11 branch](https://github.com/eaglevisiondigital/championlife/tree/r11-1-checkout-readiness)

> Hosted checkout remains open. The immutable preview GET returned `curl: (56) CONNECT tunnel failed, response 403` and HTTP `000`. The provider-free Chromium fixture against the same immutable preview exited 1 with `page.waitForResponse: Target page, context or browser has been closed`. Completion requires an isolated Chromium runner with HTTPS egress to `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` and the existing fixture intercepting payment, challenge, and database traffic.

Supply Note 6 records that DT accepted the precise destination permission prompt at 20:21 CST. The supplied finish record states “Cloud Environment access request did NOT change enforced network policy; hosted checkout NOT established (proxy CONNECT 403).” The prompt said:

> Allow this running task to verify the two exact Netlify deploy previews referenced by PRs #179 and #180 and the public SowGo Minden routes. All three destinations currently return proxy CONNECT 403. Existing package-manager grants stay in place. Public internet access. Restricted to 6b0c8eaae33973bf3155440--championlifechurch.netlify.app, 6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app, sowgo.org, package manager domains.

## Round 12 acceptance evidence

Netlify maps PR #180 and head `dd339fb` to ready preview deploy `6b0c8ebaae33973bf3155440`, context `deploy-preview`, with no production publication. The literal hostname in the approval differs from the deploy's immutable permalink. It has a 23-character ID, which Netlify rejected as `INVALID_ARGUMENT`. The runner's single HTTPS GET to the literal approved origin at 21:24:39 CST exited 56 with `curl: (56) CONNECT tunnel failed, response 403` and `http=000`. The verified immutable hostname needs an explicit environment allowlist entry and effective HTTPS egress from an isolated Chromium runner. Hosted checkout remains unverified. [PR preview association](https://github.com/eaglevisiondigital/championlife/pull/180#issuecomment-7256947809) · [Netlify deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c8ebaae33973bf3155440)

The local synthetic acceptance ran at the exact head with a disconnected loopback browser and disposable SQL database. The preview build reported `files:585`, `backend:"blocked"` and the Chromium fixture installed synthetic intercepts. The fixture returned `status:"PASS"`, `receiptMinor:"15500"`, and `providerNetworkCalls:0`. Each row was captured with `saleCount:1`.

| Designation | Amount | Synthetic MID | Synthetic transaction |
| --- | --- | --- | --- |
| Foreign Missions | $100 | synthetic-mid-main | synthetic-preview-1 |
| Local Missions | $45 | synthetic-mid-youth | synthetic-preview-2 |
| Main special | $10 | synthetic-mid-main | synthetic-preview-3 |

The independent local SQL fixture ended with `PASS synthetic SQL multi-fund routing, gross settlement matching, and decline isolation. No provider call was made.` It reported `status:"success", receiptMinor:"20500"` and `status:"partial", receiptMinor:"16000"` when Youth was declined. Preinstalled Playwright 1.62.1 and PGlite 0.5.8 matched the lockfile and provided the local test dependencies after the fresh install could not create its default cache.

## Code merge scope

| Item | Verification |
| --- | --- |
| Production files | 511 tracked production assets, with 0 changed. Both production builds reported `files:511` and `backend:"unchanged-production-default"`. `diff -qr` reported no differences. |
| Preview files | 74 additional candidate files and zero candidate manifest overlaps with production. The build includes them only in isolated contexts for `codex/r2-3-multi-fund-checkout-20261129`. |
| GiveHub and live site configuration | No diff in `give.html`, `giving-portal.html`, `_redirects`, `netlify.toml`, existing Netlify functions, public Supabase config, or `supabase/config.toml`. GiveHub remains the live giving path. |
| Collect.js | Case-insensitive source scan of candidate client, build, and function files returned no Collect.js matches. |
| Provider credentials and keys | Both public NMI configs default to `null`. The dedicated acceptance pin uses `project:null` and an empty origin list. Netlify reported 0 secret scan matches across 968 files. The run made zero provider network calls and generated zero payment keys. |
| Deployment automation | The five workflows at the candidate head have only PR triggers or named non-main branch pushes. The approved code-only squash uses `[skip netlify]` to suppress the automatic production build. |

Round 9 merge resolution `3aab69ea53f5570cb5c4ed3e51193f1101be58fb` retained newer main content and Gate 0 history across `ARCHITECTURE.md`, `CURRENT_BUILD_STATE.md`, `DECISIONS.md`, and `SECURITY_MODEL.md`. Its migration replay retains the current-main 26-file baseline, the separate 42-file NMI suite, and the 39-file historical worksheet. Its package diff preserves both the main default test/login suites and the Gate 0 and frozen NMI suites. The production manifest resolves to the unchanged 511-entry main inventory with the 74 candidate assets in a preview-only manifest. The full branch whitespace check still reports the inherited trailing space on line 193 of `docs/NMI-CUTOVER-INVENTORY.md`. [Conflict disposition and head](https://github.com/eaglevisiondigital/championlife/pull/180) · [Resolution commit](https://github.com/eaglevisiondigital/championlife/commit/3aab69ea53f5570cb5c4ed3e51193f1101be58fb)

David's 20:44 CST amendment approves this code-only squash into `main` once CI passes freshly and the PR is ready and mergeable. The separate live release still requires Will's written multi-MID confirmation, David's secure key entry, a genuine sandbox run, reconciliation, and David's explicit confirmation at cutover.

## One-pass hosted checkout procedure

1. Use a disposable worktree at `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. Confirm the deploy commit and immutable permalink for Netlify deploy `6b0c8ebaae33973bf3155440`. Use Node with the lockfile dependencies and a local Chromium executable. Use a writable npm cache with `npm ci --ignore-scripts --cache /tmp/r12-2-checkout-npm --prefix tools/backend-tests` when dependencies need installation.
2. Build the exact fixture assets with `CONTEXT=deploy-preview HEAD=codex/r2-3-multi-fund-checkout-20261129 node tools/site-build/build.mjs`. Expect 585 manifested files and `backend:"blocked"` without preview data credentials. `node --check tools/backend-tests/nmi-donor-preview.browser.mjs` validates the fixture syntax. Round 12 executed both steps.
3. Obtain narrowly scoped HTTPS egress to the verified immutable host. Probe `https://6b0c8ebaae33973bf3155440--championlifechurch.netlify.app/` once and record HTTP and curl exit. The Round 12 dry run reached this network boundary using the literal approved hostname, where CONNECT returned 403. The immutable host needs the corrected allowlist entry before running this step on it.
4. From the repository root, set `NMI_DONOR_PREVIEW_URL=https://6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` and `TEST_CHROMIUM_BIN` to the local Chromium executable. Run `node tools/backend-tests/nmi-donor-preview.browser.mjs`. The fixture uses a disposable PGlite instance and intercepts external payment, challenge, and database traffic. The hosted page and same-origin static assets are its only hosted inputs. Capture the immutable deploy ID and full JSON from the run.
5. Verify that the checkout script returned HTTP 200 and matched the local built bytes. Verify three distinct transaction legs, one sale per designation, the MID and amount pairs in the table, `receiptMinor:"15500"` and `providerNetworkCalls:0`. Stop and record the exact failure if any check fails. Do not supply real payment details, credentials, or a provider environment.

## Evidence branch and test output

The existing `r12-2-checkout-readiness` branch initially resolved to `ada8bafdda17a56663a0275f3c69de786bdd200a`. The approved literal hostname and the preview bot record remain linked for reconciliation with the Netlify project.

The exact-head build test returned `PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection`.

## Fresh CI and merge readback

After R12-4 held PR #178, GitHub reported PR #180 open, ready for review, and mergeable at `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb` against `main` at `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. Each of the three GitHub Actions rerun requests returned `success:true`. GitHub reported the fresh attempts completed successfully as follows.

| Workflow | Fresh job | Conclusion |
| --- | --- | --- |
| NMI Friday integration | [141611306414](https://github.com/eaglevisiondigital/championlife/actions/runs/46308221526/job/141611306414) | `completed / success` |
| Isolated Outreach | [141611328760](https://github.com/eaglevisiondigital/championlife/actions/runs/46308221688/job/141611328760) | `completed / success` |
| Shared Platform Gate 0 | [141611286070](https://github.com/eaglevisiondigital/championlife/actions/runs/46308221580/job/141611286070) | `completed / success` |

Netlify's PR Deploy Preview check also returned `success`. GitHub then returned `merged:true` from the expected-head squash. The PR's merged timestamp is November 29 at 21:30:37 CST. Remote `main` read back as `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, with sole parent `c50b2eafa66a0de36b643efdb0c263828c6d60e1` and a tree identical to `dd339fb`. The actual commit includes `[skip netlify]`. Netlify still identifies production deploy `6b0c4de11dd24fb07cc5c9ef` as current and ready after the merge. [Merged PR](https://github.com/eaglevisiondigital/championlife/pull/180) · [Squash commit](https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b) · [Production deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef)


The Actions connector found no PR-triggered runs or combined status checks on the squash SHA. The checked-in workflows do not subscribe to `main` pushes. The primary production portal GET was blocked by CONNECT 403 and HTTP 000 both before and after the merge. Netlify production publication continuity was verified by the unchanged ready deploy ID and the independent 511-file build comparison.
