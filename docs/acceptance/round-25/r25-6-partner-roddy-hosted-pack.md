# Round 25 Partner Platform and Roddy hosted acceptance

## Lead finding · Roddy summary export

Round 24 recorded `Donors`, `Household` and `Last Gift` in the exact-main leadership CSV header using synthetic inputs. A fresh run on current main asset `c27c640a9098bc2053f0066731052f1868fec5c0` returned `REPRODUCED source-main CSV header includes Donors, Household, Last Gift`. The replay used synthetic SQL totals and a response with synthetic extra fields. The published correction `5a5ce77aff2c7302c44559ff85d761579a549682` uses report asset `69ff4f049ba04140ae0e36fe2218871d8292ef80`, pins leadership to the summary and projects the approved aggregate fields. The fresh corrected-source verification below confirms the fix. The preview owner supplies the immutable corrected deployment and the finance fixture owner binds the scoped session. [Round 24 reproduction][r24-closeout] · [Published correction][roddy-fix]

## Established record and current cutoff

Round 24 issued both final statements in staged form. Partner quoted “PP08 through PP18 each remain NOT PROVEN hosted. Their local preflight passed, and the cases above are staged in order with their approved inputs, receipt and closing owner for the one-pass replay after effective access and the named bindings are verified.” Roddy quoted “The leadership dashboard, giving by fund, period comparisons, fund totals and totals-only export passed disconnected on the reviewed correction. All five scope receipts and all five separately identified denials remain NOT PROVEN hosted, staged for one pass at the exact corrected application, approved backend and scoped synthetic fixture.” [Round 24 statements][r24-pack]

R25-2 determined **BRANCH STILL EMPTY**. The managed runtime reported an enforced restricted policy with `allowed_hosts=[]`. The common application preflight returned `curl: (56) CONNECT tunnel failed, response 403`, `http_connect=403`, `http_code=000`. The first actual Partner and Roddy application requests require eligible exact application hosts and healthy approved backend bindings. Each table below gives the blocked successor and its receipt. [Round 25 master pack][r25-2]

A fresh isolated build on main `b77be3c225f3abd687abb73a84e48e574ee6f977` returned `files=511 context=branch-deploy backend=blocked`. The 511 source assets plus generated `_headers` and `robots.txt` made 513 on-disk files. The leadership and Partner routes were absent and approvals for both branch bindings were unset in current configuration. The GitHub ref `dev/partner-platform-20261129` resolves `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, the prior verified PP08–PP18 source. The attachment lists an older value for that ref. [Main build pins][pins] · [GitHub Partner branch][partner-ref]

The prior approved-project lookup recorded `NotFoundException: Project not found` / `INVALID_ARGUMENT` for the historical Partner ref. Current main still denies fallback. The isolated Supabase organization owner supplies the approved target, migration receipt and exact backend hostname. The historical Roddy deploy `6ad1c90586423e355100bf83` served `764da6988eff29ffcb56564e0ba890c431b2932f`. A ready deployment containing the reviewed correction remains due. [Prior binding readbacks][r23-6-pack] · [Historical Roddy deploy][roddy-deploy]

## Partner PP08–PP18

The published pinned-source PGlite, DOM and Chromium command returned `tests 17 / pass 17 / fail 0 / skipped 0` under Node 24.22.3, Chromium 156.0.8078.79 and HLS.js 1.6.13. The same-name tenant-tag control and both browser journeys completed. Local tests exercised synthetic Auth and Storage controls. Historical PP08 and PP15 receipts retain their recorded source qualification. [Verification command][partner-source] · [Pinned cases][partner-cases]

```text
PP11 local: same-name tags and dual links do not cross tenants
local Chromium: preview opens PDF, MP4 and HLS, loads course and registers
local Chromium: ordinary staff create, upload, edit lessons and publish for participants
PP18 local: tenant designation and explicit tag policy; financial workflows inactive
tests 17 / pass 17 / fail 0 / skipped 0
```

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

**Partner final hosted acceptance statement.** PP08 through PP18 each remain NOT PROVEN hosted. Local preflight passed. Each case is staged at master pack position 6 and executes in one pass when the allowlist is effective and the approved bindings named above resolve.

## Roddy leadership dashboard

The corrected-source command `npm run --prefix tools/backend-tests test:giving-reports` exited 0 and reported `129 GIV-2B database/security checks passed` and `292 GIV-2B DOM/accessibility checks passed`. A separate canonical replay used the actual migration chain in PGlite, a synthetic reports-only identity and both DOM query controls. The fixture owner supplies the hosted period baseline.

```text
PASS canonical scoped dashboard and export: Main=14000 Youth=3000 Kids=2000 Outreach=1500 gross=20500 net=20500 currentYTD=20500 priorYTD=0
PASS Donor detail: 42501 Donor finance permission required
PASS Refund detail: 42501 Donor finance permission required
PASS Refund mutation: 42501 Finance access denied
PASS Merchant configuration: 42501 Finance access denied
PASS Staff administration: 42501 Access denied
PASS scoped denials preserved synthetic ledger, refund and grant counts
PASS ordinary route: four canonical funds, comparison section, approved 8-column CSV, gross=20500 net=20500
PASS alternate query: four canonical funds, comparison section, approved 8-column CSV, gross=20500 net=20500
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

