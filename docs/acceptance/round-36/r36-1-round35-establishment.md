# R36-1 Round 35 establishment

Round 35's published records establish **20 PROVEN and 17 NOT PROVEN across 37 checks**, including the separate DT-only draft receipt in the 17. The verified private artifact transport was the sole change to a retained verdict. All six Round 35 branches and eight handoff documents resolve on GitHub. The [37-row register](r36-1-round35-register.md) maps all 17 outstanding items to the Round 36 handoffs and preserves the published owners and actions. [Round 35 closeout][r35-6]

## 1. GitHub and Netlify readback

| GitHub record | Readback |
| --- | --- |
| Main | `b77be3c225f3abd687abb73a84e48e574ee6f977`. The tip records #181 on November 30 at 3:41:09 p.m. CST and has parent `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The main log returned no commits for Round 35's December 1 7:54:48–8:06 a.m. CST window. [Main][main] |
| Integration and PR #181 | `codex/sowgo-dashboard-verification-20261129` and the final PR head both resolved to `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. GitHub returned `state=closed`, `merged=true` and `merge_commit_sha=b77be3c225f3abd687abb73a84e48e574ee6f977`. [PR #181][pr181] |
| PR #179 | `codex/r2-7-sowgo-hosted-20261129` and PR head both resolved to `1349171af7593e781c00103c93e356b3014b5b1a`. GitHub returned `state=closed`, `merged=true`. The integration merge is `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [PR #179][pr179] |
| PR #178 | `state=open`, `merged=false`, `draft=false`, head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` matches R35. “Remove the one-time hosted acceptance harness” has parent `168ea7a43169c89ea6a1f6ebb413657779dae2aa` and removes the one-time harness and its package script from `tools/backend-tests/`. The cumulative diff against main carries the four Path B registration files listed below. This is the November 29 registration-work head carried unchanged through R35, including its harness cleanup. [PR #178][pr178] · [Head][head178] · [R35 conditions][r35-3] |
| PR #178 check scope | The current combined status read returned `netlify/championlifechurch/deploy-preview: success`. The exact commit's public Checks page returned HTTP 200 and listed `Pages changed - championlifechurch` neutral, `Header rules - championlifechurch` passed, `Redirect rules - championlifechurch` passed, and `Isolated Outreach candidate` succeeded. GitHub Actions returned run `46269897326` completed/success. The archived isolation job checked out the earlier merge `8f8c543e9f43d3208639b811c587f5ce1aa5b0bd`. [PR head checks][checks178] · [Historical isolation job][old-isolation] |
| Path B candidate | `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`, parent `a006d81b6843c9b9d677b463683350b768858fc1`. Current GitHub reads returned `statuses=[]` and `workflow_runs=[]`. The exact commit's public Checks page returned HTTP 200 and “There are no checks for this commit.” PR #178's GitHub test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7` has the equivalent tree. [Candidate][candidate] · [Candidate checks][candidate-checks] · [Test merge][test-merge] |

Both the PR's cumulative diff and the candidate tree against main report the same four paths.

- `bessemer/index.html`
- `huntsville/index.html`
- `huntsville/es/index.html`
- `tools/backend-tests/huntsville-minimal-safety.test.mjs`

| Exact Round 35 branch | Full GitHub head and published record | GitHub all-state PR search for the head |
| --- | --- | --- |
| `codex/r35-1-round33-establishment` | `bb56bd4a3b3f28cabc4c1977892e4ec6dfcf7498`. The branch name was retained from the assignment and the document establishes Round 34. [R35-1][r35-1] | `[]` |
| `codex/r35-2-hosted-acceptance` | `e8277f6fada7a682b6b5849af88d10e0b64cc901`. [R35-2][r35-2] | `[]` |
| `codex/r35-3-pr178-scope-paths` | `d84d8225352e0942457a40000fb12cb3c4080e01`. [R35-3][r35-3] | `[]` |
| `codex/r35-4-minden-closeout` | `a2457316ca62f00db91ac862a228c9b970fec82b`. [R35-4][r35-4] | `[]` |
| `codex/r35-5-named-access` | `608d9ac47f5baed356c68a5170cf227e4ed627ab`. [R35-5][r35-5] | `[]` |
| `codex/r35-6-closeout-consolidation` | `0e4e6bee6b6dffe091f0ac3da6da5b4d82b0cafd`. [R35-6][r35-6] · [Package][package] · [Partner and Roddy][partner-roddy] | `[]` |

Six branches stand under the bundle's exact names. The latest overall PR by creation is #181 and the latest open PR is #178. None of the six Round 35 head searches returned a PR. The [complete opening ref snapshot](r36-1-opening-codex-refs.tsv) preserves every full SHA and remote codex branch independently of the summary.

The authenticated Netlify preview response returned `id=6b0d6b934ca9d250a75ceb0c`, `state=ready`, `context=deploy-preview`, `review_id=181`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` and immutable permalink `https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. [Preview deployment][preview181]

The authenticated project response returned `currentDeploy.state=current` and `id=6b0c4de11dd24fb07cc5c9ef`. Its deploy response is `state=ready`, `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true`, and `published_at=2026-11-29T16:08:16.452Z`. Build status remains evidenced by the standing “Build status: Active” dashboard receipt. The connector's current reads omit the build setting. [Production deployment][production] · [Standing receipt][package]

**Named record gap for deploy `6b0cde11`.** The global authenticated read at the supplied prefix returned `Failed to fetch API: 404`. The site's five most recent ready deploys do not include that prefix. The committed R35 package and closeout do not identify it. An authorized R35 task-history reader or Netlify project operator owns supplying its original full deploy card, project, branch, served source and ready state. Current production identifies independently as the locked deployment above.

**Round 35 owner task and composer.** The direct private owner task view is unavailable in the provided tooling, so its transcript and unsent draft presence are unverified. The original task owner or authorized task-history reader owns recovery of the exact final text and passive composer observation. No composer action occurred. This public branch omits private task, Drive, identity, inbox and proof identifiers.

## 2. R35-2 hosted determination and one-pass pack

> **PARTIALLY EFFECTIVE. BRANCH STILL EMPTY for exact-main hosted acceptance.**

The R35 document quoted `{"mode":"restricted","state":"enforced","allowed_hosts":["6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app"],"presets":["package_managers"]}`. Its original fourth host is `sowgo.org`. The immutable PR #181 origin answered `CONNECT 200 / HTTP 200` with dashboard title “Registration & Check-In · Champion Life.” The two original historical controls and `sowgo.org` returned `CONNECT 403 / HTTP 000`. All six supplementary origins returned the same denial, including the separately spelled canonical PR #178 host, main alias, Champion Life public origin, public challenge, backend Auth health and Auth dashboard. The full per-host record and probed routes are reproduced at the immutable source. Chrome on the one answering origin returned `net::ERR_CERT_AUTHORITY_INVALID`. A second policy read at 8:01:55 a.m. CST repeated the ten results. Zero qualifying exact-main hosted runs or genuine holder sessions occurred. Round 18's credited result is the historical anonymous gate (“PASS hosted anonymous gate HTTP 200 and Sign In to Continue; no campaign list or totals”) with substituted Auth for the city-render scenarios. [R35-2 host-by-host evidence][r35-2-network]

The source publishes the 39 individual obligations, their evidence requirements and boundaries, original order, and ten named prerequisites with owners and states. None of the obligations entered, left or moved. The seven positions in order are exact source and transport, exact-main SowGo, Path B frontend, Minden, six named holders, Partner PP08–PP18, and Roddy. The exact local baseline prerequisite passed. The other nine remain open. Local output records 94 Phase C DOM checks, 95 Phase C database/security checks, 129 outreach routing checks, a passing exact partner-only policy/gateway test and two passing harness syntax checks. The 5.1 Outreach holder, 5.2 Huntsville lead and 5.6 Minden host receipts remain staged. R35-5 owns the sole 5.2 login receipt and R35-2 stages its scope/rendering follow-up. Cloud network and browser owners clear transport and trust, and the deploy, Auth, backend, fixture and release operators supply the inputs at each position. [Prerequisites][r35-2-prereqs] · [Order and dry run][r35-2-order] · [All 39 IDs][r35-2-ids] · [R35-2 verdict][r35-2-verdict]

## 3. R35-3 pin disposition and PR #178 conditions

> **DIAGNOSED-AND-OWNED.** The repository integration and CI owner owns a separately reviewed exact-source baseline transition that preserves the current-main checks and all 449 protected paths, followed by full green CI on the resulting exact four-file candidate. The review and any guard/fixture transition sit outside the four-file scope. The existing guard fails on the exact candidate.

| Protected file | Expected current-main Git blob | Actual Path B and test-merge Git blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

These are the two inventory mismatches. R35 counted 449/449 on main and the overlay anchor and 447/449 on Path A, Path B and the GitHub test merge. The whole-file Git-blob check is imported with migration order and fails before fixture initialization. Archived jobs 142204882552 and 142204883057 checked out Path B. Jobs 142204883005 and 142204883020 checked out Path A. All four printed “AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html” and “Process completed with exit code 1.” R35 reread those archived jobs. Its exact-candidate status and workflow reads were empty, and its current failure was local guard exit 1. The equal rehearsal tree was `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, with `git merge-tree` and `git diff --check` exit 0. Local results report 25 Huntsville DOM/calendar checks, 94 Phase C DOM checks and site build passed. Bounded local three-route browser replay passed. The production guard and protected checks remained enforced. [Evidence, rehearsal and all archived jobs][r35-3]

