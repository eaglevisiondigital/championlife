# Global Propel ecosystem audit

**January 1, 2027 | Internal report for DT and David Fowler**

**DT accepted the audit. The platform remains NOT COMPLETE.** The 13 register items comprise one done with evidence, seven in progress, three not done and two unproven. DT recorded three passing rollback proofs for Jim Hockaday Ministries, communication safeguards and the tag workflow (12 of 12 cases). The 17 split-test counts were all zero on GP acceptance. No transaction there could be traced.

**Keep GiveHub live. Keep the Kids release on hold.** The December 31 completion target was missed. The independent [giving scope crosswalk](#giving-scope-crosswalk) supports **1 PASS, 0 FAIL, 12 BLOCKED**. DT grades the original run separately. Three signed handoffs are outstanding. The current guest result on record is **5 PASS, 1 FAIL**. The January 1 staff walkthrough separately failed because the contact was display-only. There is new evidence for inbox delivery, staff tasks, the guest site address and the acceptance communication layer. None of it authorizes production.

**Jim Hockaday Ministries now exists on GP acceptance.** Its tenant ID is `ba2126b8-7829-45ee-b05a-12ae3752b712`. The Partner tag, published resource, revocation, contact create and edit, duplicate prevention, communication history and inactive giving configuration passed database tests. All four workspace pages passed an offline browser walk using the plain name **Jim Hockaday Ministries**. DT confirmed that no approved logo exists. The visual decision can wait. Hosted member and staff sign-ins remain unproven.

**21 separate [implementation drafts](#pr-register-and-collisions)** are open directly against `main`, 18 for Champion Life and 3 for SowGo. **20 drafts have failed GitHub checks.** The three causes found in the logs and the successful combined local checks are listed [with the job links](#github-checks-on-the-submitted-heads). DT has held Soul Fuel until Quick Give #268 reaches `main`. No audit PR was merged. This audit made no production deployment, production database query, payment or adjustment. It sent no messages or invitations. Three acceptance installations are recorded below. The new communication and ministry verification fixtures were discarded. The locked setup identity needed for the ministry's audit trail remains, without a password, staff grant or sign-in.

## Where to look

| Area | Current decision |
|---|---|
| [1. Giving](#1-giving) | The held partner pages passed. The original sheet and File 01 custody review are separate. The catalog return, supervised test evidence and Finance sign-off remain open for release. |
| [2. Guest flow](#2-guest-flow) | The six guest files and #278 are present in acceptance. Do not combine the competing task triggers as written. |
| [3. People and households](#3-people-and-households) | All five named sign-ins remain unproven. Keep one login and one person. |
| [4. Kids Check-In](#4-kids-check-in) | 20 screens passed on TEST fixtures. Files 20 to 27 require David’s authorization. File 28 belongs to David alone. |
| [5. Events](#5-events-and-registrations) and [6. SowGo](#6-sowgo) | Keep Minden open. Correct January hours, St Thomas entry and consent. The Sunday duplicate still needs the original view. |
| [7. Partner Platform](#7-partner-platform) | Hold #242 for an actual member. Test the three independent Grip corrections with #273. |
| [8. Public site](#8-champion-life-public-site-and-app) | 110 shipped HTML files tested locally twice, 56 excluded files classified. Bookstore requires David’s prices. |
| [9. Email](#9-transactional-email) and [10. Foundation](#10-multi-tenant-foundation) | Three current inbox message types confirmed. Verify remaining templates, staff links and second-church operations. |
| [11. Contact communication](#11-contact-communication) and [12. Jim Hockaday Ministries](#12-jim-hockaday-ministries) | GP acceptance database installed and tested. Plain ministry name verified. No active provider or payment route. No contact with Jim. |
| [Decisions](#decisions-for-david) and [completion sequence](#completion-sequence) | DT grades each lane. David controls production decisions. |

## Scope and evidence

Global Propel and Kingdom Propel share one platform. Champion Life is the operating reference church at `championlifefwb.com`. SowGo is its outreach ministry. Partner Platform is the tag-controlled members area. LOCKLIEL uses the same foundation. Jim Hockaday Ministries is an acceptance ministry. Native apps come last. Contractor Suite is outside scope.

The supplied January 1 commission is the baseline record. DT's later rulings govern project access, direct PR bases and the new work. **Done with evidence** applies only to the stated result and environment. **In progress** indicates a partial implementation or partial proof. **Not done** identifies a failed requirement or missing work. **Unproven** means the named evidence is missing. PASS, FAIL and BLOCKED retain their original test meaning. A blocked test cannot be counted as a failure or a pass.

**Reading a row.** Unless the row says otherwise, a source or local result leaves acceptance database, hosted use and production behavior individually unproven. An acceptance database result leaves browser and production outcomes unproven. A deployment identifies published code only. Inbox credit requires an actual message in the destination mailbox. Simulations never receive delivery credit. A settings record never proves a sign-in. A prior PR description is credited as a dated record and a rerun is identified separately.

| Source | Evidence used | Limit |
|---|---|---|
| [Champion Life](https://github.com/eaglevisiondigital/championlife/tree/b65b5a4255bf5418251a9471167ecf8d169ac4cd) | The supplied worktree was at `db09470`, through #264. Fetched `main` and the PR heads. Used a separate clean worktree at `b65b5a4`, December 29, for the release baseline. | The report alone goes on `codex/gp-audit-deliverables` for custody. That draft is excluded from the 21 implementation drafts and their check totals. References to main below use the fetched revision. Drafts are graded separately. |
| Champion Life production pointer | Netlify current deploy `6b3434b314a6849672355758` was ready at `b65b5a4`, published December 29 at 22:31:30 UTC. | Confirms #273 on the primary domain. It cannot prove sign-in, playback or a submitted worksheet. |
| [SowGo](https://github.com/eaglevisiondigital/sowgo/tree/3a3d9e716f24c2c22a6ac07195a4c65be5f40f80) | Netlify project `sowgosite` matched main `3a3d9e7` at sowgo.org, published December 19 at 16:40:36 UTC. | Production pointer only. Schedule and redirect tests ran on isolated copies. |
| DT and inbox records | The commission, direct rulings, January 1 operational readbacks at 01:49 and 13:49 Central and received mail in section 9. | The dedicated GP Giving engineer holds the original 13-row sheet and File 01 custody record. DT grades both separately. Neither is required to finish this audit. |

### Confirmed project register

DT confirmed these project names and exact refs for reads. The later communication and ministry orders also authorized an acceptance build. Only the three listed changes were installed, all on GP acceptance.

| Project name confirmed by DT | Project ref | Directory evidence and allowed use |
|---|---|---|
| GP acceptance | `rypmibgtfdynbxcrdtvc` | Supabase lists `champion-life-nmi-giving-acceptance` with that exact ref. Read evidence and install only the commissioned acceptance additions. No guest, household, Kids or existing giving migration was applied. |
| GP Kids TEST | `eoaewbocjejdiljemoht` | DT supplied this name and ref. The connected Supabase project list did not display that ref. The #270 Kids Preview TEST documentation and successful read at this exact ref confirm the match. See section 4. |

Champion Life production is excluded from all SQL. No other project, including any project with a similar name, is a substitute.

### Acceptance changes and verification

| GP acceptance version | Change | Independent readback |
|---|---|---|
| `20270101203243` | #292, contact log and simulation functions | Confirmed migration entry and successful transactional tests on a church and Jim Hockaday Ministries. |
| `20270101203635` | #294, Jim Hockaday Ministries | Confirmed one ministry configuration, scoped Partner tag, inactive destination and locked audit identity. |
| `20270101212415` | #299, tag workflow simulation | Confirmed migration entry, 12 synthetic tasks and three logged simulations. The verification rolled back. |

Final acceptance checks found zero enabled communication rules, zero stored simulations, zero consent fixtures, zero leftover communication actors from the test and zero ministry contacts. No existing user's login was used. No Kids TEST changes. No other hosted database supplied evidence. Two project read requests outside this final list were denied before the ref ruling took effect. Neither produced evidence. Outstanding requests were stopped when DT confirmed the allowed refs. No further project was substituted.

## 1. Giving

**Hold the switch.** The January 1 commission records **1 PASS, 0 FAIL, 12 BLOCKED**, **0 of 3 signed handoffs** and **$0 moved on that run**. The December 31 target for Champion Life and SowGo was missed. GiveHub continues to handle public gifts and existing recurring schedules.

### What the evidence establishes

- [Draft #237 at b851a71](https://github.com/eaglevisiondigital/championlife/pull/237) is the candidate. The December 17 summary refers to an older sandbox. The [December 27 decision brief](https://github.com/eaglevisiondigital/championlife/blob/b851a717b1539a0c10c2a417f2396c0eaf683a79/docs/gp-nmi-readiness/1370202-DECISION-BRIEF.md) identifies **partner pages** as the sole hosted pass. The [December 29 preview checks](https://github.com/eaglevisiondigital/championlife/actions/runs/52561613363/job/162630019229) recorded four partner routes, eight screenshots, four routing views and eight held donor views on desktop and mobile. The staff report scripts matched. No authenticated dashboard session was tested. The routing display reported a simulation, a Test Mode recheck, no tokenization and no submission. The local four-line and eight-line database cases passed separately.
- The commission records merchant 1370202 in Test Mode. Fresh, independent confirmation for a specific supervised interval remains outstanding. The [installation history](https://github.com/eaglevisiondigital/championlife/blob/b851a717b1539a0c10c2a417f2396c0eaf683a79/docs/gp-nmi-readiness/HOSTED-PREP.md) records eight empty reports. The older sandbox named in the PR description, nine-choice demo and legacy scripts cannot qualify this merchant. No alternate account was used.
- [Three handoff checks](https://github.com/eaglevisiondigital/championlife/blob/b851a717b1539a0c10c2a417f2396c0eaf683a79/tools/gp-nmi-readiness/four-processor/checkout/private/HANDOFF-DIAGNOSTICS.md) cover issuer, checkout runner and stop operator. **Unproven** for each role. The versions described there use the same negative result for different problems. The source adds diagnostics but provides no current signed packets. A missing signature, an expired packet and a configuration error remain distinct possibilities. No individual cause can be assigned from that result.
- **Release holds.** Finance and Giving engineering still need the dated catalog return, including the accounting code that David must supply for the trip. File 01 stays on hold with the dedicated GP Giving engineer for DT’s separate review. This audit makes no finding on its contents or clearance.

### Current acceptance readback

The 13:49 Central update on January 1 cites a 12:52:27 Central result of **1/13 hosted, catalog 0/24 and receipts 0/11**. The 01:49 update records **0/3 signed handoffs**. These are reported counts from distinct checklists. The 11 receipts cannot be used as a count of email templates. The following checks are independent of those figures.

GP acceptance records the December 25 closed split migrations, December 27 gate and December 30 nonpayment qualification in its migration ledger. The December 28 flag installation has a later same-day hold restoration entry. Those entries establish installation history only.

**January 1, 22:03:44 UTC, GP acceptance.** I joined funds to their organizations and counted form routes by both organization and fund. The eight active, public `split-test-` funds in `gp-giving-item2-acceptance` each have a nonblank accounting code. The numbers below are the fund identifiers from the held catalog and the suffixes of the test keys. For accounting codes I checked only whether a value was present.

| Held form | Coded test funds matching the held catalog | What the comparison shows |
|---|---|---|
| Online | General Offering 1211, Tithe 1212, Guest Minister 1217 | General Offering is first. The only other General Offering row found was private in the older sandbox. |
| SowGo | SowGo Outreach Monthly Partner 21132, SowGo Outreach One Time 21131, St Thomas Missions Payments 4144 | The separate generic SowGo Outreach row lacks an accounting code. None of the three choices is the Greece and Lebanon Trip. |
| Kids | Champion Kids 1214 | Separate designation. Settlement is unproven. |
| Youth | Champion Youth 1215 | Separate designation. Settlement is unproven. |

**Trip gap.** The only match for **Support for Greece/Lebanon Trip** (`greece-lebanon-trip`) was on `gp-giving-test-1376550`. It was active, nonpublic and lacked an accounting code. No matching trip row appeared for the split fixture, Champion Life or SowGo. Each matched fund had zero linked rows in `public.giving_form_routes`. The preview builds its selector from a held catalog. A visible option alone cannot establish a working payment route.

| GP acceptance activity checked on January 1 | Result | Limit |
|---|---|---|
| 22:03:44 UTC, nine `public.giving_` tables by organization | For each of `champion-life`, `sowgo`, `gp-giving-item2-acceptance` and `jim-hockaday-ministries`, zero sessions, session lines, transaction legs, ledger entries, receipts, refunds, reconciliations, recurring instructions and recurring runs. | The older `gp-giving-test-1376550` tenant had one session, one line and one leg with all other counts zero. These rows establish neither a charge nor the outcome of the earlier US$5 review. |
| 22:03:44 UTC, private tables | Zero each in `gp_giving_` checkouts, legs, submissions, vaults and receipt outbox, and `gp_test_` line terms, monthly runs, receipt events, vault permissions and early sale. | Counts apply to the listed tables only. |
| 23:07:22 UTC, `gp_split_test` | Each of 17 relations returned zero rows. These covered authorizations, consents, revocations, orders, lines, starts, dispatches, responses, transactions, captures, postings, ledger, completed, webhook actions, deliveries, evidence and matches. | There was no result in these tables to trace from consent to a posted gift or adjustment. An empty ledger cannot prove the decline, void or refund cases. |

These reads used fund metadata and aggregate counts. They do not establish the current merchant configuration, custody of a payment, settlement outside this project or the December 9 bank outcome. No provider settings or credentials were retrieved.

### Giving scope crosswalk

**This audit supports 1 PASS, 0 FAIL and 12 BLOCKED.** G01 to G13 are this report’s questions, grouped by the commissioned functions. The December 29 [hosted job](https://github.com/eaglevisiondigital/championlife/actions/runs/52561613363/job/162630019229) supports G01 on #237. The remaining scenarios lack the prerequisites or independent outcomes listed below. The absent trip and missing writers are confirmed implementation gaps. No hosted payment failure is inferred from a test that could not run.

**Separate DT review.** [RELEASE-HOLD.md](https://github.com/eaglevisiondigital/championlife/blob/b851a717b1539a0c10c2a417f2396c0eaf683a79/docs/gp-nmi-readiness/RELEASE-HOLD.md) calls for 13 hosted checks without naming them. The dedicated GP Giving engineer holds the original sheet and File 01 custody record. DT grades them separately. Matching totals do not establish a match of row titles, order, operators or receipts. Neither record was used to assign these grades. If they become available, add a dated comparison here with the source versions, original row references, corresponding G numbers, custody decision and any differences. The next owners below are recommendations where no assignment is documented.

Unless marked otherwise, paths start at [the giving candidate](https://github.com/eaglevisiondigital/championlife/tree/b851a717b1539a0c10c2a417f2396c0eaf683a79/tools/gp-nmi-readiness). Database evidence refers to acceptance unless marked local. The hosted column concerns the dedicated preview only. The status describes implementation progress. The PASS or BLOCKED grade describes the acceptance question. **Production** stays on GiveHub for every row. No native giving operation has production proof here.

| ID and acceptance question | Status | Source or database evidence | Hosted evidence and blocker | Next owner and evidence needed |
|---|---|---|---|---|
| G01. Can partners choose monthly or once? | **Done with evidence · PASS** | `partner-pages.mjs` generates four entry pages and eight links. No database write required. | Job 162630019229 verified `/give`, `/outreach-giving`, `/outreach-give/`, `/outreach-partner`, monthly first, no tiers or suggested amounts, tax wording and DBA. | DT retains the #237 page result only. It excludes #268 Quick Give, payments and membership. |
| G02. Can an authorized operator start and stop the test? | **Not done · BLOCKED** | `four-processor/checkout/private/README.md` separates signed supervision, issuer, runner and stop. No current 3/3 proof. | Preview held. The three signed handoffs, a verified private host, matching interval and an independent stop demonstration are absent. | Giving engineering supplies each signed handoff and demonstrates the stop to DT. David names the supervisor and independent stop owner. Keep the catalog and File 01 release holds separate. |
| G03. Can one General Offering settle once? | **In progress · BLOCKED** | `preview.test.mjs:243–246` verifies General Offering 1211 and monthly on Online and its alias locally. `four-processor/checkout/private/BRIDGE.md` describes a proposed one-time US$5 case without storage. | `four-processor/held-check.mjs:138–150` checks the first fund on the held Online form. No authorized one-time submission, signed event, independent result or ledger match. | DT and the assigned operator need G02, explicit one-time consent, current currency evidence and one matched posting. This is separate from the prior $5 review. |
| G04. Can one checkout split correctly across funds every time? | **In progress · BLOCKED** | `four-processor/plan.mjs` keeps lines distinct on shared routes. Local `claims.test.mjs` and `checkout/store.test.mjs` passed four and eight lines with unique postings, including recovery without repeat dispatch. | Four-route and eight-fund previews only. The proposed four sales and four verifications need 96 seconds before overhead against a 60-second limit. No verified reuse or repeated, reconciled runs. | Giving engineering resolves the timing conflict for independent review. DT and Finance require G02 and G07, single consent for the exact plan, one tokenization, distinct line evidence, duplicate protection and repeatable zero variance. |
| G05. Can each line keep its own frequency? | **In progress · BLOCKED** | `four-processor/checkout/intent.mjs` and `recurring.offline.sql` model separate terms and held schedules. | Held forms preserve once, weekly, every two weeks and monthly with separate totals in USD or CAD. No actual enrollment, due installment or single-line cancellation proof. | Giving engineering and DT verify consent per line, due dates, exclusive scheduler, cancellation and unaffected siblings after G07. Verify each currency independently. |
| G06. Is Outreach selectable, including the Greece and Lebanon Trip? | **Not done · BLOCKED** | `four-processor/held-catalog.json` and the split fixture agree on eight codes. The only trip record found belongs to the older sandbox. It lacks a public designation and accounting code. | `four-processor/held-check.mjs:7–18,138–175` verifies the held choices. SowGo offers Monthly Partner 21132, One Time 21131 and St Thomas 4144. Greece and Lebanon is missing. | David supplies the accounting code. DT and Finance confirm the returned catalog, recipient and designation, then engineering adds this route and checks the selector, ledger and receipt. Never substitute St Thomas. |
| G07. Can a donor consent to Customer Vault creation and reuse? | **Unproven · BLOCKED** | The December 27 brief, lines 35 and 277–281, records **0/4 verified routes**. DT last observed USD-only processors, Customer Vault Pending and Customer Token Vault Offered. | No independent evidence of initial creation on Online, the original transaction link or directed reuse from Online on each of SowGo, Kids and Youth. The illustration grants no spending authority. | DT obtains merchant service and currency confirmation. Independent reviewer checks creation and each required direction with consent and original evidence. No inference in reverse. |
| G08. Can the correct donor edit a recurring gift? | **In progress · BLOCKED** | `care/donor-1370202-service.test.mjs` passed three local edits, three stale refusals and a mismatched readback hold. `care/donor-1370202.test.mjs:17–21` ran offline at 360 and 1366 px with simulated identities. | `care/hosted.mjs:46–58` checks a held sign-in page with authentication and change verification both false. No proof of an authenticated owner editing an eligible active gift. | Account and Giving owners prove sign-in, amount, frequency and card replacement, then refresh, verify unchanged sibling gifts, cancellation and no extra charge. Requires G05 and G07. |
| G09. Does a decline stop the right lines? | **In progress · BLOCKED** | Local `four-processor/checkout/store.test.mjs:134–154` passed a first-line decline with zero postings and no second claim. Separate SQL isolated a Youth decline. `server.test.mjs:128–153` specifies one prior posting on a second-line decline. That case was reviewed in source only. `care/rail.test.mjs` uses the older fixture. | No approved decline case or independent terminal result on this path. | DT approves the case with Finance. Operator checks that the failed line posts nothing, later dispatch stops on uncertainty, earlier settlements survive and the donor sees an accurate result. |
| G10. Can Finance refund only the chosen gift? | **In progress · BLOCKED** | `refund-receipt.sql` covers prior and adjusted receipts on a different configuration. The current webhook path retains adjustments for review without final reversal writing. | No reconciled full and partial refunds on an approved settled test gift. | Finance requester and separate approver need G03 or G04, each adjustment reference, negative posting, remaining balance and exactly one new receipt per posted adjustment. |
| G11. Can Finance void before settlement? | **In progress · BLOCKED** | `reconcile.test.mjs` distinguishes authorization and void from sale and refund on synthetic data. The current webhook path holds the void for review. | No separately approved interval, matched authorization and void, or proof of zero ledger and receipt entries for the current case. | Finance and DT arrange the isolated case after G02. Verify both references, no posted gift and no tax receipt. |
| G12. Do signed results and receipts reach the right donor once? | **Unproven · BLOCKED** | `giving-email.mjs`, `receipt-delivery.mjs`, `refund-delivery.mjs` and `care/delivery.test.mjs` cover rendering, claims and simulated outcomes on older fixtures. The 1370202 webhook path lacks final receipt writing. | No verified signed settlement, duplicate and late delivery record plus correlated inbox evidence for each required message. | Giving and email owners link each gift and adjustment to the approved sender, exact message and designated acceptance inbox. DT grades each. |
| G13. Do the books reconcile and is the switch reversible? | **Not done · BLOCKED** | Main `docs/NMI-CUTOVER-GIVEHUB-CONTRACT.md` specifies the data. Drafts #145, #146 and #217 use fixtures. `four-processor/checkout/README.md:211` confirms the TEST views do not post to shared Finance. | Missing verified GiveHub export, current recurring inventory, full payment and ledger comparisons, fees and deposits, Finance sign-off, tested restoration and DT grade. | Finance and an independent reviewer assemble the package below after G01 to G12. David alone decides whether to switch the named release. |

**Implementation status across the 13 questions.** One done with evidence, seven in progress, three not done and two unproven. **G10 to G12 have a shared implementation gap.** The [1370202 webhook description](https://github.com/eaglevisiondigital/championlife/blob/b851a717b1539a0c10c2a417f2396c0eaf683a79/tools/gp-nmi-readiness/four-processor/webhook/README.md#L84-L97) confirms review and replay handling. Final reversal and receipt writing in this schema are **not done**. Hosted financial adjustments and actual receipt delivery are **unproven**. Giving engineering should submit the reversal and receipt changes separately against the accepted baseline, prove replay safety and show the corresponding Finance entries before DT grades delivery.

### Money history and controls

| Period or record | Test activity | Live activity and disposition |
|---|---|---|
| December 9, 2026 | The commission records test charges on both paths. It does not give their individual amounts or references. | **CA$89 and CA$267** were charged live, **CA$356 gross**. Both were voided that day and verified in the gateway according to the commission. Record two voids. Bank settlement and reversal posting were not independently verified. This audit did not reopen the gateway. |
| Earlier USD 5.00 review | `HOSTED-PREP.md` preserves an earlier, separate amount for independent review. Its final disposition was not established here. | No live amount inferred. Keep the original record intact and never resubmit it. |
| January 1 acceptance register | 1 PASS, 0 FAIL, 12 BLOCKED. Signed handoffs 0/3. | The commission records $0 moved for this run. The two December voids stay in history. |
| This audit | Local fixtures only. No merchant or donor operation. Acceptance reads were limited to metadata and aggregate evidence for giving. | US$0 and CA$0 moved. No adjustment, receipt send, recurring change or switch. |

### Supporting features and reproduced checks

| Component | Status | Result and limit |
|---|---|---|
| Public giving, direct fallback, Manage Giving and recurring continuity | **Done with evidence** for source routing | A production-context local build of `b65b5a4` contains `give.html`, `giving-portal.html`, `giving-dashboard.html` and all five Manage Giving pages. The portal embeds GiveHub and offers its direct fallback. The dashboards retain its login. `_redirects` sends Outreach giving and partner bookmarks to SowGo. Keep both the legacy `outreach-give/` route and the redirects in the restoration list. Live balances and sessions are unproven. |
| Build separation | **Done with evidence** locally | The audit ran the main builder and #237 builder on the same main inputs with `CONTEXT=production`, `NETLIFY=true` and `BRANCH=main`. Both produced 604 files. The sorted path and content manifests matched byte for byte. The native checkout was absent. This comparison does not certify the branch tree for production. |
| Fund hierarchy and allocation, manual gifts, corrections, batches, donor and household views | **In progress** | Main `tools/backend-tests/giving-adapter.test.mjs`, `giving.dom.mjs` and `giving-management.dom.mjs` passed 48, 206 and 271 local checks. No current finance sign-in, complete export or bank match in this evidence. |
| Pledges, recurring instructions and permissions | **In progress** | The January 1 date exposed a test issue. Once the inventory check was clear, `giving-management.test.mjs` treated January 1, 2027 as a future expectation. The database correctly refused it. The local date-relative fix `aab79b4` passed 79 checks on main with the inventory corrections. The test now checks the saved future date and the refusal of today's and past dates. No application or database rule changed. |
| Finance reports, drill-down, exports, statement generation and tax treatment | **In progress** | Main `giving-reports.dom.mjs` passed 290 checks. Draft #237 `reports-ui.test.mjs` exercised fresh authorization, changed figures, currencies, queues, CSV, revocation and sign-out. [Draft #217](https://github.com/eaglevisiondigital/championlife/pull/217) displayed a deliberately seeded $5 discrepancy with simulated users. Prove actual Finance access, exclusion of nonfinancial roles, signed data and inbox delivery separately. |
| Payment operations, open attempts, review, recovery, adjustments and settlement | **In progress** | Main `nmi-build.test.mjs`, `nmi-query.test.mjs`, `nmi-public.dom.mjs` and `nmi-staff.dom.mjs` passed. On #237, `orders.test.mjs` and `reconcile.test.mjs` matched an 11-line synthetic USD case and checked mixed-currency differences, late events, preserved original receipts and zero postings for voids. The old fixture reproduced stale refund display. The local candidate appended corrected receipts. No live or hosted result follows. |
| Recurring care and recovery | **In progress** | #237 `care/service.test.mjs` modeled failures, day 3 and day 7 retries, lapsed tasks, card changes and later recoveries with overlapping workers. `care/settlement.test.mjs` checked recovered results. No verified active scheduler, mailbox, consent or current owner binding. |
| Quick Give, Watch, app QR, saved method, wallet and moderated recognition | **In progress** | [Draft #268](https://github.com/eaglevisiondigital/championlife/pull/268) branches from #237 at `75ed736`. Its [deployed-surface job](https://github.com/eaglevisiondigital/championlife/actions/runs/51964372346/job/160664624539) passed 72 static checks and six held Watch and app destinations for One Time, Monthly Partner and St Thomas. `quick/README.md` excludes the payment bridge and backend from that build. It targets the older sandbox. No authority to reuse balances, recognize a donor, promote a QR or claim wallet proof. |
| Text to Give, enrollment and historical import | **In progress** | [Draft #188](https://github.com/eaglevisiondigital/championlife/pull/188) describes local phone lookup, one-time enrollment and text simulation. It groups sales on a shared destination. The [#237 comparison](https://github.com/eaglevisiondigital/championlife/blob/b851a717b1539a0c10c2a417f2396c0eaf683a79/docs/gp-nmi-readiness/CHECKOUT-DRIFT.md) excludes that design. Preserve one result per fund. #145 and #146 provide dry runs only. |

**Regression evidence.** Six main checks stopped at the unrecognized #272 prayer library before running their database cases. They were the acceptance package, multi-fund verification, execution, Giving, reports and management suites under `tools/backend-tests/`. The [#280 changes](https://github.com/eaglevisiondigital/championlife/pull/280) reached only the Kids branch. On `47790d6`, the package validated 39 staged migrations and the four-line fixture returned US$205 for success and US$160 after a US$45 Youth decline. Execution, Giving and reports passed 39, 175 and 129 checks. The pledge issue remained on that branch. The isolated port of #280 commits `7c600a1` and `47790d6` to main, `c2dba0a`, passed 205 inventory checks over 449 paths and 84 SQL files, including the historical course test and both #272 PDFs. All six originally blocked scripts plus the integration suite passed on main with the two local corrections together. Reuse the inventory changes when reconciling the Kids branch.

**Draft #237 local checks.** All 29 selected scripts passed with isolated fixtures. The donor browser script needed a longer timeout. Run each name below as `node tools/gp-nmi-readiness/<name>.test.mjs` with repository test dependencies and local Chromium. The native database checks also require `TEST_POSTGRES_BIN` pointing to the local PostgreSQL 17 binary directory. These include legacy fixture paths. In particular, the 13 offline settlement cases in `donor.test.mjs`, the nine-line mock checkout and the older `reconcile.test.mjs` references to items 7, 10 and 11 are separate from the hosted acceptance register.

- `preview`, `donor`, `orders`, `reconcile`, `receipt-delivery`, `refund-delivery`, `monthly`, `edge-lines`, `edge`, `confirmation`, `test-currencies`, `giving-email`, `site-isolation`, `reports-ui`.
- In `care/`, run `donor-1370202`, `donor-1370202-service`, `browser`, `delivery`, `notices`, `outbox`, `rail`, `source`, `service` and `settlement`.
- In `four-processor/checkout/private/`, run `handoff-diagnostics` and `bridge.browser`. The latter recorded no external requests, no card frames, no reservations and no submissions.
- The three additional checks were `four-processor/claims`, `four-processor/checkout/store` and `four-processor/webhook/install`. The first two used disposable PostgreSQL 17 over local sockets. They verified distinct claims across orders, one posting per fund for one and four USD lines and eight CAD lines, and a single posting after disconnect and recovery. The webhook installation suite passed 10 checks in PGlite. It preserved earlier evidence on refusal and installed exactly five receiver objects on the clean fixture. No merchant, delivery service or remote database was involved.

Section 9 lists the 19 Giving template definitions and seven recurring care messages. The 126 care variations rendered locally. None has a new inbox witness.

### Switch package for David

1. **Finance and Giving engineering** reconcile the dated catalog return with David’s trip code, tax treatment and settlement destinations. Keep Kids and Youth separate. Confirm each verified currency and limit. DT carries the separate File 01 decision into the release package when available.
2. **David** decides who may assess existing evidence, supervise and stop a case. [Q0](https://github.com/eaglevisiondigital/championlife/blob/b851a717b1539a0c10c2a417f2396c0eaf683a79/docs/gp-nmi-readiness/1370202-Q0-DECISION.md) and the eight build, eight inactive-installation and eight use decisions were unsigned in the December 27 proposal. Its separate reader review also conveyed no approval. Compare the latest restricted decisions to the actual version before relying on any of them. Never equate these proposed decisions with the three service handoffs.
3. **Engineering and an independent reviewer** resolve the 96-second versus 60-second conflict without weakening the stop. Confirm exact code and database versions, the three role handoffs, independent stop and recovery, current Test Mode, Vault rights and a signed scope. Reconcile repeated authorized test cases per order, fund, recipient, currency and settlement destination. Separate gross, refunds, voids, fees, net and deposits. Keep every unknown result on hold.
4. **Finance and an independent reviewer** use `docs/NMI-CUTOVER-GIVEHUB-CONTRACT.md` for private source manifests, donors, households, funds, gift and adjustment history, statements, recurring dates, mandates and exceptions. Compare complete windows and late movements by batch, tax year, fund and currency. Require no unexplained differences and zero new records on replay. Obtain explicit consent or an approved re-enrollment plan where required. Preserve existing GiveHub schedules and receipt history.
5. **DT** signs the complete grade and attaches the inbox evidence, Finance sign-off, release revision, source and configuration inventory, affected public entry points and restoration targets. Rehearse shutdown and restoration on an isolated copy. Verify Minden and unrelated registrations survive. Hold new checkout first on a discrepancy, preserve in-flight records, restore prior links and verify each route. Never repeat an uncertain gift.
6. **David** can then say whether to switch that exact release and those entry points. The package is **not done**. Keep GiveHub live and all production actions outside this commission.

## 2. Guest flow

**In progress. Keep the acceptance database grade at 5 PASS and 1 FAIL.** The Jan 1 commission records a later submission and inbox receipt. [#278](https://github.com/eaglevisiondigital/championlife/pull/278) describes the earlier gap in automatic tasks and guest mail. New acceptance readbacks support task creation and staff inbox delivery. The remaining staff control failure is recorded separately. No regrade of the six original tests has been inferred. The commission gives an aggregate score without the six original test labels. The following checks preserve that score separately from new local results.

### What changed since the starting record

| Layer | Status | New evidence |
|---|---|---|
| GP acceptance installation | Done with evidence | All six migration names match the ledger in order on December 30. #278's `guest_card_welcome_pr_278_acceptance` follows at `20261231113538`. None of #269's separate contact workflow, editing and self-service migration names was returned. Do not replay #278 to fix a UI problem. |
| First visit outcomes | Done with evidence for matching records | Five first-visit rows total. Before #278, the December 30 14:48 and December 31 11:16 UTC rows had no same-person task within ten seconds. Each later row, December 31 11:41 and January 1 09:10 and 15:28 UTC, had one. Each of the five had one linked team notification and three same-organization prayer routes within ten seconds. The prayer match is temporal. No recipient identity is inferred. |
| January 1 delivery queue | In progress | The two January 1 visits had four accepted, ten pending and one held first-visit email targets in aggregate. All six prayer targets were pending. One staff roster row was present. Do not release a backlog to real recipients. Section 9 identifies independent inbox proof for one welcome and one team notice per visit. |
| Hosted address | Done with evidence | [Champion Life guest acceptance](https://gp-guest-acceptance-rypmibgt.dfowler4200.chatgpt.site) is an owner-restricted Sites project. The January 1 staff notices use that hostname. Sites shows v7 at `b57890ac21c1b1a4052bd9c81551382da0255776`, deployment `appgdep_6b37f0dc24b48191b85bf1d9c26a20bf` succeeded at 18:30:57 UTC. |
| Hosted session and binding | Unproven | No readable target value in environment revision 3, no route result in the available Worker log window and no authorized source archive read. The hostname prefix is insufficient to establish its backing project. The 13:49 Central operational report records three backend checks and a January 3, 02:00 Central fixture expiry. Confirm the binding and current window before use. No access change, sign-in code use or request to an unverified database. |
| January 1 staff walk | Not done | DT observed a display-only contact with no send, resend or trigger. #292, #293 and #299 provide an independent acceptance simulation path. The original hosted contact needs a fresh walkthrough. See section 11. |

### A release blocker reproduced in this audit

A disposable PGlite database loaded the repository migrations. For each configuration below, a synthetic first visit included a matching email, phone, prayer request and a fresh request ID. The check repeated the same request through `public.record_guest_intake`. Each combination started from the same baseline. The #249 and #278 rows use `supabase/release/guest-card-followup-forward-candidate.sql` and `supabase/release/guest-card-welcome-forward-candidate.sql` respectively. The counts are rows visible in each isolated transaction, with no worker or email transport. Staff target keys can exist without a person or a working inbox.

| Source applied locally | Tasks | Guest email targets | Staff target keys | Prayer routes | Result |
|---|---:|---:|---:|---:|---|
| Main `b65b5a4` | 0 | 0 | 6 | 3 | Not done. Reproduced the first-visit gap. |
| Main plus [#249](https://github.com/eaglevisiondigital/championlife/pull/249) follow-up candidate | 1 | 0 | 6 | 3 | In progress. The task exists without a welcome. |
| Main plus [#269](https://github.com/eaglevisiondigital/championlife/pull/269) three contact migrations | 1 | 1 | 6 | 3 | Done with evidence for this local case only. Retry reused the person and receipt. |
| Main plus #278 welcome candidate | 1 | 1 | 6 | 3 | Done with evidence for this local case only. Retry reused the person and receipt. |
| #249 and #269, tested in each order | 2 | 1 | 6 | 3 | Not done. Two tasks for one card. |
| #249 then #278 | 1 | 1 | 6 | 3 | In progress. The last trigger replaces the earlier one. Retest later cards at the same visit stage. |
| #278 then #249 | 1 | 0 | 6 | 3 | Not done. The welcome disappears. |
| #269 then #278 then #249 | 2 | 1 | 6 | 3 | Not done. Two tasks remain. |
| #269 and #278, tested in each order | No commit | No commit | No commit | No commit | Not done. First insert failed with SQLSTATE `23505` on the unique event, recipient and channel key in `guest_delivery_targets`. |

**Do not stack the guest candidates as written.** #269 adds a first-visit trigger on delivery events. #278 inserts the same target from the card trigger. The two approaches also use different task source columns. [#249](https://github.com/eaglevisiondigital/championlife/pull/249) replaces the card trigger and task helper as well. Resolve which code owns each task and welcome, then test one registration, one task, one welcome and no extra effects on replay. An ignored insert alone cannot establish task uniqueness.

### Register

B1 through B6 refers to the installed group in the commission. The six names below align in chronological order between `supabase/migrations/` and the GP acceptance ledger. The B numbers follow that order. Source and deployed timestamps differ. Matching names do not establish byte equality. The three `20261227*` files on #269 and the separate release SQL on #278 are additional work. No hosted or production install follows from the six-file result.

| Component | Status | Evidence and missing proof |
|---|---|---|
| B1 Guest Team access | Done with evidence | `20261204000100_guest_team_access.sql`. Acceptance `20261230115609` only. The roster keys and tag rules do not prove a staff session. |
| B2 Guest flow delivery | Done with evidence | `20261204080100_guest_flow_delivery.sql`. Acceptance `20261230134601` only. Verify the current worker and staff routes. |
| B3 Visit, decision and prayer intake | Done with evidence | `20261204080200_guest_flow.sql`. Acceptance `20261230135443` only. The separate public handler and widget still require a hosted walk. |
| B4 Dream Track invite | Done with evidence | `20261204080300_guest_dream_track.sql`. Acceptance `20261230140936` only. Verify a returning guest can accept and continue. |
| B5 Connection Card records | Done with evidence | `20261204130000_guest_intake.sql`. Acceptance `20261230142240` only. Check a matched return, correction and ambiguous first visit. |
| B6 Card delivery | Done with evidence | `20261213183406_guest_card_delivery.sql`. Acceptance `20261230144007` only. The local count above explains why this does not close the automatic task. |
| First visit and thank-you | Done with evidence | Jan 1 commission for guest submission. `assets/js/connection-card.js` shows the thank-you. Confirm the browser result on the correct host. |
| Interest tags, second and third visits | In progress | `docs/GP-GUEST-INTAKE.md` records a local three-visit walk with eight tags, prefill, contact correction and two Dream Track redirects on one person. Repeat on acceptance with reloads. |
| Duplicate prevention | Not done | Exact replay passed. A new first-visit request ID with the same name and email but a changed phone created a second person on main, #269 and #278 separately. See `20261204130000_guest_intake.sql` lines 420 to 445. The isolated candidate `93cf6d6` asks the guest to check their details or get staff help. It passed the local conflict, rollback, shared phone, replay and verified return tests. The same correction requested review on each draft tested individually. No remote installation. |
| Automatic follow-up | In progress | Main lacks the Connection Card task. #278 creates a task per new registration and no backfill. Separate this from the existing Decision Card task and reconcile #249 and #269 before retest. |
| Prayer routing | In progress | Three assigned rows locally for Tania Deer, Danielle Shaffer and Roddy Shaffer. #278's mock delivery test exercised all three staff views. Verify three synthetic assignments, private details in the dashboard only, and actual notices. |
| Staff notices and queue | In progress | First-visit team inbox delivery is now evidenced twice. Prayer delivery and full roster coverage are open. #278’s earlier worker observation predates these messages. |
| First welcome and branding | In progress | Jan 1 guest receipt credited in section 9. #278 adds a logo, photograph, directions and team sender restriction. David must approve the received version. |
| Return gift and invitation | In progress | `assets/js/staff-guests.js` and `guest-flow-delivery/worker.mjs`. Check gift due, gift received, service date, return invite, manual follow-up and one delivery per action. |
| Guest contact edit | In progress | #269 `20261227000300_contact_self.sql` and `tenant-account-home.js` let a verified, linked user edit the existing contact without changing sign-in. Self-edit and one-person tests passed locally. Confirm the guest's link, saved values and reload. |
| Staff contact edit | In progress | #269 `20261227000200_contact_editing.sql` and `staff-contact-editor.js` passed local scoped edit, stale data and read-only checks. #278 limits its inline email correction to unlinked contacts. Test both role paths. |
| Workflow resend, restart and trigger | In progress | #269 `20261227000100_guest_contact_workflow.sql` tests repair, retries and consent. #278 separates guest-only resend from Dream Track. Verify a corrected destination, held old send, distinct action IDs, one task and no extra messages. |
| Separate decision, standalone prayer and legacy visit forms | In progress | `assets/js/guest-flow-public.js` and `guest-flow-submit/gateway.mjs` use the guest widget. The card uses a different endpoint. Main's synthetic worker checks passed. Verify decision ownership, prayer routing and guest acknowledgement for each path. |
| Household and class fields | In progress | [#247](https://github.com/eaglevisiondigital/championlife/pull/247) has a disposable preview database without login provisioning or mail. Verify child and spouse linkage, class attendance and staff readback on the combined build. |
| Branded numeric-code fixture | In progress | Four January 1 acceptance code messages reached the inbox. Main accepts six or eight digits. Still verify the branded page, intended account, expiry and return without sharing a code. |
| Hosted `/start` walk | Unproven | No matching page or redirect in main, #269 or #278. `netlify/functions/guest-intake.mjs` requires an exact preview binding. The separate v7 site is identified above. Confirm its database, then prove /start, synthetic submission, thank-you, reload, code, contact open, actions, history and sign-out without real sends. |
| Production guest path | Unproven | No current end-to-end proof of the combined guest changes. Do not infer a production result from any of the preceding rows. |

**Local checks.** #278 at `8d89aed` passed the guest delivery test with mock transport, 16 Guest Team DOM checks and eight intake HTTP checks. #269 at `97e9db5` passed the contact workflow, editing, self-edit, editor DOM, guest delivery and Account Home DOM suites. The #278 intake, guest flow and guest Dream Track database suites stopped at the `prayer-confessions.html` inventory assertion on the original branch. All three passed after applying only the two inventory-file changes from #280 in a separate local copy. That rerun verifies the baseline migrations. The isolated welcome candidate used its own delivery test.

## 3. People and households

**In progress.** An account, a person, a portal link, an active staff assignment and a successful sign-in answer different questions. Keep one verified login for each person. Connect existing records with consent. Never create replacement accounts to complete this checklist.

| Item | Status | Evidence and next check |
|---|---|---|
| One login across brands | In progress | [#259](https://github.com/eaglevisiondigital/championlife/pull/259) merged. Local routing, sign-in, callback and 188 staff session checks passed. The PR records a local password and refresh walk for both brands. Verify the same existing account after each real sign-in and sign-out. |
| One person in each tenant context | In progress | `20261203000200_global_propel_family_hub.sql` and `supabase/release/tenant-identity-forward-candidate.sql` check the member, portal and directory links. Review ambiguous contacts, inactive links and any separate-profile choice before connecting records. The first-visit conflict in section 2 remains open. |
| Staff People workspace | In progress | `staff-people.html`, `assets/js/outreach-people.js` and #269. Verify search, contact, tags, notes, assignment, task update and history under the intended organization and role. |
| Member profile and household save | In progress | [#264](https://github.com/eaglevisiondigital/championlife/pull/264) is merged. [Preview run](https://github.com/eaglevisiondigital/championlife/actions/runs/51255631355) used a hosted page and simulated sessions with isolated PGlite. Reload retained one household, one child and one pending spouse request. Verify the separate `member-intake-self-save-forward-candidate.sql` installation before claiming that behavior elsewhere. |
| Spouse consent, children and manager rights | In progress | 16 member form tests and 19 Family Hub DOM checks passed locally. Test accept, decline, repeated save, manager scope, existing child ID, pending request and no disclosure before consent. |
| David and Katie's household | Unproven | The commission provides no active co-membership readback. Verify their existing person links, active membership in the same household and designated managers with their consent. |
| Katie's verified email | Unproven | Obtain a private account confirmation and a matching successful login. No contact address or inference from another household member qualifies. |
| Account Home database | Done with evidence | The acceptance ledger records `account_home_member_access_266` at `20261230062136`. The commission credits the database test. [#266](https://github.com/eaglevisiondigital/championlife/pull/266) at `5b649c0` passed 23 local Home DOM checks. A separate local rehearsal of `account-home-member-access-266.sql` returned Family Hub and My Account for linked adults and the household finance flag only for the manager. |
| Account Home hosted and production | Unproven | #266's limited resolver refuses installation over an existing Home or dashboard resolver. Identify the installed version, then use the correct member sign-in to verify menu, reload and sign-out. The limited resolver does not grant staff dashboards. |
| Family events and serving calendars | In progress | #258 and #266 separate linked events from scheduled shifts. Grade the private calendar before the optional planner. #281 adds scoped links on top of #279. Compare one assignment in planner, My Serving and Family Hub after reload and after decline. |
| Partner member session | Unproven | [#242](https://github.com/eaglevisiondigital/championlife/pull/242) records a hosted lead and synthetic tag checks. A real tagged member sign-in and content response remain open. |
| Church, Outreach and Kids staff areas | In progress | Merged #253 and #255 through #258 define scoped navigation. Confirm role, campus and department behavior in each authorized account. #217's nonfinancial fixture does not identify Tania. |

**Local database checks.** With only the #280 inventory patch applied to main in an isolated copy, 53 member intake, 20 Family Hub and 56 People and staff checks passed. The identity, dashboard access, Guest Team access and administrator roster suites passed too. The fixtures use synthetic identities.

### Named sign-in register

GP acceptance returned no exact matches for the five names in Champion Life’s People or staff directory and no matching named prior staff sign-ins in a broader check. Alternate names, aliases and production identity remain unproven. The policy names below come from the commission. `20261204000100_guest_team_access.sql` lines 256 to 356 describes a roster and permission checks. It does not record a successful sign-in. For each row DT needs a redacted database record of a successful sign-in with time and environment, a consistent account, person and directory link, and an effective permission readback in that same context. No production SQL is requested or authorized. Use existing evidence or an authorized owner-supplied export.

| Person | Required access | Status | Missing proof |
|---|---|---|---|
| David Fowler | Full | Unproven | #269 explicitly leaves David's sign-in open. Verify his own sign-in, full grant set and linked staff view. |
| Katie Fowler | Full | Unproven | Verify her own account email, sign-in and full grant set independently of the household check. |
| Roddy Shaffer | Full | Unproven | Match a successful sign-in to full permissions and prayer duties. The mock recipient does not qualify. |
| Danielle Shaffer | Full | Unproven | Match her own successful sign-in to full permissions and prayer duties. A roster entry is insufficient. |
| Tania Deer | Everything except financial | Unproven | Verify all nonfinancial duties and no financial access across both organizations. The SowGo check in the guest migration looks only for Outreach view and manage. |

## 4. Kids Check-In

**20 of 20 screens done with evidence on the TEST build. Production release not done.** [Draft #270](https://github.com/eaglevisiondigital/championlife/pull/270) at `18113a8` contains #276 (station queue), #277 (visible parent notices) and #280 (visit and care filter). All three landed on #270. The main worktree still lacks those changes. An earlier design review reported 16 matches and four gaps. The later 20 passes cover the agreed supervised workflows. Staff still check the paper before confirming a job. Fully unattended printing is **not done**.

### What was rerun

- **Done with evidence, local TEST.** Built #270 with the remote backend blocked. Ran `tools/backend-tests/classroom-checkin-preview.browser.mjs --mockups` in Chromium twice, first with `--managed-station` and simulated CUPS, then with the browser print dialog. Both returned **24/24 proven, zero API errors**. The two runs cover the same 20 screens. Screens 15 and 16 share one job. The other five checks cover migration replay, two family pickup cases, a walk-in and the all-services care list. Synthetic identities, disposable PGlite, simulated location, camera input and PDFs were used. All **29/29** visit, station, notice, logo and family branding regressions passed from `tools/backend-tests`.
- **Hosted evidence is partial.** [#270 at 1ec85550](https://github.com/eaglevisiondigital/championlife/actions/runs/52535360854) recorded 12 hosted follow-up checks with 11 synthetic sign-ins against disposable services, including ticket printing, missing tags, room and family history and January 3 lesson access. The emulator opened an alert after background and process-absent entries. The [current job](https://github.com/eaglevisiondigital/championlife/actions/runs/52973135781/job/164013759079) skipped deployed pages. A hosted walk at `18113a8`, physical hardware, original artwork parity, live parent and teacher sign-ins and production behavior are each **unproven**.
- **Earlier database evidence.** The #270 description reports the December 9 teacher resources SQL matched the Kids Preview TEST installation, with three tables and two functions. The parent function was absent at that check. No current remote 20–28 installation follows from these walks. The [screen matrix](https://github.com/eaglevisiondigital/championlife/blob/18113a814e1d68fbd3c45407fb6e063832381f70/docs/KIDS-CHECK-IN-AUDIT.md) and its linked JSON, print captures, exports and regression log are prior evidence. The 62 historical regressions and the current job counts cover different revisions.

**Fresh GP Kids TEST read.** The exact TEST ref returned 27 private tables and 20 public routines whose names begin with `classroom`. These name-based counts use a different scope from the production pack checks. Migration `20261209173102` again matched teacher resources at `8b9311ecd9fa`. The earlier parent lesson finding has changed. TEST now lists `classroom_checkin_parent_lessons`, and the single stored statement at `20261229180321` matched the complete #270 file 28 SHA-256 `2be38f958d62e08fe9d89bf56487d9eb23857d05f3ffc70bc660aa4927f869e3`. This does not authorize production use. None of the eight earlier extension file digests matched the selected TEST ledger rows by this comparison. A renamed or combined installation remains possible. Do not infer eight missing features.

### Screen register

Each number refers to the original screen matrix and the matching result in both local walks. The TEST status applies only to the listed observation. Remote database, hosted and production grades follow the boundaries above.

| # | Screen | TEST status | Observed result and remaining proof |
|---|---|---|---|
| 1 | Nearby prompt | Done with evidence | The linked family saw assigned rooms and could deselect children or dismiss. Real background delivery, force-stop behavior and iOS are unproven. |
| 2 | Precheck receipt | Done with evidence | Both children, rooms, allergy, eight-character code and visit note survived refresh. The same code could not be issued again. |
| 3 | Phone QR | Done with evidence | The desk read the displayed pixels and generated two matching PDF labels. No phone print. Check a physical camera. |
| 4 | Labels ready | Done with evidence | One reviewed job, one acknowledgement, then ready time and enlarged code on the phone. No silent release. |
| 5 | Profiles | Done with evidence | Saved grade, photos, care colors and emergency details. Checked pickup adults, room assignment, added child and household boundaries. |
| 6 | Station and service | Done with evidence | A future service stayed locked. Current selection survived refresh. The managed test checked queue status, which cannot confirm paper stock. |
| 7 | Family search | Done with evidence | Name, email and partial or formatted phone found the household. A miss left New Family available. |
| 8 | Drop-off adult | Done with evidence | The selected adult persisted after Back. Staff saw room and allergy. Reprint stopped without an eligible receipt. |
| 9 | Children and rooms | Done with evidence | Only selected rooms and counts remained. An ineligible room stayed disabled. |
| 10 | New family | Done with evidence | Cancel, contact-only entry, adding and removing a participant, editing care and finding the saved household all worked. |
| 11 | Batch review | Done with evidence | Removing a child changed the final label. Reprints retained one attendance record. Done cleared search. |
| 12 | Authorized pickup | Done with evidence | A family QR matched two rooms. A blocked adult could not release a child. Cancel preserved attendance and repeat scans made no extra writes. |
| 13 | Teacher roster | Done with evidence | Care edits, walk-in admission and parent notice appeared on the intended records. The open parent page refreshed. External inbox delivery is unproven. |
| 14 | Attendance | Done with evidence | Three present, two first-time families, room capacities, allergies and staff counts changed with pickup, helper sign-in and walk-in. |
| 15 | Child label | Done with evidence | Child details and color names appeared in the two-page PDF. Check color, margins and 4 × 2¼ inch stock at the desk. |
| 16 | Parent tag | Done with evidence | Separate tag off and on produced the expected label count. The parent tag omitted names and care information. Physical scan remains open. |
| 17 | Marked roster | Done with evidence | Room-only output included expected, present and picked-up children, allergy text, staff, times and a code suffix. |
| 18 | Care lists | Done with evidence | All four colors, room copies, saved Own treats state and daily scope passed. The second service remained outside the selected-service roster. |
| 19 | Station settings | Done with evidence | Saved mode, queue, service and separate tag policy. Verified test print and reset. DT should confirm eight or twelve characters. Four visible characters are for comparison only. |
| 20 | Report and CSV | Done with evidence | Matched first visits, allergies, occupancy peak, full-room warning and export. Pickup retained the historical peak. |

Additional checks in the current [Classroom CI log](https://github.com/eaglevisiondigital/championlife/actions/runs/52973135781/job/164013759079) are **done with evidence** on fixtures. They cover staff password setup and recovery, manager and delegated family actions, no-shows, birthday and Youth eligibility, event roster exclusions and email retry. The Planning Center rehearsal processed 1,666 child rows across 1,100 households in 13 batches, with 1,650 eligible, 16 excluded and zero duplicates after repeat confirmation. [#265](https://github.com/eaglevisiondigital/championlife/pull/265) geofence and tablet pairing are a separate **in progress** draft. Its [hosted synthetic job](https://github.com/eaglevisiondigital/championlife/actions/runs/51368415929/job/158706607228) passed. Staff pairing, revocation, one-mile prompts, screen clearing, room-only counts, denied location fallback and actual stock still need a physical TEST walk. It shares 16 changed files with #270 and carries nine different migration files. Keep them out of this release pack.

### Production decision pack

**Done with evidence for package integrity.** Both offline `verify` modes in [the #270 extension](https://github.com/eaglevisiondigital/championlife/tree/18113a814e1d68fbd3c45407fb6e063832381f70/supabase/release/classroom/extension) verified 19 base and nine extension sources. Its `manifest.json` gives each filename and full SHA-256. The current CI job passed **75/75** disposable PostgreSQL 17 release tests, including fresh, adoption and reviewed calendar histories, failed postcheck rollback, staff preservation and an independent stage 27 check. The table uses the version prefix of each `supabase/migrations/` file.

| File | Version | Verified purpose | Production status |
|---|---|---|---|
| 20 | 20261228171848 | Pickup review follows the printed receipt. | Not done. Held for David. |
| 21 | 20261228192337 | Family details and a teacher note for one visit. | Not done. Held for David. |
| 22 | 20261228192356 | Receipt, label, attendance summary and eight or twelve-character codes. | Not done. Held for David. |
| 23 | 20261228192459 | Roster and volunteer presence. Supersedes the walkthrough function in 20. | Not done. Held for David. |
| 24 | 20261228192502 | Station household summary and service-specific arrival state. | Not done. Held for David. |
| 25 | 20261228211010 | Indexed classroom history even with an empty current roster. | Not done. Held for David. |
| 26 | 20261228211020 | Family pickup time without a closed credential. | Not done. Held for David. |
| 27 | 20261229020000 | Arrival plan with campus boundaries and service windows. | Not done. Held for David. |
| 28 | 20261229131700 | Assigned parents can list, view and download classroom lessons. | Not done. David alone decides and performs this step. |

**Backup and point-in-time recovery (PITR) evidence is in progress.** The commission reports assembly. The release instructions require an independently recoverable backup. They supply no current recovery receipt. For David's decision, attach dated captures from the intended project's **Database → Backups** and **Point in Time** views, showing target identity, last successful backup, retention, PITR state, earliest restorable time and latest recovery point. Name the operator, restoration destination, expected downtime and acceptable data loss. Include an isolated restore result and how custody, attendance and any writes since the recovery point would be reconciled. A release rehearsal cannot establish that a production backup exists. Keep the hold if recovery remains uncertain. No restore, setting change or production query was made.

1. **DT** should match the exact candidate, physical TEST results, backup evidence and a quiet change window. The December 31 notes describe stage 19 with adoption history and the reviewed Family Hub calendar. Confirm that profile again through the authorized operator before use. It expects 18 public routines and 28 private tables with row-level security. The calendar variant rejects the Serve Teams table or upcoming helper. Sequence the Kids checks before #266's calendar installation or review and rehearse the new baseline first.
2. **David** can authorize exactly files 20 through 27 together or leave them held. No blanket push. The approved operator would verify the same stage 19 profile, transact the eight pinned files together, then independently confirm 27 ledger entries, 20 public routines, 29 protected private tables, unchanged staff and calendar and absence of parent lessons. A failed precommit check rolls back the transaction. If commit state is unclear, stop and establish the actual stage before retry. There is no automatic downgrade.
3. **David alone** retains 28. The runner has no parent installation command, and calendar verification stops at 27. Before a separate decision, require a reviewed stage 28 check for the actual calendar profile, renewed recovery evidence and parent access tests. The standalone rehearsal checked 21 public routines and 29 protected tables inside a transaction, then rolled 28 back. Repeat the dated upload, teacher download, both assigned parent downloads, unrelated-room refusal and removed-assignment check before activation. The older [hosted lesson walk](https://github.com/eaglevisiondigital/championlife/actions/runs/52535360854) compared 239-byte and 52-byte files for January 3, 2027 with synthetic families.

## 5. Events and registrations

| Item | Status | Reproduction and next check |
|---|---|---|
| Public weekly schedule | Done with evidence in the release files | `events.html:28` lists Sunday Worship at 10:30 AM, Wednesday Night at 6:30 PM and 6 AM Prayer Tuesday through Friday. The only page-specific timer changes Christmas pricing text. These cards have no registration form. Confirm which services require registration and its intended entry before promising a booking. |
| January 1 Sunday duplicate | Unproven reproduction, open defect | The commission records “Sunday Service” twice after scrolling. In local Chromium on the published commit, at 390 and 1366 pixels, 12 alternating scrolls per width, a persisted page-show and 72 seconds of clock advancement each left one “Sunday Worship”, zero “Sunday Service”, three weekly cards and no page exception. `assets/js/site.js` adds a sermon shortcut, not an event list. GP acceptance contained zero platform events and zero registrations, with no matching Sunday session. No production database records were inspected. |
| Signed-in calendar | In progress | `assets/js/family-hub.js:233–307` distinguishes organization, member and event key. Two relatives can legitimately see two rows for one time. The month view replaces the grid and agenda. The Family Hub calendar fixture passed, including linked Sunday entries. Reacquire the exact URL, selected tab, account context, event identifier, time, campus and a redacted before-and-after screen recording from the January 1 observation. Reproduce on TEST with two people and two real occurrences. Correct repeated identities at the source or render boundary, then repeat scroll, refresh, navigation and next-week tests. Never suppress distinct events by title. |
| Service attendance and event registration | In progress | `classroom-platform-events.test.mjs` passed on a disposable database with real registration logic, native event creation, attached roster, one-tap admission, exclusions, tenant association and legacy manual registration. `family-hub-classroom-serve.integration.mjs` and `serve-teams.integration.mjs` passed on disposable PostgreSQL 17.11. Prove new, repeat, cancel, waitlist if offered, staff check-in, household view and receipt on the same hosted TEST record. |
| Serving assignments and check-in | In progress | #274 rotates plans, #275 adds traded dates and coverage, #279 records arrival and links stations, #281 links calendars. Verify the confirmed role, replacement, withdrawn request, single attendance entry and calendar removal across the same service. Keep the Kids release profile separate. |
| Christmas Dinner | Done with evidence for closed display | `events.html:33–76` displayed “Online registration closed” at both widths. December 6, 2026 and the historical pricing remain on the page. `netlify-forms.html` retains a hidden definition. Archive the event after content review. This result is unrelated to Minden registration. |
| January 9, 2027 food pickup | In progress | The current recurrence finds the date but starts at 1 PM. Static copy still says December 26. #291 changes this pickup to **1:30 to 3 PM Central**, while supplies last. Confirm desktop, phone and no-script text on the reviewed build. |
| January 23, 2027 food pickup | In progress | #291 gives this second date its own 1:30 to 3 PM Central window. Ten local assertions passed in both Chicago and Tokyo, including active-window boundaries, open-tab refresh, rollover and alert form behavior. Chromium checked 375 and 1400 pixels. Other Saturdays retain their prior hours. |
| Food alert signup | In progress | `food.html` collects alert preferences. The test exercises form validation, phone handling and a simulated response. A pickup place is not reserved. Verify consent, single saved alert preference and controlled receipt on acceptance. No announcement was sent. |

### Minden and trip registration

**Minden stays open until David explicitly closes it.** The December 19, 2026 event date does not authorize a closure. Three workflows have different records and outcomes. A family reference, a volunteer application and a decision card are not interchangeable. No redirect, campaign window or saved registration was changed.

| Check | Status | Evidence, boundary and next proof |
|---|---|---|
| Household entry and QR | Done with evidence in source | [SowGo redirects](https://github.com/eaglevisiondigital/sowgo/blob/main/public/_redirects) send both slash variants of `/register` and `/registration` to `championlifefwb.com/outreach-register.html?campaign=minden-2026`. `/go` and `/go/` lead to the decision page. `/minden/` on SowGo offers household and volunteer links. No current hosted response or open database window was established. |
| Household submission | In progress | [#248](https://github.com/eaglevisiondigital/championlife/pull/248) reports six synthetic submissions through the acceptance gateway, including Minden with emergency contact copy on and off. Exact retries returned the same references and staff data matched. The simulated form used a test campaign without waiver, real challenge or email. The [six Chrome cases](https://github.com/eaglevisiondigital/championlife/actions/runs/50720480766/job/156511304135) ran separately. Check `supabase/release/outreach_optional_address_emergency_contact.sql` is present on TEST before testing the built form. Do not replay the file-only correction to 20261219120000. |
| Guardian, waiver, consent, receipt and check-in | In progress | Local `outreach-registration.dom.mjs` verified Living Word Minden branding, bicycle preference, attendee coverage, signer correction, two retained attendees and an on-page reference. The gateway checks passed. With the inventory repair applied locally, `outreach-registration.test.mjs` passed 95 database checks. Eight confirmation queue checks cover online and staff walk-up receipts, retry and holds. Still need one hosted TEST household through challenge, published waiver, reference, staff lookup, edit and check-in, repeated submit and one matching inbox receipt. Verify first and repeated check-ins count once. |
| Registration build and email dependencies | Unproven | [#231](https://github.com/eaglevisiondigital/championlife/pull/231) reports 25 fixtures and a blocked live check. Its relay remains on hold. [#184](https://github.com/eaglevisiondigital/championlife/pull/184) covers receipt content and [#212](https://github.com/eaglevisiondigital/championlife/pull/212) an older Minden preview. Reconcile both against current source before reuse. None proves a current browser submission. |
| Volunteer application | In progress | `minden-serve.html` and `assets/js/minden-volunteer.js` collect attendance, travel and passenger details, require a successful challenge and show a V reference for a pending application. [#163](https://github.com/eaglevisiondigital/championlife/pull/163) records an earlier owner submission, a matching Gmail receipt and staff cancellation of the labeled test. Local applicant, staff and gateway checks passed. Recheck current TEST intake, unchanged retry, changed answers, selection, coordinator notification and applicant receipt together. No approval, seat or travel is implied. |
| Decision and permission to follow up | In progress | The separate `championlifefwb.com/minden/` form saves `minden_la_2026`. Main skipped validation and submitted consent as true even when the box was empty. Local fix `7403cc2` stops the unchecked or incomplete form and records the checked choice. The regression failed on main and passed after the change. Before using [#241](https://github.com/eaglevisiondigital/championlife/pull/241), DT should require independent confirmation of contact permission on older decision records. A stored true value alone cannot establish that choice. |
| Decision receipt, sign-in and resources | In progress | On main, unavailable browser storage could report failure after a save. A failed sign-in request could still display an email success message. Fix `52ed2a2` preserves the saved result, distinguishes sign-in failure and links to a fresh request. Three of four simulated cases failed before, all four passed after. Both decision fixes together passed five tests and a 604-file build. Verify one TEST save, an inbox code, verified email claim, Getting a Grip enrollment and staff decision view. `minden-king-kind-access.test.mjs` confirms the reader uses the verified household primary contact for Minden. A decision by itself does not establish that access. |
| St Thomas dates and deposit | Done with evidence in source | February 25 to March 1, 2027. `outreach.html:329–336`, `st-thomas/index.html:67,105–117`, migrations `20261220174416` and `20261220175613` agree on the trip. The form requires acknowledgment of a $200 non-refundable deposit. The database records acknowledgment only. Account Home links to `/st-thomas/#signup`. |
| St Thomas schedule entry | In progress | Main still promised signup 60 days before the trip even though the form existed. Fix `9fd36d9` links the card to `/st-thomas/`, states the deposit and preserves the separate sowing link. The new routing check failed on main. All 135 routing checks, 43 theme-song checks and the local build passed with the fix. The combined inventory repair and schedule change passed 207 checks with all 449 protected paths retained. The standalone SowGo schedule has a separate gap in section 6. |
| St Thomas submission and staff review | In progress | `st-thomas-signup.test.mjs` and `st-thomas-volunteer.test.mjs` passed in disposable databases for member and Outreach Partner types, required acknowledgment, campaign roster, backfill and new volunteer applications. Seven staff DOM tests passed. Verify each type on TEST from the schedule through validation, save, unchanged retry and changed-answer warning to one staff application. Confirm the portal link and delayed redirect appear only after save. No automatic application email was demonstrated. |
| Deposit attribution | Unproven | The success link and timer both lead to the general giving portal. No matching $200 test ledger entry, receipt or paid status was established. Finance and DT must confirm the exact St Thomas designation and verify deposit reconciliation on the permitted test path after the giving gates. Do not treat a signup as payment. |

## 6. SowGo

**In progress.** The strongest hosted evidence is a staff journey on a synthetic campaign and two controlled invitations. The public registration, payment, student and real staff journeys need their own proof. Champion Life and the [standalone SowGo site at 3a3d9e7](https://github.com/eaglevisiondigital/sowgo/tree/3a3d9e716f24c2c22a6ac07195a4c65be5f40f80) use separate builds. The Netlify deployment records in the introduction establish which source versions were published. The three standalone fixes below are in the SowGo repository. Its PR numbers are separate from Champion Life.

### Public pages and registration

| Check | Status | Evidence and next step |
|---|---|---|
| Mission page, menu, partner and giving routes | Done with evidence in source | `outreach.html`, `give.html`, the theme song and `assets/js/site.js` route users to SowGo. Clean, slash and HTML partner and outreach-giving bookmarks return temporary redirects in `_redirects`. The 129 main routing checks and 43 theme-song checks passed locally. Verify the mobile menu, audio playback, partner and sowing destinations on a matched preview. |
| Standalone homepage and schedule | In progress | [Site data](https://github.com/eaglevisiondigital/sowgo/blob/3a3d9e7/public/site-data.js) marks backend and funding totals disconnected. The homepage links mission, service, prayer, contact, social sites and Getting a Grip. Local DOM replay opened the dialog and filtered to the Greece and Lebanon card on main and draft [SowGo #14](https://github.com/eaglevisiondigital/sowgo/pull/14). Test carousel, date and international filters, keyboard, small-screen navigation, external destinations and contact handoff on the exact build. |
| Minden visibility | In progress | With a January 1, 2027 clock, [site.js](https://github.com/eaglevisiondigital/sowgo/blob/3a3d9e7/public/site.js#L8-L14) displayed **Registration Closed** in both the carousel and schedule despite Minden's open setting. The same result occurred on #14 at `892d324`. The printed registration redirects still point to Minden in source. Fix `e9dc118` keeps the historical date and restores the city page link while open. Its regression test also verifies the explicit closed setting and unrelated past events. #14 pins the household URL but changes the on-site time from 11:30 to 11 AM Central. DT should reconcile that detail with the host before adopting it. David alone closes registration. |
| Standalone registration preview | In progress | Main moved `/go` to the Champion Life decision page but the build still required the earlier local target. The QR and partner tests both failed. Fix `919412b` recognizes the current source, sends preview clicks to local pages and preserves all six original redirects. Reconcile #14 after this fix. A local merge check found a conflict in `tools/register-router.test.mjs`. Keep the current decision destination independent from household routing. |
| St Thomas on SowGo | In progress | Main and #14 omit the trip. Fix `7c8288a` adds February 25 to March 1, 2027 between Live Oak and Andalusia with a $200 deposit and the specific link `https://championlifefwb.com/st-thomas/`. All three standalone fixes together passed the QR, Minden status, 200 partner and 151 navigation checks locally. Recheck both the card and dialog against the exact hosted TEST build. |
| Other trips | Unproven | Both schedules list Montgomery Jan 9, Live Oak Feb 20, Andalusia Mar 6, Linden Mar 20, Valdosta Apr 10, Fort Walton Beach May 8, Scotland May 24 to 31 and Jamaica undated. The source has placeholders for team signup. Montgomery, Greece and Lebanon and Live Oak are already inside the advertised 60-day window. Obtain the actual signup destinations or correct that promise. Keep Phenix City and Natchitoches undated until rescheduled. |
| Earlier city pages | In progress | `stlucia/`, `bessemer/`, `huntsville/` and `huntsville/es/` have decision forms and consent controls. Bessemer and Huntsville offer the reader. St Lucia says the book is coming soon. The legacy team links in Champion Life and the date-based closures in SowGo need a common disposition from the outreach lead. Recheck city assignment, inbox, verified claim, free resources, prayer and follow-up in each offered language. |
| Pre-Checklist and Agreement | In progress | [#183](https://github.com/eaglevisiondigital/championlife/pull/183) records a local four-section Minden form, saved response and coordinator review, with an adapter for notifications. The hosted build lacked its dedicated target. Local setup, gateway and database tests passed. Confirm the campaign instance, publish state, signed-out submission, scoped review and one controlled receipt on TEST. |

### Staff, partners and communication

| Check | Status | Evidence and remaining gate |
|---|---|---|
| Church, volunteer, decision and follow-up | Done with evidence on hosted TEST | [#267 evidence and screenshots](https://github.com/eaglevisiondigital/championlife/blob/2c3178f/docs/SOWGO-OUTREACH-ACCEPTANCE.md) and [run 51430375001](https://github.com/eaglevisiondigital/championlife/actions/runs/51430375001) record a Dec 23 password sign-in at `3177eb1`, a saved host church and service, volunteer reference, consented decision, enrollment, first two lessons and a closed task. Reload and repeat preserved progress. Five synthetic staff and invitation checks passed again on draft head `2c3178f`. The hosted user was staff. Public intake and student playback were outside that test. |
| Host invitation | Done with evidence on TEST | #267 records two controlled Gmail receipts for different hosts at 20:19:39 and 20:31:08 UTC. The second used one invitation for two normalized submissions, correct host details, 6 AM prayer and Watch. Retest the final template with approved consent rules. No production worker or continuing delivery was demonstrated. |
| Staff assignment and city scope | In progress | Main and the local inventory repair together passed 47 login, 159 callback, 104 coordinator and 43 workflow checks. Main passed 171 simulated login scenarios. [#206](https://github.com/eaglevisiondigital/championlife/pull/206) adds five preview cases using synthetic identities and a disposable database. Its historical readback records 48 Bessemer links and no verified pastor login. Confirm reviewed Team and Travel and staff access before the city rules, then test actual assigned and unassigned TEST users. |
| Registration export and reports | In progress | [#220](https://github.com/eaglevisiondigital/championlife/pull/220) depends on #206. [Hosted job 146679733113](https://github.com/eaglevisiondigital/championlife/actions/runs/47833929073/job/146679733113) checked four Excel exports against fixtures for 345 Huntsville and 23 Minden households with 1,257 and 81 follow-up blocks. [#217](https://github.com/eaglevisiondigital/championlife/pull/217) covers filters, drill-downs, CSV and print with simulated sign-in. Reconcile both with real TEST roles and recorded attendance. These are fixture counts. |
| People, household and travel | In progress | Main DOM checks passed for People matching, reviewed member creation, household links, campaign staff, volunteer review, travel and participant portal. After the inventory repair, 64 travel, 14 guardian and 10 recovery checks passed in PGlite. After supplying local PostgreSQL 17.11, all ten expiry checks and 14 independent-session travel checks passed. The final-seat race allocated one of eight requests. Verify approval, cancellation, vehicle, driver, guardian, itinerary, manifest and read-only participant view on TEST. No permanent assignment follows from an application. |
| Partner intake and staff review | In progress | Both repositories use the same `outreach-partner.js` blob `e66a5c8`. Twelve local continuation cases passed, plus site-policy, possible-match, financial permission and pagination checks through 100 intakes. An accepted commitment leads to a separate sowing page. [#207](https://github.com/eaglevisiondigital/championlife/pull/207) records a controlled welcome. Verify one hosted partner submission through duplicate handling, staff link, inbox, payment and subsequent tag access as separate outcomes. The commitment menu lists weekly, biweekly, monthly. Distinguish this from #237's monthly-first giving pages. |
| Campaign composer and notices | In progress | Local composer and queue tests passed. #241 separates drafts and checks affirmative follow-up at claim. Review earlier Minden permissions first, then combine #241 with #267 and verify city switching, audience, withdrawal and one inbox copy. The coordinator route requires independent activation. The nine team status messages remain unapproved and disabled under `docs/OUTREACH-TEAM-NOTICE-DELIVERY.md`. See section 9. |

### Fundraising

| Check | Status | Evidence and remaining gate |
|---|---|---|
| Outreach giving lines | In progress | [SowGo sowing](https://github.com/eaglevisiondigital/sowgo/blob/3a3d9e7/public/sow/index.html) retains the GiveHub embed and direct fallback. The held selector has monthly partner, one-time and St Thomas lines. [#268](https://github.com/eaglevisiondigital/championlife/pull/268) uses those three in a design tied to #237. The nonprofit identity candidate passed synthetic tests only. No payment, real merchant configuration or approved legal identity follows from those results. |
| Greece and Lebanon, January 13 to 31, 2027 | Not done | Both schedules show the dates. Champion Life sends visitors to a generic sowing page. SowGo adds `?outreach=greece-lebanon-2027`, which [sow.js](https://github.com/eaglevisiondigital/sowgo/blob/3a3d9e7/public/sow/sow.js) uses only as a reference. It does not select a fund. The held selector lacks this trip. G06 traces the only matching fund to an older nonpublic fixture without an accounting code. David supplies the missing code and Finance and DT must validate the returned catalog and destination before the selector, receipt and ledger can be tested under G06. |
| Fundraising progress | Unproven | Champion Life shows 84% for St Lucia with $1,600 remaining. [#164](https://github.com/eaglevisiondigital/championlife/pull/164) proposes full funding and [#216](https://github.com/eaglevisiondigital/championlife/pull/216) proposes full Bessemer and Huntsville funding plus $320 of $10,000 for Minden. Standalone totals are labeled placeholders. Reconcile actual gifts, reversals and approved budgets with Finance before publishing figures. Both drafts overlap the St Thomas schedule file. Revalidate the inventory pins after choosing final copy. |

## 7. Partner Platform

**In progress.** [#242](https://github.com/eaglevisiondigital/championlife/pull/242) at `f7b4045` remains a draft. The hosted preview served the reviewed files. Its member tests used synthetic identities and an in-memory database. The separate lead receipt and Account Home acceptance result do not establish that a member signed into Partner. Unless specified, the remote acceptance database, hosted member session and production outcomes below remain **unproven**.

### Members and content

| Item | Status | Evidence and next check |
|---|---|---|
| Partner tag and linked person | Done with evidence on fixtures | `20261203160200_partner_platform.sql` uses the existing account link and portal rule. Repeated `partner-platform.test.mjs` on #242 in PGlite. A verified linked partner saw their tenant. A staff role alone, unrelated tag, inactive link and disabled rule each failed to grant access. |
| Tenant choice and revocation | Done with evidence on fixtures | Repeated #242 `partner-access.browser.mjs` on the local isolated build. Four synthetic organizations, 12 directed cross-tenant checks, revocation at refresh and tab return, then restoration. The [hosted job](https://github.com/eaglevisiondigital/championlife/actions/runs/52506141494/job/162440157380) checked deployed assets before and after. Recheck with real acceptance membership. |
| Hosted intake | Done with evidence for one lead | [#242 intake run](https://github.com/eaglevisiondigital/championlife/actions/runs/51447892495) and PR record show one synthetic Remnant Nation submission, one active Lead tag and no corresponding LOCKLIEL contact or donor. Lead and Partner are different tags. |
| Member login and staff receipt | Unproven | With a confirmed, authorized acceptance identity, verify the existing person link, Partner tag and actual authentication event. Open the matching tenant's members area and compare the signed-in response with the visible menu. Have authorized staff verify the saved receipt with `people.read`. Retest sign-out, removal and restoration without duplicating people. See section 3 for #266 and household evidence. |
| Family Hub entry, mobile layout, sign-out | Done with evidence on fixtures | Nine main Chromium checks in `partner-platform.browser.mjs` and a separate #242 run covered tagged navigation, untagged and signed-out pages, choice of tenant, course access, Watch, giving handoff and session end. |
| Watch Live, Bible, notes and sharing | In progress | The browser opened tenant-specific video fixtures, notes and two Bible chapters. #242 scopes navigation and sharing. The original SQL marks a December 2 booklet current. Confirm the active tenant's actual schedule, current booklet, shared landing page, playback and fallback before crediting content delivery. |
| Courses | In progress | The catalog uses tenant-owned courses. `assets/js/partner-courses.js` supports the Grip player and displays an unavailable message for other players. #242 supports clean preview links but predates #273's two-form handling. Retest navigation, both parts and the return to the catalog on a combined review build. |

### Partner giving

| Requirement | Status | Evidence |
|---|---|---|
| Monthly first, then one-time | Done with evidence on the held preview | [#237 preview job](https://github.com/eaglevisiondigital/championlife/actions/runs/52561613363/job/162630019229) passed four routes at two widths. `tools/gp-nmi-readiness/partner-hosted.mjs` checks visual order and destinations on `/give.html`, `/outreach-giving.html`, `/outreach-give/` and `/outreach-partner.html`. |
| No tiers and no suggested amounts | Done with evidence on those four pages | The same check rejects suggested amounts, numbers and tiers. The two links select a frequency and destination. The member's own amount, authorization and collection still need separate proof. |
| Tax language and DBA | Done with evidence on those four pages | The test requires “Eligible gifts are tax-deductible to the extent allowed by law. Test gifts have no tax value.” and “Preview hosted by Living Faith Christian Center INC DBA Champion Life.” Retain the DBA line. The host line alone cannot establish a recipient's tax status. |
| Monthly Partner stream | In progress | The [#268 hosted check](https://github.com/eaglevisiondigital/championlife/actions/runs/51964372346/job/160664624539) verified 72 static checks and six QR destinations with checkout held. The explicitly tagged monthly stream also displayed $2, $5 and $50 presets. Candidate `9d69ad8` removes them only for that stream. Its new check failed before the fix and passed at 375 and 1366 pixels for web, app preview and embedded layouts. The displayed amount starts blank and monthly consent starts unchecked. The Watch slot and build tests passed offline. Hosted correction unproven. DT confirmed the hold until Quick Give #268 is on `main`. All three files are absent from `main`. No stacked PR was opened. |
| Live handoff and recurring management | Unproven | Main `renderGiving` uses the existing giving link or an unavailable message. The browser intercepted the GiveHub form request. The separate `outreach-partner.js` pledge records intent and lists Weekly first. It creates no payment authority. Neither a pledge nor the preview pass proves enrollment, a debit, self-service or receipt. Keep GiveHub in place. |

### Getting a Grip

**Public release done with evidence.** [#273](https://github.com/eaglevisiondigital/championlife/pull/273) merged December 29 at `b65b5a4`. The commission records it live, with LOCKLIEL's unlisted YouTube videos linked from Champion Life and student questions only. The PR records comparison of 60 new prompts with the supplied student copy. Actual unlisted status, playback and accepted student submissions remain **unproven** in this audit.

A local walk compared all 16 forms with `netlify-forms.html`, checked the player and TV links, selected both videos on lesson 6, checked the lesson PDF links and intercepted each submission. It counted **13 lessons, 17 distinct lesson video IDs and 340 answer fields**. Embedded media and network submissions were simulated.

| Lesson | Local status | Observed result |
|---|---|---|
| 1, 2, 3 and 4 | Done with evidence for each | One 20-question worksheet and one video per lesson. The registered field names and page metadata matched. |
| 5, 7, 10 and 11 | In progress for each | One 20-question worksheet and one video each. All four sent lesson 4 as the source page on main. |
| 6 | In progress | Both selectable videos and the single 40-question worksheet worked locally. The same source-page error appeared. |
| 8 and 9 | Done with evidence for each locally | Each has two videos, two forms of 20 questions and separate drafts. Part 2 uses question numbers 41–60 to avoid retired prompts. |
| 12 | In progress | Both public forms and videos are present. Part 1 uses 21–40 and Part 2 retains 1–20. The original Partner database function rejects this lesson. |
| 13 | In progress | The public page activates a video template and 20-question worksheet. Partner left the template hidden after removing page scripts. The original database function also rejects this lesson. |

**Three separate corrections.** The original course row specifies 13 lessons. `20261203160300_partner_courses.sql:42` limits Partner reads and saves to 11. Candidate `b825523` supplies a separate, unapplied forward SQL file that respects both the tenant's course length and the 13-lesson player. Candidate `5eb79e5` displays the configured lesson 13 video and TV link inside Partner without executing public page scripts. Candidate `cb15ab9` corrects all five source-page fields and preserves the current page when restoring an old draft.

On an isolated local copy of current main with the inventory correction `c2dba0a` and those three patches, five database test groups, ten browser checks, four DOM tests and all 16 mock public submissions passed. A separate 390-pixel Chromium walk confirmed all 16 Partner forms sent tenant-scoped mock saves with the correct completion state, including both parts on 8, 9 and 12. The database test reproduced the former refusal, saved and reloaded both halves of lesson 12 and lesson 13, and retained shorter course limits. DT still needs the combined #242 preview, approved acceptance installation, a signed-in student's playback, save, return, completion and independent receipt of the correct public form. A Partner save uses the learner record directly. No external form receipt should be expected from that path.

## 8. Champion Life public site and app

**In progress.** The main build at `b65b5a4` produced 604 files. The sweep covered every published HTML file, including staff shells and files normally hidden by redirects. The table separately accounts for all 56 tracked HTML files outside that build. The results describe the local release artifact. Production delivery, real accounts, external forms, streaming, mailbox receipt and money movement remain **unproven** unless another section records a specific proof.

### What the sweep established

- **Done with evidence locally.** Chromium opened 110 files at 390 and 1,366 pixels, 220 page checks. Browser requests were intercepted from disk with database configuration disabled. No outside service was contacted. Five slow initial navigations completed on longer retries. Neither width had remaining horizontal overflow. The general sweep attempted zero non-GET requests. Separate form simulations intercepted synthetic submissions locally.
- **Done with evidence for route checks.** The source contains 1,876 links. Of those, 1,579 resolved to local destinations, 241 referred to external sites, 54 used other schemes and two lacked a public file. After scripts ran, each width had 2,014 links, including 1,697 resolved local links and the same two missing targets. The hidden organization settings link in People resolves only in tenant preview. Minden's prayer link was a visible defect. Two Family Hub fragments are handled by the app. The Connect partner fragment had no target.
- **Done with evidence for asset checks.** Of 889 declared asset references, all 795 local paths resolved. The rest comprised 91 remote and three other references. All 74 shipped JavaScript files and modules parsed. Local URLs in the 36 stylesheets resolved. No first-party asset request failed on the final sweep. External resources and media requests were deliberately blocked, 96 requests per width.
- **In progress for browser behavior.** One obsolete review page threw a client initialization error at both widths with the SDK blocked. A campaign-email preview exception came from Playwright's service-worker override and disappeared on an isolated repeat without that override. At each width 59 pages warned that the account client was unavailable, the reader reported sign-in unavailable, 14 Grip pages warned about web sharing and Watch reported fullscreen attribute precedence. These warnings do not establish a production incident.
- **In progress for forms.** All 59 source form actions or defaults had a local file or declared function target. The 19 hidden definitions include 18 matching field-name sets for baptism, Dream Team and the 16 Grip forms, plus retired Christmas Dinner. Food alerts declare their own form inline. JavaScript can create additional controls after authorization. The baptism and Dream Team tests rejected empty forms, recovered from simulated HTTP 500 and continued on simulated 200. A success page cannot establish a stored record. The direct partnership HTML added a form at runtime. My Discipleship redirected to the four sign-in forms.
- **Done with evidence on local fixtures.** Of 72 selected scripts under `tools/backend-tests`, 69 passed on main after isolated retries of Partner continuation and mobile menu timing. The other three, `nmi-execution-gateway`, `nmi-gateway` and `outreach-gateway`, stopped at the known prayer library inventory mismatch. All three passed with `c2dba0a`. The menu and navigation checks used local Chromium only and passed 120 and 59 assertions. Separate checks covered Watch, invitation and delivery workers, the payment adapter and the Dream Team event adapter.

### Published pages

Each path is relative to the root of the local build. Counts are source link and form elements, including hidden entries and repeated navigation. **Done with evidence** applies to the stated local observation. **In progress** marks a route with further operational steps. **Unproven** marks a primary function that depends on an untested external destination. For the raw HTML behind a redirect, the route rule takes precedence.

| Published HTML | Links | Forms | Status | Function, evidence and remaining check |
|---|---:|---:|---|---|
| `about.html` | 23 | 0 | Done with evidence | Mission, pastors and visitor navigation. |
| `baptism-interest.html` | 23 | 1 | In progress | Baptism interest and contact choices. Empty form blocked. Simulated error recovered and success opened the thank-you page. |
| `baptism-thank-you.html` | 11 | 0 | Done with evidence | Baptism confirmation reached on synthetic success. Office receipt unproven. |
| `bessemer/index.html` | 38 | 1 | In progress | Decision registration, sign-in and next steps. October 10 campaign. Reader eligibility tested separately. |
| `booklets/be-it-unto-me/index.html` | 0 | 0 | Done with evidence | December 16 sermon highlights, reading sections and scripture references. |
| `booklets/light-be-part-three/index.html` | 0 | 0 | Done with evidence | Six-page sermon booklet. Next-page clicks and keyboard return checked in Chromium. |
| `booklets/light-be-part-two/index.html` | 0 | 0 | Done with evidence | Six-page sermon booklet. Next-page clicks and keyboard return checked in Chromium. |
| `booklets/rich-refreshed-blessed-part-four/index.html` | 0 | 0 | Done with evidence | Six-page sermon booklet. Next-page clicks and keyboard return checked in Chromium. |
| `booklets/rich-refreshed-blessed-part-three/index.html` | 0 | 0 | Done with evidence | Six-page sermon booklet. Next-page clicks and keyboard return checked in Chromium. |
| `booklets/when-jesus-showed-up/index.html` | 0 | 0 | Done with evidence | December 13 sermon highlights, three topics and conclusion. |
| `classroom-check-in.html` | 3 | 0 | In progress | Family check-in, nearby arrival and QR. Account unavailable state on main. See section 4 for the newer TEST build. |
| `connection-card.html` | 24 | 1 | In progress | First and return visits, prefill and confirmation. Eight local HTTP cases for the intake function. See section 2. |
| `contact.html` | 26 | 0 | Done with evidence | Phone, office email, map and service contact links. Mobile menu checked. No call or mail placed. |
| `daily-supplements.html` | 27 | 0 | Done with evidence | Daily Word and Monday through Friday. Each of the six tabs opened the matching panel at both widths. |
| `decision-card.html` | 23 | 1 | In progress | Decision, baptism interest and follow-up. Guest form and challenge configuration in section 2. |
| `dot.html` | 14 | 0 | In progress | Quick links at /connect and /dot. Partner shortcut missed its anchor. Fix 3175185. |
| `dream-team-signup.html` | 23 | 1 | In progress | Serving application. Empty form blocked. Simulated error recovered and success opened Dream Track access. |
| `dream-team-thank-you.html` | 25 | 0 | Done with evidence | Standalone confirmation renders. Current signup continues to Dream Track access. |
| `dream-track-1.html` | 10 | 0 | In progress | Dream Track Intro. Watch progress, worksheet, saved answers and advancement are account dependent. |
| `dream-track-2.html` | 10 | 0 | In progress | God’s Dream. Watch progress, worksheet, saved answers and advancement are account dependent. |
| `dream-track-3.html` | 10 | 0 | In progress | New Birth. Watch progress, worksheet, saved answers and advancement are account dependent. |
| `dream-track-4.html` | 10 | 0 | In progress | Holy Spirit. Watch progress, worksheet, saved answers and advancement are account dependent. |
| `dream-track-5.html` | 10 | 0 | In progress | Healing. Watch progress, worksheet, saved answers and advancement are account dependent. |
| `dream-track-6.html` | 10 | 0 | In progress | Abundant Life. Watch progress, worksheet, saved answers and advancement are account dependent. |
| `dream-track-7.html` | 10 | 0 | In progress | Church Government. Watch progress, worksheet, saved answers and advancement are account dependent. |
| `dream-track-access.html` | 10 | 0 | In progress | Enrollment, code and sign-in prompt. Shared course script requires 95% watched and 16 of 20 mastered. |
| `dream-track-invite.html` | 10 | 0 | In progress | Invite acceptance and return to My Discipleship. Inbox and enrollment pending. |
| `dream-track.html` | 10 | 0 | In progress | Seven-lesson overview and sign-in. Local learner fixtures covered progress and account changes. |
| `events.html` | 23 | 0 | In progress | Sunday 10:30, Wednesday 6:30 and weekday prayer cards. Christmas Dinner registration closed. See section 5 for the duplicate report. |
| `family-hub.html` | 9 | 0 | In progress | Household, calendars, giving and staff links by grant. Local Family Hub checks passed. Calendar and Dream Team fragments are app states. |
| `food.html` | 32 | 1 | In progress | Pickup calendar and alert form. Five legacy DOM tests pass with older hours. Section 5 covers the January correction. |
| `getting-a-grip-1.html` | 29 | 1 | In progress | How to Become a Christian. Video and worksheet. See section 7. |
| `getting-a-grip-10.html` | 29 | 1 | In progress | How to Grow and Develop Your Faith. Video and worksheet. See section 7. |
| `getting-a-grip-11.html` | 29 | 1 | In progress | How to Experience the Abundant Life. Video and worksheet. See section 7. |
| `getting-a-grip-12.html` | 33 | 2 | In progress | How to Be an Overcomer. Two videos and two worksheet forms. See section 7. |
| `getting-a-grip-13.html` | 28 | 1 | In progress | How to Serve God. Video and worksheet. See section 7. |
| `getting-a-grip-2.html` | 29 | 1 | In progress | How to Be Sure You Are a Christian. Video and worksheet. See section 7. |
| `getting-a-grip-3.html` | 29 | 1 | In progress | How to Develop Your Relationship with God. Video and worksheet. See section 7. |
| `getting-a-grip-4.html` | 29 | 1 | In progress | How to Talk to God. Video and worksheet. See section 7. |
| `getting-a-grip-5.html` | 29 | 1 | In progress | How to Hear from God. Video and worksheet. See section 7. |
| `getting-a-grip-6.html` | 29 | 1 | In progress | How to Obey God. Video and worksheet. See section 7. |
| `getting-a-grip-7.html` | 29 | 1 | In progress | How to Experience God's Love and Forgiveness. Video and worksheet. See section 7. |
| `getting-a-grip-8.html` | 33 | 2 | In progress | How to Be Filled with the Holy Spirit. Two videos and two worksheet forms. See section 7. |
| `getting-a-grip-9.html` | 33 | 2 | In progress | How to Be Sure You Are Filled with the Spirit. Two videos and two worksheet forms. See section 7. |
| `getting-a-grip.html` | 39 | 0 | In progress | Thirteen lesson links, workbook and saved progress. Verify student playback and submission. |
| `give.html` | 26 | 0 | In progress | Open Giving, SowGo and Manage Account links. Keep the current destination until the section 1 gate. |
| `giving-dashboard.html` | 24 | 0 | Unproven | GiveHub dashboard frame, logout and phone redirect logic. Remote account session blocked. |
| `giving-portal.html` | 24 | 0 | Unproven | GiveHub donation frame and direct fallback. No payment interaction. |
| `guest-dream-track.html` | 11 | 0 | In progress | Guest invitation, join and change-email controls. Requires a valid invitation. |
| `guest-visit-connection-card.html` | 23 | 1 | In progress | Legacy guest visit form. Extensionless route redirects to the current Connection Card. |
| `huntsville/es/index.html` | 40 | 1 | In progress | Spanish decision form, language switch and next steps. Keyboard menu checked. |
| `huntsville/index.html` | 40 | 1 | In progress | English decision form, language switch and resources. Local registration DOM fixtures passed. |
| `index.html` | 48 | 0 | Done with evidence | Home, services, first visit, worship, giving, ministry and outreach links. External outcomes separate. |
| `kids.html` | 23 | 0 | Done with evidence | Champion Kids ages, groups and visitor information. Check-in is a separate application. |
| `king-kind-reader.html` | 2 | 0 | In progress | Registered reader and private download. Signed-out fallback observed. See the gift reader review. |
| `manage-giving-2.html` | 23 | 0 | Unproven | Legacy GiveHub login wrapper. External session, device framing and account changes were not exercised. |
| `manage-giving-3.html` | 23 | 0 | Unproven | Legacy GiveHub login wrapper. External session, device framing and account changes were not exercised. |
| `manage-giving-4.html` | 23 | 0 | Unproven | Legacy GiveHub login wrapper. External session, device framing and account changes were not exercised. |
| `manage-giving-5.html` | 23 | 0 | Unproven | Legacy GiveHub login wrapper. External session, device framing and account changes were not exercised. |
| `manage-giving.html` | 24 | 0 | Unproven | Legacy GiveHub login wrapper. External session, device framing and account changes were not exercised. |
| `member-intake.html` | 2 | 0 | In progress | Self-service details and household links. Member intake suite passed 16 local cases across member and staff views. |
| `minden-serve.html` | 5 | 1 | In progress | Minden volunteer availability, travel and application reference. Local form and staff cases in section 5. |
| `minden/index.html` | 6 | 1 | In progress | Decision, contact consent, prayer and question links. Missing prayer target fixed in 57b87a8. Registration stays open. |
| `ministries.html` | 30 | 0 | Done with evidence | Ministry directory, age groups, serving and daily studies. |
| `my-discipleship.html` | 24 | 0 | In progress | Signed-out path reached the legacy sign-in rewrite and then /account/champion-life/sign-in. Saved progress needs login. |
| `my-serving.html` | 3 | 0 | In progress | Personal team shifts and availability. Local schedule cases passed. |
| `netlify-forms.html` | 0 | 19 | Done with evidence | Hidden host form definitions only. No visible content by design. Nineteen declarations compared below. |
| `next-steps.html` | 31 | 0 | Done with evidence | Seven pathways covering cards, Dream Track, prayer, baptism, serving and discipleship. |
| `outreach-backend-acceptance-2026.html` | 1 | 0 | In progress | Retired acceptance login, dashboard and partner review. SDK failed offline. Nonapproved target removed from proposed public build in 23037e9. |
| `outreach-give/index.html` | 23 | 0 | Unproven | Legacy embedded outreach giving at a separate directory URL. Check the intended public route before cutover. |
| `outreach-giving.html` | 23 | 0 | In progress | Forced redirect to SowGo sowing. Archived HTML still contains a legacy giving frame. |
| `outreach-partner.html` | 0 | 0 | In progress | Forced redirect to SowGo partnership. Older form passed twelve synthetic continuation cases. |
| `outreach-prechecklist.html` | 0 | 0 | In progress | Campaign agreement and checklist. Missing-link state observed. Submission and notification fixtures passed. |
| `outreach-register.html` | 0 | 0 | In progress | Household and attendee registration. Generic URL needs a campaign. Minden uses its campaign query in section 5. |
| `outreach-team.html` | 2 | 0 | In progress | Team itinerary and travel details. Missing-event-link prompt. Local member, household and travel fixtures passed. |
| `outreach-theme-song.html` | 3 | 0 | Done with evidence | Outreach theme player and download controls. Asset and markup suite passed 43 checks. Playback unproven. |
| `outreach.html` | 51 | 0 | In progress | Trips, serving, media, partner and sowing links. Local routing suite passed 129 checks. St Thomas update in section 5. |
| `partner-platform.html` | 0 | 0 | In progress | Partner access, courses, Watch and giving. Unavailable state without membership. See section 7. |
| `plan-your-visit.html` | 25 | 0 | Done with evidence | Service times, directions, visitor expectations and Connection Card link. |
| `prayer-confessions.html` | 121 | 0 | Done with evidence | 48 confession cards. Take Dominion narrowed results to one. A missing term showed zero. Clearing restored 48. |
| `prayer.html` | 28 | 1 | In progress | Morning prayer, archive, library and request. Four widget checks passed. See section 2 for routing and delivery. |
| `privacy.html` | 23 | 0 | Done with evidence | Privacy text and legal navigation. Content accuracy requires owner review. |
| `sermon-notes.html` | 34 | 0 | In progress | Latest booklet label was December 16. Six packaged booklets and archive links checked. Confirm current sermon selection. |
| `serve-teams.html` | 5 | 1 | In progress | Team scheduling, requirements and assignments. Eight team-serving DOM cases. Account unavailable state observed. |
| `st-thomas/index.html` | 2 | 1 | In progress | Trip signup, deposit acknowledgment, saved result and giving handoff. Payment attribution in section 5. |
| `staff-classroom-check-in.html` | 4 | 0 | In progress | Station, staff and teacher check-in entry. See section 4 for all TEST screens. |
| `staff-classroom-import.html` | 3 | 1 | In progress | Planning Center import, file review and staff gate. No real roster imported. |
| `staff-dream-track.html` | 7 | 0 | In progress | Learners, invitations, progress and badge decisions. Local staff script passed 21 assertions. |
| `staff-guests.html` | 5 | 0 | In progress | Visits, decisions, prayer, follow-up, notices and team access. Fifteen local access cases. See section 2. |
| `staff-home.html` | 1 | 1 | In progress | Role-based staff navigation and start preference. Thirteen staff-section tests passed. |
| `staff-member-intake.html` | 4 | 0 | In progress | Staff member and household editor. Sixteen intake cases across both views. |
| `staff-outreach-access.html` | 6 | 0 | In progress | Outreach access setup, person selection and permission changes. Local setup and access tests passed. |
| `staff-outreach-campaign-email.html` | 8 | 1 | In progress | Campaign recipients, draft, preview and approval. Ten DOM cases. Delivery in section 9. |
| `staff-outreach-partners.html` | 1 | 0 | In progress | Partner intake review, linking, tasks, financial presentation and paging. Fourteen denial cases plus 0, 1, 50, 51 and 100 records. |
| `staff-outreach-prechecklist.html` | 7 | 0 | In progress | Checklist submissions, campaign scope and staff permissions. Local setup checks passed. |
| `staff-outreach-registration.html` | 6 | 0 | In progress | Roster, walk-up registration, check-in, decisions and follow-up. Local registration suite passed. |
| `staff-outreach-team-travel.html` | 7 | 0 | In progress | Team selection, household and person review, travel and notices. Local team and household cases passed. |
| `staff-outreach-volunteers.html` | 8 | 0 | In progress | Volunteer applications, assignment and status. Local volunteer tests passed. |
| `staff-people.html` | 11 | 0 | In progress | People search, record review and follow-up. Six access cases. Organization settings link is hidden outside tenant preview. |
| `staff-serving.html` | 3 | 0 | In progress | Serving schedule for the selected person. A missing person produces the return-to-People prompt. |
| `staff-team-serving.html` | 4 | 0 | In progress | Team rosters and schedules. Shared serving controls covered in local tests. |
| `stlucia/index.html` | 35 | 1 | In progress | St Lucia registration, claim and next steps. Shared service links checked. Campaign-specific receipt unproven. |
| `tap/index.html` | 24 | 0 | Done with evidence | Quick links for notes, Watch, connection, prayer, outreach, giving and serving. External links remain unverified. |
| `tenant-account-finish.html` | 1 | 1 | In progress | Callback, password setup and return destination. Simulated finish and account checks passed. |
| `tenant-account-home.html` | 0 | 0 | In progress | Account navigation, family, staff and personal areas. 21 local account checks. See section 3. |
| `tenant-account-legacy.html` | 1 | 0 | In progress | Route adapter for legacy logins. Verified the redirect chain from My Discipleship. |
| `tenant-account-sign-in.html` | 1 | 4 | In progress | Email, code, password and setup forms. Eight local sign-in cases. No named sign-in implied. |
| `terms.html` | 23 | 0 | Done with evidence | Online giving terms, voluntary donations and legal links. Owner review remains separate. |
| `watch.html` | 13 | 1 | In progress | Service selection, external players, Bible, notes, sharing and TV controls. Four bridge checks and ten live-discovery fixtures. |
| `youth.html` | 23 | 0 | Done with evidence | Youth ministry, age range and public information. Private schedules need account evidence. |

### Routes, exclusions and fixes

All 51 local rewrite and redirect targets resolved. The 57 rules in `_redirects` consist of 48 rewrites, three permanent redirects and six temporary redirects. All six temporary routes are SowGo giving or partner aliases. The 48 include nine forced legacy login rewrites. The main manifest has no independent `/start` page or matching rule. See section 2 for the Guest candidate.

| Main finding | Status | Separate fix and verification |
|---|---|---|
| `minden/index.html:152` used a missing prayer page | In progress | `57b87a8` links to `/prayer.html#prayer-request`. The test failed before and then verified both the published path and the actual prayer form. Coordinate with the two other Minden edits in section 5. |
| `dot.html:4` used a nonexistent outreach anchor | In progress | `3175185` uses the existing SowGo partner destination. The corrected link matches Outreach and keeps the Connection Card. This also covers `/connect` and `/dot`. Retest the inventory alongside `c2dba0a` and the food and trip changes. |
| Release manifest included the obsolete acceptance review | In progress | `23037e9` excludes that page, its script and its stylesheet from the public bundle. The old script addressed a project outside the approved scope. Source retained. The build test failed before and passed after. |

The three fixes plus `c2dba0a` produced **601 files and 109 HTML pages** locally. The combined inventory passed 206 checks with all 449 historical paths and 84 SQL files accounted for. No production publication followed.

### Tracked HTML outside the public build

Forty-six of the 56 files appear in the payment preview manifest. Local form, donor, report and payment interface suites passed against fixtures. No operational credit follows from the preview alone. The comparison used `git ls-files '*.html'` and the public, tenant and payment preview manifests under `tools/site-build`. The locations below explain the missing public routes. A preview listing is evidence of packaging scope only. It gives no permission to publish a payment, staff or setup page.

| Other HTML file | Status | Intended function and evidence |
|---|---|---|
| `checkout.html` | In progress | Checkout. Preview manifest only. |
| `discipleship-login.html` | Done with evidence | Discipleship login is rewritten to tenant-account-legacy. Local login tests passed. |
| `form.html` | In progress | Champion Life Form. Preview manifest only. |
| `nmi-giving.html` | In progress | Giving entry. Preview manifest only. |
| `outreach-login.html` | Done with evidence | Outreach login is rewritten to tenant-account-legacy. Local outreach login and callback fixtures passed. |
| `payment-history.html` | In progress | Payment History. Preview manifest only. |
| `staff-finish-signup.html` | Done with evidence | Staff setup is rewritten to tenant-account-legacy. The original file is limited to named preview builds. |
| `staff-form-builder.html` | In progress | Form Builder. Preview manifest only. |
| `staff-form-submissions.html` | In progress | Form Submissions. Preview manifest only. |
| `staff-forms.html` | In progress | Forms. Preview manifest only. |
| `staff-giving-batch.html` | In progress | Batch Detail. Preview manifest only. |
| `staff-giving-batches.html` | In progress | Batches & Reconciliation. Preview manifest only. |
| `staff-giving-donor-report.html` | In progress | Giving Donor Report. Preview manifest only. |
| `staff-giving-donor.html` | In progress | Donor Detail. Preview manifest only. |
| `staff-giving-donors.html` | In progress | Donors. Preview manifest only. |
| `staff-giving-fund-report.html` | In progress | Giving Fund Report. Preview manifest only. |
| `staff-giving-funds.html` | In progress | Funds. Preview manifest only. |
| `staff-giving-gift.html` | In progress | Gift Detail. Preview manifest only. |
| `staff-giving-gifts.html` | In progress | Gifts. Preview manifest only. |
| `staff-giving-manual.html` | In progress | Manual Entry. Preview manifest only. |
| `staff-giving-merchants.html` | In progress | Merchant Configuration. Preview manifest only. |
| `staff-giving-mid-report.html` | In progress | Giving by destination. Preview manifest only. |
| `staff-giving-overview.html` | In progress | Giving Overview. Preview manifest only. |
| `staff-giving-pastor.html` | In progress | Giving Pastor. Preview manifest only. |
| `staff-giving-pledge-report.html` | In progress | Giving Pledge Report. Preview manifest only. |
| `staff-giving-pledge.html` | In progress | Pledge Detail. Preview manifest only. |
| `staff-giving-pledges.html` | In progress | Pledges. Preview manifest only. |
| `staff-giving-reconciliation-report.html` | In progress | Giving Reconciliation Report. Preview manifest only. |
| `staff-giving-recurring.html` | In progress | Recurring Giving. Preview manifest only. |
| `staff-giving-recurringdetail.html` | In progress | Recurring Detail. Preview manifest only. |
| `staff-giving-report.html` | In progress | Giving Report. Preview manifest only. |
| `staff-giving-reports.html` | In progress | Giving Reports. Preview manifest only. |
| `staff-giving-statement.html` | In progress | Giving Statement. Preview manifest only. |
| `staff-giving-statements.html` | In progress | Giving Statements. Preview manifest only. |
| `staff-giving-summary.html` | In progress | Giving Summary. Preview manifest only. |
| `staff-nmi-execution.html` | In progress | Staff payment execution. Preview manifest only. |
| `staff-payment-issues.html` | In progress | Payment Issues. Preview manifest only. |
| `staff-payment-method-management.html` | In progress | Payment Method Management. Preview manifest only. |
| `staff-payment-methods.html` | In progress | Payment Methods. Preview manifest only. |
| `staff-payment-operations.html` | In progress | Payment operations. Preview manifest only. |
| `staff-payment-providers.html` | In progress | Merchant Configuration. Preview manifest only. |
| `staff-payment-reconciliation.html` | In progress | Payment Reconciliation. Preview manifest only. |
| `staff-payment-recurring.html` | In progress | Payment Recurring. Preview manifest only. |
| `staff-payment-refund.html` | In progress | Payment Refund. Preview manifest only. |
| `staff-payment-routing.html` | In progress | Routing Matrix. Preview manifest only. |
| `staff-payment-session.html` | In progress | Payment Session. Preview manifest only. |
| `staff-payment-transaction-detail.html` | In progress | Payment Transaction Detail. Preview manifest only. |
| `staff-payment-transactions.html` | In progress | Transaction Detail. Preview manifest only. |
| `staff-payment-work.html` | In progress | Payment Work. Preview manifest only. |
| `supabase/templates/outreach-sign-in.html` | Done with evidence | Outreach sign-in template. See section 9. |
| `supabase/templates/tenant-confirmation.html` | Done with evidence | Account confirmation template. See section 9. |
| `supabase/templates/tenant-invite.html` | Done with evidence | Invitation template. See section 9. |
| `supabase/templates/tenant-magic-link.html` | Done with evidence | Tenant sign-in template. See inbox checks in section 9. |
| `supabase/templates/tenant-recovery.html` | Done with evidence | Account recovery template. See section 9. |
| `tenant-owner-invite.html` | Done with evidence | Organization owner invitation belongs to the tenant preview manifest. The ordinary staff link stays hidden. |
| `tools/backend-tests/fixtures/giving-legacy-report.html` | Done with evidence | Legacy report fixture used by backend tests. |

### Browser components

The table covers the 68 published scripts and six Watch modules. Names omit `.js` under `assets/js` unless a different directory is shown. Local checks include the script syntax review. A successful import or a visible control cannot establish the remote result.

| Component files | Status | Function and evidence |
|---|---|---|
| `site`, `js/site.js` | Done with evidence locally | The shared public menu handled keyboard navigation, Escape, focus, layout changes, service-time shortcuts and outreach destinations. The second file at the root is packaged but was not a direct dependency in the scanned HTML. |
| `supabase-config`, `champion-life-auth`, `tenant-account-routing`, `tenant-account-legacy`, `tenant-account-finish`, `tenant-account-password`, `tenant-account-sign-in`, `tenant-account-home` | In progress | Login, callback, password and Home simulations passed. Named accounts, project selection and hosted authentication remain separate in section 3. |
| `staff-contact-rows`, `staff-sections`, `staff-portal`, `staff-session`, `outreach-staff-common`, `outreach-staff-session`, `outreach-people`, `member-intake`, `family-hub`, `giving-utils` | In progress | Contact presentation, grants, session changes, person scope, intake, household and giving links. Six contact-row cases and 188 outreach-session assertions passed. |
| `connection-card`, `guest-flow-config`, `guest-flow-public`, `guest-team-navigation`, `staff-guests` | In progress | Visit, decision and prayer forms, challenge and staff routing. The local Guest tests and the hosted gaps in section 2 are distinct. |
| `dream-track-common`, `dream-track-dashboard`, `dream-track`, `guest-dream-track`, `staff-dream-track` | In progress | Course, progress and invitation fixtures passed, including staff review. New and returning recipients still require delivery and enrollment proof. |
| `grip-course`, `king-kind-reader`, `partner-platform`, `partner-platform-access`, `partner-platform-navigation`, `partner-courses` | In progress | Three Grip DOM checks, reader tests and Partner simulations. The course module loads dynamically in Partner. See section 7. |
| `classroom-checkin-family`, `classroom-checkin-profile`, `classroom-checkin-print`, `classroom-checkin-qr`, `vendor/qrcode-generator`, `classroom-checkin-room-configuration`, `classroom-checkin-staff`, `classroom-checkin-import` | In progress | Family, staff, room, print, QR and import. Seven main branding and logo tests passed. The 20-screen TEST build in section 4 is a different revision. |
| `staff-serving`, `staff-team-serving`, `my-serving`, `serve-teams` | In progress | Authorized schedule, team assignment, availability and personal shifts. Serving DOM checks passed. |
| `outreach-acceptance-review` | Not done on main | The default manifest still publishes the obsolete acceptance interface. Candidate `23037e9` excludes it. |
| `outreach-partner`, `staff-outreach-partners`, `staff-outreach-access`, `outreach-campaign-email` | In progress | Partner intake, review, grants and email drafting. Simulated continuation, staff, access and draft tests passed. |
| `outreach-prechecklist-navigation`, `outreach-prechecklist-template`, `outreach-prechecklist-public`, `outreach-prechecklist-staff` | In progress | Campaign selection, agreement, submission and review. Local scope and handler checks passed. |
| `outreach-registration-form`, `outreach-registration-decisions`, `outreach-registration-public`, `outreach-registration-staff` | In progress | Household, attendees, decisions, staff lookup and check-in. Registration and Huntsville fixtures passed. |
| `minden-volunteer`, `staff-outreach-volunteers`, `outreach-team-portal`, `outreach-team-travel` | In progress | Application, staff decisions, household and traveler data. Local volunteer, travel and St Thomas review cases passed. |
| `theme-song`, `watch-live-config`, `watch-live`, `worship/{bible,config,core,engagement,public-bridge,watch}.mjs` | In progress | Media markup, discovery, gathering selection and Bible and note controls. The two legacy Watch scripts had no direct HTML reference. Playback, external sharing and TV handoff remain unproven. |

**Done with evidence for packaging.** The remaining files comprised 36 stylesheets, 115 PDFs, 190 images, 68 Scripture JSON files, nine food artwork chunks, one audio file and `_redirects`. All local stylesheet URLs resolved. Three stylesheets had no direct HTML reference, `assets/css/styles-base-20260915.css`, `assets/css/outreach-login.css` and `css/styles.css`. Direct reference counts exclude imports. Packaging checks do not grade the contents of each PDF, captions, accessibility or media playback.

### Server functions

The first five entries are the four files under `netlify/functions` and the route handler under `netlify/edge-functions`. The other 22 names map to `supabase/functions/<name>/index.ts` and their adjacent handlers. The source tree also contains ten shared helpers and 24 supporting files, covering intake, data validation, notices, receipts, provider interfaces and payment operations. All checks below used local fixtures or source inspection. Hosted invocation, schedules, actual destination, inbox receipt and production execution each require independent proof.

| Function | Status | Evidence and limits |
|---|---|---|
| `dream-track-auth.mjs` | Done with evidence locally | Synthetic request returned 303 to the account enrollment page. |
| `guest-intake.mjs` | In progress | Eight HTTP cases passed. The public Connection Card targets this function. See section 2 for acceptance. |
| `submission-created.mjs` | In progress | Dream Team signup bridge passed nine event checks, 29 database checks and five UI checks with the inventory correction. |
| `youtube-live.js` | Done with evidence locally | Ten discovery and fallback tests. A live broadcast was not opened. |
| `dream-track-protect.js` | Done with evidence in source | Passes the public course shell through. Account and enrollment decisions belong to the course routines. |
| `classroom-contact-email-worker` | In progress | Local worker checked enablement, selected recipient and retries. Parent delivery remains open. |
| `dream-track-invite` | In progress | Simulated existing and new account delivery, return URL and failure behavior passed. |
| `forms-file-access` | In progress | File access and error fixtures in `forms-gateway.test.mjs`. Preview surface only. |
| `forms-submit` | In progress | Local form renderer and submission handler tests. Published form acceptance remains open. |
| `guest-flow-delivery` | In progress | Disposable database and mock delivery checked staff prayer routing, follow-up and invitation. |
| `guest-flow-submit` | In progress | Guest challenge, form and error fixtures. See section 2 for each registration outcome. |
| `invite-setup-confirmations` | In progress | Seven worker tests. Check sender and inbox by organization. |
| `nmi-giving` | In progress | Simulation covered order creation, decline and recovery after `c2dba0a`. No live transaction. |
| `nmi-giving-webhook` | In progress | Synthetic event handling and duplicate cases passed. Actual signed handoff is graded in section 1. |
| `outreach-campaign-email` | In progress | Ten worker cases plus ten campaign UI tests. No message sent. |
| `outreach-partner-submit` | In progress | `gateway-http.test.mjs` and isolated outreach database checks. Public partnership redirects to SowGo. |
| `outreach-prechecklist-submit` | In progress | Local checklist gateway and notification checks. Confirm the intended campaign and receipt. |
| `outreach-registration-confirmations` | In progress | Fourteen local confirmation cases across creation and retry. No inbox credit. |
| `outreach-registration-submit` | In progress | Challenge, consent and registration gateway fixtures passed. See section 5 for the household walk. |
| `outreach-team-notices-webhook` | In progress | Local webhook parsing and reconciliation checks. Real event arrival unproven. |
| `outreach-team-notices-worker` | In progress | Local enablement, reservation and retry cases. No real notice issued. |
| `outreach-volunteer-coordinator-worker` | In progress | Synthetic coordinator routing and delivery handler tests. Check the active lane and mailbox. |
| `outreach-volunteer-submit` | In progress | Local validation, duplicate and application checks. Staff review is a separate step. |
| `payments-nmi` | In progress | Local gateway cases passed with the inventory repair. Staff execution remains held. |
| `payments-nmi-webhook` | In progress | The adapter suite passed 52 local checks, including simulated callbacks and the held state. Actual handoff remains unproven. |
| `payments-webhook` | Not done | This earlier boundary explicitly returns unavailable while verification remains unconfigured. |
| `serve-delivery` | In progress | A local scheduling transaction produced synthetic request and reminder content. See section 9 for inbox evidence. |

### Bookstore and app

| Component | Status | Evidence and next check |
|---|---|---|
| Bookstore page, product lookup, stock and cart | Unproven | No retail route or approved catalog found in the 166 tracked HTML files on main, `tools/site-build/public-files.json`, redirects or PR search. [Kingdom Propel's Church Bookstore reference](https://github.com/eaglevisiondigital/kingdompropel/blob/b4b90f063d4b8706dfd5fa78bb8466f3a171c9bb/giving/index.html#L38) describes a payment use case. LOCKLIEL's digital product administration belongs to that tenant. Locate the Champion Life catalog and entry point before assigning coverage. |
| DVD prices | Not done | David must specify and approve the price and currency for each DVD or set. No approved price sheet found. |
| Small Packaged Items prices | Not done | David must identify included products, the sale unit and approved price and currency for each. Leave unpriced items unavailable for purchase. |
| Purchase classification | Done with evidence in source | Migration `20261019002853` maps purchases to merchandise. The checkout design excludes these lines from charitable credit. The sample in `docs/GIVING-GIV-3A-PROVIDER-FOUNDATION.md` is a test case. Inventory is deferred. |
| Checkout, receipt, fulfillment, returns and sales reconciliation | Unproven | `checkout.html:17–18` is disabled in the preview build and absent from the public manifest. After catalog approval and payment readiness, verify a TEST order, quantities, total, separate purchase receipt in an inbox, fulfillment, reversal, inventory and ledger against the same order. No sale attempted. |
| King Kind gift reader | In progress | [#250](https://github.com/eaglevisiondigital/championlife/pull/250) added Minden eligibility. Local `king-kind-reader-safety.test.mjs` and `minden-king-kind-access.test.mjs` passed source, link and simulated database checks. The reader checks the private PDF, uses a 15-minute link and requires explicit personal-use acknowledgment before download. Verify the 83-page upload, English and Spanish notices, resume and download on iPhone Safari and Android Chrome per `docs/king-kind-reader-release-checklist.md`. It is free. |
| My Champion Life mobile web | Done with evidence on fixtures | [#257](https://github.com/eaglevisiondigital/championlife/pull/257) recorded seven synthetic sessions at 320 and 390 pixels. All 21 `tenant-account-home.dom.mjs` checks passed locally on the integration copy, covering profile, giving, discipleship, teams, family, Kids, Youth, Outreach, Partner, staff navigation and account switching. See section 3 for #266. Hosted member use and production remain unproven. |
| Installable web app and offline use | Unproven | No app manifest, service-worker registration or offline build found in the reviewed release files. Mobile navigation alone cannot establish installation, offline use or background notifications. |
| App previews and native releases | In progress | [#268](https://github.com/eaglevisiondigital/championlife/actions/runs/51964372346/job/160664624539) checked a held small-screen WebView design at `/q/app/` without checkout. #270 has an Android test build under `tools/kids-arrival/android/` with simulated arrivals (section 4). Physical delivery and public iOS and Android releases remain unproven. Keep native delivery last. |

## 9. Transactional email

**In progress.** A successful API response, a queue row and an in-app notice each stop short of inbox delivery. The tables grade the named version and environment. Each listed variation needs its own result. Unless a row states otherwise, acceptance inbox, current hosted delivery and production delivery are each **unproven**. No message was sent in this audit.

### Inbox evidence that can be credited

| Message and environment | Status | Evidence and boundary |
|---|---|---|
| First guest submission and delivery, Jan 1 | Done with evidence | Gmail INBOX on January 1 UTC at 09:10:12 and 15:28:09, reference endings `6bcd190` and `e89002a`. The welcome HTML contained two image tags, logo markup and directions. David’s visual ruling is pending. |
| Team first-visit alert, Jan 1 | Done with evidence | INBOX at 09:10:13 and 15:28:10 UTC, endings `baef470` and `7c63a21`. Each arrived one second after the matching welcome. Both contained the private guest site hostname. This proves a team message reached the controlled inbox, not distribution to every staff member. |
| Guest Team sign-in, Jan 1 | Done with evidence for inbox | Four Champion Life Acceptance code messages at 09:58:06, 15:28:56, 15:49:09 and 18:24:41 UTC. Message endings `a875e4e`, `d73e871`, `e1418bf`, `64994fd`. No code was used or recorded. Confirm the branded entry page, intended identity and return. |
| First guest welcome, older preview | Done with evidence | [#207](https://github.com/eaglevisiondigital/championlife/pull/207) at `83f839a`, Dec 7, one message in a dedicated inbox. The video slot still said it awaited David's link. This cannot approve the #278 artwork. |
| Second guest invitation, older preview | Done with evidence | #207 recorded a separate received HTML and text message with the returning guest link. This version points to `/dream-track-access.html`. The current delivery worker uses `/guest-dream-track.html`. |
| SowGo monthly partner welcome, older preview | Done with evidence | #207 recorded one received message for an accepted partner signup. The draft used disposable SQL and an outreach sender for all three templates. Prove current partner enrollment and each lane sender separately. |
| Service invitation after a consented decision, TEST | Done with evidence | [#267](https://github.com/eaglevisiondigital/championlife/pull/267), `docs/SOWGO-OUTREACH-ACCEPTANCE.md`. Dec 23 Gmail received the River invitation at 20:19:39 UTC after a retry and Harbor at 20:31:08 UTC without intervention. Two normalized registration pairs yielded one message per host. The HTML showed the SowGo logo, service details and Watch link for 6 AM prayer. No permanent scheduler was proven. |
| Minden volunteer receipt, historical public run | Done with evidence | [#163](https://github.com/eaglevisiondigital/championlife/pull/163) documents one matching Gmail Message-ID in the owner's inbox. This was the volunteer application, separate from the household registration receipt. An acceptance rerun on the current build remains unproven. |

All eight January 1 messages above came from the lane address `connect@auth.championlifefwb.com`. The two guest pairs align with database times and preceded v7. Their receipt cannot certify v7 or a particular template commit. All times refer to stored inbox evidence, not a send by this audit. Do not reuse the recipient, send personal mail or activate pending targets. Require the appropriate branded lane, visible sender, plain text alternative, correct links and a dated inbox observation for every remaining variant.

### Authentication and accounts

Each of the four Auth files under `supabase/templates/` has a Champion Life and a SowGo rendering. [#259](https://github.com/eaglevisiondigital/championlife/pull/259) recorded both in local Mailpit. The subjects and paths in `docs/releases/gp-tenant-auth-email.json` do not establish which templates, sender or callbacks a managed project uses.

| Template or trigger | Status | What to verify in controlled acceptance inboxes |
|---|---|---|
| `tenant-invite.html`, both brands | In progress | Right logo, invitation and setup link. Finish password setup and sign in again. |
| `tenant-recovery.html`, both brands | In progress | Reset link opens the right branded finish page. Check the next sign-in. |
| `tenant-confirmation.html`, both brands | In progress | Numeric code above the confirmation button. Confirm only the requested new account. |
| `tenant-magic-link.html`, both brands | In progress | Code and link both available. Use separate messages to verify typed code and link returns. |
| `outreach-sign-in.html` and text reference | In progress | Legacy SowGo code and link. Identify which callbacks still use this copy before counting it as delivered. |
| Account-ready confirmation for each brand | In progress | `invite-setup-confirmations/worker.mjs` uses the outreach mailbox for both. Verify the Champion Life sender separately. Confirm assignments and a single receipt after repeated sign-ins. |
| Dream Track invite and resend | In progress | `dream-track-invite/handler.mjs` delegates to Auth. Test new and returning recipients, correct course, expired invite and replacement. A copied link does not prove delivery. |
| Spouse request and household invitation | Unproven | #264 records a private request and an in-app answer. No separate transactional mailer was established for these actions. |

### Guest, classroom and serving messages

Paths in these tables start at `supabase/functions/` unless otherwise noted. Main's `guest-flow-delivery/worker.mjs` sends plain text. [#278](https://github.com/eaglevisiondigital/championlife/pull/278) adds branded HTML, text, an embedded logo and photo, and a team mailbox check. [#269](https://github.com/eaglevisiondigital/championlife/pull/269) tested local SMTP with a different worker. Reconcile their triggers before delivery testing.

| Template or variation | Status | Evidence and next acceptance check |
|---|---|---|
| First visit welcome and explicit welcome resend | In progress | #278 `email.mjs` and `worker.mjs`. David reviews the actual received design, directions and Sunday time. Verify one resend to the corrected address with no extra staff notice. |
| Second visit with gift due | In progress | Verify the Connect Table reminder and working Dream Track link. |
| Second visit with gift collected | In progress | Same worker, gift reminder omitted. Capture a separate inbox result. |
| Third visit | In progress | Check the returning-guest invitation once and no gift reminder. |
| Manual follow-up | In progress | Confirm separate Dream Track action and delivery to the current address. |
| Staff first, second and third visits | In progress | Each event has a different subject in `20261204080100_guest_flow_delivery.sql`. First-visit receipt confirmed above. Verify second and third inboxes and correct dashboard lists, without card details. |
| Staff Decision Card | In progress | Same SQL. Verify the assigned owner and the unassigned-team fallback separately. |
| Staff prayer request | In progress | Same SQL. Verify three controlled staff inboxes, dashboard link and absence of prayer text. |
| Classroom request to return | Not done | `classroom-contact-email-worker/worker.mjs` sends a generic text body. #270 screen 13 and #277 show in-app notices. Check a branded parent message, lane sender and receipt separately. |
| Serving request | In progress | `serve-delivery/worker.mjs`, request-specific My Serving link, tenant and module. Verify sender and one received request. |
| Serving confirmation | In progress | Same worker. Match accepted assignment, location and date. |
| Week summary and custom interval summary | In progress | Same worker. Verify both subjects, combined assignments and time zone. |
| Day-before and custom interval reminders | In progress | Same worker. Verify both subjects and prevent obsolete reminders after changes. |

### Outreach, forms and finance

| Template or variation | Status | Evidence and next acceptance check |
|---|---|---|
| Household confirmation for online and staff walk-up registration | In progress | `outreach-registration-submit/confirmation.mjs` and `outreach-registration-confirmations/confirmation.mjs` share v1. [#184](https://github.com/eaglevisiondigital/championlife/pull/184) describes the host correction. Verify host, date, attendees, reference, lane identity and one receipt per household, including after retry. |
| Minden applicant confirmation | In progress | `outreach-volunteer-submit/gateway.mjs` freezes Dec 19, 2026 and pending selection. Verify the event version for new applications while registration remains open. Preserve old retries. |
| New volunteer application to coordinator | In progress | `supabase/release/outreach-volunteer-coordinator-v1-forward-candidate.sql` freezes an outreach text notice. Verify approved route, branded presentation and private test inbox. |
| New pre-checklist submission to coordinator | Not done | `outreach-prechecklist-submit/gateway.mjs` sends text only. #183 cites a local adapter. Prove branded receipt and correct staff destination. |
| Team application under review, approved, waitlisted, declined and cancelled | Not done | Each of five entries in `tools/outreach-team-notifications/catalog.mjs` is proposed text. `docs/OUTREACH-TEAM-NOTICE-DELIVERY.md` starts with no approved policy. Each needs copy, sender, consent and inbox evidence before activation. |
| Seat reserved and seat cancelled | Not done | Two separate proposals in that catalog. Confirm the correct leg and avoid implying an itinerary. |
| Itinerary confirmed and itinerary needs review | Not done | Two separate proposals in that catalog. Verify timing and the current itinerary state in each message. |
| Campaign test, personalized text and custom HTML | In progress | `outreach-campaign-email/worker.mjs` supplies the SowGo layout. Check each mode in isolation. #267 proves only the service invitation. Keep the #241 consent controls in the release review. |
| Giving receipt and corrected receipt | Not done | `docs/GIVING-LEDGER.md` describes a held consolidated receipt and later corrections. Verify successful lines, totals, recipient and tax copy against test records only. |
| Individual and household statements | Not done | `docs/GIVING-GIV-2B-REPORTS-STATEMENTS.md` records generated and held events. Neither PDF generation nor a delivery field establishes receipt. |
| Other hosted form notifications | Unproven | `netlify/functions/submission-created.mjs` persists Dream Team applications. It does not enumerate host-managed email rules. Inventory those rules and any external templates before claiming exhaustive coverage. |

### Giving draft templates

[Draft #237](https://github.com/eaglevisiondigital/championlife/pull/237) includes two separate rendering libraries under `tools/gp-nmi-readiness/`. Every entry below is **in progress**. The matching rendering tests passed locally in USD and CAD. Every acceptance inbox result for these versions remains **unproven**. Both libraries carry an older sandbox identity. The care library uses the Champion Life logo for all three brand labels and a preview-only link. Confirm the approved identity, artwork and destination before testing either library with current acceptance receipts.

| Source | Events checked separately | Result and missing proof |
|---|---|---|
| `giving-email.mjs` | One-time receipt, sample delivery check, monthly receipt | 3 renders per currency. Match an actual test receipt to each successful gift. Exclude the sample from giving evidence. |
| Same file | Monthly started, updated, upcoming, paused, resumed, cancelled and failed | 7 renders per currency. Match schedule changes, dates and amounts to each notice. |
| Same file | One-time failed, payment under review, payment method needs attention, method updated | 4 renders per currency. Check the correct state and no false success. |
| Same file | Full refund, partial refund, void | 3 renders per currency. Match amounts and remaining balances. |
| Same file | Statement and pledge | 2 renders per currency. Verify reporting period and separate commitment from payment. |
| `care/notices.mjs` | Failure, lapsed schedule, receipt, card expiry, update link, card changed and cancellation | 126 combinations passed for 7 events, 3 brands, 3 frequencies and 2 currencies. Verify lane, retry dates, receipt reference and sign-in destination separately. |

**Local evidence.** The main-branch tests for tenant Auth email and config, outreach Auth, account setup, Dream Track invitations, guest and serving delivery, classroom email, household confirmation and its queue, volunteer and coordinator gateways, pre-checklist, team notices and campaign worker passed with synthetic inputs. These checks made no external deliveries. For each open variation, DT needs a controlled recipient, received time, subject, redacted message reference, source revision, actual lane sender, visual check, destination result and retry count. Keep personal addresses, codes, links carrying credentials and private content out of the evidence file.

## 10. Multi-tenant foundation

**In progress.** Champion Life is the reference church on Global Propel. SowGo is its outreach arm. Remnant Nation is the second church in the local site preview. LOCKLIEL is a ministry tenant on the same foundation. Harborlight Fellowship was a fictional onboarding fixture in [#194](https://github.com/eaglevisiondigital/championlife/pull/194). [#196](https://github.com/eaglevisiondigital/championlife/pull/196) expanded that preview. No evidence establishes a second church operating the full service in production.

### What works and where

| Item | Status | Evidence and limit |
| --- | --- | --- |
| Champion Life reference account | Done with evidence | On main, `config/platform/tenant-account-routes.json` names `championlifefwb.com`. `assets/js/tenant-account-routing.js` implements `/account/champion-life` sign-in, finish, SowGo finish and Home. Local tests confirmed shared routes, account changes and grants. The existing Champion Life learner retained course access after provisioning. Named people's sign-ins are graded separately in section 3. |
| Selection for another church | In progress | Public preview paths select a slug. Staff People selects an organization ID and checks its current grants in `assets/js/outreach-people.js`. Settings save that organization's name, color and giving label. Public site content comes from a separate build configuration. In `assets/js/tenant-account-home.js` the preview goes to Staff People. Ordinary Home uses the configured account slug or defaults to Champion Life. The route pattern alone cannot onboard another church. |
| First owner and repeat setup | Done with evidence | The operator uses `tools/platform/provision-preview-tenant.mjs`. Local tests of the database functions and `tenant-owner-invite.html` covered replacement of a pending 48-hour invitation, verified address, claim, repeat claim and revocation. The owner gets a Person, reviewed account link, staff entry, Administration department, Owner tag and nine People, staff, tag and household grants. No automatic financial access. See `supabase/migrations/20261203160000_tenant_provisioning.sql`. |
| Later staff | In progress | A reviewed account received a delegated role locally. A tenant administrator still needs a way to invite additional staff directly. `docs/TENANT-2-READINESS.md` records this gap. [#200](https://github.com/eaglevisiondigital/championlife/pull/200) proposes staff binding and ministry scopes. |
| Data separation | Done with evidence | Local database tests passed all six directions between Champion Life, Remnant Nation and LOCKLIEL for People, households, tags, settings, giving configuration and courses. A learner with two memberships saw the appropriate catalog, enrollments and People details in each. See also `20261203160100_tenant_legacy_isolation.sql` in the same migrations directory. |
| Public preview and learning | Done with evidence | `config/platform/tenant-preview-sites.json` and `tools/site-build/tenant-preview-files.json` supply Home, Courses, Watch, Sermon Notes and Quick Giving under each site's `/tenants/<slug>/` path. In one local Chromium session both sites kept their own navigation, branding, Bible view, course answers and notes. Each uses a sample three-lesson course. Progress stays on that device. The 604-file standard local build excluded these sites and the owner invitation page. |
| Church broadcasts and published notes | Not done | Both site entries have empty schedules and notes, no time zone and no selected broadcast. Synthetic media and notes passed locally. Approved church content and actual playback remain open. |
| Second church giving | Not done | Quick Giving shows sample USD amounts only. For the second-church fixture, giving, donor portal, text, recurring, pledges and manual entry all start disabled, with no default fund or destination. Chromium observed no payment requests. No merchant testing or switch credit follows from this check. |
| Acceptance database installation | Unproven | `docs/TENANT-2-READINESS.md` records a December 3 rollback test using synthetic database identities. The candidate schema and fixtures were absent afterward. `docs/TENANTS-2-3-PREVIEW.md` records local sign-ins with a local mail sink. Neither establishes a persistent second church installation. |
| Hosted intake | Done with evidence | The [December 23 run](https://github.com/eaglevisiondigital/championlife/actions/runs/51447892495) and [#242](https://github.com/eaglevisiondigital/championlife/pull/242) record one synthetic Remnant Nation lead with active Lead tag, zero matching LOCKLIEL leads and no donor record. Limited to that preview at `182c5ad`. |
| Hosted owner, staff and member journeys | Unproven | #242 still needs password sign-in, staff receipt and signed-in Partner response. Hosted invitation, inbox and owner claim remain open. The four synthetic sites in its browser suite do not establish four operating tenants. Production readiness remains unproven. |

**Local verification.** All 13 tenant scripts passed in a disposable copy of `b65b5a4` with giving test changes `c2dba0a` and `aab79b4` applied. The inventory correction let the database suites start. Tenant code and test files were unchanged. Under `tools/backend-tests/`, the tested `tenant-` scripts were `owner-invite.test`, `preview.test`, `feature-isolation.browser`, `provisioning.test`, `feature-isolation.test`, `quick-giving.test`, `watch.test`, `identity.test`, `dashboard-access.test`, `account-routing.test`, `account-home.dom`, `account-sign-in.dom` and `account-finish.dom`, all ending in `.mjs`. The run used local fixtures, PGlite and Chromium. These 13 tests made no remote changes. Section 12 records the separate acceptance ministry installation.

### Readiness list for a second church

1. **Church owner and platform operator.** Confirm the name, unique slug, approved domain, owner address, brand and enabled ministries. Pair an isolated acceptance site with its reviewed backend. Resolve [#198](https://github.com/eaglevisiondigital/championlife/pull/198) and #242 first. Both change acceptance targets, the site builder and its tests.
2. **Database lead.** Confirm the actual baseline, provisioning and legacy isolation migrations. Review the identity, dashboard access and Account Home candidates in `supabase/release/` in that order. Check the Dream Track installer against the changed course policies before a fresh install. Record what persists after acceptance setup.
3. **Identity and email leads.** Wire the church's own account paths, callbacks, branded code page and sender. Verify inbox receipt, first-owner claim, settings and a fresh sign-in. Match existing people before linking accounts or households. Test reviewed staff delegation, removal and a shared member switching organizations.
4. **Church content and module owners.** Supply courses, schedules, media and notes. Check each enabled form, guest workflow, event, outreach page, staff workspace, Kids route and portal with that church's own users and data on acceptance. Reconcile #242 navigation before the held [#208](https://github.com/eaglevisiondigital/championlife/pull/208) Remnant Nation content. Both edit the Partner script, tenant page builder, preview file list and tests. Review [#266](https://github.com/eaglevisiondigital/championlife/pull/266) separately for calendar and planner access.
5. **Finance, DT and David.** Leave giving disabled until church-specific funds, destination, wording and the full test evidence are reviewed. Repeat all six directions on the final hosted candidate, including account switching and inbox checks. DT grades the evidence. David decides on production setup and separately on any giving switch. GiveHub stays live.

## 11. Contact communication

**Database implementation done with evidence on GP acceptance. Staff-facing rollout in progress.** This is a Global Propel capability for every ministry and church. The acceptance UI labels every action as simulated. Nothing leaves the workspace. No texting service has been selected, purchased or connected. The same distinction applies to email and video.

**Starting point.** Existing People, Guest Team tasks, delivery targets, staff outreach notices and Partner intakes provided separate pieces. #269 proposed corrections and workflow repair. #278 proposed correction of an unlinked address, welcome resend and a Dream Track action. Those features did not amount to the requested history for every contact. DT's January 1 display-only staff walk remains **FAIL** on the version observed. No change to that private hosted site is implied by this work.

| Component | Status | Design and evidence |
|---|---|---|
| Contact log | Done with evidence on GP acceptance | [#292](https://github.com/eaglevisiondigital/championlife/pull/292), `private.contact_communication_log`. One logical stream per existing organization and person. Each row has an ID, actor ID, staff display name at the time, channel, action, timestamp, request ID, simulated state, subject and body. Optional workflow key, task and original entry preserve context. The request ID prevents double recording within the tenant. Reusing it for a different action fails. |
| Visibility and attribution | Done with evidence on GP acceptance | `contact_communication_history` checks staff and contact scope. It returns the latest 720 hours, newest first, with manual and automated entries together. Name comes from the tenant directory. The caller cannot type a sender. Staff entitled to read the contact can review the timeline. Recording an action also needs send rights. Old entries are outside the view after 30 days. No deletion policy was introduced. |
| Action and channel | Done with evidence on GP acceptance | `contact_communication_record` supports manual, trigger and resend. The internal workflow function records an automatic step. Staff can choose a permitted text, email or video, repeat an unchanged recent entry or work on an authorized open task. A trigger simulates the named step without enrolling a person or starting a campaign. |
| Example history | Done with evidence for the display pattern | A staff view shows time, Manual or Workflow, the named action and simulation status. Examples are “Pastor Roddy sent a text (simulated)”, “Lauren sent a video (simulated)” and “Pastor Danielle sent an email (simulated)”. These names illustrate the requirement. No sends or sign-ins are attributed to these people by the test. |
| Immediate and automatic safeguards | Done with evidence on GP acceptance | The private channel review binds consent to the current address or phone and evidence reference. A changed destination, withdrawal or missing consent prevents the action. Guest consent is respected. Video additionally requires a verified date of birth showing **age 20 or older** because teenagers include 18 and 19. A child flag, active child relationship, conflicting age or missing proof blocks video. Staff cannot override it. |
| No video with minors or teens | Done with evidence for the tested paths | The UI hides the option. Manual attempts, resends, triggered sends and workflow execution recheck the rule on the server. For anyone lacking video approval, text and email must be plain, without links, embeds or attachments. A later age correction hides prior media and prevents replay. A video simulation uses a URL only. No recording, upload, fetch or playback occurs. No Kids Check-In control was added. |
| Provider boundary | Done with evidence for simulation | `private.contact_simulate` accepts channel, subject and message. It receives no delivery address. The caller requires a simulated result with delivery false before committing. No provider keys, delivery jobs, retries to a carrier or external API were added. Before live use, David must choose a provider and DT must verify sender identity, consent withdrawal, opt-out, callbacks, media eligibility and idempotent receipts. A future transport needs separate review. |
| Existing automation | Done with evidence on GP acceptance | [#299](https://github.com/eaglevisiondigital/championlife/pull/299) observes the existing processed task-created event. An opt-in rule matches tenant, active tag and exact revision. It checks the assignment, executor, task and contact and uses the workflow run ID to avoid repeats. It does not modify staff notifications. No rules were seeded. Other existing mailers and historical deliveries have not been imported. |
| Actual delivery | Not done by design | Real service integration, carrier acceptance, video delivery and mailbox confirmation require a later authorized scope. The simulation log cannot be counted as a delivery receipt. |

### GP acceptance proof and cleanup

The [core fixture](https://github.com/eaglevisiondigital/championlife/blob/aad599e/tools/backend-tests/fixtures/contact-communication-acceptance.sql) ran after installation in a separate rollback transaction. Only disposable actors were used. The result was identical for the two tenant types.

| Tenant | Named adult simulations | Teen text and email | Teen, unknown and workflow video blocked | Media hidden and resend blocked after correction | Cross-tenant data excluded | Delivered |
|---|---:|---:|---|---|---|---:|
| Disposable church | 7 | 2 | Yes | Yes | Yes | 0 |
| Jim Hockaday Ministries | 7 | 2 | Yes | Yes | Yes | 0 |

A separate [tag workflow fixture](https://github.com/eaglevisiondigital/championlife/blob/0111dc9/tools/backend-tests/fixtures/contact-tag-workflow-acceptance.sql) created **12 native tasks, 12 held native notices and 3 named simulations** for guest text, Partner email and adult video. The other nine cases had no eligible send. Attribution and video checks passed. Zero delivered. All fixture rows rolled back. A final lookup found no contact log, consent fixture or enabled rule rows. This prevents test history from appearing as real activity.

The full and reduced schemas passed local tests. The reduced schema excludes four tenant and Partner migrations unavailable in GP acceptance. A hosted click-through on the approved UI remains necessary. A real relationship or existing email address alone never enables a channel.

### Staff contact messages and history

**In progress.** The observed staff walk still fails on the unmodified site. The acceptance candidate `3a70d6e` depends on `aad599e` for the communications ledger. The only shared project accepted is GP acceptance. The local browser fixture uses a loopback URL with no remote traffic. No production feature or live delivery is enabled.

| Surface | Grade | Evidence |
|---|---|---|
| People & Follow-Up | Done with evidence locally | Every linked person uses the current organization and person IDs, including for ministry tenants. The record offers approved text, email and video actions, resending an unchanged entry or following up on an open task, and a named workflow trigger. |
| Guest Team | Done with evidence locally | Both guest and linked decision cards open **Messages and history**. In the simulation build it replaces the old follow-up and welcome send actions. Guest Team membership alone cannot authorize contact history. A prayer without a person ID is outside this contact path. |
| Partners | Done with evidence locally | Linked outreach intake details show the same panel for authorized staff. Identity review comes first on unlinked intakes. Member-facing Partner pages carry no staff panel. |
| Named history and access | Done with evidence locally | The server provides the staff name, permitted channels, visible open tasks and full 720-hour history. Authorized readers see manual and automated entries together. A request retried after an uncertain response keeps its original ID. Every new entry and confirmation says it was simulated. Existing mail jobs have no implied entry. |
| Video | Done with evidence locally | Sending, resending and triggering require both the server's video channel and its explicit adult approval. Staff cannot override it. Text and email retain separate eligibility. Without video approval they require plain text without links or embedded media. Correcting the age removes media and replay controls from the refreshed history while retaining the dated action. The panel is absent from Kids Check-In, youth and family pages. Synthetic HTTPS links were used. No uploads or playback. |
| Hosted walk and delivery | Unproven | DT needs a reviewed preview origin and build flag, the matching UI for the installed functions, two named staff sessions, a scoped reader, `people.read`, `communications.send`, consent and age evidence. Repeat on two tenants and compare reader history after account and tenant switches. David chooses any future texting provider. No account purchase, outbound workflow, live send or inbox proof. |

**Checks.** `tools/backend-tests/contact-communications.browser.mjs` passed eight scenarios, including production exclusion, exact preview gating and mobile Chromium at 390 pixels. Site build, tenant preview, six People cases, Partner pagination and access checks, and 15 Guest access tests passed. A separate JSDOM walk through the candidate SQL in disposable PGlite produced seven rows from one automatic and six staff actions. A child flag, age 19 and missing age each preserved eligible text and email, hid video and rejected an MP4 link inside email. The preview adapters matched all six page and script files on #242, #266, #269, #278 and #281 independently. A combined hosted build remains unproven. See `docs/CONTACT-COMMUNICATIONS-ACCEPTANCE.md`.

## 12. Jim Hockaday Ministries

**Tenant created on GP acceptance.** The persistent organization is `ba2126b8-7829-45ee-b05a-12ae3752b712`, slug `jim-hockaday-ministries`, name Jim Hockaday Ministries, kind `ministry`. Project `rypmibgtfdynbxcrdtvc` recorded installation `20270101203635`. The readback confirmed Partner Only, an active Partner tag rule and a private Partner Giving designation with an inactive destination, a draft form, USD and giving disabled. There were zero contacts, grants and gift sessions after test cleanup. The locked setup record has no password and is not a person, operational user or successful sign-in.

**Done with evidence on GP acceptance.** The [separate transactional proof](https://github.com/eaglevisiondigital/championlife/blob/08a0ef5/tools/backend-tests/fixtures/jhm-acceptance.sql) returned this exact organization ID and true for contact creation, edit and duplicate refusal, Partner tag and revocation, published resource, preview-only giving and discarded fixtures. It returned zero gift sessions. Section 11 separately verifies the same tenant in the shared communication test. The inspected acceptance schema lacks the standard tenant configuration and Partner settings objects and a tenant-owned course catalog. The installation uses the existing organization, department, person, account, tag, resource and giving records with a private ministry configuration. The other modules remain unverified on this tenant.

| Item | Status | Evidence and remaining work |
|---|---|---|
| Tenant configuration | Done with evidence on acceptance | `08a0ef5` adds `supabase/release/jhm-acceptance-tenant.sql` outside automatic migrations. Two local runs produced one organization, one configuration, one Partner Access department, one Partner tag and one enabled portal rule. One newly generated nonlogin audit identity remains locked through 9999 with no password or permissions. No existing account is selected. A changed rule stopped a later run without reactivating the rule. |
| Partner Only | Done with evidence on acceptance | An active reviewed account link and Partner tag together admitted the synthetic member. Revocation closed the area. The authorized member saw a published test resource. No draft resource appeared. GP lacks a tenant ownership column on courses. This candidate leaves that shared catalog untouched. The ministry's own content still needs approval. |
| People and contact history | Done with evidence on acceptance | Local and GP CRM checks created, searched and edited one canonical person and stopped a duplicate. The local integration also rejected a stale save and displayed a named simulation after a separate consent review. The GP communication fixture separately tested the history. |
| Communication safeguards | Done with evidence on acceptance | The GP rollback fixture from `aad599e` returned the ministry slug, seven adult simulations and two teen text or email simulations. Teen video and the workflow video attempt were blocked, the two test organizations remained separate and zero messages were delivered. The UI depends on `3a70d6e`. |
| Giving configuration | Done with evidence on acceptance | One private Partner Giving fund and draft form point to the ministry’s inactive destination. The preview uses the platform's USD default. It accepts a custom amount, monthly first or once. All six giving switches remain off. Zero gift sessions, donor authorizations, processor connections or payment handoffs. No funds or tax claims copied from another organization. |
| Sign-in and hosted use | Unproven | `fd31715` builds four isolated pages under `/tenants/jim-hockaday-ministries/`. The local builder requires an operator-supplied public key for that exact project. Chromium used an intercepted synthetic session and real local database calls. A hosted sign-in, active staff assignments, an actual inbox and live giving were outside this test. |
| Plain name and swappable theme | Done with evidence locally | All four page headers and titles use Jim Hockaday Ministries. §tools/jhm-acceptance/brand.json§ has §logo§ and §logoSha256§ set to §null§. The header has no logo. Each page loads §theme.css§ independently of the application logic. |

**Verification order.** The SQL candidate can be reviewed independently. The workspace requires both the tenant candidate and the shared communication SQL and UI. The main local run omitted the four tenant and Partner migrations absent from GP. A separate compatibility test passed with all 84 migrations. The checks included `tools/backend-tests/jhm-acceptance.test.mjs --communications`, both rollback fixtures and `tools/backend-tests/jhm-workspace.browser.mjs`. The staff contact and gift views worked at 375 pixels. The ordinary 604-file site build matched main. The configured loopback build also completed with GP’s public browser configuration and generated index, People, Partner and Giving pages. A hosted staff and member walk remains unproven. No contact with Jim, production action or live gift is authorized.

### What the look decision changes

DT confirmed on January 1 that **no approved logo file exists**. David has not selected any of A through D. Keep **Jim Hockaday Ministries** in plain text and retain **Partner Only**. The four mockups are excluded as asset sources. When David selects a direction and an approved file exists, DT will supply it. Only the styling and verified asset reference need to change. Tenant provisioning, membership, CRM, communications and giving can proceed independently. Jim and Erin’s photos remain untouched. Nothing was sent to Jim.

**Local recheck.** All 22 combinations passed on the generated #295 pages. Two inert stylesheet markers were tested for each of 11 page and user combinations. Home, Partner and Giving each covered signed-out, tagged and untagged visitors. People covered signed-out and staff views. The name, navigation and application calls stayed the same. A tagged member saw Partner Only content and lost access after revocation. The harness used simulated identities, made no network requests and found no image or media markup. It tested theme replacement without choosing a design.

**GP acceptance recheck, January 1 at 22:03:44 UTC.** The organization, its configuration, the enabled tag rule for Partner Only and the disabled giving setting matched once. The shared history and enabled workflow simulation counts were both zero after the rollback tests.

A hosted workspace, human sign-ins, actual assignments, ministry-specific approved content, tenant-bound courses, texting service and permitted payment configuration require separate evidence. Those items will not become operational by choosing a theme. The draft gives no assurance of merchant readiness or live giving.

## PR register and collisions

**21 direct-to-main drafts.** GitHub readback on January 1 showed each PR below open, draft, unmerged and targeting its repository's `main`. Each was individually mergeable at that check. Mergeability says nothing about runtime dependencies. Every title and branch commit requests Netlify skip. No branch here targets a draft. The earlier PR numbers without a repository prefix refer to Champion Life. A second read of all 21 PRs confirmed the same heads and bases. The 78 workflow results comprised 20 successes, 18 skips and 40 failures on 20 PRs.

| Draft and commit | Single concern | Review dependency or collision | Failed GitHub jobs |
|---|---|---|---|
| [#282](https://github.com/eaglevisiondigital/championlife/pull/282) `c2dba0a` | Restore the release checks after prayer and course updates | Grade first. Shares inventory with #287, #288, #291 and #297. Reuse #280 evidence. | [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53178086766/job/164675245112) |
| [#283](https://github.com/eaglevisiondigital/championlife/pull/283) `aab79b4` | Keep the future pledge test ahead of the church calendar | Test only. The main inventory repair allows the management suite to run. | [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53189220807/job/164710458386), [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53189220811/job/164710458620) |
| [#284](https://github.com/eaglevisiondigital/championlife/pull/284) `93cf6d6` | Stop a conflicting first visit from duplicating a person | Uninstalled SQL candidate. Check alongside the selected first-visit writer, especially #269 and #278. | [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53189352402/job/164710877152), [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53189352354/job/164710876832) |
| [#285](https://github.com/eaglevisiondigital/championlife/pull/285) `b825523` | Let eligible partners save Getting a Grip lessons 12 and 13 | Uninstalled SQL candidate. Review against the actual course schema and #242. Do not install on an unscoped catalog. | [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53189492512/job/164711312246), [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53189492456/job/164711312266) |
| [#286](https://github.com/eaglevisiondigital/championlife/pull/286) `5eb79e5` | Display the configured Partner lesson 13 video | Partner reader overlaps #242. Test with #285 and #273. | [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53189664824/job/164711859441), [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53189664897/job/164711859704) |
| [#287](https://github.com/eaglevisiondigital/championlife/pull/287) `cb15ab9` | Keep each student submission tied to its worksheet page | Five pages and draft restoration. Preserve #273 split forms and the #282 inventory. | [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53193664907/job/164724570424), [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53193664906/job/164724570704) |
| [#288](https://github.com/eaglevisiondigital/championlife/pull/288) `9fd36d9` | Link the St Thomas schedule to signup and show the deposit | Outreach card and inventory. Reconcile #164, #216 and SowGo #17. | [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53193920528/job/164725394618), [Coordinator](https://github.com/eaglevisiondigital/championlife/actions/runs/53193920537/job/164725394190), [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53193920633/job/164725394808) |
| [#289](https://github.com/eaglevisiondigital/championlife/pull/289) `52ed2a2` | Separate Minden decision confirmation from sign-in delivery | Decision result and email status. Shares the Minden page with #290 and #296. | [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53194072380/job/164725886297), [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53194072365/job/164725886160) |
| [#290](https://github.com/eaglevisiondigital/championlife/pull/290) `7403cc2` | Require an explicit choice on the Minden decision form | Explicit consent before #241. Does not validate historical permissions. | [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53194243567/job/164726414201), [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53194243552/job/164726414198) |
| [#291](https://github.com/eaglevisiondigital/championlife/pull/291) `0363f0e` | Show January 9 and 23 food pickups from 1:30 to 3 PM Central | Both January dates. Keep earlier alert form checks and #282. | [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53194372522/job/164726837255), [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53194372440/job/164726836844) |
| [#292](https://github.com/eaglevisiondigital/championlife/pull/292) `aad599e` | Add tenant contact history and a simulated communication provider | GP acceptance installed. Shared RPCs for #293, #295 and #299. | [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53196239621/job/164732792577), [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53196239712/job/164732792719) |
| [#293](https://github.com/eaglevisiondigital/championlife/pull/293) `3a70d6e` | Add staff contact message controls to People, Guest Team and Partners | Acceptance UI only. Uses #292. Retest #269 and #278 together only after their task conflict is resolved. | [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53196292930/job/164732967594), [Classroom](https://github.com/eaglevisiondigital/championlife/actions/runs/53196292529/job/164732965688), [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53196292538/job/164732965939) |
| [#294](https://github.com/eaglevisiondigital/championlife/pull/294) `08a0ef5` | Provision Jim Hockaday Ministries in GP acceptance | GP acceptance installed. Native portal, CRM and private giving records. No standing staff grants. | [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53196367786/job/164733210531), [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53196367671/job/164733210134) |
| [#295](https://github.com/eaglevisiondigital/championlife/pull/295) `fd31715` | Wire the Jim Hockaday Ministries acceptance workspace | Separate loopback UI. Integrated build uses #292, #293 and #294. Appearance remains open. | [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53196432857/job/164733418634), [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53196432888/job/164733419063) |
| [#296](https://github.com/eaglevisiondigital/championlife/pull/296) `57b87a8` | Point the Minden prayer link to the existing request form | Preserve prayer anchor alongside #289 and #290. | [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53196590948/job/164733914431), [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53196591115/job/164733915277) |
| [#297](https://github.com/eaglevisiondigital/championlife/pull/297) `3175185` | Open the SowGo partner page from the Connect card | Connect, Dot and Partner destination. Reconcile inventory changes with #282. | [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53196969413/job/164735100967), [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53196969422/job/164735100932) |
| [#298](https://github.com/eaglevisiondigital/championlife/pull/298) `23037e9` | Exclude the retired outreach acceptance review from the public build | Public build manifest. Preserve the acceptance source outside the release. | [Classroom](https://github.com/eaglevisiondigital/championlife/actions/runs/53197517518/job/164736844173), [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53197517446/job/164736843441), [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53197517456/job/164736843681) |
| [#299](https://github.com/eaglevisiondigital/championlife/pull/299) `0111dc9` | Record reviewed tag workflow simulations in contact history | GP acceptance installed. Uses #292 when configured. No enabled rules or outgoing jobs. | [Integration](https://github.com/eaglevisiondigital/championlife/actions/runs/53202370958/job/164752247320), [Outreach](https://github.com/eaglevisiondigital/championlife/actions/runs/53202370883/job/164752247622) |
| [SowGo #15](https://github.com/eaglevisiondigital/sowgo/pull/15) `919412b` | Keep the Minden decision route local in preview builds | Reconcile the QR test against SowGo #14 before any preview. | [Passed](https://github.com/eaglevisiondigital/sowgo/pull/15/checks) |
| [SowGo #16](https://github.com/eaglevisiondigital/sowgo/pull/16) `e9dc118` | Keep Minden family registration available while open | Keeps Minden family signup open. Shares the schedule renderer with #17. | [Router](https://github.com/eaglevisiondigital/sowgo/actions/runs/53194885698/job/164728491893) |
| [SowGo #17](https://github.com/eaglevisiondigital/sowgo/pull/17) `7c8288a` | Add St Thomas dates, deposit and registration to the calendar | St Thomas and $200 notice. Pairs with Champion Life #288 for the onward signup. | [Router](https://github.com/eaglevisiondigital/sowgo/actions/runs/53195286698/job/164729813137) |

### GitHub checks on the submitted heads

**Hold all merges.** Across the 21 heads GitHub reported 78 workflow runs, 20 successful, 40 failed and 18 skipped. Twenty PRs had at least one failed run. I matched all 40 failed jobs to their PR heads and reread every linked log. The same inventory assertion accounts for **37 of 40 jobs across 17 of 20 affected PRs**. The other three jobs show two distinct baseline problems. These logs identify no separate feature failures. Checks that stopped early leave later feature tests unproven.

**Exact inventory assertion.** The stack goes from [`migration-order.mjs:116`](https://github.com/eaglevisiondigital/championlife/blob/b65b5a4255bf5418251a9471167ecf8d169ac4cd/tools/backend-tests/migration-order.mjs#L116) through `selectIntegrationMigrationOrder()` to [`verifyIntegrationInventory()`](https://github.com/eaglevisiondigital/championlife/blob/b65b5a4255bf5418251a9471167ecf8d169ac4cd/tools/backend-tests/nmi-integration-inventory.mjs#L371-L382). It fails on import while selecting the migration order. The dedicated `nmi-integration-inventory.test.mjs` exercises that same guard. The error is `AssertionError [ERR_ASSERTION]: Protected production file: prayer-confessions.html`, actual `false`, expected `true`. The assertion is at line 381 on the audited `main` and most heads. It moves to 386 on #287, 387 on #288, 382 on #291 and 384 on #297.

All 17 heads have the same `prayer-confessions.html` blob `6eaafce5` as `main` after #272. All 17 still pin `7c1f82a7` in [`nmi-current-main-protected.json:32`](https://github.com/eaglevisiondigital/championlife/blob/b65b5a4255bf5418251a9471167ecf8d169ac4cd/tools/backend-tests/fixtures/nmi-current-main-protected.json#L32). The shared inventory needs to recognize the reviewed page and its two downloads while preserving the historical checks. Resolve this once in the baseline. Leave the individual feature PRs alone. The existing candidates below remain drafts. This review made no code or workflow changes. No failed check was waived or counted as a pass.

| Heads | Failure evidence | Disposition |
|---|---|---|
| Champion Life #282 | One failure in `test:frozen:nmi`. `tools/backend-tests/giving-management.test.mjs:22` sends `pledge_expectation` a fixed `due_on` of January 1, 2027. The database correctly reports “Only future expectations may be changed”. | #282 repairs the protected inventory, allowing tests to reach the January 1 date error. #283 corrects that fixture. Review the two together without changing PR bases. |
| Champion Life #283 through #299 | 37 identical inventory failures across 17 Integration, 17 Outreach, two Classroom and one Coordinator job. | These heads each use main's original inventory. #282 fixes that baseline. Recheck all affected jobs on a reviewed candidate with both #282 and #283. Passing local checks cannot turn the separate GitHub runs green. |
| SowGo #16 and #17 | Two `tools/partner-page.test.cjs:41` failures. `previewRedirects()` at `tools/build-register-preview.mjs:16–20` expects `/minden/`, while `public/_redirects` uses `https://championlifefwb.com/minden/`. Both logs report `Unexpected or missing outreach route: /go`. | SowGo #15 passed on GitHub and supplies the routing correction. Preserve the decision path and recheck #16 and #17 after reconciliation. |

All 18 Champion Life Gate 0 runs passed. Its 18 hosted Serve Teams preview proofs were skipped. #282's isolated Outreach job and SowGo #15's partner job also passed. Keep the direct-to-main rule. DT can use a disposable combined review build to grade dependencies before any separate decision on landing order. No production actions or workflow changes are implied.

### Work held outside the new PRs

**DT accepted the dependency. Soul Fuel stays held until Quick Give #268 is on `main`.** The monthly Partner correction `9d69ad8` is preserved on [its branch](https://github.com/eaglevisiondigital/championlife/tree/codex/soul-fuel-partner-custom-amount). DT declined the stacked PR on process. [Quick Give #268](https://github.com/eaglevisiondigital/championlife/pull/268) contains the three files under `tools/gp-nmi-readiness/quick/` that the correction edits, `quick.js`, `browser.test.mjs` and `README.md`. All three are absent from main. The correction cannot stand alone on main. Comparing the existing branch to main would bring in **216 files, 28,520 insertions and two deletions**, including unrelated held giving work. The branch remains untouched. No replacement PR was opened. Once #268 is on `main`, the correction can be isolated in its own direct-to-main PR.

| Existing work | Overlap and required predecessor |
|---|---|
| #188, #237, #268 | Different provider configurations and grouping assumptions. Keep #237's held path separate. Do not reuse #268's older payment fixture. Finance export and recurring mapping work in #145, #146, #150 and #152 precedes any cutover proof. |
| #207, #222, #235, #240, #247, #249, #269, #278 | Guest delivery, identity, household fields, staff actions and message content. Use #240 as regression evidence. Preserve the verified acceptance history. The section 2 replay is decisive for task and welcome ownership. Reconcile before enabling a worker. |
| #200, #204, #205, #259, #264, #266 | Staff binding, member intake, invitation, identity and Account Home. #259 and #264 are already on main. Resolve existing household links and manager permissions before hosted Home and role tests. |
| #242, #266, #270, #271, #272, #273, #280 | Shared course assets, calendar files and inventory guards. #271 to #273 reached main. #280 reached the Kids draft. #282 supplies the corresponding missing checks on main. Do not restore the older single-form course player. |
| #243, #246, #265, #270, #276, #277 | Family Hub, scopes, geofence, stations, print, roster and notices. #276 and #277 are in #270. Compare the #265 overlaps before adoption. Use the reviewed stage 19 calendar profile before installing incompatible #266 objects. |
| #274, #275, #279, #281 | Plan rotation, coverage, arrival and calendars build on one another. Test in that order with two different volunteers and a classroom assignment. All new PRs target main directly. |
| #164, #183, #184, #206, #212, #216, #220, #231, #241, #254, #267 | #164 and #216 affect schedule text and funding. #206 scopes cities before #220 exports. #183 requires an isolated checklist target. #184, #212 and #231 overlap Minden confirmation or release controls. Recheck #254 travel recovery. #241 requires verified consent before #267 follow-up. |
| #198, #208, #217, #228, #245 | #198 overlaps the preview builder. #208 content waits on #242. #217's financial dashboard needs named access evidence. #228 and #245 overlap Watch layout and chat. Check that the selected change leaves #268 slots and the existing broadcast fallback intact. |
| SowGo #14, #15, #16, #17 | The old #14 router test conflicts with the current QR route. Preserve the decision destination and family registration as separate paths. #16 and #17 both edit `public/site.js`. Recheck every schedule and QR before release. |

### Integrated verification

All 18 Champion Life PR diffs applied together without an unresolved file conflict on a disposable copy of `b65b5a4`. Git diff whitespace checks passed. The combined inventory passed **214 assertions, 449 protected paths and 84 exact migration files**. The integrated suite verified the uncertain operation reached staff review without a ledger posting. The inventory and integration scripts exceeded the initial 125-second test limit. Both passed on unrestricted retries. No merge commit was created.

All 21 selected integrated Node scripts passed after those retries. In `tools/backend-tests/`, the scripts below end in `.mjs`.

- Release and giving covered `nmi-integration.test`, `nmi-integration-inventory.test`, `giving-management.test`, `site-build.test`.
- Service and identity covered `classroom-platform-events.test`, `family-hub-calendar.test`, `guest-first-visit-contact.test`, `partner-platform.test`, `partner-platform.browser`, `grip-course.dom`.
- Public paths covered `food-distribution.dom`, `outreach-sowgo-routing.dom`, `connect-partner-link.dom`, `minden-decision-consent.dom`, `minden-decision-confirmation.dom`, `minden-prayer-link.dom`.
- Communications and ministry covered `contact-communication.test`, `contact-communications.browser`, `contact-tag-workflow.test`, `jhm-acceptance.test --communications`, `jhm-workspace.browser`.

A disposable PostgreSQL 17.11 instance with local sockets also passed travel expiry, concurrent seat and reassignment tests, travel, guardians, monthly service planning, combined Family Hub with Classroom and Serve Teams, member intake, tenant provisioning and isolation. The three SowGo patches passed their integrated QR, Minden, 200 partner and 151 navigation checks in a separate worktree. None of these local tests proves a hosted sign-in or inbox receipt.

## Decisions for David

| Decision owner | Exact choice or review | What stays on hold |
|---|---|---|
| David Fowler, giving catalog | Supply the Greece and Lebanon Trip accounting code and confirm the intended fund and recipient with Finance. Keep it distinct from St Thomas. | No guessed code, general-fund substitution or public trip line before the dated catalog return. |
| David, supervised giving | Review the named operator, independent stop owner, exact interval, merchant Test Mode, approved cases and independent result source. Decide whether to authorize that supervised run once DT confirms the applicable release holds are cleared. | No checkout, live charge or test account substitution. Do not repeat an uncertain charge. |
| David, final switch | After DT and Finance sign the complete section 1 package, identify the release revision and entry points, then give the explicit final switch instruction or keep GiveHub. | GiveHub remains live. This report conveys no permission to switch. |
| David, guest welcome | Open the January 1 received “Welcome to Champion Life” email. Review logo, image, directions, Sunday time, sender and phone layout. Approve that version or identify the exact changes. | Delivery is proved separately from design approval. Do not send a replacement to a real person. |
| David, Kids recovery and 20 to 27 | Review **Database → Backups** and **Point in Time** evidence for the intended project, retention and isolated restoration proof. Authorize exactly the reviewed eight-file pack and window or keep it on hold. | No production query, setting change, migration or restore in this commission. |
| David alone, Kids 28 | After independent stage 27 verification, review the calendar-compatible stage 28 plan and parent lesson permissions. Decide and perform the separate step personally, if approved. | No delegation or inclusion in 20 to 27. The TEST digest does not authorize production. |
| David, Minden | Keep family registration available. Only an explicit instruction to close it changes this. | No closure inferred from December 19. DT reviews historical decision consent before any use. |
| David, bookstore | Supply prices, currency and sale unit for each DVD or set. Separately identify and price every Small Packaged Item. | No invented prices or paid checkout. |
| David, texting | Choose the texting service and sender after reviewing coverage, consent, opt-out, cost and provider terms. | No paid signup or sends. No exception for children or teenagers. |
| David, Jim Hockaday Ministries appearance | Choose a direction from A through D when ready. DT will supply an approved logo file when one exists and the direction is chosen. Keep the plain name and “Partner Only” meanwhile. | Only the visual treatment waits. Never extract marks from mockups, alter Jim or Erin’s photographs or contact Jim. |
| DT, evidence and PR review | Grade the original giving sheet and File 01 custody record separately with the dedicated GP Giving engineer. Review the dated catalog return and the current guest host binding. Keep the confirmed Soul Fuel hold in place. Grade each direct-to-main draft individually. | A signed grading sheet, an approval to merge and an approval to publish are separate decisions. |

## Completion sequence

1. **Preserve the release baseline.** DT reviews #282 against #280 and #266, then #283. Rebuild the inventory with each subsequent changing file. Keep the original 449 paths and 84 SQL entries under test. Confirm the release and redirect manifests before further public work.
2. **Correct the time-sensitive entry points.** Grade #291 first for both pickups. Grade #290 before any Minden follow-up, then #289 and #296 together on the same page. Verify #288, #297 and #298 in the release build. In SowGo, grade #15, reconcile #14 and then review #16 and #17. Follow with one hosted TEST household, one decision and one St Thomas application with independent staff readback. No charge or closure.
3. **Resolve the guest collision before another install.** Treat the existing #278 acceptance state as the starting point. In separate main-based PRs reconcile task ownership, welcome target creation, verified contact editing and the #284 conflict check. Require one task, one guest target and the correct prayer routes on replay. Record a new hosted /start walk with synthetic staff and controlled inbox evidence. Keep David's visual ruling separate.
4. **Review the communication and ministry work.** Grade #292, #299 and #294 against the three already installed versions. Do not reinstall them blindly. Verify #293 and #295 on the same isolated candidate. Walk Guest, Partner and general contacts with two authorized synthetic staff and one reader across a church and a ministry. Inspect both views after a simulated trigger, resend, revocation and age correction. Keep the plain ministry name. Apply the theme and DT-supplied logo in a later presentation-only PR once David has selected a direction and the approved file exists. No real sends.
5. **Stabilize identity and content.** Grade #200, #259 and #266 against the approved identity and household records. Do not infer a named role. Sequence the Kids calendar check before any conflicting planner install. Reconcile #242 with #273 and #285 through #287 on a combined acceptance build. Require one signed-in learner to complete all parts and a staff readback. Keep content approval and actual playback distinct.
6. **Prove registration, scheduling and hardware.** Reproduce the exact Sunday view on TEST. Assign one PR to a demonstrated repeated row or render path. Verify separate occurrences and relatives remain visible. Run the service planning chain and #270 on actual TEST hardware. Obtain recovery evidence, stage 19 match, David's decision for 20 to 27 and the independent 27 proof before considering 28.
7. **Close inbox and finance evidence in parallel.** Assign one template or shared sender concern per PR. Repeat with controlled acceptance inboxes only when authorized. Finance and Giving engineering return the catalog, document all three handoffs and obtain written proof of the approved merchant test state. DT handles File 01 separately. Sequence the reversal and receipt writers in G10 to G12 before end-to-end adjustment proof. Resolve multi-fund timing and storage permissions before any authorized proof. No financial action follows from an offline pass.
8. **Finish the register.** Finance reconciles the complete history and recurring inventory, and DT records every remaining row with release, environment, UTC time, actor role, result and independent receipt. Rehearse restoration and tenant separation. Present only complete decision packages to David. Keep the second church and native releases behind the applicable readiness checks.