**Roddy final hosted closeout.** The leadership dashboard, giving by fund, period comparisons, fund totals and totals-only export passed disconnected on the reviewed correction. All five scope receipts and all five denials remain NOT PROVEN hosted. They execute in one pass at master pack position 7 when effective access, the corrected application and the approved backend and canonical fixture are available.

[r22-6]: https://github.com/eaglevisiondigital/championlife/blob/14d15e2699be581dabe5292c3b0f29e1c7c13366/docs/acceptance/round-22/r22-6-closeout-consolidation.md
[r23-2]: https://github.com/eaglevisiondigital/championlife/blob/5f699896136b19776db7f9f9b68bbad2a057404f/docs/acceptance/round-23/r23-2-hosted-acceptance.md
[r18]: https://github.com/eaglevisiondigital/championlife/blob/cf5fdcd9f811e50f9fe5af872a795578d79f5833/docs/acceptance/round-18/r18-6-closeout-consolidation.md
[pins]: https://github.com/eaglevisiondigital/championlife/blob/b77be3c225f3abd687abb73a84e48e574ee6f977/config/platform/acceptance-targets.json
[partner-source]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/README.md
[partner-cases]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json
[roddy-fix]: https://github.com/eaglevisiondigital/championlife/commit/5a5ce77aff2c7302c44559ff85d761579a549682
[roddy-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6ad1c90586423e355100bf83
[roddy-r14]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md
[r23-6-pack]: https://github.com/eaglevisiondigital/championlife/blob/ae9cb3517d75eef97b3aa425b148490b3c13febf/docs/acceptance/round-23/r23-6-partner-roddy-hosted-pack.md
[r24-2]: https://github.com/eaglevisiondigital/championlife/blob/81af9a8fc1c71edabb311608099a4f566f874f4c/docs/acceptance/round-24/r24-2-hosted-acceptance.md
[r24-closeout]: https://github.com/eaglevisiondigital/championlife/blob/060e41cfabfdd8705adf39dc532d0d856340e2c4/docs/acceptance/round-24/r24-6-closeout-consolidation.md
[r24-pack]: https://github.com/eaglevisiondigital/championlife/blob/060e41cfabfdd8705adf39dc532d0d856340e2c4/docs/acceptance/round-24/r24-6-partner-roddy-hosted-pack.md
[r25-2]: https://github.com/eaglevisiondigital/championlife/blob/6054f6fe70b2e46d4e510d5ce1089dd55deb328e/docs/acceptance/round-25/r25-2-hosted-acceptance.md
[partner-ref]: https://github.com/eaglevisiondigital/championlife/tree/dev/partner-platform-20261129