R35-3's statement classified **Condition 1 UNPROVEN** on exact `6a6293aabce1de20a1ca317ac58a8e37ee97fde0` with “There are no checks for this commit,” empty status/workflow arrays and local guard exit 1. It classified **Condition 2 PROVEN** on the authenticated “Auto Publishing Locked” and “Build status: Active” receipt and fresh locked-deploy corroboration. Bessemer closed “**DIAGNOSED-AND-OWNED**” with the baseline review assigned to integration and CI. Path A remained unselected. Path B scope is decided and the squash gate remained closed. The R35-3 report supplies the full issued conditions statement and says “Path B scope is decided. The remaining action belongs to the repository integration and CI owner.” A separate repackaged owner decision text is absent from that report. [Verbatim R35-3 conditions and Bessemer disposition][r35-3]

## 4. R35-4 Minden

The report says Round 26's `8b34ce47e232d00f7dad50bba0de0d6d79a96c79` “was superseded by the refined eleven-file version” and “Round 35 adopted that source at 7e61cd4a34639e625598a18627d2b81a3c6206b7.” The tree comparison against the prior adopted source exited 0. The published Champion Life and SowGo baselines predated it. Its local inventory returned 445/449, with the four protected differences owned by integration and corrective intake release. [Adoption and four exact paths][r35-4]

