# R35-1 Round 34 establishment

Round 34's published closeout records **19 PROVEN and 18 NOT PROVEN across 37 retained criteria**. This includes one owner-step-only transport approval and a separate outstanding isolated draft receipt. All six committed handoff reports were recovered. The original private owner task, its composer state and the formal regression and sub-round enumerations are named record gaps. The originally specified branch name, `codex/r35-1-round33-establishment`, is retained for this Round 34 report. [Round 34 register][r34-6]

## GitHub and Netlify readbacks

`git ls-remote` independently resolved `main` to `b77be3c225f3abd687abb73a84e48e574ee6f977`. GitHub records #181 merged at that SHA on November 30 at 3:41:10 p.m. CST, before Round 34 began. The #181 final head and the `codex/sowgo-dashboard-verification-20261129` integration branch both resolve to `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. PR #179 records the same commit as its merge into integration. Its original `codex/r2-7-sowgo-hosted-20261129` head resolves to `1349171af7593e781c00103c93e356b3014b5b1a`. Each of the six exact Round 34 source branches returned `[]` from GitHub's all-state pull requests query. #181 is the newest overall PR and #178 is the newest open PR in the ten most recent. [Main][main] · [PR #181][pr181] · [PR #179][pr179] · [PR #178][pr178]

| Branch under `codex/` | Full GitHub readback |
| --- | --- |
| `r34-1-round33-establishment` | `d276af255253fee47eb3d0333c646b4b442db986`. [R34-1 report][r34-1] |
| `r34-2-hosted-acceptance` | `2dc524b8b3c5259bbbcd5a6760ca4177d5a6b919`. [R34-2 report][r34-2] |
| `r34-3-pr178-scope-paths` | `66117cc0ba16f7d05b1ad60c992926b938df1447`. [R34-3 report][r34-3] |
| `r34-4-minden-closeout` | `94b427f2f59cf78bb55089b9738a40f9918c4556`. [R34-4 report][r34-4] |
| `r34-5-named-access` | `88f6dc9f7d76795a4450409938434dab76b78c82`. [R34-5 report][r34-5] |
| `r34-6-closeout-consolidation` | `b1a82ec3f104270bff1abdd2cde64a77e5c50050`. [R34-6 report][r34-6] · [Package][package] · [Partner and Roddy][partner-roddy] |

GitHub returns #178 `state=open`, `merged=false`, head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Its subject is “Remove the one-time hosted acceptance harness” and its sole parent is `168ea7a43169c89ea6a1f6ebb413657779dae2aa`. It removes `tools/backend-tests/registration-preview-acceptance.mjs` and its package script after the earlier registration scope work, as described in the Round 34 records. The head's GitHub view returns three successful checks and one neutral. The netlify preview status is successful and workflow `46269897326` is successful. The reported isolation checkout belongs to the older test merge. [PR #178][pr178] · [Open head][head178] · [Historical isolation job][old-isolation] · [R34 conditions][r34-3]

The reviewer candidate is `6a6293aabce1de20a1ca317ac58a8e37ee97fde0`, with parent `a006d81b6843c9b9d677b463683350b768858fc1`. Its four paths relative to main are `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`, and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. The candidate and the GitHub test merge `987cfb249799bb3e5e8b276457314d6b0ae2fce7` both resolved to tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98`, and `git diff --exit-code 6a6293a 987cfb2` exited 0 with empty output. GitHub returned `total_count=0, check_runs=[]`, `statuses=[]` and `workflow_runs=[]` for each exact SHA. [Path B][pathb] · [GitHub checks][pathb-checks] · [Test merge][testmerge] · [Test merge checks][testmerge-checks]

The authenticated Netlify project returned `currentDeploy.state=current` with `currentDeploy.id=6b0c4de11dd24fb07cc5c9ef` and `state=ready`. Its deploy read returned `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true`, `published_at=2026-11-29T16:08:16.452Z`. The historical authenticated dashboard read states “Auto Publishing Locked” and “Build status: Active.” The connector's project and deploy endpoints omit the build setting. [Production deploy][prod] · [Historical receipt][package]

Netlify also returned `ready`, `context=deploy-preview`, `review_id=181`, `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` and immutable permalink `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. The GitHub PR #181 head's Netlify checks link to that same deploy ID. The immutable preview serves the pre-merge PR source. [Netlify preview][preview] · [PR #181][pr181]

