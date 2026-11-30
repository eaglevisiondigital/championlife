# R14-8 · Leadership dashboard hosted close-out

## Finding and branch correction

The local Roddy-scoped summary export on the opening source included the `Donors`, `Household` and `Last Gift` columns. These were fund-group fields in the synthetic run. The heading is retained below and row details were excluded from the failure evidence. Adding a donor report query to the leadership URL also removed the summary export control. This is fresh local evidence. The hosted probes stopped before reaching Netlify.

The branch restores the reviewed reporting script from `f3bf1d4d00c864c7fb658deda60ed7d86af3287c`, exact blob `69ff4f049ba04140ae0e36fe2218871d8292ef80`, and adds a regression to the existing Giving Reports DOM suite. The pastor view selects summary even with another report in the URL. The summary CSV selects fund, gross and net explicitly. The branch has zero production deploys and zero provider calls. [Reviewed correction](https://github.com/eaglevisiondigital/championlife/commit/f3bf1d4d00c864c7fb658deda60ed7d86af3287c)

## 1. Round 13 record

GitHub read back `r13-7-roddy-acceptance` at `0f9ddd8b1da8ac28e8f695edc866dd691a1182df` and main at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` before work began. R14-1 established that the original task transcript returned `403 Forbidden` with `Domain forbidden`. The authenticated task export is David or a workspace member's action. The immutable R13-7 branch records all five local passes and issued this statement verbatim. [R14-1 establishment](https://github.com/eaglevisiondigital/championlife/blob/17ca649ced9410a06c1eb1410fac85a56c41c82c/docs/acceptance/round-14/r14-1-round13-establishment.md) · [R13-7 acceptance](https://github.com/eaglevisiondigital/championlife/blob/0f9ddd8b1da8ac28e8f695edc866dd691a1182df/docs/acceptance/round-13/r13-7-leadership-hosted.md)

> **Round 13 hosted close-out.** All five items remain NOT ESTABLISHED for the $205 canonical fixture. Local checks passed across every item. The current environment denied preview access at the proxy, and the immutable candidate and preview fixture session still require verified bindings.

## 2. Hosted retest and local proof

Round 11 records DT's approval at 20:21 CST on November 29 for the two named Netlify deploy previews, `sowgo.org` and the package-manager destinations, followed by an unchanged enforced policy. Its archived prompt spells the checkout hostname `6b0c8eaae33973bf3155440`, while Netlify identifies the checkout deploy as `6b0c8ebaae33973bf3155440`. Round 13 records DT clearing the card at 22:41 CST with `championlifefwb.com` added and “The confirmation did not complete. No settings changed.” R14-4's scoped confirmation returned `INVALID_ARGUMENT` and “Could not verify the selected instance. No settings changed.” This lane read `mode=restricted`, `state=enforced`, `allowed_hosts=[]`, and `presets=["package_managers"]`. [Round 12 approval record](https://github.com/eaglevisiondigital/championlife/blob/6167cf9fb9abe4b8b8f8d5195d801438d3dd6adf/docs/R12-7-RODDY-HOSTED-ACCEPTANCE.md#hosted-boundary) · [Round 14 confirmation](https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#davids-preview-confirmation-procedure)

The credential-free route probe discarded bodies and spent one GET on each bundle-listed immutable host. Both `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app/staff-giving-pastor.html` and `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app/staff-giving-pastor.html` returned:

```text
curl: (56) CONNECT tunnel failed, response 403
HTTP=000 CONNECT=403
curl_exit=56
```

| Connected read-only metadata | Readback |
| --- | --- |
| Netlify site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, historical Roddy deploy `6ad1c90586423e355100bf83` | `ready`, `branch-deploy`, `published_at=null`, source `764da6988eff29ffcb56564e0ba890c431b2932f`. This predates the reviewed correction and its historical readiness record describes a different ledger and broader role. |
| Checkout deploy `6b0c8ebaae33973bf3155440` | `ready`, `deploy-preview`, `published_at=null`, source `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. The checkout source and main both carry reports blob `c27c640a9098bc2053f0066731052f1868fec5c0`. |
| SowGo deploy `6b0c22ecd8ca064a7ef8ff5` | `Failed to fetch API: 404`. The newest ready deploy list returned SowGo deployment `6b0d6b934ca9d250a75ceb0c` on `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`, plus three checkout deploys and production. The SowGo source has no Giving Reports script. |
| Supabase historical preview `bkbmjisprwmkptywtmih` | `NotFoundException: Project not found` in the connected account. Project access and health remain unverified. |

[Historical Netlify deploy](https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83) · [Historical readiness record](https://github.com/eaglevisiondigital/championlife/blob/8b5ab1cd23bd8159dfa548c36bdf75d2d5aeb843/docs/PASTOR-RODDY-DEMO-READINESS.md) · [Checkout deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c8ebaae33973bf3155440)

The current build also has a packaging and backend gate. `staff-giving-pastor.html` and its reporting script are in the checkout-specific manifest, which is selected only for `codex/r2-3-multi-fund-checkout-20261129`. The current acceptance pin denies the historical Supabase project `bkbmjisprwmkptywtmih` and has no Roddy entry. The isolated build with this handoff's branch and clean inputs returned `context=branch-deploy files=511 backend=blocked leadership_route_present=false`. The Platform preview owner must select a dedicated Roddy preview route manifest and approved separately isolated backend pin. The build and pin checks preserve the existing project denylist. [Build selection](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/site-build/build.mjs#L120) · [Target pins](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/config/platform/acceptance-targets.json)

### Local synthetic verification

Node `v24.22.3` and lockfile installation `npm ci --ignore-scripts` added 56 packages, exit 0. The isolated scratch harness reused the reviewed PGlite/JSDOM contract with the current migration list and synthetic shared shell. It used only the canonical ledger of Main $140, Youth $30, Kids $20, Outreach $15 and a $100 local prior period. The normal URL on the baseline exited 1 with a header containing `"Donors","Parent","Household","Last Gift"` and `AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:`. The donor report query variant exited 1 with `AssertionError [ERR_ASSERTION]: reports-only dashboard exposes summary CSV`.

With the reviewed correction, the same scoped variant exited 0:

```text
PASS database totals/comparison [["Kids","2000"],["Main","14000"],["Outreach","1500"],["Youth","3000"]]
PASS dashboard fund render and $205 total
PASS dashboard comparison USD 205.00 / previous USD 100.00 / difference USD 105.00 / 105.00%
CSV header "Report","Currency","Period From","Period To (excluded)","Timezone","Fund","Gross (Minor Units)","Net (Minor Units)"
PASS totals-only CSV [["Kids","2000","2000"],["Main","14000","14000"],["Outreach","1500","1500"],["Youth","3000","3000"]]
PASS gross and net reconcile independently to 20500
PASS Leadership reporter (authenticated) donor detail expected and observed 42501 Donor finance permission required
PASS Leadership reporter (authenticated) refund detail expected and observed 42501 Donor finance permission required
PASS Leadership reporter (authenticated) refund mutation expected and observed 42501 Finance access denied
PASS Leadership reporter (authenticated) merchant configuration expected and observed 42501 Finance access denied
PASS Leadership reporter (authenticated) staff administration expected and observed 42501 Access denied
PASS donor-detail link count 0
PASS synthetic ledger policy 42501
```

`npm run test:giving-reports` exited 0 with `129 GIV-2B database/security checks passed` and `292 GIV-2B DOM/accessibility checks passed`, including “reports-only leadership export stays on summary with a donor report query” and “leadership CSV contains only the fund totals columns and period metadata.”

### Single hosted acceptance pass

1. **Bind the candidate and prove connection.** The Platform preview owner supplies the ready immutable deploy ID and Git SHA for the reviewed script blob `69ff4f049ba04140ae0e36fe2218871d8292ef80` on Netlify site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, confirms the published artifact includes `staff-giving-pastor.html`, and designates its approved, isolated Supabase project ref. The current candidate ID and approved project ref are unresolved in the connected records. Verify `ready`, preview/branch context, `published_at=null`, exact Git and artifacts, and the project ref in generated configuration. The managed environment owner must enforce an allowlist for exactly `<deploy-id>--championlifechurch.netlify.app` and `<approved-project-ref>.supabase.co` after destination authorization. On the same runner, GET `/staff-giving-pastor.html` and `/auth/v1/health` on their respective hosts and record final HTTP status or exact failure, with response bodies discarded. **Round 14 dry-run stop** at this step. The scoped host probes returned CONNECT 403 and no eligible immutable deploy with a verified binding was found.
2. **Bind the existing synthetic session and period.** The preview Supabase project owner supplies the canonical synthetic organization ID, existing Roddy-scoped Auth fixture ID and selected period/baseline through the authorized preview session. Both fixture IDs remain unresolved in accessible records. Verify the session is for the selected organization and has precisely `finance.reports.read` and `finance.reports.export` for the checks. Verify Main 14000, Youth 3000, Kids 2000, Outreach 1500 cents and total 20500 through the aggregate fixture record. Compare against the recorded hosted baseline. The $100 local prior period is a reference pending hosted fixture readback. The engineer proceeds when the deploy, scope, ledger and period all match.
3. **Capture dashboard and comparisons.** The acceptance engineer opens `/staff-giving-pastor.html` in the scoped session, selects the verified organization and period, and records the route, period, four rendered fund totals, $205 aggregate and comparison range/current/prior/difference/percentage. Compare the values to step 2.
4. **Capture the summary CSV.** The engineer downloads **Export summary CSV** from the same dashboard and records the filename and eight safe headers from the local proof above. Compare four fund tuples to the canonical cents and independently reconcile both money columns to 20500. Check the full file for donor, household and last-gift fields and individual records before retaining only safe aggregate evidence.
5. **Confirm access denials and absence of donor-detail surfaces.** From the same reports-only identity and synthetic organization, the engineer runs the existing denial contract for `giving_reports` donor report and refund report; `giving_workspace` refund request and merchant configuration; and `set_staff_access` staff administration. Each must return `42501` from the applicable authorization check. Use the isolated fixture's approved denial cases and a synthetic no-change target for the staff check. Record only denial code and matching authorization error. Check the dashboard and navigation for donor-detail surfaces. Run a scoped ledger policy check that retains only a denial code or visible row count. Expect `42501` or zero visible rows. Stop upon unexpected access and record the result without row content.
6. **Publish hosted evidence.** The engineer records immutable deploy ID, source SHA, approved synthetic fixture references, sanitized screen totals and comparison, CSV headers and fund totals, and each of the five denial codes. Give each row below the observed outcome.

## 3. Final hosted close-out

| Scope item | Hosted state | Exact remainder and owner |
| --- | --- | --- |
| Giving by fund and fund totals | **NOT ESTABLISHED** | Platform preview owner binds corrected source and route to a ready immutable deploy. Managed environment owner clears exact host access. Preview Supabase owner supplies the canonical fixture. Acceptance engineer records the scoped dashboard render, four fund amounts and $205 total. |
| Period comparisons | **NOT ESTABLISHED** | Preview Supabase owner supplies the hosted fixture period and baseline. After the deploy and network gates clear, acceptance engineer records the displayed current, prior, difference and percentage. |
| Summary CSV | **NOT ESTABLISHED** | Platform preview owner confirms the corrected asset in the approved deploy. After the network and scoped session gates clear, acceptance engineer downloads the hosted export and checks both columns sum to 20500 cents across exactly four fund rows. |
| Five restricted RPC denials | **NOT ESTABLISHED** | Preview Supabase owner supplies the verified reports-only synthetic session in the approved project. After access clears, acceptance engineer records five separate `42501` authorization results for donor detail, refund detail, refund mutation, merchant configuration and staff administration. |
| Donor-detail absence | **NOT ESTABLISHED** | Acceptance engineer verifies the hosted dashboard, CSV and synthetic ledger policy under the same scoped session once the Platform, network and project owners clear the above gates. The local summary-export column defect is corrected on this branch. |

The $205 local canonical fixture passed all five scope items with the reviewed correction. Each hosted item stays open after the one-pass retest, with a named platform, managed network or scoped fixture prerequisite before the corresponding acceptance evidence can be captured.
