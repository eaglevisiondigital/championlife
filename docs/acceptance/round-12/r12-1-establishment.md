# Round 12 opening evidence

This record distinguishes the November 29 Round 11 GitHub evidence from the compressed finish entry supplied with Round 12. `git ls-remote` and `git fetch` both resolved all nine Round 11 refs. At opening, `main` resolved to `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, and PRs #178, #179 and #180 were open, ready for review and mergeable at the heads listed below. [Repository](https://github.com/eaglevisiondigital/championlife) · [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178) · [PR #179](https://github.com/eaglevisiondigital/championlife/pull/179) · [PR #180](https://github.com/eaglevisiondigital/championlife/pull/180)

The original Codex task transcript could not be retrieved. `codex cloud status 6b0cd995` returned `403 Forbidden` and `Domain forbidden` from the task-details endpoint. `codex cloud list --limit 10 --json` returned the same refusal for the task-list endpoint. No matching task export surfaced in the workspace or in GitHub code search. The finding can be cleared by access to the original authenticated task record or an export of it. Missing transcript content is marked unestablished below, including where an identically pointed branch contributes no new evidence.

## 1. Hosted checkout

The R11-1 branch and PR #180 both resolve to `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. The PR's *Round 11 merge readiness* section records the hosted attempt and exact technical remainder.

> Hosted checkout remains open. The immutable preview GET returned `curl: (56) CONNECT tunnel failed, response 403` and HTTP `000`. The provider-free Chromium fixture against the same immutable preview exited 1 with `page.waitForResponse: Target page, context or browser has been closed`. Completion requires an isolated Chromium runner with HTTPS egress to `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app` and the existing fixture intercepting payment, challenge, and database traffic.

> The diff audit found 511 byte-identical tracked production manifest assets, zero changes to production redirects, the Netlify build configuration and the public backend configuration, and 74 preview-only assets. GiveHub remains the live giving path. Both NMI public configuration defaults are disabled, the dedicated acceptance pin is unset, the checkout scan found no Collect.js configuration, and Netlify's secret scan found zero matches across 968 files. No payment key or provider credential was added and the local verification made zero provider network calls.

> Proposed integration is a squash merge into `main`. **Remaining merge step: David's merge word for PR #180.** The approval covers code integration only. Will's written multi-MID confirmation, David's secure key entry, a genuine provider sandbox run, reconciliation, and explicit cutover confirmation remain the separate live-release sequence.