**Round 34 composer.** The private task view was unavailable for observation in this handoff, so draft presence could not be verified. The original task owner or a scope-authorized history reader can supply an observation of the composer state without opening a draft.

## R34-2 hosted outcome

> **PARTIALLY EFFECTIVE. BRANCH STILL EMPTY for exact-main hosted acceptance.**

The published report records one custom host in restricted, enforced policy, an immutable historical #181 deployment. Its fourth original probe was `sowgo.org`. The original four probes yielded `CONNECT 200 HTTP 200` at the immutable #181 host and `CONNECT 403 HTTP 000` at the two historical Netlify hosts and `sowgo.org`. All six supplementary origins returned `CONNECT 403 HTTP 000`. On the reachable preview Chromium reported `net::ERR_CERT_AUTHORITY_INVALID`, whereas read-only curl rendered the historical dashboard title. Its two policy reads agreed and zero qualifying exact-main cases or holder sessions ran. The prior Round 18 evidence covers historical pre-merge HTML and substituted Auth. R34-2 preserves the earlier ownership assignment to Cloud Environment configuration and platform operators for CONNECT and enforcement history. [Literal host table, both reads and Round 18 diagnosis][r34-2]

Round 34 records `94 Phase C DOM checks passed`, `95 Phase C database/security checks passed`, `PASS 129 outreach routing, genuine click-interceptor, logo, content and ordinary-giving preservation checks`, and `PASS exact partner-only SowGo policy, retained configuration, CORS negatives and bounded shared gateway`. Both browser harness syntax checks passed locally. R34-2 stages **39 unique obligations and ten prerequisites** in seven positions. It identifies input, expected receipt and dry-run boundary individually. The order is exact source/transport, exact-main SowGo, Path B frontend, Minden, named holders, Partner PP08–PP18, then Roddy. Position 5.2 has one accountable hosted receipt owner, R34-5. Positions 5.1–5.6 remain staged, including the distinct Outreach, Huntsville and Minden cases. Exact-main deployment, ordinary Auth, Cloud/browser transport and fixture prerequisites remain open. [Prerequisite table][prereqs] · [Ordered pack][order] · [All 39 named obligations][obligations] · [Closing form][hosted-close]

## R34-3 Path B and Bessemer

> **DIAGNOSED-AND-OWNED.** The repository integration and CI owner owns a separately reviewed exact-source baseline transition that preserves the current-main checks and all 449 protected paths, followed by full green CI on the resulting exact four-file candidate. The existing guard fails on the exact candidate. The transition review and change to the guard or pin fixture lie outside the four-file scope.

The independent inventory read 449/449 on current main and overlay anchor, and 447/449 on Path A, Path B and the GitHub test merge. The guard loads from migration-order import and checks whole-page Git blob SHA-1 against the active overlay. Archived jobs `142204882552` and `142204883057` checked out Path B, and `142204883005` and `142204883020` checked out Path A. All four reported “Protected production file: bessemer/index.html” before fixture initialization and ended with exit code 1. Full inventory found the second mismatch independently. [Exact pin diagnosis, archive jobs and closing statement][r34-3]

| Protected page | Expected whole-file Git blob | Actual Path B and test-merge blob |
| --- | --- | --- |
| `bessemer/index.html` | `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f` | `7351ff55988644cf4fd53c9ce30375c211e55dc1` |
| `huntsville/index.html` | `35bd1f73473f54c48ce8fada01571570aa28c4b4` | `8bd8215d759111c14aafcba9684c0c0de6ff5250` |

