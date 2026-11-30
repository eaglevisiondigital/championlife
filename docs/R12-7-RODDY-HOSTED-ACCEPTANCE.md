# R12-7 Roddy leadership dashboard acceptance

## Round 11 and Round 10 evidence

The full transcripts for `6b0cd995` and `6b0c9a91` were inaccessible. `codex cloud status` returned `403 Forbidden; content-type=text/plain; body=Domain forbidden` for each task. Authenticated access to the prior task transcripts or an export would clear this record gap.

GitHub read-back resolved `r11-6-roddy-acceptance`, `codex/gp-round10-r10-6`, and `codex/r2-4-roddy-fund-totals` to the same `f3bf1d4d00c864c7fb658deda60ed7d86af3287c`. The commit dates to Round 2 and carries the totals-only CSV correction. Its harness identifies itself as “Synthetic local database and DOM only” and uses `Main=10000`, `Youth=5000`, `Kids=3500`, `Outreach=2000` cents ($100 / $50 / $35 / $20). That allocation differs from the required $140 / $30 / $20 / $15. The branch shows no Round 11-specific additions, five-item hosted proof, or final close-out statement. Whether R11-6 reran anything remains unverified. GitHub reports zero checks and zero combined-status entries on this exact commit. [Round 11 branch](https://github.com/eaglevisiondigital/championlife/tree/r11-6-roddy-acceptance) · [Round 10 branch](https://github.com/eaglevisiondigital/championlife/tree/codex/gp-round10-r10-6) · [Existing harness](https://github.com/eaglevisiondigital/championlife/blob/f3bf1d4d00c864c7fb658deda60ed7d86af3287c/tools/backend-tests/giving-leadership-acceptance.mjs)

The bundle attributes a $205 hosted dashboard check to Round 3. No per-fund amounts, immutable URL, or item-by-item acceptance record for that run were available here. Historical repository documentation identifies the separate October Roddy preview and backend `bkbmjisprwmkptywtmih`. Netlify confirms historical deploy `6ad1c90586423e355100bf83` was `ready`, had `context=branch-deploy`, `published_at=null`, and served commit `764da6988eff29ffcb56564e0ba890c431b2932f`. Its recorded ledger has 144 synthetic rows and its permissions include a broader demonstration profile. Its line does not contain the R2 totals-only correction `f3bf1d4`. Neither historical record establishes one of this round's five canonical hosted items. [Historical readiness record](https://github.com/eaglevisiondigital/championlife/blob/8b5ab1cd23bd8159dfa548c36bdf75d2d5aeb843/docs/PASTOR-RODDY-DEMO-READINESS.md) · [Historical deploy](https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83)

## Hosted boundary

Round 11's prompt in the bundle reads, verbatim:

> Allow this running task to verify the two exact Netlify deploy previews referenced by PRs #179 and #180 and the public SowGo Minden routes. All three destinations currently return proxy CONNECT 403. Existing package-manager grants stay in place. Public internet access. Restricted to 6b0c8eaae33973bf3155440--championlifechurch.netlify.app, 6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app, sowgo.org, package manager domains.

The bundle records DT's in-task approval at 20:21 CST on November 29, 2026. Its finish-record quotation says “Cloud Environment access request did NOT change enforced network policy; hosted checkout NOT established (proxy CONNECT 403).” At 21:28–21:29 CST on November 29, the current environment reported `observations_current=true`, `network_policy.state=enforced`, `allowed_hosts=[]`, and only the package-manager preset. The prior grant does not identify the Roddy branch host or the preview Supabase host.

Read-only, credential-free HTTPS GETs to these four paths all exited 56 before reaching any origin:

- `https://bkbmjisprwmkptywtmih.supabase.co/auth/v1/health`
- `https://codex-pastor-roddy-demo--championlifechurch.netlify.app/staff-giving-pastor.html`
- `https://6b0c8eaae33973bf3155440--championlifechurch.netlify.app/staff-giving-pastor.html`
- `https://6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app/staff-giving-pastor.html`

```text
curl: (56) CONNECT tunnel failed, response 403
HTTP=000 CONNECT=403
curl_exit=56
```

The last two endpoints were checked as previously approved aliases, without assuming they carry the Roddy candidate. The Supabase connector's exact project lookup returned `NotFoundException: Project not found`; that is a connected-project access result, and project health remains unverified. Netlify metadata established the historical deploy only. The canonical fixture ID, current immutable candidate ID, and authenticated reports-only session were inaccessible in the attached records and this environment.

The immutable historical alias `https://6ad1c90586423e355100bf83--championlifechurch.netlify.app/staff-giving-pastor.html` independently returned the same `curl_exit=56`, `HTTP=000`, and `CONNECT=403`. The corresponding ready branch deploy is pinned to `764da6988eff29ffcb56564e0ba890c431b2932f` with `published_at=null`. GitHub's PR #180 pinned head `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb` has Giving Reports blob `c27c640a9098bc2053f0066731052f1868fec5c0`, which lacks the leadership summary lock and the explicit totals-only CSV columns reviewed in `f3bf1d4`. The checkout preview therefore cannot satisfy this dashboard handoff. [GitHub PR #180](https://github.com/eaglevisiondigital/championlife/pull/180) · [Totals-only correction](https://github.com/eaglevisiondigital/championlife/commit/f3bf1d4d00c864c7fb658deda60ed7d86af3287c)

The clearing capabilities are enforced HTTPS egress to the exact verified Netlify candidate and `bkbmjisprwmkptywtmih.supabase.co`, a ready isolated target with the reviewed totals-only behavior, and secure preview-only access to the already provisioned restricted fixture and canonical ledger. The historical Roddy branch hostname needs its own verified authorization and cannot stand in for a matching candidate. No production route or credentials were used.

## Local canonical verification

At `f3bf1d4d00c864c7fb658deda60ed7d86af3287c`, `npm ci --ignore-scripts` installed the pinned backend test packages. A scratch copy of `tools/backend-tests/giving-leadership-acceptance.mjs` changed only the four November fixture amounts from 10000/5000/3500/2000 to 14000/3000/2000/1500 cents in Main/Youth/Kids/Outreach order. Its October comparison baseline remained $100. `node tools/backend-tests/r12-roddy-canonical.tmp.mjs` exited 0. The fixture ran against local PGlite and JSDOM.

```text
PASS database totals/comparison [["Kids","2000"],["Main","14000"],["Outreach","1500"],["Youth","3000"]]
Month-to-Month USD 205.00 Previous USD 100.00 Difference USD 105.00 · 105.00%
CSV "Report","Currency","Period From","Period To (excluded)","Timezone","Fund","Gross (Minor Units)","Net (Minor Units)"
PASS totals-only CSV
PASS Leadership reporter (authenticated) donor detail expected and observed 42501 Donor finance permission required
PASS Leadership reporter (authenticated) refund detail expected and observed 42501 Donor finance permission required
PASS Leadership reporter (authenticated) refund mutation expected and observed 42501 Finance access denied
PASS Leadership reporter (authenticated) merchant configuration expected and observed 42501 Finance access denied
PASS Leadership reporter (authenticated) staff administration expected and observed 42501 Access denied
```

The local four CSV rows reconciled to 20500 cents with no donor, household, or last-gift field. The rendered local dashboard lacked donor-detail links. Its fund-level report data included aggregate `Donors` and `Last Gift` labels; those labels do not identify a donor and were excluded from the exported CSV. The scratch copy was removed after the run. This evidence applies locally to the reviewed code.

An independent local rerun installed the pinned 41 test packages with a workspace-scoped npm cache, asserted the complete CSV excluded all three labels, and queried the synthetic organization's `public.giving_ledger` as the same authenticated reporter. The run exited 0 and printed `PASS Leadership reporter (authenticated) direct giving ledger query expected and observed 42501 permission denied for table giving_ledger`. The four CSV rows were Kids `2000/2000`, Main `14000/14000`, Outreach `1500/1500`, and Youth `3000/3000` gross/net cents.

## Single hosted verification pass

1. Obtain the immutable Netlify deploy ID and URL of the approved preview implementing the reviewed correction at `f3bf1d4d00c864c7fb658deda60ed7d86af3287c`, or a verified descendant with equivalent behavior. The reviewed `assets/js/giving-reports.js` blob is `69ff4f049ba04140ae0e36fe2218871d8292ef80`. Confirm `ready`, preview/branch context, and `published_at=null`. Confirm the browser is bound only to project `bkbmjisprwmkptywtmih`. From an allowed runner GET the candidate `/staff-giving-pastor.html` and preview `/auth/v1/health`; save status/error and deploy metadata. The R12 dry run stopped at these network and evidence prerequisites. Use neither production nor historical deploy `6ad1c90586423e355100bf83` as a substitute.
2. Resolve the pre-provisioned synthetic canonical organization ID and the Roddy-scoped Auth fixture ID in `bkbmjisprwmkptywtmih` through the authorized preview session. Verify the session grants exactly the summary permissions `finance.reports.read` and `finance.reports.export` for this organization, without donor-detail, refund, merchant or staff-administration authority. Verify the selected period and comparison baseline from the fixture record. Verify the selected four entries total `Main=14000`, `Youth=3000`, `Kids=2000`, `Outreach=1500` cents. Save only the nonsecret fixture ID, grant names, period and aggregate totals. Stop if fixture, ledger, or scope differs.
3. As the preview fixture, open `/staff-giving-pastor.html` for the verified organization. Capture the rendered Giving by Fund labels and $140 / $30 / $20 / $15 amounts, $205 aggregate, the comparison period and values, and how those values reconcile to the preview baseline. Use the $100 comparison baseline only if that is the recorded hosted fixture baseline.
4. Use the hosted **Export summary CSV** control. Record filename, safe header and four fund rows; reconcile the gross and net fund totals to 20500 cents. Check the complete CSV for `Donors`, `Household`, `Last Gift`, donor labels and identities. Preserve only sanitized CSV evidence.
5. From the same scoped preview session, run the existing five role-denial contract cases named in the harness against the synthetic fixture only. Record the observed code for donor detail, refund detail, refund mutation, merchant configuration and staff administration. The expected code for each is `42501`. Review the hosted navigation and downloaded CSV. With the same preview session's ordinary data client, request only `id` from `giving_ledger`, filter `organization_id` to the verified synthetic fixture UUID, and limit the request to one row. Record its error code or visible row count without capturing a row. Expect `42501` or a policy-filtered empty result. Stop if a restricted action succeeds or the ledger returns a visible row. Use the reports-only identity for all assertions.
6. Save the deploy ID and checked head, fixture ID, period, sanitized renders and CSV, and the five named denial codes. Issue separate PASS/FAIL evidence for each table row. The selected-period four-fund read, comparisons, CSV, role denials and donor-detail absence each require their own evidence.

| Hosted item | Round 12 state | Evidence still needed |
| --- | --- | --- |
| Giving by fund | NOT ESTABLISHED | Step 3 rendered $140 / $30 / $20 / $15 and total $205 on the verified preview fixture. |
| Period comparisons | NOT ESTABLISHED | Step 3 hosted period, current/prior values and difference against the verified fixture. |
| Summary CSV | NOT ESTABLISHED | Step 4 hosted download with exactly four fund rows and clean header and contents. |
| Five restricted RPC checks | NOT ESTABLISHED | Step 5 per-operation `42501` from the preview reports-only identity. |
| Donor-detail absence | NOT ESTABLISHED | Steps 4–5 hosted UI, CSV and donor-report denial under the same session. |

**Final hosted verification record.** The canonical fixture is Main $140, Youth $30, Kids $20, Outreach $15, total $205. Hosted giving by fund, period comparisons, summary CSV, all five restricted RPC denials and donor-detail absence remain NOT ESTABLISHED. The outbound proxy denied access before authenticated execution, and the hosted candidate and canonical fixture bindings remain unverified. The local canonical run passed; the committed single-pass procedure identifies what remains at the hosted boundary.