The supplied compressed finish entry records that the Round 11 preview-verification approval was accepted at 20:21 CST and that it did not change the enforced policy. The PR body supplies the GET and Chromium outcomes. The precise command and its timing relative to the approval remain unestablished without the original task transcript. The immutable origin named in the PR evidence differs from the literal hostnames in the approval prompt supplied with the bundle. The Round 12 amendment supplies the merge approval and conditions it on a fresh readiness refresh. [PR #180 Round 11 record](https://github.com/eaglevisiondigital/championlife/pull/180) · [R11-1 ref](https://github.com/eaglevisiondigital/championlife/tree/r11-1-checkout-readiness) · [Immutable deploy record](https://app.netlify.com/projects/championlifechurch/deploys/6b0c8ebaae33973bf3155440)

## 2. SowGo real sessions

The R11-2 branch and PR #179 both resolve to `1349171af7593e781c00103c93e356b3014b5b1a`. PR #179's *Round 11 merge readiness* section records the following.

> [Fresh CI job 141585373387](https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141585373387) passed the Chromium dashboard and public route steps on the PR test merge ref for that exact head and base. Pinned deploy `6b0c22ecd8ca064a7ef8eff5` returned HTTP 200 and displayed the anonymous sign-in gate. Browser-local synthetic Auth and RPC responses exercised the Huntsville-only and Minden-only pickers and totals, both dashboards in the cross-city fixture, and reciprocal out-of-scope UI denial with synthetic `42501` responses.

> An interactive GET to the pinned `/staff-outreach-registration.html` returned `CONNECT tunnel failed, response 403`, with HTTP `000`. The authorized Huntsville and cross-city sessions remain outstanding. Confirm the intended Huntsville campaign grant and each account's approved scope before following the authenticated-session checklist above. The Minden handoff confirmed live routes and left attendee and volunteer submission acceptance open. Minden dashboard reconciliation requires those accepted records plus an authorized Minden-only session.

The corresponding public checklist calls for the Huntsville session to verify sign-in, campaign visibility and separate check-in totals, and denial on out-of-scope Minden links. The authorized staff session must verify its exact campaign picker and city totals and confirm that out-of-scope direct links disclose neither records nor totals. Cross-city rendering applies only if the approved assignments cover both cities. An authorized Minden-only session requires accepted attendee and volunteer records before dashboard reconciliation and must confirm Huntsville denial. The original R11-2 per-account close and any account-specific session results remain unestablished. The Round 12 amendment supplies the merge approval contingent on a fresh readiness refresh. PR #179's recorded target at opening was `codex/sowgo-dashboard-verification-20261129` at `01c65cd9007eb8671c41e633e7d25dbd1f9f2e0b`, with the head separately compared against `main`. [PR #179 checklist and Round 11 record](https://github.com/eaglevisiondigital/championlife/pull/179) · [R11-2 ref](https://github.com/eaglevisiondigital/championlife/tree/r11-2-sowgo-readiness)

## 3. Registration PR #178

Round 11 closed without this merge. The R11-3 branch resolves to PR head `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`, whose existing tip is titled “Remove the one-time hosted acceptance harness.” The PR body says, “Hosted acceptance remains required before merge.” The supplied compressed close reports four of five checks OK. GitHub's exposed workflow record independently identifies one exact-head successful job. The R12-4 parallel check retrieved the exact-head fifth check, `Pages changed - championlifechurch`, with conclusion `NEUTRAL` and output `All files already uploaded by a previous deploy with the same commits.` R12-4 owns the full current hold proof and scope recheck. [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178) · [R11-3 commit](https://github.com/eaglevisiondigital/championlife/commit/94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f) · [Exact-head workflow](https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326) · [Fifth check](https://github.com/eaglevisiondigital/championlife/runs/141368687337)

- Predecessor extraction finding. R11-3's verbatim prior-round extraction and per-piece source list are absent from the GitHub branch and compressed record. The private task transcript was inaccessible.
- Production-build hold finding. R11-3's per-mechanism proof, rollback and restoration steps are absent from the GitHub branch and compressed record.
- Test-file scope finding. R11-3's verbatim file identification, decision, options and consequences are absent from the GitHub branch and compressed record. The recorded queue says only “PR #178 test-file scope.” A fresh diff can identify a candidate path and options but cannot establish a historical ruling.
- Session-step finding. R11-3's numbered owner-session list and the relation of any session steps to the scope decision are unestablished. The scope detail and session-step record are owed in the sixth consecutive round per the supplied bundle.
- Check identification. The compressed entry leaves the fifth check unnamed. R12-4 established its name and neutral conclusion from GitHub on the same head.

## 4. Minden

The R11-4 branch points to `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, the opening main commit and existing household-consent change. PR #179's R11 record provides an attributable partial statement, “The Minden handoff confirmed live routes and left attendee and volunteer submission acceptance open.” It provides no route-by-route response, deployment ID or submission receipts. The R11-4 branch contains the carried release candidate, deployment plan and volunteer runbook. [R11-4 commit](https://github.com/eaglevisiondigital/championlife/commit/c50b2eafa66a0de36b643efdb0c263828c6d60e1) · [PR #179 Round 11 record](https://github.com/eaglevisiondigital/championlife/pull/179) · [Existing Minden release candidate](https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/docs/MINDEN-P1-RELEASE-CANDIDATE.md)

| R11-4 item | Readable outcome and gap |
| --- | --- |
| Prior outcome | Existing production change is retrievable. R11-4's predecessor extraction is missing. |
| Diagnosis | R11-4 root cause or ranked candidate record is missing. The bundle separately supplies first-hand evidence of the signer-relationship warning and an unsuccessful submit. |
| Fix or release | The ref adds no change to opening main. R11-4's release contents, production deploy ID and pre-release state, or exact branch remainder are unestablished. |
| Routes | PR #179 records confirmation in aggregate. Individual requests, final endpoints and rendered states are unestablished. |
| Attendee | PR #179 records acceptance open. No R11-4 success or failure receipt surfaced. |
| Volunteer | PR #179 records acceptance open. No R11-4 success or failure receipt surfaced. |
| Runbook | The carried files are retrievable. The R11-4 runbook verification result is unestablished. |
| Host grant | The supplied queue identifies a family-supplied email and the choice between `host_pastor` and `local_coordinator`. The R11-4 closing line and its verified attachment points are unestablished. |

## 5. Partner Platform PP08–PP18

GitHub read-back of `r11-5-partner-acceptance`, `codex/r10-5-partner-hosted` and `dev/partner-platform-20261129` returns the same commit `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`. The committed source says, “These are recovered original case definitions and historical observations. Their status values are not verdicts for the November 29 application commit.” The only accessible per-item table is the historical November 28 record summarized below. A separate R11-5 final hosted acceptance or per-item R11 run table is unestablished. [R11-5 ref](https://github.com/eaglevisiondigital/championlife/tree/r11-5-partner-acceptance) · [Committed case and historical evidence](https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json)

| Case | Historical state | Recorded evidence or gap |
| --- | --- | --- |
| PP08 | PASS | Anonymous `200 []` list, denied known private object access, administrative retrieval digest controls passed. |
| PP09 | BLOCKED | Tagged tenant sessions returned tenant data. Participant route was unavailable. |
| PP10 | BLOCKED | Matched untagged sessions returned `200 []`. Participant entry route was unbound. |
| PP11 | BLOCKED | Tag in one tenant yielded records there and `200 []` in the other. Participant route was unbound. |
| PP12 | BLOCKED | Untagged portal administrator could read management data. Participant entry remained untested. |
| PP13 | BLOCKED | Controlled PDF and MP4 digests matched. Application-authorized delivery was unbound. |
| PP14 | BLOCKED | Revoked tag removed area/resource data in a retained session. Application-issued delivery and URL lifetime remained untested. |
| PP15 | PASS | Link revocation emptied area/resources on a retained session and substitution returned `403 / 42501`. |
| PP16 | BLOCKED | Generic API publish and foreign tenant data checks ran. Staff UI and private content types remained unbound. |
| PP17 | BLOCKED | Partner-only action, disposable backend, and account/event side effects remained unverified. |
| PP18 | BLOCKED | Fixture workflows were disabled. Accepted application-level configuration boundary remained unverified. |

## 6. Roddy leadership dashboard

GitHub's `r11-6-roddy-acceptance`, `codex/gp-round10-r10-6` and `codex/r2-4-roddy-fund-totals` all resolve to `f3bf1d4d00c864c7fb658deda60ed7d86af3287c`. The committed test identifies itself as “Synthetic local database and DOM only.” Its allocation is Main `$100`, Youth `$50`, Kids `$35`, Outreach `$20`. The canonical allocation in the Round 12 bundle is Main `$140`, Youth `$30`, Kids `$20`, Outreach `$15`. Both sum to `$205`. The branch has a totals-only export correction and local assertions for its listed fixture. R11-6's final hosted statement, accepted canonical allocation, and any hosted per-item output remain unestablished. [R11-6 ref](https://github.com/eaglevisiondigital/championlife/tree/r11-6-roddy-acceptance) · [Fixture allocation and verification](https://github.com/eaglevisiondigital/championlife/blob/f3bf1d4d00c864c7fb658deda60ed7d86af3287c/tools/backend-tests/giving-leadership-acceptance.mjs#L43)

## 7. Netlify draft package

GitHub's `r11-7-netlify-package` and `codex/r10-7-netlify-acceptance` refs both resolve to `fd3261102dfd75b5c72e565b5765de9fc2e2185f`. The committed README contains the complete checksum and the staged six steps. Reading the ZIP from the fetched ref and running `sha256sum` reproduced `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. `unzip -Z1` returned these 18 names.

```text
_headers
assets/css/styles-base-20260915.css
assets/css/styles.css
assets/images/bessemer-qr.svg
assets/images/footer-raise-reign-reach.png
assets/images/king-kind-cover.svg
assets/images/lockliel-powered-logo.webp
assets/images/logo-gold.png
assets/images/sowgo-go-qr.svg
assets/js/champion-life-auth.js
assets/js/site.js
assets/js/supabase-config.js
bessemer/index.html
huntsville/es/index.html
huntsville/index.html
index.html
robots.txt
source-manifest.json
```

The committed archive and README establish the carried package against the starting main tree. Whether R11-7 itself printed all 18 entries or the repository visibility one-liner in its task close is unestablished. GitHub's repository metadata independently returns `visibility: public`. The recorded owner step is “David-session step: Netlify draft upload for site d0881861.” [R11-7 ref](https://github.com/eaglevisiondigital/championlife/tree/r11-7-netlify-package) · [Committed checksum and six-step runbook](https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/README.md)

## 8. Named access

The R11-8 branch and its R10 predecessor both point to opening main `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The Round 11 transcript and account read-back records were unavailable. [R11-8 ref](https://github.com/eaglevisiondigital/championlife/tree/r11-8-named-access)

- First supplied outreach management account. R11-8 Auth/grant execution, exact scope, read-back, or exact technical remainder is unestablished.
- Second supplied outreach management account. R11-8 Auth/grant execution, exact scope, read-back, or exact technical remainder is unestablished.
- Bessemer account. The compressed queue calls for the pastor's login email. R11-8's own closing line and evidence that all other steps were staged are unestablished.
- Minden host account. The compressed queue has the family-supplied email plus the `host_pastor` versus `local_coordinator` choice. R11-8 Part B's account record, verbatim scope descriptions and staged grant steps are unestablished.

## 9. Round 11 close

The `r11-9-record-integrity` ref points to `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, identical to `codex/r10-9-record-integrity` and opening main. Finding against the R11-9 close. The final R11-9 state table and complete owner queue are absent from GitHub and the compressed finish record. Whether they were issued in the original task is unestablished. The table below rebuilds the available evidence directly from the branches, PRs and supplied finish summary. [R11-9 ref](https://github.com/eaglevisiondigital/championlife/tree/r11-9-record-integrity)

The compressed queue names PR #178's test-file scope, merge approval for #179/#180, the Netlify draft upload in David's session, the Bessemer pastor's login email, and the Minden host email and role choice. The Round 12 amendment supersedes the two previously pending merge approvals. It leaves the PR #178 conditions and the independent live giving sequence in effect.

## 10. Round 12 opening state table

| Item | State | Evidence or exact gap |
| --- | --- | --- |
| Main and R11 refs | ESTABLISHED | GitHub read-back confirmed initial main and all nine refs, listed in this record. |
| #180 readiness at opening | ESTABLISHED | PR #180 Round 11 record and R11-1 head. Round 12 fresh refresh is separate. |
| #180 gated diff audit | ESTABLISHED | PR #180 records 511 production assets, 74 preview-only assets and zero provider network calls in the local test. |
| #180 hosted checkout | NOT ESTABLISHED | GET and Chromium failed before checkout verification. The exact current-head immutable origin needs reachable HTTPS and the disconnected fixture. |
| #180 original transcript attempt details | NOT ESTABLISHED | The PR documents outcomes. The primary transcript and exact post-approval timing were inaccessible. |
| #179 readiness at opening | ESTABLISHED | PR #179 Round 11 record and R11-2 head. Round 12 fresh refresh is separate. |
| #179 synthetic hosted sessions | ESTABLISHED | Job `141585373387` and the pinned preview from the Round 11 PR record. |
| #179 Huntsville real session | NOT ESTABLISHED | Authorized session and scope read-back required. |
| #179 staff and cross-city real session | NOT ESTABLISHED | Authorized session and scope read-back required. |
| #179 Minden real session | NOT ESTABLISHED | Accepted Minden visitor receipts and an authorized Minden-only session are pending. |
| #178 opening hold | ESTABLISHED | PR #178 open at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. |
| #178 original acceptance and per-mechanism hold records | NOT ESTABLISHED | No attributable full current acceptance or historical per-mechanism hold record surfaced here. |
| #178 scope ruling and numbered session steps | NOT ESTABLISHED | Sixth-round record debt. File and decision details absent from predecessor records. |
| #178 fifth check | ESTABLISHED | R12-4 identified `Pages changed - championlifechurch`, neutral, on the same head. |
| Minden carried release and runbook source | ESTABLISHED | R11-4 equals existing `c50b2ea`, with runbook and consent source present. |
| Minden diagnosis/fix, route detail, attendee and volunteer proofs, runbook verification | NOT ESTABLISHED | Aggregate PR #179 note and carried source lack individual outcome records. |
| Minden host grant | NOT ESTABLISHED | Family-supplied email and approved `host_pastor` or `local_coordinator` choice are pending. Engineer-side preparation is unestablished. |
| Partner Platform historical baseline | ESTABLISHED | R11-5 carries original PP08–PP18 observations and historical PP08/PP15 PASS. |
| Partner Platform complete R11 hosted record | NOT ESTABLISHED | No current per-item hosted record or final statement surfaced. |
| Roddy local correction | ESTABLISHED | R11-6 carries the totals-only correction and a local alternate allocation. |
| Roddy canonical hosted close | NOT ESTABLISHED | No R11 hosted record on the canonical four-fund allocation surfaced. |
| Netlify archive hash and inventory at opening | ESTABLISHED | R11-7 ZIP was read from GitHub, hashed and enumerated. |
| Netlify draft upload at opening | DAVID-STEP-ONLY | The staged six-step upload targets isolated site `d0881861-fcf6-4b7a-99ce-57802983f986`. |
| GitHub visibility | ESTABLISHED | GitHub repository metadata reports public. |
| First supplied outreach grant | NOT ESTABLISHED | No execution receipt, scope read-back or exact R11 remainder surfaced. |
| Second supplied outreach grant | NOT ESTABLISHED | No execution receipt, scope read-back or exact R11 remainder surfaced. |
| Bessemer pastor grant | NOT ESTABLISHED | Login email pending and engineer-side preparation not established. |
| R11-9 close and complete owner queue | NOT ESTABLISHED | Original task record is inaccessible. Branch and compressed finish entry lack the close. |