The local squash rehearsal returned tree `b7c38bf1c99b5902909e32e5c422a2513ce8ef98` with `git diff --check` exit 0. The read-only transition model separately returned “legacy 449/449, Path B 449/449, equivalent test merge 449/449, both cross-profile selections rejected, mixed pins rejected, Path A rejected by safety-file identity.” The installed guard still failed on Path B. The archived rehearsal reports 25 Huntsville DOM/calendar and 94 Phase C DOM checks passed, plus a passed site build. R34-3 issued condition 1 **UNPROVEN**, condition 2 **PROVEN**, pin conflict **DIAGNOSED-AND-OWNED** and uncleared. Path A remained unselected, Path B scope was decided, and there was no new owner decision to package. [R34 rehearsal, verification output and conditions][r34-3]

## R34-4 Minden

The report identifies `8f03b6628a94b218a5c39c4743aa2606c703b4ec` as the adopting commit of the refined eleven-file tree, with `git diff --exit-code` against the earlier refined source passing. Champion Life and SowGo deploy reads predate that candidate. The protected check exited 1 at `assets/css/outreach-registration.css` and the independent inventory found 445/449. The source gives the six local command results, including 107 Phase C DOM checks, and records mobile Chromium observing the 2 px outline, inline linked alert, focus, scroll, retained inputs and zero invalid Self POSTs. Its five hosted proof steps reached the CONNECT 403 boundary; three production selectors ran read-only against unused synthetic references. [Adopted source, six check rows and five hosted steps][r34-4]

R34-4 records the historical Parent submission accepted, two active attendees and one acknowledged waiver v1 covering both. The customer-facing production registration gateway was active, while the confirmation worker, queue, trigger, claim and result RPCs were absent with zero active schedules and zero dispatch evidence. Sender-domain verification was present and approved contact configuration was empty. The campaign was open at waiver v1 with zero active scoped assignments. No received confirmation email or deployed Self-field proof was produced. Release and integration operators own bringing the corrected form and worker live within scope and resolving the protected paths. Mail and campaign operators own secure binding, approved contact configuration and the controlled inbox. Acceptance owns the resulting hosted receipts. The intermittent historic closure response/settings/deploy binding remains a named record gap for the original session owner. [R34 production and verdict evidence][r34-4]

## R34-5 named access

The R34 record states **0/6** genuine current-main hosted receipts. Current-main callback and production Auth returned `CONNECT 403`, while the responding historical preview serves pre-merge source. The authorized identity-record holder owns the 5.1 subject binding; 5.2–5.4 require legitimate subject and scoped-grant readback, plus eligible deployment and callback. R34-5 owns the sole 5.2 receipt. The recorded operator sequence for 5.5 is approved canonical campaign mapping, Production Auth Admin subject match or provisioning without notification, and an attributable SowGo city-lead grant and audit. For 5.6 Production Auth Admin matches or provisions without notification and an attributable SowGo operator uses the approved private campaign manifest to assign a bounded read-only host grant and capture its audit. The report records no attributable application actor, zero matching subjects, and zero active campaign assignments. [Six cases, step owners and exact expectations][r34-5]

R34-5 reconciles the supplied manager inputs with the earlier request to recover missing account bindings. It quotes the previously issued line “GitHub reports `eaglevisiondigital/championlife` as public, resolving the earlier private panel record.” Round 35 GitHub repository metadata returned `visibility=public`. [Issued one-liner and exact local test rows][r34-5] · [GitHub metadata][repo]

## R34-6 production, transport, acceptance and owner positions

R34-6 issued the Partner and Roddy statements, with 11 Partner cases and 10 Roddy hosted cases. The Partner statement cites 17/17 disconnected checks. Roddy cites the exact-main export assertion failure, then 129 database/security and 294 DOM/accessibility checks on the reviewed correction. Hosted binding and finance fixture recovery are assigned there, with expected evidence per case. [Partner and Roddy statements][partner-roddy]

