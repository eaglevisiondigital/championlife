# R23-6 Partner and Roddy hosted replay

## Boundaries and closeout

Round 22 issued both statements in its [published R22-6 record][r22-6]. Partner PP08–PP18 and the five Roddy scope items and five authorization decisions were individually NOT PROVEN hosted. Historical PP08 and PP15 receipts retain their earlier source attribution.

Round 23's Gate 0 branch build against `b77be3c225f3abd687abb73a84e48e574ee6f977` read `files=511 context=branch-deploy backend=blocked`, `leadership_route_present=false`, `partner_route_present=false`, `partner_branch_binding=None`, `roddy_branch_binding=None`, and `historical_partner_ref_denied_by_shared_builder=true`. The Netlify search for `partner-platform` returned `[]`. The connected Supabase inventory returned 12 projects, zero for the historical Partner ref and zero named Partner or Roddy. This supports the earlier connector-specific `NotFoundException: Project not found` / `INVALID_ARGUMENT` finding. The Supabase organization owner confirms the current isolated project and migration rather than inferring deletion or reusing the historical ref. The fresh site-scoped Netlify read of the historical Roddy deploy `6ad1c90586423e355100bf83` gave `ready`, `branch-deploy`, `published_at:null`, source `764da6988eff29ffcb56564e0ba890c431b2932f`. That source and fixture are ineligible. [Build routes and pins][pins] · [Historical project diagnosis][r18] · [Historical Roddy deploy][roddy-deploy]

The first common network control in R23-2 ended at `curl: (56) CONNECT tunnel failed, response 403`, `http_connect=403`, `http_code=000` for each corrected host, on enforced `allowed_hosts=[]`. BRANCH STILL EMPTY carries David's Publish plus the separate exact application, backend and fixture bindings below. The dry run reached the **binding and network checkpoint**, before an eligible app GET or Auth health read, and had no hosted data or session. Execute the following steps in the lane-wide pack's order once those owners supply the named inputs and effective policy readback admits the destinations. Record UTC, exact deploy ID/source, scoped fixture labels and the status or sanitized evidence listed. [R23-2 master pack][r23-2]

## Partner PP08–PP18

Fresh disconnected checks on exact Git source `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` using Node 24, Chromium 156 and pinned HLS.js 1.6.13 completed `tests 17 / pass 17 / fail 0 / skipped 0`. Output included `PP11 local: same-name tags and dual links do not cross tenants` and both local Chromium journeys. Tests used synthetic SQL with substituted local session and storage for the browser. [Source and replay command][partner-source] · [Pinned case definitions][partner-cases]

1. **Bind and preflight.** Partner preview owner supplies the ready, immutable isolated deployment ID, origin and a match to the exact Git source above. Supabase organization owner supplies the approved isolated project ref, that project's recorded application of migration `20261129160458` and current prerequisite installation receipts for the source's `install.sql`, `storage.sql` and `authoring.sql`. Once effective access admits the exact app and backend host, issue GET for `/tools/partner-platform-preview/?tenant=<fixture-slug>` and the backend's `/auth/v1/health`; record the exact app and Auth statuses. The fixture owner supplies the two approved test-tenant slugs and organization IDs, the approved `partner_platform` area ID for each organization, both approved designation labels and the two original titles, distinct same-name tenant tag identifiers, and trusted test controls. Use authorized existing accounts for tagged A, tagged B, verified untagged A and B, cross-linked users with only one tenant tag, and tenant A staff with management and no participant tag. Bind the private bucket `partner-platform-preview-private`, known fixture PDF, MP4 and HLS digests, course ID, and disposable event ID. Record baseline Auth, event-relationship and workflow counts and the authorized reversals. Keep all session inputs in the approved private route.
2. **Run the PP cases in table order.** Use standard preview routes and entitled capabilities. Use the supported one-area-per-tenant model. In the first approved pass the fixture owner configures A as Members and B as Partners. In the second, the owner swaps the labels through the supported designation control, so A is Partners and B is Members. In each pass record tagged A-to-A and B-to-B successes and reciprocal A-to-B and B-to-A denials with same-name foreign tags. Restore original titles at step 3. Preserve the independent management control. A genuine successful session plus an access-denied request for the same known test area or object establishes a denial. Use source-pinned page and permitted participant, staff and fixture-operator actions. [Source endpoint map][partner-source]
3. **Restore and close.** Restore any changed fixture assignments, link states, designations and publication states through the fixture owner's permitted workflow. Re-read both tenant controls, compare recorded counts, and store only sanitized results.

