# Round 15 acceptance and consolidation

**No merge executed.** [PR #181][p181] remained an open, technically mergeable draft. Fresh CI passed on its exact head, and the hosted frontend gate remains open. [PR #178][p178] remained open and held before merge. Its scope decision and the technical predicates for either path are below. GitHub `main` and the published Champion Life and SowGo production deploys retained their verified starting IDs.

## Evidence index

GitHub ref readback verified each predecessor against its full published SHA. The links pin the reports to those commits.

| Handoff | Published branch | GitHub SHA and report |
| --- | --- | --- |
| R15-1 | `codex/r15-1-round14-establishment` | [`285e2e10b93f1e0be439b64447b123deed12b25a`][r1] |
| R15-2 | `codex/r15-2-pr179-completion` | [`fec75da14916b433675e46c93821210a20e61695`][r2] |
| R15-3 | `codex/r15-3-pr178-scope-paths` | [`57f723743c3b30189d36821c6c391995d5ebbafe`][r3] |
| R15-4 | `codex/r15-4-minden-closeout` | [`86553fa70f1898654269765894257a6b5abe8c0e`][r4] |
| R15-5 | `codex/r15-5-named-access` | [`7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc`][r5] |
| R15-6 | `codex/r15-6-partner-roddy-closeout` | [`4e3ba9db7c8be967c06fbaac34e1305a3cf770ad`][r6] |

## Per-item verdicts and findings

Each row grades the named result. A statement issued with open hosted items has its own documentary verdict. **David step** identifies a decision or session action and is excluded from the engineer's open-item total. Production observations, archived hosted output, and local or synthetic checks are identified where their distinction determines a verdict.

| R15-1 · Round 14 establishment | Verdict | Evidence or finding and closing owner |
| --- | --- | --- |
| 1.01 Opening repository and PR refs | PROVEN | GitHub read main `34b1bdce…`, integration and #181 head `a5b87829…`, #178 head `94f0ec3f…`, and original #179 head `1349171a…`. #181 targets main and is draft. R15-1 records the full branch name for #179, both #178 paths and the later Partner build `1d23f7e1…`. [R15-1][r1] |
| 1.02 All nine Round 14 branch heads | PROVEN | GitHub returned the nine full SHAs in R15-1 §1, and the consolidation ref readback matched all nine. [R15-1][r1] |
| 1.03 Opening production deploys | PROVEN | Netlify returned `current` and `ready` on Champion Life `6b0c4de11dd24fb07cc5c9ef` and SowGo `6b0c4e1365298161d49aa47d`. [Champion Life][cl-prod] · [SowGo][sg-prod] |
| 1.04 Round 14 #181 check reconciliation | PROVEN | Three successful Actions jobs, successful Netlify redirect and header checks and preview status, and neutral Pages changed make six success, one neutral, zero failed. The neutral result says “All files already uploaded by a previous deploy with the same commits.” [R15-1][r1] |
| 1.05 R14-2 exact committed closing record | PROVEN | R15-1 quotes Chromium `net::ERR_TUNNEL_CONNECTION_FAILED` at the pinned staff dashboard, exit 56/CONNECT 403/HTTP 000, the network-policy owner, ready exact-head draft preview, clean merge simulation, green workflow jobs and held merge. [R15-1][r1] |
| 1.06 R14-3 exact committed scope and proofs | PROVEN | Both immutable candidate heads, “Protected inventory 447/449 matched. Flagged 2/449,” archived hosted parity, squash-marker simulation and the complete prior A/B package were recovered. [R15-1][r1] |
| 1.07 R14-4 exact confirmation disposition | PROVEN | The archived request returned `INVALID_ARGUMENT`, “Could not verify the selected instance. No settings changed.” Its current readback was restricted and enforced with an empty custom allowlist, and R14-9 carried item (f). [R15-1][r1] |
| 1.08 R14-4 hold readback and upload disposition | PROVEN | The prior live production-only readback was unverified. R15-1 recovered the four steps and the six-step David-session draft package from committed records. [R15-1][r1] |
| 1.09 R14-4 ZIP and visibility record | PROVEN | The rounds 13 and 14 full SHA agrees with the round 15 archive. The original 18-entry read was 17 matched, one manifest source change and no missing entries. R14-4 reported public GitHub metadata. [R15-1][r1] |
| 1.10 R14-4 dependent checkout probe and actual hosted result | NOT PROVEN | **Diagnosed and owned.** R14-4 quoted the exact hosted attempt at `/nmi-giving.html`: CONNECT 403, HTTP 000, exit 56, zero provider calls from the blocked probe. After enforced access, the checkout acceptance engineer owns the hosted fallback, designation-boundary and provider-call receipts. [R15-1][r1] |
| 1.11 R14-5 four account outcomes | PROVEN | The committed readback distinguished no exact candidate for confirmed Outreach staff, one Huntsville Auth match with zero grants, the installed two-organization manager grant with review and audit open, and no Auth match for the requested manager. [R15-1][r1] |
| 1.12 R14-6 route, visitor, signer and assignment record | PROVEN | Archived routes were green, both live submissions and live signer checks were open, and `active_effective=0` stood. The record retained `98 Phase C DOM checks passed` and recorded no corrective release. [R15-1][r1] |
| 1.13 R14-7 Partner final statement | PROVEN | The issued committed statement records exact open receipts for PP08–PP18, transport failure and the project lookup failure. [R15-1][r1] |
| 1.14 R14-8 Roddy final statement | PROVEN | The issued committed statement retains the local canonical $205 and all hosted remainders plus the corrected export and its fixture provenance. [R15-1][r1] |
| 1.15 R14-9 committed table and David list | PROVEN | R15-1 reproduces all 99 committed per-item verdicts and the full list (a)–(f). The committed list contains no further David item. [R15-1][r1] |
| 1.16 Original Round 14 owner-task materials and equivalence | NOT PROVEN | **Named record gap.** Targeted and listing Codex CLI lookups returned 403 `Domain forbidden`. The authenticated task record for `6b0d6ac7` is missing here, including its full final, console/confirmation card, owner-only verdicts, original check screen and any differences from the committed 99 rows and six packages. The task owner or authorized workspace member retrieves the private task transcript or export. [R15-1][r1] |
| 1.17 Historical exact-main ten-check claim | NOT PROVEN | **Named record gap.** On main `34b1bdce…`, R15-1 recorded zero exact-SHA check runs, combined `pending` with zero statuses, zero Actions runs and Netlify suite `125365981600` queued. The final read also returned empty statuses and PR-triggered workflow runs. GitHub and Netlify check owners recover the historical receipt if it exists. [R15-1][r1] · [Main checks][main-checks] |
| 1.18 Historical #178 immutable deploy metadata | PROVEN | R15-1 and R15-6 recorded a 404 on some lookups. The final direct Netlify deploy read independently matched R15-3: `ready`, `context=deploy-preview`, `review_id=178`, `commit_ref=aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`, and `published_at=null`. This resolves current metadata retrieval. [Netlify registration preview][registration-preview] |
| 1.19 Current origin HTTP on the historical #178 host | NOT PROVEN | **Diagnosed and owned.** Recent runner output remains CONNECT 403 and HTTP 000. The environment owner clears exact-host egress, and the hosted acceptance engineer records the first origin response. [R15-2][r2] |
| 1.20 Published Round 14 establishment table and gaps | PROVEN | R15-1 published its full verdict table, predecessor evidence and named owners at `285e2e10…`, which GitHub advertised again. [R15-1][r1] |

| R15-2 · Completion through PR #181 | Verdict | Evidence or finding and closing owner |
| --- | --- | --- |
| 2.01 Inherited hosted failure and candidate diagnosis | PROVEN | The archived Chromium failure `net::ERR_TUNNEL_CONNECTION_FAILED` preceded origin HTTP. The old immutable build targets #178 and differs in JS from the proposed merge tree. Current #181 has a different verified immutable host. [R15-2][r2] |
| 2.02 Exact-head merge simulation and scope | PROVEN | `git merge-tree --write-tree` exited 0 and returned `b6ede1f32267325ca754826b81101f9da486bacb`, identical to GitHub test merge `f903b4fc…`. `git diff --check` exited 0. The four current-main paths are the hosted dashboard workflow and browser suites, plus the Huntsville registration test. R15-2 names all four. [R15-2][r2] |
| 2.03 Fresh Gate 0 CI | PROVEN | Run `46418739224`, attempt 2, job `142068119060`, `completed/success`, “82 Gate 0 upgrade/regression checks passed.” Final job read returned the same ID and conclusion. [Gate 0 job][gate-job] |
| 2.04 Fresh Isolated Outreach CI | PROVEN | Run `46418739197`, attempt 2, job `142068239556`, `completed/success`, “61 Huntsville registration checks passed,” “94 Phase C DOM checks passed,” and “95 Phase C database/security checks passed.” Final job read matched. [Outreach job][outreach-job] |
| 2.05 Fresh NMI Friday integration CI | PROVEN | Run `46418739423`, attempt 2, job `142068201794`, `completed/success`. Logged locked build, backend and frozen local suites, native concurrency, Deno check and `git diff --check`. Final job read matched. [NMI job][nmi-job] |
| 2.06 PR description, live check context and exact-head deploy | PROVEN | PR description records #179's payload and “The multi-fund checkout stays DEFAULT-DISABLED. GiveHub remains the live giving route.” R15-2 recorded successful Netlify redirect and header checks, neutral Pages changed and a successful preview status. Fresh Netlify metadata returned `ready`, `deploy-preview`, `review_id=181`, `published_at=null`, and the exact integration SHA. [PR checks][p181-checks] · [Netlify #181 preview][preview181] |
| 2.07 Harness targeting correction and one-pass dry run | PROVEN | The initial exact-pin dry run returned “expected the original immutable origin exactly once.” The corrected script passed Bash and generated Node syntax and Playwright import, then printed “Prepared exact-head Chromium harness” and stopped awaiting exact-host authorization and runner allowlist readback. [R15-2][r2] · [Pinned runner][r2-runner] |
| 2.08 Exact #181 host authorization and route | NOT PROVEN | **Diagnosed and owned.** The historical scope omits `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`. No candidate GET was made. The Cloud Environment network-policy operator secures separate exact-host authority and verifies enforced access bound to this running instance. After transport clears, the Netlify preview-access owner handles any origin access error. [R15-2][r2] |
| 2.09 Hosted dashboard anonymous gate and authorized rendering | NOT PROVEN | **Diagnosed and owned.** Item 2.08 prevents first origin HTTP. The acceptance engineer runs the pinned pack and records HTTP 200, the signed-out gate, each city's picker/totals and separate check-in rendering, and synthetic cross-city authorized rendering. [R15-2][r2] |
| 2.10 Hosted Huntsville-to-Minden denial | NOT PROVEN | **Diagnosed and owned.** Item 2.08 blocks the hosted harness before its assertions. The acceptance engineer records the direct Minden `42501` denial with no restricted heading or totals under the Huntsville fixture. [R15-2][r2] |
| 2.11 Hosted Minden-to-Huntsville denial | NOT PROVEN | **Diagnosed and owned.** With the same route prerequisite, the acceptance engineer records the direct Huntsville `42501` denial with no restricted heading or totals under the Minden fixture. [R15-2][r2] |
| 2.12 #179 completion merge and post-merge evidence | NOT PROVEN | **Diagnosed and owned.** No hosted frontend pass stands. The authorized R15-2 integration owner stops at draft #181 and keeps the 20:44 CST approval unspent. Once the hosted receipts and fresh exact-head CI stand, that owner performs the guarded merge and verifies main SHA, checks, four files and production readback. [R15-2][r2] · [PR #181][p181] |
| 2.13 No-merge named-session carry-forward | PROVEN | R15-2 quotes the three predecessor lines for Robert, Kelsea and the authorized Minden account. R15-5 owns Robert's only recipient-path attempt. Its result is in 5.03. [R15-2][r2] |
| 2.14 Post-merge integration, named Minden staff session | NOT PROVEN | **Diagnosed and owned.** The merge and two visitor receipts remain held, and the host account is uncreated. The authorized Minden account holder and acceptance engineer verify registration and volunteer workspaces and no Huntsville records or totals after those prerequisites. [R15-2][r2] · [R15-4][r4] |
| 2.15 Current historical-scope confirmation | NOT PROVEN | **David step (f), diagnosed and owned.** The session-only request used the exact four prior approved custom hosts and retained `package_managers` and `restricted`. The current tool returned `INVALID_ARGUMENT`, “The confirmation did not complete. No settings changed.” The running-instance readback remained `spec_revision=1`, `observed_revision=1`, `observations_current=true`, restricted and enforced, `allowed_hosts=[]`. The scoped historical curl returned CONNECT 403, HTTP 000, exit 56. David's session and the Cloud Environment operator own the confirmation and enforced readback. [R15-2][r2] · [Prior confirmation][r14-network] |

| R15-3 · PR #178 scope paths | Verdict | Evidence or finding and closing owner |
| --- | --- | --- |
| 3.01 Established prior decision, scope and live checks | PROVEN | R15-3 recovered the committed prior decision and per-path diffs. GitHub confirmed the original PR has four files and its exact head had four successes and a neutral Pages changed check. The connector's historical base is `f451e093…`. The GitHub test merge `464a3392…` names live main as first parent. [R15-3][r3] · [PR files][p178-files] |
| 3.02 Path A candidate | PROVEN | GitHub `c487842c3819117e67c7af639b25d7db69c2cb75` is based on current main and changes only the Bessemer and Huntsville English/Spanish registration pages. `git diff --check` exited 0. [Path A][path-a] |
| 3.03 Path B candidate and maintenance behavior | PROVEN | GitHub `d6f4f104e86746b992710e1f417eda6d5a4ca13b` adds the PGlite/static-source safety test change that byte-compares Bessemer against the pinned baseline plus the exact reviewed edits. Both 511-file production-context builds matched, `backend=unchanged-production-default`, and the test file is outside published output. [Path B][path-b] · [R15-3][r3] |
| 3.04 Path A protected inventory | NOT PROVEN | **Diagnosed and owned.** Main matched `449/449`; A matched `447/449`, flagged Bessemer and Huntsville English with the quoted blob mismatches, and exited 1. An isolated two-pin overlay reached the legacy Bessemer equality assertion and also exited 1. Repo integration/CI owner reconciles both pins and the separate legacy assertion while preserving the three-file candidate scope. [R15-3][r3] |
| 3.05 Path B protected inventory | NOT PROVEN | **Diagnosed and owned.** B matched `447/449` and failed with the same two old pins. The disposable two-pin overlay printed “66 minimal migration safety checks passed.” Repo integration/CI owner reconciles both pins, retains the other 447 checks, and records authoritative evidence on the exact selected scope. [R15-3][r3] |
| 3.06 Path A exact-head green CI | NOT PROVEN | **Diagnosed and owned.** Candidate workflow runs and statuses were empty, including the final connector readback. Repo integration/CI owner obtains fresh passing checks against the exact selected A scope after item 3.04. [R15-3][r3] |
| 3.07 Path B exact-head green CI | NOT PROVEN | **Diagnosed and owned.** Candidate workflow runs and statuses were empty, including the final connector readback. Repo integration/CI owner obtains fresh passing checks against the exact selected B scope after item 3.05. [R15-3][r3] |
| 3.08 Path A archived hosted frontend acceptance | PROVEN | All three page comparisons against the immutable hosted source and harness source exited 0. The archived Chromium job passed Bessemer, Huntsville English and Spanish with HTTP 200, synthetic relationship submission and retry, and zero OTP, storage or external writes. [Archived Chromium][registration-job] · [R15-3][r3] |
| 3.09 Path B archived hosted frontend acceptance | PROVEN | The three page bytes match the same hosted proof, and the added safety test stays outside the production build output. [Archived Chromium][registration-job] · [R15-3][r3] |
| 3.10 Path A production-build hold marker proof | PROVEN | The one-parent squash simulation on current main verified Path A tree `f17ecff1…` and the complete message `Record registration as a relationship only (#178) [skip netlify]`. The authenticated enforcement step is 3.12. [R15-3][r3] |
| 3.11 Path B production-build hold marker proof | PROVEN | The same simulation verified Path B tree `d07e816a…` and the exact squash message. The authenticated enforcement step is 3.12. [R15-3][r3] |
| 3.12 Authenticated production-build hold for both paths | NOT PROVEN | **David step (b), diagnosed and owned.** The project API excludes build settings and the direct settings request stopped at CONNECT 403. David's authenticated Netlify session supplies the project setting or corresponding skip receipt using (b). [R15-3][r3] · [R15-6][r6] |
| 3.13 Final decision package | PROVEN | R15-3 issued one final question with A/B, both exact scopes, technical gates, unchosen-head disposition, authorization and one-word options. [R15-3][r3] |
| 3.14 PR #178 scope selection | NOT PROVEN | **David step (a).** The only remaining scope input is David's one-word A or B. The two paths and their independent technical gates are in (a). [R15-3][r3] |
| 3.15 Path A execution readiness | NOT PROVEN | **Diagnosed and owned.** Requires item 3.14, the repo integration/CI owner's two-pin and legacy-assertion resolution with green candidate CI, and the authenticated Netlify readback. PR #178 remains held. [R15-3][r3] |
| 3.16 Path B execution readiness | NOT PROVEN | **Diagnosed and owned.** Requires item 3.14, the repo integration/CI owner's two-pin resolution with green candidate CI, and the authenticated Netlify readback. PR #178 remains held. [R15-3][r3] |

| R15-4 · Minden close-out | Verdict | Evidence or finding and closing owner |
| --- | --- | --- |
| 4.01 Prior Minden acceptance and signer record | PROVEN | R15-4 quotes R14-6 and R13-5 route and submission dispositions, `98 Phase C DOM checks passed`, volunteer suites (29 gateway/email, 17 field parity, 16 staff DOM/security), zero original assignments and the record of no corrective release. [R15-4][r4] |
| 4.02 Evergreen registration route | PROVEN | Archived Chromium on the still-current production deploys recorded `sowgo.org/register` → 302 → `championlifefwb.com/outreach-register.html?campaign=minden-2026` → 200, “Event Registration.” The source intake comparison against current main exited 0. [Archived Chromium][minden-job] · [R15-4][r4] |
| 4.03 `/go` and `/minden/` routes | PROVEN | The same archived run recorded `sowgo.org/go` → 302, `Location: /minden/` → 200, “Family Fun Day,” and direct `/minden/` → 200 with the same heading. [Archived Chromium][minden-job] |
| 4.04 Volunteer form route | PROVEN | The same archive recorded `championlifefwb.com/minden-serve` → 200, “Minden Volunteer Application.” Both production pointers still name the archived builds. [Archived Chromium][minden-job] · [R15-4][r4] |
| 4.05 Open campaign and approved intake controls | PROVEN | Fresh production read returned `registration_open`, attendee and volunteer enabled, waiver `2402b492` v1, media/initials required and anonymous config available. Published source names Living Word Minden and retains the Huntsville-replicated acknowledgment, authority and media controls. [R15-4][r4] |
| 4.06 Historical generic registration-closed cause | NOT PROVEN | **Named record gap.** The committed history had no confirmed cause. The production campaign and config RPC returned open on this round's read. Original task/session owner recovers any original origin trace; if it recurs, Minden engineering records the config status, safe error code, served asset revision and widget dependency state before considering a correction. [R15-4][r4] |
| 4.07 Browser boundary diagnosis and one-pass pack | PROVEN | The preflight stopped at CONNECT 403, HTTP 000, exit 56 on the attendee route. The committed pack records ordered visitor, signer, volunteer and row checks. Read-only SQL preflight on sentinel inputs returned all zero matches, and the correction scope and release/rollback receipts are specified. [R15-4][r4] |
| 4.08 Anonymous attendee acceptance and Minden-only persistence | NOT PROVEN | **Diagnosed and owned.** Cloud Environment owner supplies a reachable signed-out browser for the public sites, production Auth/DB origin, CDN and challenge dependency. The Minden engineer captures HTTP 200, accepted reference, one matching Minden registration, two attendees and zero other-campaign rows by December 18 CST. [R15-4][r4] |
| 4.09 Live signer case Parent with a covered minor | NOT PROVEN | **Diagnosed and owned.** The browser failed before loading the form. After 4.08 transport clearance, the Minden engineer records the Parent confirmation and one signed v1 two-attendee waiver row scoped to Minden by December 18 CST. Prior local gateway simulation passed. [R15-4][r4] |
| 4.10 Live signer case Self with a covered minor | NOT PROVEN | **Diagnosed and owned.** Prior observed copy asks for Parent or Legal guardian and local tests verified focus, preserved fields and zero requests. The current live browser stopped at the proxy. The Minden engineer records warning timing, focus, retained values, zero requests and zero records after transport clears, by December 18 CST. If the live behavior is a dead end, the correction and before/after evidence use the named release authority. [R15-4][r4] |
| 4.11 Original firsthand error screenshot and Parent retry | NOT PROVEN | **Named record gap.** The original November 29 session materials retain the yellow guidance, and the screenshot of the separate error and any retry receipt are missing. The original session custodian recovers them from private history if available. The new browser receipts in 4.09–4.10 independently verify behavior. [R15-4][r4] |
| 4.12 Anonymous volunteer acceptance, tenant row and receipt | NOT PROVEN | **Diagnosed and owned.** The same live browser boundary blocked the proof. The project email operator identifies an existing approved controlled inbox. The Minden engineer captures HTTP 200, accepted `V-…`, one Minden pending application, zero other-campaign rows and receipt delivery by December 18 CST. [R15-4][r4] |
| 4.13 Production host-grant attachment | PROVEN | Fresh read-only results established campaign `d26b8337`, SowGo tenant, separate Living Word Minden host and `total_assignments=0 flagged_active=0 active_effective=0 effective_shapes=[]`. The attachment was handed to R15-5. [R15-4][r4] · [R15-5][r5] |
| 4.14 December 19 readiness statement | PROVEN | R15-4 issued separate route, config, visitor, signer, volunteer, assignment and owner-input dispositions for Saturday, December 19, 2026, and selected Friday, December 18 CST as the pre-event clearing target. [R15-4][r4] |

| R15-5 · Named access | Verdict | Evidence or finding and closing owner |
| --- | --- | --- |
| 5.01 Prior account log and current verification boundary | PROVEN | The committed account table and prior existing grant records were recovered. GETs to the pinned and production staff views and production Auth health returned `HTTP=000 CONNECT=403`, exit 56. The connected SQL session reports `authenticated_actor=false` and an empty staff context. [R15-5][r5] |
| 5.02 Kelsea Johnson effective grant and real login | NOT PROVEN | **Named record gap.** Approved Outreach scope stands, while exact directory-name, Auth metadata and reviewed Person-link reads gave `auth_matches=0`, `candidate_sources=[]`. The Outreach access administrator recovers the privately verified Auth subject and campaign approval, checks the effective grant and records the recipient's picker and approved registration/check-in views plus outside-scope denial on a reachable route. [R15-5][r5] |
| 5.03 Robert Conover Huntsville grant and real login | NOT PROVEN | **Diagnosed and owned.** Auth matched one confirmed prior sign-in, with empty directory, permission, admin and assignment rows. R15-5 owned the sole recipient-path attempt and reached the network boundary. The SowGo access operator installs and reads back the audited five-capability Huntsville grant, then the recipient and acceptance engineer verify separate registration/check-in views and no Minden data or totals. [R15-5][r5] · [R15-2][r2] |
| 5.04 Tania Deer installed grant readback | PROVEN | One confirmed Auth identity with prior sign-in, two effective account-only directory rows, seven keys in each of the two organizations, two campaign manager scopes and one active five-capability Huntsville assignment. [R15-5][r5] |
| 5.05 Tania Deer reviewed scope, audit and real login | NOT PROVEN | **Named record gap.** The two-organization grant exceeds the earlier SowGo-only proposal, with zero active reviewed links and zero matching staff/campaign audits. The Outreach access administrator reconciles the approved scope against the installed scope in the private access and audit records, then verifies the recipient view and approved organization picker. [R15-5][r5] |
| 5.06 Pastor Danielle Shaffer account, grant and real login | NOT PROVEN | **Diagnosed and owned.** The supplied login matched zero Auth subjects and had no attributable grant. The SQL connector lacks Auth Admin no-email creation and the audited editor requires an authorized actor. The production Auth administrator privately provisions and verifies ownership, the audited staff operator records the reviewed SowGo grant and campaign approval, and the recipient verifies the reachable workspace. [R15-5][r5] |
| 5.07 Bessemer role package | PROVEN | R15-5 prepared the Huntsville-derived `outreach_coordinator` package limited to Bessemer with `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`. [R15-5][r5] |
| 5.08 Pastor Chris identity input | NOT PROVEN | **David step (d), named record gap.** The login/Auth address is missing from the private access approval record. David supplies the exact identity input. The separate Bessemer deployment prerequisite is 5.09. [R15-5][r5] |
| 5.09 Bessemer campaign attachment | NOT PROVEN | **Diagnosed and owned.** Production returned `canonical_bessemer_campaigns=0`, `legacy_source_bridge_exists=false`. Outreach engineering owns the reviewed compatible campaign and legacy-source mapping and authorized release. The access operator then confirms the attachment, exact role and audit before real-session acceptance. [R15-5][r5] |
| 5.10 Minden host_pastor package | PROVEN | The installed role and existing campaign reader pattern support `view` and `registration.view` on `d26b8337` through December 19 at 2 p.m. CST. The R15-4 attach point, zero effective assignments and operator transaction inputs were checked. [R15-5][r5] |
| 5.11 Minden local_coordinator package | PROVEN | The installed role and prior campaign coordinator pattern support `view`, `registration.view`, `registration.manage` and `checkin.manage` on the same campaign and expiry. Local disposable tests confirmed the exact role/capability set and one audit. [R15-5][r5] |
| 5.12 Waller email and Minden role selection | NOT PROVEN | **David step (e), named record gap.** The private grant approval record needs the Waller account email from David and his family, and David's approval of one role. Account creation and assignment depend on both inputs, verified account ownership and authorized administration. [R15-5][r5] |
| 5.13 Minden audited transaction replay correction | PROVEN | The unmodified generator returned `42702 column reference "capabilities" is ambiguous` on identical replay. The review patch renames the two colliding locals. Disposable tests recorded exact grants, one audit, identical replay success and differing-grant stop for all three role shapes. The isolated database suite printed `95 Phase C database/security checks passed`. [R15-5][r5] · [Pinned patch][grant-patch] |
| 5.14 Operator adoption of the replay fix | NOT PROVEN | **Diagnosed and owned.** Outreach engineering reviews the evidence-branch patch and applies it to the authorized isolated operator copy or upstream SowGo source before any grant run. The reserved transaction then requires an independently verified approver and an attributable audit. [R15-5][r5] |

| R15-6 · Partner Platform and Roddy close-out | Verdict | Evidence or finding and closing owner |
| --- | --- | --- |
| 6.01 Prior Partner and Roddy statements and fixture establishment | PROVEN | R15-6 quotes R14-7's all-open current-hosted statement with historical PP08/PP15 baselines, and R14-8's local $205, corrected export and exact hosted remainders. [R15-6][r6] |
| 6.02 Partner isolated Supabase project identity | NOT PROVEN | **Named record gap.** Historical project lookup returned `NotFoundException: Project not found` and `INVALID_ARGUMENT`. Current connector inventory had 12 visible projects with zero matches. The authorized Supabase organization administrator supplies the current isolated project/branch, lifecycle and operator access, and migration `20261129160458` receipt if replaced. [R15-6][r6] |
| 6.03 Partner accepted route and synthetic binding | NOT PROVEN | **Diagnosed and owned.** Historic health preflight returned CONNECT 403, HTTP 000, exit 56. Partner preview release owner binds the verified build to an accepted app route and isolated fixtures. The Shared Platform build owner supplies a reviewed dedicated pin if using Gate 0. The environment owner enforces separately authorized exact hosts. [R15-6][r6] |
| 6.04 Partner local prerequisite and dry-run pack | PROVEN | The verified Partner source ran 17 tests, 17 pass, 0 fail, including same-name/dual-link isolation and ordinary Chromium app actions. The ordered hosted pack dry-run stopped at the transport check, with the output and exact expected receipts recorded. [R15-6][r6] |
| 6.05 PP08 private storage | NOT PROVEN | **Diagnosed and owned.** Hosted transport and binding (6.02–6.03) stopped current execution. The preview owner supplies the bucket private flag and authorized PDF/MP4 digests. The acceptance engineer records anonymous bucket and object denials for the same fixtures. [R15-6][r6] |
| 6.06 PP09 own-tag access | NOT PROVEN | **Diagnosed and owned.** After 6.02–6.03, Partner acceptance engineer records each linked tagged fixture reaching its own designation and published rows through the app and hosted data. [R15-6][r6] |
| 6.07 PP10 untagged denial | NOT PROVEN | **Diagnosed and owned.** After the same boundary, Partner acceptance engineer records each untagged fixture's denial or scoped empty result against the same tagged positive controls. [R15-6][r6] |
| 6.08 PP11 reciprocal tenant isolation | NOT PROVEN | **Diagnosed and owned.** After the same boundary, Partner acceptance engineer records A→A and B→B allows and A→B and B→A denials in app and data, with distinct IDs for the tenants' same-name tags. [R15-6][r6] |
| 6.09 PP12 staff management and participant boundary | NOT PROVEN | **Diagnosed and owned.** After the same boundary, Partner acceptance engineer records A staff managing its draft, A participant denial for that fixture and the independent tagged participant control. [R15-6][r6] |
| 6.10 PP13 private hosted documents | NOT PROVEN | **Diagnosed and owned.** After the same boundary, Partner acceptance engineer records delivered document digests and matching untagged and other-tenant denials. Preview owner verifies private storage controls. [R15-6][r6] |
| 6.11 PP14 tag revocation | NOT PROVEN | **Diagnosed and owned.** After the same boundary, preview fixture owner removes and restores a disposable tag. Partner acceptance engineer records before, after and restored same-session app/data/content decisions and prior-link disposition. [R15-6][r6] |
| 6.12 PP15 Person-link revocation | NOT PROVEN | **Diagnosed and owned.** After the same boundary, preview fixture owner revokes and restores the synthetic Person link. Partner acceptance engineer records unchanged-session decisions and unauthorized participant mutation denial. [R15-6][r6] |
| 6.13 PP16 publication and media boundaries | NOT PROVEN | **Diagnosed and owned.** After the same boundary, preview fixture owner approves publication and restoration. Partner acceptance engineer records both tenant views at each stage, and own and reciprocal foreign-tenant video, HLS and course results. [R15-6][r6] |
| 6.14 PP17 repeated event submit | NOT PROVEN | **Diagnosed and owned.** After the same boundary, Partner acceptance engineer records two normal submissions by the same linked fixture. Preview operator records one stable event relationship and unchanged synthetic Auth count. [R15-6][r6] |
| 6.15 PP18 designation and workflow gate | NOT PROVEN | **Diagnosed and owned.** After the same boundary, Partner acceptance engineer records both designation and tag-rule configurations. Preview operator verifies workflows disabled and unchanged baseline counts. [R15-6][r6] |
| 6.16 Partner final hosted statement issued | PROVEN | R15-6 issued a single PP08–PP18 statement grading each current hosted item with its receipt, owner and closing action. [R15-6][r6] |
| 6.17 Roddy corrected local totals-only fixture and regression | PROVEN | The canonical local fixture is $205: Main $140, Youth $30, Kids $20, Outreach $15. Correction blob `69ff4f049ba04140ae0e36fe2218871d8292ef80` retained only aggregate export columns. Fresh local suite printed 129 database/security and 292 DOM/accessibility checks passed, including donor-query summary routing. [R15-6][r6] |
| 6.18 Roddy corrected immutable deploy and scoped fixture binding | NOT PROVEN | **Diagnosed and owned.** Historical ready deploy `6ad1c90586423e355100bf83` has the earlier source and fixture. The branch build printed `backend=blocked leadership_route_present=false`. The Platform preview owner supplies a corrected route manifest, immutable deploy and isolated backend pin. Preview Supabase owner binds the canonical fixture and reporting session; environment owner enforces access to those separately approved hosts. [R15-6][r6] |
| 6.19 Roddy scoped hosted procedure and dry-run | PROVEN | Both historical preview hosts and the historical Auth health preflight returned CONNECT 403, HTTP 000, exit 56. The issued one-pass pack names required source, deploy, fixture, period, aggregate report and five individual denial receipts, and records the first boundary. [R15-6][r6] |
| 6.20 Roddy leadership dashboard rendering | NOT PROVEN | **Diagnosed and owned.** After 6.18 clears and origin responds, the acceptance engineer records the scoped hosted route, view and selected period. [R15-6][r6] |
| 6.21 Roddy giving by fund | NOT PROVEN | **Diagnosed and owned.** After 6.18, the acceptance engineer records all four canonical fund rows under the bound scoped session. [R15-6][r6] |
| 6.22 Roddy period comparisons | NOT PROVEN | **Diagnosed and owned.** After 6.18, the preview Supabase owner supplies the actual current and baseline periods. The acceptance engineer records current, prior, difference and percentage from the hosted dashboard. [R15-6][r6] |
| 6.23 Roddy fund totals | NOT PROVEN | **Diagnosed and owned.** After 6.18, the acceptance engineer reconciles the hosted amounts to 20500 cents. [R15-6][r6] |
| 6.24 Roddy summary export and donor-field absence | NOT PROVEN | **Diagnosed and owned.** After 6.18, the acceptance engineer records the hosted aggregate CSV headers and four rows, reconciles gross and net independently to 20500, and verifies that donor, household and last-gift fields and donor UI are absent. [R15-6][r6] |
| 6.25 Roddy restricted donor-detail RPC | NOT PROVEN | **Diagnosed and owned.** After 6.18, the acceptance engineer captures the scoped hosted `42501` donor-detail denial and sanitized synthetic ledger policy receipt. [R15-6][r6] |
| 6.26 Roddy restricted refund-detail RPC | NOT PROVEN | **Diagnosed and owned.** After 6.18, the acceptance engineer captures the distinct hosted `42501` refund-detail denial. [R15-6][r6] |
| 6.27 Roddy restricted refund mutation RPC | NOT PROVEN | **Diagnosed and owned.** After 6.18, the acceptance engineer captures the distinct hosted `42501` refund-mutation denial with an approved no-change fixture. [R15-6][r6] |
| 6.28 Roddy restricted merchant configuration RPC | NOT PROVEN | **Diagnosed and owned.** After 6.18, the acceptance engineer records the distinct hosted `42501` merchant-configuration denial and verifies the recipient view offers no merchant or credential controls. [R15-6][r6] |
| 6.29 Roddy restricted staff administration RPC | NOT PROVEN | **Diagnosed and owned.** After 6.18, the acceptance engineer records the distinct hosted `42501` staff-administration denial and verifies the recipient view offers no staff administration controls. [R15-6][r6] |
| 6.30 Roddy final hosted close-out issued | PROVEN | R15-6 issued the statement naming all five scope outputs and the five denials, with exact open hosted prerequisites and responsible owners. Its totals-only local results remain separately attributed. [R15-6][r6] |

| R15-6 · Netlify and visibility | Verdict | Evidence or finding and closing owner |
| --- | --- | --- |
| 6.31 Retained ZIP, package integrity and full digest | PROVEN | Archive `1,637,959` bytes, SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. Netlify package verification logged `round4_archive_and_pinned_builder_byte_identity=PASS`, `manifest_payload_hashes=17/17`, `main_git_blob_matches=13/13`, `isolated_controls=PASS`, and unzip integrity success. Consolidation independently reproduced the exact SHA, the 18-entry count, and “No errors detected in compressed data.” [R15-6][r6] · [Retained ZIP][archive] |
| 6.32 All 18 ZIP entries compared to current main | PROVEN | R15-6 records the 18 ordered path states on main `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`: 17 matched, one changed, zero missing. Only the `source` SHA in `source-manifest.json` changed; the retained version points to the original `c50b2eaf…`. [File-by-file comparison][zip-inventory] |
| 6.33 Repository visibility | PROVEN | GitHub reports `eaglevisiondigital/championlife` as **public**, settling the earlier private panel record. [Repository][repo] |
| 6.34 Four-step production hold package | PROVEN | R15-6 republished the procedure from R14-4 with current production identity. Authenticated enforcement readback remains open in 3.12. [R15-6][r6] |
| 6.35 Isolated site and six-step draft package | PROVEN | Netlify resolved `champion-life-unified-outreach-acceptance` at `d0881861-fcf6-4b7a-99ce-57802983f986`. The pinned CLI package documents Node `>=22.13.0` and registers `--site`, `--dir`, `--no-build`, `--draft`, `--json` and `--message`. The staged command expressly creates a draft. [R15-6][r6] · [Netlify CLI 27.20.1][netlify-cli] |
| 6.36 Uploaded draft and hosted acceptance receipt | NOT PROVEN | **David step (c), named record gap.** R15-6 found only historical unrelated ready deploy previews and a proposed ID that returned a site-scoped 404. The isolated project read has no current deploy ID. David's authenticated Netlify session executes (c) and supplies the exact draft ID, unique URL, status and three localized route receipts in the private acceptance record. [R15-6][r6] · [Isolated Netlify site][acceptance] |

| R15-7 · Consolidation and finish | Verdict | Evidence or finding and closing owner |
| --- | --- | --- |
| 7.01 Per-item register and named findings | PROVEN | This record links the six exact source reports and supplies an evidence or owner disposition for every item, with session and scope decisions marked in place. |
| 7.02 Complete David list and recorded decisions | PROVEN | The six carried packages below consolidate the unchanged decision owners, exact alternatives, saved procedures and established authorizations. |
| 7.03 Final main and production snapshot | PROVEN | GitHub ref, PR and Netlify readbacks below agree on the held merge, exact main and published deploys. [Main][main] · [Champion Life][cl-prod] · [SowGo][sg-prod] |
| 7.04 Fresh exact-main green CI | NOT PROVEN | **Named record gap.** Final GitHub connector reads returned `statuses=[]` and `workflow_runs=[]` for this exact SHA. The exact Checks API read recorded by R15-1 showed 0 check runs and queued Netlify suite `125365981600`. The repository and Netlify check owners establish an exact-main receipt if available. [Main checks][main-checks] · [R15-1][r1] |
| 7.05 Published evidence branch | PROVEN | This record is retrievable on the Round 15 consolidation branch. The reporting handoff reads the full resulting SHA back from GitHub. [Consolidation][consolidation] |

**Counts.** 120 items, 61 PROVEN and 59 NOT PROVEN. The latter includes 6 David-only steps and 53 other open proof items.

## Complete David list

### (a) PR #178 scope decision

Should PR #178 carry only the three registration pages, or should it also carry the Huntsville safety-test update?

**Path A.** Squash the three Bessemer and Huntsville English and Spanish registration HTML changes to record a relationship and keep account creation as a separate step. Archived hosted acceptance stands, and the planned squash marker passed simulation. The two inventory pins, older Bessemer assertion, green candidate CI, and authenticated Netlify readback remain open. The eventual held squash records the code and the pages publish through the normal release path. If you choose A, retain the Path B head as an unmerged review record.

**Path B.** Squash the same three pages and the safety-test update already on PR #178. Future CI permits the exact reviewed Bessemer registration edits and enforces equality for all other Bessemer content. The added test stays in the test suite, and both paths generate the same 511-file site build. Archived hosted acceptance stands, and the squash marker passed simulation. The two inventory pins, green candidate CI, and authenticated Netlify readback remain open. If you choose B, retain the Path A head as an unmerged review record.

David's November 29 05:39 CST merge authority and 09:23 CST production-build hold authorization already stand. This is the only remaining scope decision. The authorized squash can proceed on David's word without another approval round once the named technical gates clear.

Reply **A** for the three pages or **B** for the three pages and test.

[R15-3 decision][r3-decision]

### (b) Netlify production-build hold readback

The production deploy readback returned site `2b2af9ba-7001-4e96-9aef-44f012cc4397` and current ready production deploy `6b0c4de11dd24fb07cc5c9ef`, with commit `c50b2eafa66a0de36b643efdb0c263828c6d60e1` in the R14-4 evidence. The project connector omits build settings. Environment GETs to the site API and project deploy settings returned `curl: (56) CONNECT tunnel failed, response 403`, `http=000 connect=403`, exit `56`. David's authenticated Netlify session owns the four-step readback issued by R14-4. [R14-4 verbatim procedure][hold-record]

1. Open Netlify project `championlifechurch`, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, and filter Deploys to Production. Record the live published deploy ID and commit SHA.
2. Open Project configuration → Developer settings → Continuous deployment. Record Build settings and Branches and deploy contexts, including production branch, Deploy Previews status and the current value of any main-only production build suppression control. Record if the control is absent.
3. If the control is unavailable, filter Deploys to Production and Unsuccessful and inspect main candidates `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. Record the deploy URL, context, full commit SHA and exact skipped-for-`[skip netlify]` reason where present. Record if no matching entry exists.
4. Return the project name, production branch, Deploy Previews status, and suppression control value or matching skip evidence. Include the Production list showing the live deploy and whether a new production build appears, with screen values or log text for unreadable fields.

### (c) David-session Netlify draft upload

1. Download the retained ZIP using GitHub's Download raw file control. With Node.js 22.13.0 or later, run `npx --yes netlify-cli@27.20.1 status`. If necessary, authenticate with `npx --yes netlify-cli@27.20.1 login` in David's Netlify session. [Retained ZIP][archive]
2. Open the isolated project and confirm `champion-life-unified-outreach-acceptance` and site `d0881861-fcf6-4b7a-99ce-57802983f986`. [Project Deploys][acceptance]
3. From the download directory, check the exact hash and unpack into a fresh directory.

   ```sh
   printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
     'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
   draft_dir="$(mktemp -d)" &&
   unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
   cd "$draft_dir"
   ```

4. From that directory, use the explicit draft upload.

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message "R13-8 registration acceptance 34b1bdce 4abee81f"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url` and `logs` from the response. Confirm Ready and draft in Deploys and open the unique deploy URL. If the response lacks an ID or reports an error, check Deploys for the exact message before retrying.
6. Open `/bessemer/`, `/huntsville/` and `/huntsville/es/` on the draft permalink. At desktop and mobile widths verify the form display and language links. Check for `X-Robots-Tag: noindex, nofollow` and `connect-src 'none'`. An optional synthetic submit should render the localized failure and make zero Auth and registration requests. Record the draft ID and all route outcomes and leave the deploy in draft. [R14-4 verbatim upload procedure][upload-record]

### (d) Pastor Chris

David input needed: the login/Auth email for Pastor Chris (Bessemer).

[R15-5][r5]

### (e) Minden host grant

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summary access through `view` and `registration.view`.
- `local_coordinator` gives Minden roster visibility, corrections, and event check-in through `view`, `registration.view`, `registration.manage`, and `checkin.manage`.

Choose one role. Either role applies to campaign `d26b8337` through December 19 at 2 p.m. CST. [R15-5][r5]

### (f) Scoped preview confirmation

Round 14's exact attempt returned `INVALID_ARGUMENT`, “Could not verify the selected instance. No settings changed.” The current Round 15 session-only attempt for the same historically approved scope returned `INVALID_ARGUMENT`, “The confirmation did not complete. No settings changed.” Current observations matched revision 1, with restricted enforcement, `allowed_hosts=[]` and `package_managers` retained. The approved historical endpoint probe returned CONNECT 403, HTTP 000 and exit 56. These are R14-4's established steps for the running Round 15 task. The distinct PR #181 candidate destination has its own exact-host prerequisite in 2.08. [R14-4 procedure][r14-network] · [Round 15 network diagnosis][r2]

1. Open the **Round 15 Codex task** on Codex desktop in David's session. Open its **Cloud Environment** approval card if visible. If there is no card, open the running task's **Environment settings → Network access** when offered. Verify that the screen refers to this running task and its `championlife` environment.
2. On the scope or network screen, keep **Restricted** access and the package-manager preset. Confirm the custom destinations are exactly `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`, `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app`, `sowgo.org` and `championlifefwb.com`. Then confirm the card or save that scope on the running environment. Record the exact response shown. Expected result is a successful confirmation for this running task. If the running environment has no editable access screen, the environment owner needs to expose these four custom hosts for this instance through Cloud Environment settings.
3. In the same task, have Codex read **Cloud Environment status**. Expected result is current observations, `restricted` and `enforced`, all four custom hosts and `package_managers` retained. If the response still says that settings did not change or those hosts are absent, return that exact response to the environment owner for the task-instance confirmation failure.
4. In the same task terminal, run the exact host checks below with the configured proxy. Expected result is a real HTTP response from each named host. Record the status and final route or title if rendered. HTTP `000` with CONNECT 403 leaves the environment step open. An HTTP 404 from Netlify itself establishes egress and leaves the deploy lookup or hosted route with the preview owner.

   ```sh
   for host in \
     6b0c8ebaae33973bf3155440--championlifechurch.netlify.app \
     6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app
   do
     printf '%s\n' "$host"
     curl -sS --max-time 20 -o /dev/null -w 'HTTP %{http_code}\n' "https://$host/"
     printf 'curl_exit=%s\n' "$?"
   done
   ```

The live giving switch is outside this round. Will's written multi-MID confirmation is awaited after David's November 30 request. David's secure key entry, a genuine sandbox run and reconciliation are still gated in that order, with DT to confirm the flip with David at that moment. The sequence otherwise stands untouched and GiveHub stays live.

## Recorded decisions

- David's November 29, 2026, 05:39 CST full-authority grant covers Global Propel, Champion Life, SowGo and Partner Platform work within the standing gates. Merge acceptance precedes execution.
- David's November 29, 20:44 CST merge approval covers PRs #179 and #180. The #180 code merge executed into main in Round 12 at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The #179 approval remains unspent for the main-targeted completion through #181 because the quoted hosted pass is outstanding. [PR #180][p180] · [R15-2][r2]
- David approved a verifiable PR #178 production-build hold at 09:23 CST November 29. The hold applies to the merge event. The registration pages release through the normal release path. Authenticated readback remains item (b). [R15-3][r3]
- David's November 29 08:52 CST order authorized the Round 3 Minden production release and corrective work within `/register`, `/go`, `/minden/`, the intake form and restoration of the Minden campaign's own `registration_open` setting. The present state is already open. R15-4 shipped no corrective release. [R15-4][r4]
- Future cities use the Huntsville attendee terms with only city and church substitutions. Minden's installed waiver v1 `2402b492` is that replication. [R15-4][r4]
- Tania Deer and Pastor Danielle Shaffer's login addresses were supplied November 29 at 16:20 CST and are held in the private access record. The remaining named-access address is item (d). [R15-5][r5]

## Final GitHub and Netlify readback

- GitHub `refs/heads/main` returned `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, “Integrate default-disabled multi-fund checkout (#180) [skip netlify].” The exact-head closing reads returned `statuses=[]` and `workflow_runs=[]`. R15-1's exact Checks API receipt is zero check runs, combined `pending`, one queued Netlify suite `125365981600` and zero Actions runs. The historical ten-check claim lacks an exact-SHA receipt in this round. [Main][main] · [Checks][main-checks] · [R15-1][r1]
- PR #179 is merged on the integration branch at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. The corresponding main-targeted PR #181 returned `open`, `draft=true`, `mergeable=true`, `merged=false` and exact test merge `f903b4fcc6ea66f0794dee67a2474eb773dc0eb0`. Its three attempt-2 workflows are successful. The exact main Git tree has no SowGo hosted verification workflow or either SowGo browser script introduced by #179. The multi-fund checkout code is in main default-disabled, with `window.CHAMPION_NMI_GIVING=null`, and GiveHub stays live. [PR #179][p179] · [PR #181][p181] · [R15-2][r2]
- PR #178 remains open, ready for review, and held at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. It carries the same four paths as Path B in the merge tree, and its original-head tally is four success, one neutral. The final workflow and status reads for exact Path A and Path B each returned empty lists. [PR #178][p178] · [R15-3][r3]
- Champion Life Netlify production is current and ready at deploy `6b0c4de11dd24fb07cc5c9ef`, build `6b0c4de11dd24fb07cc5c9ed`, published from `c50b2eafa66a0de36b643efdb0c263828c6d60e1` on November 29 at `16:08:16.452Z`. SowGo production is current and ready at deploy `6b0c4e1365298161d49aa47d`, build `6b0c4e1365298161d49aa47b`, published from `e778cf0a999be530a1648a45c8cb8217e719fdb7` at `16:08:59.102Z`. Both are `context=production`, `branch=main`. [Champion Life][cl-prod] · [SowGo][sg-prod]
- Netlify PR #181 deploy `6b0d6b934ca9d250a75ceb0c` is ready, unpublished, and bound to review `181` and exact integration head. Reachability of its immutable origin and hosted browser assertions remain open. The package upload project has no current deployment ID in its fresh project read. [PR #181 deploy][preview181] · [Isolated upload project][acceptance]

**Round verdict.** Of 120 items, 61 are PROVEN and 59 are NOT PROVEN, including 6 David-only steps. The three #181 workflows, conflict-free simulation, scoped packs, published Minden route evidence, campaign readbacks, Partner and Roddy issued close-out statements and Netlify archive verification are PROVEN. The hosted #181 gate and #179 completion, selectable #178 execution paths, Minden live visitor and signer receipts, unresolved named grants, hosted PP08–PP18 and Roddy results, and exact-main green CI are NOT PROVEN and have named closing owners. Six David-only items are packaged above. No merge or new production release executed, and the giving sequence stays gated.

[r1]: https://github.com/eaglevisiondigital/championlife/blob/285e2e10b93f1e0be439b64447b123deed12b25a/docs/acceptance/round-15/r15-1-round14-establishment.md
[r2]: https://github.com/eaglevisiondigital/championlife/blob/fec75da14916b433675e46c93821210a20e61695/docs/acceptance/round-15/r15-2-pr179-completion.md
[r2-runner]: https://github.com/eaglevisiondigital/championlife/blob/fec75da14916b433675e46c93821210a20e61695/docs/acceptance/round-15/r15-2-hosted-acceptance.sh
[r3]: https://github.com/eaglevisiondigital/championlife/blob/57f723743c3b30189d36821c6c391995d5ebbafe/docs/acceptance/round-15/r15-3-pr178-scope-paths.md
[r3-decision]: https://github.com/eaglevisiondigital/championlife/blob/57f723743c3b30189d36821c6c391995d5ebbafe/docs/acceptance/round-15/r15-3-pr178-scope-paths.md#davids-decision
[r4]: https://github.com/eaglevisiondigital/championlife/blob/86553fa70f1898654269765894257a6b5abe8c0e/docs/acceptance/round-15/r15-4-minden-closeout.md
[r5]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-named-access.md
[r6]: https://github.com/eaglevisiondigital/championlife/blob/4e3ba9db7c8be967c06fbaac34e1305a3cf770ad/docs/acceptance/round-15/r15-6-partner-roddy-closeout.md
[consolidation]: https://github.com/eaglevisiondigital/championlife/blob/codex/r15-7-consolidation/docs/acceptance/round-15/r15-7-consolidation.md
[repo]: https://github.com/eaglevisiondigital/championlife
[main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[main-checks]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/checks
[p178]: https://github.com/eaglevisiondigital/championlife/pull/178
[p178-files]: https://github.com/eaglevisiondigital/championlife/pull/178/files
[p179]: https://github.com/eaglevisiondigital/championlife/pull/179
[p180]: https://github.com/eaglevisiondigital/championlife/pull/180
[p181]: https://github.com/eaglevisiondigital/championlife/pull/181
[p181-checks]: https://github.com/eaglevisiondigital/championlife/pull/181/checks
[path-a]: https://github.com/eaglevisiondigital/championlife/tree/c487842c3819117e67c7af639b25d7db69c2cb75
[path-b]: https://github.com/eaglevisiondigital/championlife/tree/d6f4f104e86746b992710e1f417eda6d5a4ca13b
[gate-job]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/142068119060
[outreach-job]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/142068239556
[nmi-job]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/142068201794
[registration-job]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[minden-job]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629
[cl-prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sg-prod]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[preview181]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[registration-preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8eff5
[r14-network]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#davids-preview-confirmation-procedure
[grant-patch]: https://github.com/eaglevisiondigital/championlife/blob/7ef8a2e03634c9b3d9a8afaef0cc4c5a05354efc/docs/acceptance/round-15/r15-5-assign-replay.patch
[zip-inventory]: https://github.com/eaglevisiondigital/championlife/blob/4e3ba9db7c8be967c06fbaac34e1305a3cf770ad/docs/acceptance/round-15/r15-6-partner-roddy-closeout.md#netlify-package-and-github-visibility
[archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[acceptance]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[hold-record]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#3-production-build-hold-readback
[upload-record]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#4-draft-package-for-site-d0881861-fcf6-4b7a-99ce-57802983f986
[netlify-cli]: https://www.npmjs.com/package/netlify-cli/v/27.20.1