The Round 34 package report names all 18 entries, with the archived-to-current manifest `source` field as the sole difference, the current main SHA as the correct source, archive size 1,637,959 bytes, and SHA-256 `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`. It records that the file rebuilt in the private workspace, `unzip -t` and all 18 CRC checks passed, and owner-only Drive upload remained held at approval in the R34 inputs. Upload and alternate transports were unattempted in that source. The current bundle states the later-recovered approval, and actual delivery belongs to R35-6. Round 34 left `3a7b9ec6` a named record gap. Fresh global and project-scoped lookups both returned “Failed to fetch API: 404.” The isolated project returned no currently published deploy object. Its current branch alias carries a different identifier that also returned 404 on the scoped detail lookup. The Netlify project operator or scope-authorized task-history holder owns recovery of the original full deploy card and source receipt. [Package and isolated deployment record][package]

R34-6 quotes “Squash merge gate closed.” Condition 1 and pin clearance remained unmet. The publishing hold stood and the merge did not execute. R34-6's seven owner positions and nine decided-input statuses are reproduced at their source. Positions (a) scope, (b) build hold, (d) Bessemer input, (e) Minden scope and (f) allowlist Publish stand decided, answered, supplied or done as written. Position (c) is the separate isolated draft receipt. Position (g) records the historical approval hold. Current authorization and receipt status belong to R35-6. Round 24 published the same six substance positions in order. Its original numeric mapping for `R18-18`, `R18-24`, `R18-25`, `R18-29`, `R18-31` and `R18-38` remains a named record gap. DT or the original task owner owns recovering that mapping. [Exact merge, owner list and input dispositions][r34-6] · [Round 24 list][r24-list]

## Round 22 private custody and formal Round 34 outcomes

R34-1 records successful recovery of six public Round 22 refs, PR scope and preview, release records, five handoff bodies, both closeout statements, archive/upload procedures, 90 verdict rows, 50 inherited crosswalk rows and six owner positions. Public custody closed at `R25-1.12`. The private finish, exact finish details, delivery receipt and composer observation remain a named record gap at `R25-1.09`. The original Round 22 owner or scope-authorized task-history reader owns recovering the original task view and supplying the missing evidence privately. [R34-1 custody quote][custody]

The published Round 34 closeout identifies the preserved-pin transition, reviewed Roddy integration and canonical Bessemer mapping as three substantive remainders. Its text does not establish a formal Round 34 regression count or the names/outcomes of four formally evaluated sub-rounds. The original Round 34 owner or scope-authorized task-history reader owns recovering the formal enumeration and reconciling any working or earlier-round totals with it. R34's published register still names an operator and action for all 18 outstanding criteria. [Published R34 register and remainders][r34-6]

## Round 34 per-item register

The published Round 25 register held 40 PROVEN, 57 NOT PROVEN and six owner-step-only rows across 103 entries. Round 26 documented a 44/59 crosswalk for that legacy set and a separate 16/18 register of 34 criteria. Round 27 combined two private-record positions, added four Minden correction criteria, and replaced an access preflight with scoped-session evidence. Rounds 27 and 28 reported 20/17 of 37. Round 29 changed the private artifact transport verdict and reported 19/18 of 37. The R30 full table, R31–R34 outstanding tables and R34-1 establishment preserve the identical 18 outstanding labels. R34-6 confirms zero criteria entered, left or changed verdict. The approval-only row counts inside the 18 and the isolated-draft receipt is a separate open row. [Round 30 full register][r30] · [Round 31 register][r31] · [R34-1 full opening register][r34-1] · [Round 34 closing register][r34-6]