| Case | Current hosted verdict | Expected hosted receipt and closing owner |
| --- | --- | --- |
| PP08 private storage | NOT PROVEN | Preview operator records absent anonymous listing, denial using known private fixture objects, and authorized PDF and MP4 byte-digest matches. |
| PP09 designated areas | NOT PROVEN | Acceptance engineer records tagged A and tagged B entering their own members and partners areas and receiving their own published fixture rows. |
| PP10 required tags | NOT PROVEN | Acceptance engineer records verified untagged A and B denied in both area designations, and the respective same-tenant tagged positive controls. |
| PP11 reciprocal isolation | NOT PROVEN | Acceptance engineer records own-tenant allow and reciprocal foreign deny for both area designations using distinct same-name tags. |
| PP12 staff versus participants | NOT PROVEN | Acceptance engineer records scoped staff management draft access, untagged staff participant denial and the tagged participant positive. |
| PP13 private content | NOT PROVEN | Preview operator records fixture PDF/MP4/HLS authorized digests, and direct, untagged and foreign controls showing denial without protected content. |
| PP14 tag removal | NOT PROVEN | Fixture owner removes approved test tag, acceptance engineer records same-session success before and next protected request denied after, and fixture owner restores tag with a positive control. The pinned application issues no bearer URLs; verify that behavior. If a scoped service control issues a URL, measure its actual lifetime and record only status and interval, never the URL. |
| PP15 verified link revocation | NOT PROVEN | Fixture owner revokes only the approved test link; acceptance engineer records same-session authentication with authorization denied and synthetic alternate-link protection. Restore and reverify positive scope. |
| PP16 publishing | NOT PROVEN | Fixture owner and acceptance engineer record local staff draft and publication controls, other-tenant denial, scoped course and media, then restore and read back. |
| PP17 event registration | NOT PROVEN | Preview operator and acceptance engineer record two synthetic successive attempts, one stable event relationship, and unchanged synthetic Auth count. |
| PP18 designation and workflows | NOT PROVEN | Preview operator and acceptance engineer record tenant-chosen designations, applicable tag rules, financial workflows disabled, and unchanged workflow counts. |

**Partner final hosted acceptance statement.** PP08–PP18 are staged with owners and exact expected receipts. Each remains NOT PROVEN hosted on the pinned release until the eligible deployment, approved sessions and authenticated hosted receipts stand.

## Roddy leadership dashboard

Exact corrected source is `5a5ce77aff2c7302c44559ff85d761579a549682`, report asset blob `69ff4f049ba04140ae0e36fe2218871d8292ef80`. Main still resolves the older report asset `c27c640a9098bc2053f0066731052f1868fec5c0`. The fresh synthetic main comparison exited 1 on `summary CSV header mismatch` and showed the out-of-scope headers `Donors`, `Household` and `Last Gift`. Evidence contains no donor row data. The reviewed branch fixes the extra-field export and report selection defect using explicit aggregate fields and a summary report selector. **Diagnosed-and-fixed on the reviewed branch.** Fresh reviewed-source `npm run --prefix tools/backend-tests test:giving-reports` exited 0 with `129 GIV-2B database/security checks passed` and `292 GIV-2B DOM/accessibility checks passed`. Disconnected canonical JSDOM replay on both query variants passed. The only in-scope fixture ledger is $205 total, Main $140, Youth $30, Kids $20 and Outreach $15. The local comparison used a zero baseline. Fixture owner supplies the approved hosted comparison period and baseline. [Reviewed correction][roddy-fix] · [R22 canonical record][r22-6]

```text
PASS ordinary route: scoped render, four funds, five comparisons, 8-column summary CSV gross=20500 net=20500
PASS alternate route: scoped render, four funds, five comparisons, 8-column summary CSV gross=20500 net=20500
PASS PGlite canonical $205 by fund and zero-prior comparison
PASS donor detail 42501 Donor finance permission required
PASS refund detail 42501 Donor finance permission required
PASS refund mutation 42501 Finance access denied
PASS merchant configuration 42501 Finance access denied
PASS staff administration 42501 Access denied
PASS ledger/refund/permission counts preserved
```