Visitor route, fresh Parent attendee, fresh volunteer, received confirmation and deployed Self highlighting were each **NOT PROVEN, diagnosed-and-owned**. Seven public/network preflights stopped at `origin=000, proxy_connect=403`. The public visitor proof expects the signed-out redirects, open campaign, v1 waiver and challenge. The fresh attendee proof expects one independent controlled case, two attending members and the campaign-only accepted Parent waiver. The volunteer proof expects a distinct controlled mailbox, one campaign-only pending row and the received acknowledgment. The confirmation proof expects an actual message matching the submitted reference and event/contact/attendee requirements. The Self proof expects the inline error, highlight, focus or scroll, retained inputs and zero invalid POSTs and rows. The disclosed staging record includes independent read-only zero-row sentinels and the inputs and expected receipt for every step. [Verbatim staging and verdicts][r35-4-staged]

The production record quoted registration submit “ACTIVE v4,” volunteer submit “ACTIVE v3,” absent confirmation worker, queue/trigger/RPCs, zero schedules, zero receipt-contact fields and zero dispatch audit/events on the historical reference. The historical Parent intake was corroborated as one household, two active attendees and one acknowledged covering waiver. The approved registration configuration returned `registration_open` at revision 4, attendee and volunteer intake enabled and waiver v1. Total and effective assignments were 0. The historical intermittent unavailable response remains a named record gap owned by the original session owner for its affected response, revision and deploy binding. The local test record includes 107 DOM checks and the 390×750 Chromium field outline, inline error, focus, scroll and zero invalid POSTs. The source-adoption and historical intake findings were proven on their own evidence. [Readback, fresh local results and R35-4 verdict][r35-4]

## 5. R35-5 named access

> The six holder receipts are **NOT PROVEN (0/6)** and staged at positions 5.1–5.6. The repository visibility item is **PROVEN**.