| Criterion | Round 34 state | Attribution or clearing action |
| --- | --- | --- |
| R27-1 published Round 26 outcomes and opening refs | PROVEN | Six confirmed immutable Round 31 branch heads, plus the prior published chain. [Established criterion][r34-1] |
| R27-1 Round 26 register basis and inherited dispositions | PROVEN | Published 34-criterion and 103-row tables and their crosswalk. [Established criterion][r34-1] |
| R27-1 private finish, transcript and addendum delivery | NOT PROVEN | Original Round 22 owner or authorized task-history reader recovers the private finish, receipt and composer observation under R25-1.09. [Round 34 custody][custody] |
| R27-1 Round 22 transcript gap disposition | PROVEN | Published custody and assigned private transcript gap at R25-1.09. [Established criterion][r34-1] |
| R27-2 fresh effective-state determination | PROVEN | PARTIALLY EFFECTIVE. One of the four original hosts returned HTTP/CONNECT 200. [Established criterion][r34-1] |
| R27-2 exact-main post-merge hosted acceptance | NOT PROVEN | Preview, Auth, Cloud and fixture operators bind the exact-main deploy, admitted routes and legitimate sessions. Position 2 staged. [Hosted pack][r34-2] |
| R27-2 one-pass pack | PROVEN | 39 unique IDs, seven positions, and ten prerequisites, with ordered boundaries. [Established criterion][r34-1] |
| R27-2 hosted backlog execution | NOT PROVEN | Cloud and browser operators restore transport and trust, and deploy, Auth, fixture and release owners supply the per-position inputs. Positions 2–7 staged. [Hosted pack][r34-2] |
| R27-3 Bessemer closing form | PROVEN | Diagnosed-and-owned. Main 449/449. exact candidate 447/449 and first failing Bessemer pin. [Established criterion][r34-1] |
| R27-3 Path A record | PROVEN | Unselected candidate and two archived failures identified and traced. [Established criterion][r34-1] |
| R27-3 Path B candidate and conditions | PROVEN | Four exact paths, equal squash tree and both conditions stated. [Established criterion][r34-1] |
| R27-3 Path B exact-head CI | NOT PROVEN | Repository integration and CI review the preserved-pin transition and verify fresh green CI on the exact four-file candidate. [Conditions][r34-3] |
| R27-3 Round 27 authenticated hold receipt | PROVEN | Standing publishing Locked, builds Active, corroborated by fresh locked published production metadata. [Established criterion][r34-1] |
| R27-3 current scope-hosted frontend | NOT PROVEN | Preview and Cloud policy operators bind and admit the three approved Bessemer and Huntsville routes, then acceptance captures their rendered receipt. Position 3 staged. [Conditions][r34-3] |
| R27-4 Parent registration history | PROVEN | Accepted historical Parent registration and scoped aggregate receipt verified. [Established criterion][r34-1] |
| R27-4 attachment and stored intake state | PROVEN | Open intake, waiver v1 and zero effective assignments agreed across lines. [Established criterion][r34-1] |
| R27-4 public route and signed-out visitor | NOT PROVEN | Cloud policy admits intake, release binds the corrected form and acceptance records the signed-out route and campaign-scoped result. Position 4 staged. [Minden][r34-4] |
| R27-4 signed-out volunteer receipt | NOT PROVEN | Cloud, fixture and mail operators bind the intake, challenge and controlled inbox, then acceptance records a scoped volunteer receipt and received acknowledgement. Position 4 staged. [Minden][r34-4] |
| R27-4 confirmation candidate locally verified | PROVEN | Six passing JavaScript subtests and eight in-process PostgreSQL scenarios. [Established criterion][r34-1] |
| R27-4 received confirmation | NOT PROVEN | Release, backend and mail operators bind corrected intake, trigger, worker, schedule and approved contact configuration. Acceptance verifies the actually received check-in email. Position 4 staged. [Minden][r34-4] |
| R27-4 Self signer field behavior locally verified | PROVEN | 107 DOM checks and observed Chromium inline highlight, focus, scroll and zero invalid POSTs. [Established criterion][r34-1] |
| R27-4 deployed Self signer field behavior | NOT PROVEN | Integration reviews protected paths, release binds the corrected form, Cloud admits it and acceptance records deployed highlight, scroll/focus and inline alert. Position 4 staged. [Minden][r34-4] |
| R27-5 visibility | PROVEN | Published one-liner and fresh GitHub visibility=public. [Established criterion][r34-1] |
| R27-5 four established or requested grants and sessions | NOT PROVEN | Authorized identity-record holder clears 5.1. Auth, scope and legitimate fixture operators clear 5.2–5.4. R34-5 holds the sole 5.2 receipt. [Named access][r34-5] |
| R27-5 Bessemer city-lead grant | NOT PROVEN | Outreach engineering supplies the approved canonical campaign mapping. Production Auth Admin resolves the subject and the attributable SowGo operator applies and audits the city-lead grant. [Named access][r34-5] |
| R27-5 Minden host provisioning and assignment | NOT PROVEN | Production Auth Admin resolves the subject, and the attributable SowGo operator applies and audits the approved Minden campaign-only grant. [Named access][r34-5] |
| R27-5 six real-session proofs | NOT PROVEN | Auth, scope, preview and authorized fixture owners bind the eligible source, callback and six legitimate sessions. Positions 5.1–5.6 staged. [Named access][r34-5] |
| R27-6 Partner local statement and 11 staged cases | PROVEN | 17 passed, zero failed or skipped. all eleven hosted cases assigned. [Established criterion][r34-1] |
| R27-6 Partner PP08–PP18 hosted | NOT PROVEN | Preview, backend and reciprocal fixture operators bind the immutable app, callback, approved migration and legitimate synthetic inputs. Position 6 staged. [Partner statement][partner-roddy] |
| R27-6 leadership local statement and staged cases | PROVEN | 129 database/security and 294 DOM/accessibility checks on reviewed correction and ten staged cases. [Established criterion][r34-1] |
| R27-6 leadership hosted and main integration | NOT PROVEN | Repository integration and preview bind the reviewed correction and eligible callback. The finance fixture owner supplies the approved period, payment-method and special-day baselines. Position 7 staged. [Roddy statement][partner-roddy] |
| R27-6 full ZIP audit and manifest | PROVEN | Exact 1,637,959-byte ZIP, full digest and 18 good archive entries. [Established criterion][r34-1] |
| R27-6 verified private artifact transport | DAVID-STEP-ONLY, counted NOT PROVEN | Round 34 held the rebuilt and verified ZIP under Action Board item 13. R35-6 owns the current transport and receipt. [Historical package and transport][package] |
| R27-6 DT authenticated isolated draft receipt | NOT PROVEN | DT verifies the delivered ZIP and uses the authenticated isolated project to record the full Ready draft ID. The Netlify operator or authorized history holder owns the unidentified preview record. [Package and preview][package] |
| R27-6 production readback | PROVEN | Ready, production, main, locked=true and exact published source c50b2ea. [Established criterion][r34-1] |
| R27-6 Path B squash merge | NOT PROVEN | Repository integration and CI clear exact-head CI and both reviewed pin mismatches before closeout can execute the conditional squash merge. [Conditions][r34-3] |
| R27-6 consolidated round register and owner positions | PROVEN | 37 retained labels, 18 open dispositions and seven standing positions accounted for. [Established criterion][r34-1] |

