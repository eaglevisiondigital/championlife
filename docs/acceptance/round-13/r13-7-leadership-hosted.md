# R13-7 leadership dashboard acceptance

The canonical synthetic ledger totals $205. Its fund amounts are Main $140, Youth $30, Kids $20, and Outreach $15.

## Round 12 record

The Round 12 task's original final message was inaccessible. Its GitHub evidence branch `r12-7-roddy-acceptance` resolved to `6167cf9fb9abe4b8b8f8d5195d801438d3dd6adf`. It recorded a canonical local rerun, five unverified hosted items, and no known immutable candidate running the reviewed correction. The Round 11 branch `r11-6-roddy-acceptance` still resolved to the Round 2 correction at `f3bf1d4d00c864c7fb658deda60ed7d86af3287c`. That checkout's unmodified harness uses a different allocation of $100 / $50 / $35 / $20. Round 12 adjusted its scratch fixture to the canonical allocation. [Round 12 evidence](https://github.com/eaglevisiondigital/championlife/blob/6167cf9fb9abe4b8b8f8d5195d801438d3dd6adf/docs/R12-7-RODDY-HOSTED-ACCEPTANCE.md) · [Round 2 harness](https://github.com/eaglevisiondigital/championlife/blob/f3bf1d4d00c864c7fb658deda60ed7d86af3287c/tools/backend-tests/giving-leadership-acceptance.mjs)

> The canonical fixture is Main $140, Youth $30, Kids $20, Outreach $15, total $205. Hosted giving by fund, period comparisons, summary CSV, all five restricted RPC denials and donor-detail absence remain NOT ESTABLISHED. The outbound proxy denied access before authenticated execution, and the hosted candidate and canonical fixture bindings remain unverified. The local canonical run passed; the committed single-pass procedure identifies what remains at the hosted boundary.

The historical dashboard acceptance claim has no retrievable item-level output identifying the canonical allocation and source. The Netlify connector independently read historical deploy `6ad1c90586423e355100bf83` as `ready`, `context=branch-deploy`, `published_at=null`, and `commit_ref=764da6988eff29ffcb56564e0ba890c431b2932f`. Its connected historical readiness record describes a different fixture and broader demo permissions. The five most recent ready project deploys returned by the connector did not identify a matching candidate. The reviewed reports script is Git blob `69ff4f049ba04140ae0e36fe2218871d8292ef80` at the correction. Main `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` and the checkout preview source use `c27c640a9098bc2053f0066731052f1868fec5c0`. [Historical deploy](https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83) · [Historical readiness record](https://github.com/eaglevisiondigital/championlife/blob/8b5ab1cd23bd8159dfa548c36bdf75d2d5aeb843/docs/PASTOR-RODDY-DEMO-READINESS.md) · [Reviewed correction](https://github.com/eaglevisiondigital/championlife/commit/f3bf1d4d00c864c7fb658deda60ed7d86af3287c)

## Round 13 hosted boundary

Round 12's branch records the prior preview-host approval and its unchanged enforced policy. The approved destinations listed in that record do not include the leadership branch alias or its Supabase health endpoint. At retest this environment reported an enforced restricted policy, no custom hosts, and the package-manager preset. Credential-free GETs to the documented preview backend `https://bkbmjisprwmkptywtmih.supabase.co/auth/v1/health` and `/staff-giving-pastor.html` on the branch alias and historical immutable host each returned the output below. The two PR preview URLs also returned the same output and serve different review candidates. The exact Supabase connector project lookup returned `NotFoundException: Project not found`.

```text
curl: (56) CONNECT tunnel failed, response 403
HTTP=000 CONNECT=403
curl_exit=56
```

The capabilities still required are enforced HTTPS access to the exact matching immutable preview and its preview-only backend, a verified ready deploy of the reviewed correction or its equivalent, and an authorized reports-only session for the pre-provisioned synthetic organization and ledger. Neither a current candidate deploy ID nor the synthetic organization and identity binding could be verified. [Round 12 preview scope and expected configuration](https://github.com/eaglevisiondigital/championlife/blob/6167cf9fb9abe4b8b8f8d5195d801438d3dd6adf/docs/R12-7-RODDY-HOSTED-ACCEPTANCE.md#hosted-boundary)

## Round 13 local results

The reviewed checkout used Node `v24.22.3`. Its lockfile installed 41 packages via `npm ci --ignore-scripts`. A scratch harness changed only the four ledger amounts and added assertions for the complete CSV text, absence of donor-detail links, and the synthetic ledger permission policy. The authoring fixture remained local to PGlite and JSDOM. It exited 0 and produced these results.

```text
PASS database totals/comparison [["Kids","2000"],["Main","14000"],["Outreach","1500"],["Youth","3000"]]
Current 20500 / prior 10000 / difference 10500 / change 105.00%
PASS totals-only CSV
PASS Leadership reporter (authenticated) donor detail expected and observed 42501 Donor finance permission required
PASS Leadership reporter (authenticated) refund detail expected and observed 42501 Donor finance permission required
PASS Leadership reporter (authenticated) refund mutation expected and observed 42501 Finance access denied
PASS Leadership reporter (authenticated) merchant configuration expected and observed 42501 Finance access denied
PASS Leadership reporter (authenticated) staff administration expected and observed 42501 Access denied
PASS donor-detail link count 0
PASS synthetic ledger access denial 42501
```

The CSV contained four fund rows with matching gross and net cents, reconciling to 20500, and none of `Donors`, `Household`, or `Last Gift`. The separate `npm run test:giving-reports` command exited 0 with `129 GIV-2B database/security checks passed` and `267 GIV-2B DOM/accessibility checks passed`.

## Single hosted acceptance pass

1. Obtain the approved immutable deploy ID and URL for the corrected candidate and record the current Git SHA, publish context, readiness, and preview backend project binding. Check for the corrected reporting blob or verified equivalent. Confirm the preview is isolated and its production publish time is null. From the same allowed runner, check the candidate's `/staff-giving-pastor.html` and the preview backend `/auth/v1/health`. Record HTTP status or the error verbatim. The Round 13 dry run stopped here with CONNECT 403 and an unverified candidate.
2. Use the preview team's existing synthetic organization ID and reports-only Auth fixture for the approved project. Read back the report and summary-export scope, selected period, prior-period baseline and the four canonical fund amounts from the fixture record. Retain only nonsecret references, aggregates and permission names. The fixture must be verified before exercising the dashboard.
3. Open the candidate dashboard through that session. Capture the four displayed fund amounts and $205 aggregate. Record the displayed comparison period, prior amount, delta and percentage against the fixture readback. The $100 prior baseline is established for the local fixture.
4. Download the summary CSV through the dashboard. Record its safe header and four fund rows. Check gross and net each reconcile to 20500 cents and confirm the complete file excludes `Donors`, `Household`, `Last Gift` and individual records.
5. Run the existing role-denial contract under the same reports-only identity against the synthetic organization. Record the denial code individually for donor detail, refund detail, refund mutation, merchant configuration and staff administration. Each should return `42501`. Check the dashboard and export for donor-detail surfaces and run the existing synthetic-ledger policy assertion using the same fixture scope. Retain only denial code or visible row count. Preserve any unexpected success as a finding without recording row contents.
6. Record deploy ID, source SHA, synthetic fixture references, period, sanitized render and CSV results, and each policy assertion. Give each row an independent hosted disposition.

| Hosted item | Round 13 state | Evidence needed after step 1 |
| --- | --- | --- |
| Giving by fund | NOT ESTABLISHED | Step 3 captured totals for the canonical four funds and aggregate. |
| Period comparisons | NOT ESTABLISHED | Step 3 captured current, prior, difference and percentage matching the selected synthetic period. |
| Summary CSV | NOT ESTABLISHED | Step 4 hosted export with four reconciled fund rows and no donor, household or last-gift fields. |
| Five restricted RPCs | NOT ESTABLISHED | Step 5 observed each of the five `42501` results in the reports-only preview session. |
| Donor-detail absence | NOT ESTABLISHED | Steps 4–5 verified UI, export and preview data policy together. |

**Round 13 hosted close-out.** All five items remain NOT ESTABLISHED for the $205 canonical fixture. Local checks passed across every item. The current environment denied preview access at the proxy, and the immutable candidate and preview fixture session still require verified bindings.