| Position | Published disposition and owner |
| --- | --- |
| 5.1 Confirmed Outreach staff | Named record gap. Authorized access administration recovers canonical subject plus role/tenant/campaign binding. The authorized application operator verifies grant and audit. |
| 5.2 Huntsville lead | Diagnosed-and-owned. Access administration confirms the canonical subject and the authorized SowGo operator verifies or applies the approved Huntsville-only grant and audit. R35-5 alone owns the actual login receipt. R35-2 stages rendering and scope. |
| 5.3 Existing Outreach manager | Diagnosed-and-owned. Access administration reconciles the two installed organization scopes and Huntsville attachment with the approved private role and recovers the attributable audit or a separately authorized correction. |
| 5.4 Requested Outreach manager | Diagnosed-and-owned. Production Auth Admin resolves or provisions the approved subject through the no-notification procedure. The authorized staff-management operator verifies the SowGo People link, approved permissions and audit. |
| 5.5 Bessemer city lead | Diagnosed-and-owned. Outreach engineering verifies the canonical live mapping first. Production Auth Admin resolves or provisions one verified subject with the approved input and no notification. The authenticated SowGo operator applies and audits the approved Bessemer-only grant. |
| 5.6 Minden host | Diagnosed-and-owned. Production Auth Admin resolves or provisions one verified subject with the approved input and no notification. A verified SowGo operator applies and audits the approved campaign-only `host_pastor` read scope and verifies denial outside that scope. |

R35 records `0/0/0/0` accounts created, assignments written, notifications sent and eligible holder sessions. Its production read observed zero canonical Bessemer targets and no resolved grant subject for either requested account. The Minden campaign read observed zero active host and coordinator assignments. The Auth console and eligible callback preflights returned CONNECT 403, and its management role supplied no attributable application operator. Earlier repository visibility was already issued by R32-5. “GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.” The six exact owner action sequences, scope receipts expected per session and four passing local checks are at the committed source. [R35-5 named access and issued one-liner][r35-5]

## 6. R35-6 closing statements and owner positions

R35-6 says “Ship readiness NOT PROVEN. The retained register closes at 20 PROVEN and 17 NOT PROVEN across 37 checks, including the separate DT-only draft receipt among the 17.” The published Round 34 full table and the R35 delta supply all 37 verdicts. Round 35 explicitly retained all 37 labels and the other 36 verdicts. Counts reconcile through Round 25's 40/57/6 across 103, Round 26's separate 16/18 across 34, Rounds 27 and 28 at 20/17 across 37, and Rounds 29–34 at 19/18 across 37. The isolated-draft receipt is separate from the private transport. [37-row register and mappings](r36-1-round35-register.md) · [R35-6 register and historical basis][r35-6]