The register label comparison passed by exact text against the independently fetched Git branches. The 37 total and 18 open labels match Round 30. Rounds 31 through 34 each list the same 18 open labels.

[repo]: https://github.com/eaglevisiondigital/championlife
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[pr181]: https://github.com/eaglevisiondigital/championlife/pull/181
[head178]: https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f
[pathb]: https://github.com/eaglevisiondigital/championlife/commit/6a6293aabce1de20a1ca317ac58a8e37ee97fde0
[testmerge]: https://github.com/eaglevisiondigital/championlife/commit/987cfb249799bb3e5e8b276457314d6b0ae2fce7
[pathb-checks]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/6a6293aabce1de20a1ca317ac58a8e37ee97fde0/check-runs
[testmerge-checks]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/987cfb249799bb3e5e8b276457314d6b0ae2fce7/check-runs
[old-isolation]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450
[prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[r30]: https://github.com/eaglevisiondigital/championlife/blob/3420267bca845cb9ffce0a522e5c7934104bfe6c/docs/acceptance/round-30/r30-6-closeout-consolidation.md
[r31]: https://github.com/eaglevisiondigital/championlife/blob/131d39606b9ccafa408c4b5730074ccdadd6e30e/docs/acceptance/round-31/r31-6-closeout-consolidation.md
[r34-1]: https://github.com/eaglevisiondigital/championlife/blob/d276af255253fee47eb3d0333c646b4b442db986/docs/acceptance/round-34/r34-1-round33-establishment.md
[r34-2]: https://github.com/eaglevisiondigital/championlife/blob/2dc524b8b3c5259bbbcd5a6760ca4177d5a6b919/docs/acceptance/round-34/r34-2-hosted-acceptance.md
[r34-3]: https://github.com/eaglevisiondigital/championlife/blob/66117cc0ba16f7d05b1ad60c992926b938df1447/docs/acceptance/round-34/r34-3-pr178-scope-paths.md
[r34-4]: https://github.com/eaglevisiondigital/championlife/blob/94b427f2f59cf78bb55089b9738a40f9918c4556/docs/acceptance/round-34/r34-4-minden-closeout.md
[r34-5]: https://github.com/eaglevisiondigital/championlife/blob/88f6dc9f7d76795a4450409938434dab76b78c82/docs/acceptance/round-34/r34-5-named-access.md
[r34-6]: https://github.com/eaglevisiondigital/championlife/blob/b1a82ec3f104270bff1abdd2cde64a77e5c50050/docs/acceptance/round-34/r34-6-closeout-consolidation.md
[package]: https://github.com/eaglevisiondigital/championlife/blob/b1a82ec3f104270bff1abdd2cde64a77e5c50050/docs/acceptance/round-34/r34-6-netlify-package.md
[partner-roddy]: https://github.com/eaglevisiondigital/championlife/blob/b1a82ec3f104270bff1abdd2cde64a77e5c50050/docs/acceptance/round-34/r34-6-partner-roddy.md
[custody]: https://github.com/eaglevisiondigital/championlife/blob/d276af255253fee47eb3d0333c646b4b442db986/docs/acceptance/round-34/r34-1-round33-establishment.md#7-round-22-custody-and-the-retained-register
[prereqs]: https://github.com/eaglevisiondigital/championlife/blob/2dc524b8b3c5259bbbcd5a6760ca4177d5a6b919/docs/acceptance/round-34/r34-2-hosted-acceptance.md#prerequisites-and-clearing-owners
[order]: https://github.com/eaglevisiondigital/championlife/blob/2dc524b8b3c5259bbbcd5a6760ca4177d5a6b919/docs/acceptance/round-34/r34-2-hosted-acceptance.md#one-pass-execution-and-observed-boundaries
[obligations]: https://github.com/eaglevisiondigital/championlife/blob/2dc524b8b3c5259bbbcd5a6760ca4177d5a6b919/docs/acceptance/round-34/r34-2-hosted-acceptance.md#obligation-register-and-delta
[hosted-close]: https://github.com/eaglevisiondigital/championlife/blob/2dc524b8b3c5259bbbcd5a6760ca4177d5a6b919/docs/acceptance/round-34/r34-2-hosted-acceptance.md#handoff-verdict
[r24-list]: https://github.com/eaglevisiondigital/championlife/blob/060e41cfabfdd8705adf39dc532d0d856340e2c4a/docs/acceptance/round-24/r24-6-closeout-consolidation.md#david-list
