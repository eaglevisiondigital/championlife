# Multi-designation checkout verification

**16 December 2026 · Local fixtures only · Main `5a2bdd478d9e3a00a76a0d60648a353f6abd1563`**

The donor checkout in main matches the merged multi-designation package from [PR #180](https://github.com/eaglevisiondigital/championlife/pull/180). The same three-designation browser checkout and four-route SQL exercises passed on both revisions. Hosted routing, tokenization and settlement remain unverified.

**Comparison limit.** The requested `codex/gp-nmi-readiness-20261215` at `9f6d0c5` was unavailable in the fetched history. Its exact delta, merchant staging procedure and eight-item rehearsal cannot be certified from these results. The comparison below uses recoverable revisions and identifies each by commit.

## What changed

| Source | Result against main |
| --- | --- |
| Multi-fund SQL fixture `f9a5c10` | The four-route test file is byte-identical. This older tree had 38 acceptance migrations. Main adds `20261129135013_nmi_giving_designation_legs.sql`, the multi-designation donor UI, the Chromium fixture and preview manifest. |
| PR #180 `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb` | The tree and merge squash `34b1bdc` both resolve to `8c7ab1a91c324adeea2f9a29ac6c9fde778051f8`. The 73 subsequent main commits left the donor HTML, NMI client and component, both Giving Edge functions, shared payments code, 39-file acceptance worksheet, migration planner, NMI SQL and browser fixture unchanged. |
| Round 12 `a453da0` and Round 13 `2b99061` | The only differences from the PR head and squash respectively are the two rounds’ evidence documents. Prior hosted proof records do not establish the state of this preview. |
| Separate GP draft `e1abdef` | PR #188 consolidates sales by MID. It references the excluded LIVE merchant in server code, has a separate configuration contract and modifies giving pages. Excluded from this comparison baseline and from test binding. |
| Historical acceptance work `434df6d` | This tree lacks the current Edge entrypoints, donor page and designation migration. It does not supply the missing readiness package. |

**Build and data drift.** The original preview contained 511 public assets plus 74 candidate assets. Main contains 567 plus 73, with `assets/js/giving-utils.js` moved into the public manifest and zero duplicates. Of the original 74 preview paths, only `assets/js/giving-management.js` changed content, for staff finance and session handling. Shared authentication, account routes, headers, preview target selection, build code and test inventories also evolved. `give.html`, `giving-portal.html` and `outreach-giving.html` have no diff against PR #180. Fourteen later People, tenant, partner and guest migrations expanded the repository test inventory from 42 to 56. The acceptance worksheet still contains 39.

**Hold on unmodified main.** The build adds the checkout manifest only for `codex/r2-3-multi-fund-checkout-20261129`. Simulating the requested readiness branch and the new hosted-prep branch against original main produced 567 files, a blocked backend and no `nmi-giving.html`. The original source pin has a null project and no origins. The stock offline packager omits the branch name and includes unrelated functions. The hosted-prep branch adds a dedicated build for PR #237. Its local result appears below.

## Rehearsal results

| Exercise | Local observation |
| --- | --- |
| `nmi-acceptance-package.test.mjs` at #180 and main | All 39 ordered source and staged migration hashes passed. The set consists of 25 baseline files, 12 Giving migrations, one shared Gate 0 file and the designation follow-up. |
| `nmi-donor-preview.browser.mjs` at #180 and main | Chromium loaded byte-matched checkout JS from loopback. Foreign Missions $100 and Main special $10 shared a synthetic MID. Local Missions $45 used a second MID. Three distinct legs produced one sale each despite double clicks, a $155 receipt and zero provider calls. |
| `nmi-multi-fund-verification.test.mjs` at `f9a5c10`, #180 and main | Main $100, Youth $45, Kids $35 and Outreach $25 totaled $205. Declining Youth yielded a $160 receipt and no Youth ledger posting. Matched gross amounts leave processor fees and deposits unverified. |
| Main execution, query, UI and gateway tests | 14 build checks and 39 execution database checks passed. Donor and staff guards, signed mock webhook replay and tamper checks, unknown-result recovery, authoritative lookup and held receipts passed. |
| Isolated acceptance replay | In a disposable copy, the database fixture loaded the test bootstrap and automatic RLS, verified each planned filename and SHA-256 against the 39-row worksheet, then executed each staged SQL body and loaded synthetic fixtures. The SQL, Chromium, 39 execution checks and mock Edge gateway tests all passed with this smaller schema. |
| New `stage-test.sql` on a disposable acceptance schema | The local fixture rejected premature opening and a wrong merchant. A separate loopback Chromium run simulated the held ancestor and audit actor, then staged four mock processor routes. Online, Youth, Kids, SowGo Outreach, Online B and Online C received $1.00 through $1.05 respectively. Six distinct legs produced one sale each, six ledger rows and a $6.15 receipt. The fixture then closed the window. Zero provider calls. |

**PR #237 build check.** The branch’s actual site builder produced 35 files while held and 36 with both synthetic public inputs. Supplying either input alone kept it held. Removing the inputs restored the held page and removed the generated redirects. Offline Chromium loaded the generated donor link under the pinned origin, added a second designation, and blocked form access on a different origin. Every request was intercepted locally. The test also verified the generated content security policy, file list, HTML dependencies, input checks, symlink rejection and absence of server-only fixture values.

**Test correction on the hosted-prep branch.** `nmi-integration.test.mjs` imports an inventory test that intentionally alters a copy of `food.html`. The guard rejected that altered content with `Published guest links after #233`. The test still expected `Guest flow candidate file: food.html`. The branch now expects the specific diagnostic for that file when the guest delivery migration is present. The branch integration run passed 122 inventory checks, 449 protected paths and 56 SQL files. The fix preserves the application guard and every hash.

## Repeat the core checks

On the hosted-prep branch, run `node tools/gp-nmi-readiness/preview.test.mjs` and `node tools/backend-tests/nmi-integration.test.mjs`. The preview test builds under a temporary directory and uses the system Chromium binary or Playwright’s bundled Chromium. Set `TEST_CHROMIUM_BIN` for a different local binary.

Use a disposable checkout with the locked backend test dependencies and local Chromium installed. The environment below keeps external preview URLs and provider settings out of the run. The historical branch selector is only for reproducing the fixture on the two pinned source trees.

```sh
env -i PATH="$PATH" HOME="$HOME" bash -eu <<'LOCAL'
node tools/backend-tests/nmi-acceptance-package.test.mjs
node tools/backend-tests/nmi-multi-fund-verification.test.mjs
CONTEXT=deploy-preview HEAD=codex/r2-3-multi-fund-checkout-20261129 node tools/site-build/build.mjs
TEST_CHROMIUM_BIN=/usr/bin/chromium node tools/backend-tests/nmi-donor-preview.browser.mjs
for suite in nmi-build.test nmi-public.dom nmi-execution.test nmi-execution-gateway.test nmi-query.test nmi-staff.dom
do
  node "tools/backend-tests/$suite.mjs"
done
LOCAL
```

The browser fixture substitutes the hosted component, challenge and database transport. Real TEST processor IDs and MID mappings must be confirmed independently. A shared TEST processor can demonstrate separate designations but cannot prove routing to distinct MIDs.