- The final Partner statement says PP08–PP18 remain “**NOT PROVEN, diagnosed-and-owned**” for hosted acceptance. The exact reviewed source returned `tests 17`, `pass 17`, `fail 0`, `skipped 0`. Preview/Auth, isolated backend and fixture operators own the named dependencies at position 6. [Partner statement][partner-roddy]
- The final Roddy statement says “Main integration and all ten hosted receipts remain **NOT PROVEN, diagnosed-and-owned**.” Exact main failed the strengthened totals-only CSV assertion, and the reviewed correction returned 129 database/security and 294 DOM/accessibility checks passed. The finance fixture owner owns missing approved payment-method and special-day totals and period definitions for position 7. [Roddy statement][partner-roddy]
- The owner-only package transport is **PROVEN, closed**. The published evidence reports 1,637,959 bytes and archive SHA-256 `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`. The recipient Drive metadata returned `shared=false`, no shared drive, and one owner permission. The private file/receipt evidence stays in the owner record. [Package and transport][package]
- Netlify preview `3a7b9ec6` was “**a named record gap**” for full deploy identity, project, source, state and archive relationship. R35 global and scoped reads returned 404. The authorized Netlify project operator or task-history reader owns recovery. The separate isolated project published deployment record was empty and its Ready draft upload remains DT's action. The reported deploy `6b0cde11` has no identification in the committed R35 closeout and remains the separate named gap in step 1. [Package and deployment evidence][package]
- R35 reread production as production/main, ready and locked at `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, deployed as `6b0c4de11dd24fb07cc5c9ef`. The publishing hold stood, the squash gate stayed closed and zero merges ran. [Production and closing line][r35-6]

| Standing position | R35-6 issued state |
| --- | --- |
| (a) PR #178 scope | “**DECIDED, Path B.**” |
| (b) Production build-hold readback | “**ANSWERED**” by DT on December 1, 12:12–12:15 a.m. CST. |
| (c) Isolated draft upload | “**DT action, awaiting upload and Ready receipt.**” |
| (d) Bessemer login input | “**SUPPLIED, CLOSED**” at the recorded time. |
| (e) Minden host email and scope | “**SUPPLIED AND RULED, CLOSED.**” |
| (f) Allowlist publishes | “**DONE**” for both named environments, with partial effective reach for Champion Life. |
| (g) Owner-only Google Drive approval | “**APPROVED**” at the recorded time and executed in Round 35. |

R35-6 includes the nine decided-input states and identified no new owner decision. Its published text records substantive progress on Bessemer, Minden and Roddy and does not enumerate a formal R35 regression resolution count or production-ready sub-round count. Those exact enumerations are a named record gap at the R35 private task final text. The original task owner or authorized task-history reader owns their recovery. [R35-6 issued owner positions, inputs and close][r35-6]

## 7. Round 22 custody and reconciliation

R35-1 records that R34-1 recovered “six public Round 22 refs, PR scope and preview, release records, five handoff bodies, both closeout statements, archive/upload procedures, 90 verdict rows, 50 inherited crosswalk rows and six owner positions.” It states “Public custody closed at `R25-1.12`.” It left “The private finish, exact finish details, delivery receipt and composer observation” as the named `R25-1.09` gap. The original Round 22 owner or scope-authorized task-history reader owns recovery of the original task view and missing private evidence. [R35-1 direct custody record][r35-1]

The Round 35 public evidence chain, GitHub refs, all-state PR search and authenticated current Netlify production and preview records are established. The original Round 35 owner-task private transcript/composer, formal regression and readiness counts, and full identity of `6b0cde11` remain the named gaps above. [Opening codex ref inventory](r36-1-opening-codex-refs.tsv)

[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[head178]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[checks178]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f/checks
[old-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[candidate]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[candidate-checks]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/checks
[test-merge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[r35-1]: https://github.com/eaglevisiondigital/championlife/blob/bb56bd4a3b3f28cabc4c1977892e4ec6dfcf7498/docs/acceptance/round-35/r35-1-round34-establishment.md
[r35-2]: https://github.com/eaglevisiondigital/championlife/blob/e8277f6fada7a682b6b5849af88d10e0b64cc901/docs/acceptance/round-35/r35-2-hosted-acceptance.md
[r35-2-network]: https://github.com/eaglevisiondigital/championlife/blob/e8277f6fada7a682b6b5849af88d10e0b64cc901/docs/acceptance/round-35/r35-2-hosted-acceptance.md#network-and-deploy-evidence
[r35-2-prereqs]: https://github.com/eaglevisiondigital/championlife/blob/e8277f6fada7a682b6b5849af88d10e0b64cc901/docs/acceptance/round-35/r35-2-hosted-acceptance.md#prerequisites-and-clearing-owners
[r35-2-order]: https://github.com/eaglevisiondigital/championlife/blob/e8277f6fada7a682b6b5849af88d10e0b64cc901/docs/acceptance/round-35/r35-2-hosted-acceptance.md#one-pass-execution
[r35-2-ids]: https://github.com/eaglevisiondigital/championlife/blob/e8277f6fada7a682b6b5849af88d10e0b64cc901/docs/acceptance/round-35/r35-2-hosted-acceptance.md#obligation-register-and-delta
[r35-2-verdict]: https://github.com/eaglevisiondigital/championlife/blob/e8277f6fada7a682b6b5849af88d10e0b64cc901/docs/acceptance/round-35/r35-2-hosted-acceptance.md#handoff-verdict
[r35-3]: https://github.com/eaglevisiondigital/championlife/blob/d84d8225352e0942457a40000fb12cb3c4080e01/docs/acceptance/round-35/r35-3-pr178-scope-paths.md
[r35-4]: https://github.com/eaglevisiondigital/championlife/blob/a2457316ca62f00db91ac862a228c9b970fec82b/docs/acceptance/round-35/r35-4-minden-closeout.md
[r35-4-staged]: https://github.com/eaglevisiondigital/championlife/blob/a2457316ca62f00db91ac862a228c9b970fec82b/docs/acceptance/round-35/r35-4-minden-closeout.md#current-hosted-boundary-and-staged-evidence
[r35-5]: https://github.com/eaglevisiondigital/championlife/blob/608d9ac47f5baed356c68a5170cf227e4ed627ab/docs/acceptance/round-35/r35-5-named-access.md
[r35-6]: https://github.com/eaglevisiondigital/championlife/blob/0e4e6bee6b6dffe091f0ac3da6da5b4d82b0cafd/docs/acceptance/round-35/r35-6-closeout-consolidation.md
[package]: https://github.com/eaglevisiondigital/championlife/blob/0e4e6bee6b6dffe091f0ac3da6da5b4d82b0cafd/docs/acceptance/round-35/r35-6-netlify-package.md
[partner-roddy]: https://github.com/eaglevisiondigital/championlife/blob/0e4e6bee6b6dffe091f0ac3da6da5b4d82b0cafd/docs/acceptance/round-35/r35-6-partner-roddy.md