1. **Bind and preflight.** Platform preview owner supplies a ready immutable isolated deployment ID and origin on Champion Life site `2b2af9ba-7001-4e96-9aef-44f012cc4397` or an approved separate isolated site, binds the exact corrected source and asset above, confirms that the artifact includes `/staff-giving-pastor.html` and designates the approved isolated backend ref. Record preview context, ready state, no publication, source and report asset, with exact allowed app and backend hosts enforced. GET `/staff-giving-pastor.html` and `/auth/v1/health` with response bodies discarded. This was the dry-run stop. Fixture owner then attaches the approved reports-only synthetic Auth session, disposable organization ID, canonical four-fund ledger, selected period and matching prior period. Do not use a production or actual donor fixture.
2. **Render and reconcile.** In the scoped session, record the Leadership Finance render, four labeled fund totals and the aggregate 20,500 cents. Compare the selected current and prior period bounds, values, difference and percent to the fixture owner's baseline.
3. **Export.** Under the same scope, verify ordinary and alternate report query paths emit exactly these columns: Report, Currency, Period From, Period To (excluded), Timezone, Fund, Gross (Minor Units), Net (Minor Units). Record four fund tuples and the two independently reconciled sums of 20,500 cents. Keep evidence totals-only.
4. **Verify role limits.** Using the approved five denial cases and the synthetic reports-only session, capture only each denial code and reason. Reuse disposable no-change fixture targets where applicable and verify unchanged permitted fixture state. Stop on unexpected success without collecting row contents. [Prior role check and exact local denial receipts][roddy-r14]

| Scope or denial | Current hosted verdict | Expected hosted receipt and closing owner |
| --- | --- | --- |
| Leadership dashboard | NOT PROVEN | Platform preview owner binds correction and acceptance engineer records scoped render. |
| Giving by fund | NOT PROVEN | Fixture owner binds ledger and acceptance engineer records all four named fund amounts. |
| Period comparisons | NOT PROVEN | Fixture owner binds the matching period baseline and acceptance engineer records ranges, current, prior, difference and percent. |
| Fund totals | NOT PROVEN | Acceptance engineer reconciles Main 14,000, Youth 3,000, Kids 2,000 and Outreach 1,500 cents to 20,500 cents. |
| Summary export | NOT PROVEN | Acceptance engineer records both query controls and the eight approved fields, with both aggregate columns totaling 20,500 cents. |
| Donor detail | NOT PROVEN | Acceptance engineer records `42501 Donor finance permission required` and no donor detail rendering. |
| Refund detail | NOT PROVEN | Acceptance engineer records `42501 Donor finance permission required`. |
| Refund mutation | NOT PROVEN | Acceptance engineer records `42501 Finance access denied` with no fixture change. |
| Merchant configuration | NOT PROVEN | Acceptance engineer records `42501 Finance access denied`. |
| Staff administration | NOT PROVEN | Acceptance engineer records `42501 Access denied` with no fixture change. |

**Roddy final hosted closeout.** The dashboard, giving by fund, period comparisons, fund totals and summary export are locally verified on the corrected source and staged for the source-bound hosted run. All five scoped denial receipts remain NOT PROVEN hosted. The historical eligible-source correction has fresh local verification. An eligible corrected deployment and approved fixtures remain individually owned.

[r22-6]: https://github.com/eaglevisiondigital/championlife/blob/14d15e2699be581dabe5292c3b0f29e1c7c13366/docs/acceptance/round-22/r22-6-closeout-consolidation.md
[r23-2]: https://github.com/eaglevisiondigital/championlife/blob/5f699896136b19776db7f9f9b68bbad2a057404f/docs/acceptance/round-23/r23-2-hosted-acceptance.md
[r18]: https://github.com/eaglevisiondigital/championlife/blob/cf5fdcd9f811e50f9fe5af872a795578d79f5833/docs/acceptance/round-18/r18-6-closeout-consolidation.md
[pins]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/config/platform/acceptance-targets.json
[partner-source]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/README.md
[partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[roddy-fix]: https://github.com/eaglevisiondigital/championlife/commit/5a5ce77aff2c7302c44559ff85d761579a549682
[roddy-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83
[roddy-r14]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md
