# R15-1 Round 14 establishment

## 1. GitHub and production readback

The user requested execution of the attached Round 15 bundle for `eaglevisiondigital/championlife`, with parallel handoffs, one evidence branch per handoff, and per-handoff reporting. The attachment specifies the work and its gates. Its retrospective descriptions are claims checked against the GitHub, Netlify, and task records below.

`git ls-remote origin` returned the following full heads. The GitHub API independently confirmed the PR state and the PR #181 base.

| Ref | GitHub SHA | Evidence |
| --- | --- | --- |
| `main` | `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` | [Main][main] |
| `codex/sowgo-dashboard-verification-20261129`, `refs/pull/181/head` | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` | [Draft PR #181][p181] |
| `refs/pull/181/merge` | `f903b4fcc6ea66f0794dee67a2474eb773dc0eb0` | [GitHub test-merge commit](https://github.com/eaglevisiondigital/championlife/commit/f903b4fcc6ea66f0794dee67a2474eb773dc0eb0) |
| `codex/registration-relationship-only-20261128`, `refs/pull/178/head` | `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` | [PR #178][p178] |
| `codex/r2-7-sowgo-hosted-20261129`, `refs/pull/179/head` | `1349171af7593e781c00103c93e356b3014b5b1a` | [PR #179][p179] |
| `codex/r14-1-round13-establishment` | `17ca649ced9410a06c1eb1410fac85a56c41c82c` | [R14-1][r1] |
| `codex/r14-2-pr179-completion` | `215f1bc264574428413705c0581acc4c18c3b6d9` | [R14-2][r2] |
| `codex/r14-3-pr178-scope-paths` | `3ffc7511e3def452a3d466a6fbeb1259e59ae2c3` | [R14-3][r3] |
| `codex/r14-4-netlify-access-package` | `01447f7de535a7bf0952480aca65418f52074d30` | [R14-4][r4] |
| `codex/r14-5-named-access` | `3bc0c741226a53e1efd1142c8fe29932c8673840` | [R14-5][r5] |
| `codex/r14-6-minden-closeout` | `1cdb796a43e2bb62c21e5cde995780680a666c9d` | [R14-6][r6] |
| `codex/r14-7-partner-acceptance` | `d518db35932fc90190b4b9932b43c6716675babd` | [R14-7][r7] |
| `codex/r14-8-roddy-acceptance` | `a30b09a3eb97ecb8c4036332af064c2a4ca75f64` | [R14-8][r8] |
| `codex/r14-9-consolidation` | `c88fb8d075c955374fa7c800bc8d550f7f67e00b` | [R14-9][r14-9] |
| `codex/r14-3-pr178-path-a` | `c487842c3819117e67c7af639b25d7db69c2cb75` | [Path A][path-a] |
| `codex/r14-3-pr178-path-b` | `d6f4f104e86746b992710e1f417eda6d5a4ca13b` | [Path B][path-b] |
| `dev/partner-platform-20261129` | `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` | [Partner build branch](https://github.com/eaglevisiondigital/championlife/tree/dev/partner-platform-20261129) |

- `main` matches the supplied SHA and commit subject `Integrate default-disabled multi-fund checkout (#180) [skip netlify]`. PR #180 is merged into it. The exact-main Checks API returned `total_count=0`, combined status `state=pending, statuses=[]`, Actions `total_count=0`, and Netlify check suite `125365981600` returned `queued` with `conclusion=null`. These agree with the committed R14-9 finish readback. The attachment's historical “10 checks passed” on the merge has no exact-SHA receipt in these sources. GitHub and Netlify check owners can recover the historical record if available. [PR #180][p180] · [Checks][main-checks] · [Commit status][main-status] · [Actions][main-actions] · [Check suites][main-suites] · [R14-9][r14-9]
- PR #179 is merged into the integration branch at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Git returned `2 2` for `git rev-list --left-right --count origin/main...origin/codex/sowgo-dashboard-verification-20261129`. The hosted workflow and SowGo browser scripts remain outside the opening main tree. PR #181 is open, draft, mergeable and unmerged, with base ref `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. [PR #179][p179] · [PR #181][p181] · [R14-2][r2]
- PR #178 is open, ready for review, mergeable and unmerged. Its title and SHA stand. Its actual changed files are `bessemer/index.html`, `huntsville/es/index.html`, `huntsville/index.html`, and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. GitHub returned four successes including the deploy-preview commit status, and one neutral Pages changed check `141368687337` with “All files already uploaded by a previous deploy with the same commits.” The three-file candidate is Path A. [PR #178 files](https://github.com/eaglevisiondigital/championlife/pull/178/files) · [PR #178 checks](https://github.com/eaglevisiondigital/championlife/pull/178/checks) · [R14-3][r3]
- The supplied `r2-7-sowgo-hosted` is abbreviated. The full GitHub branch in the table matches its stated `1349171a` prefix. The Partner build branch is at the later `1d23f7e1` build, beyond the attachment's `6c5b1f2c` build-branch value. [PR #179][p179] · [Partner acceptance][r7]
- Netlify reported the current ready Champion Life production deploy as `6b0c4de11dd24fb07cc5c9ef`, build `6b0c4de11dd24fb07cc5c9ed`, from `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, published `2026-11-29T16:08:16.452Z`. SowGo's current ready production deploy is `6b0c4e1365298161d49aa47d`, build `6b0c4e1365298161d49aa47b`, from `e778cf0a999be530a1648a45c8cb8217e719fdb7`, published `2026-11-29T16:08:59.102Z`. Both deploy records report `context=production` and `branch=main`. [Champion Life][champion-prod] · [SowGo][sowgo-prod]
- Netlify reported exact-head PR #181 immutable deploy `6b0d6b934ca9d250a75ceb0c` `ready`, `context=deploy-preview`, `review_id=181`, `published_at=null`, and `commit_ref=a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [Preview record](https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c) · [Immutable preview](https://6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app)

## 2. Owner-record gap and PR #181 CI reconstruction

Read-only lookups attempted the supplied task identifier and the task listing. Both exited 1.

```text
codex cloud status 6b0d6ac7
Error: http error: get_task_details failed: GET https://chatgpt.com/backend-api/wham/tasks/6b0d6ac7 failed: 403 Forbidden; content-type=text/plain; body=Domain forbidden
codex cloud list --limit 20 --json
Error: http error: list_tasks failed: GET https://chatgpt.com/backend-api/wham/tasks/list?limit=20&task_filter=current failed: 403 Forbidden; content-type=text/plain; body=Domain forbidden
```

The local search of the supplied attachment, shared paths, library, scratch, and repository documents found `6b0d6ac7` only in the attachment. A complete identifier, original final message, uncommitted console or permission-card output, and owner-only differences or additions remain a **named record gap**. The owner task is the source location. David or a workspace member with authorized access can provide the authenticated final and relevant evidence as a private export. The available committed branch records supply the quotations below.

The six exact-head check runs plus the separate commit status yield **6 success, 1 neutral, 0 failed**. All seven completed before the supplied Round 14 finish around 12:49 UTC, and the Check conclusion details match the R14-2 committed record. The in-task “all 3 fresh workflows passed” counted the three GitHub Actions jobs. The finish-level “6 of 7 OK” included the Netlify checks and status. The only other conclusion is `neutral`, with the output below. A separately timestamped owner-task view remains part of the same transcript gap. [GitHub checks](https://github.com/eaglevisiondigital/championlife/pull/181/checks) · [Exact-head Checks API](https://api.github.com/repos/eaglevisiondigital/championlife/commits/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/check-runs) · [Exact-head status API](https://api.github.com/repos/eaglevisiondigital/championlife/commits/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/status) · [R14-2][r2]

| Check | Conclusion | GitHub result |
| --- | --- | --- |
| Shared Platform Gate 0 native upgrade / native-upgrade | PASS | `completed / success`, 12:27:39 UTC. [Run 46418739224, job 141848084272](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/141848084272) |
| NMI Friday integration candidate / integration | PASS | `completed / success`, check completed at 12:32:21 UTC. [Run 46418739423, job 141848084161](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/141848084161) |
| Isolated Outreach candidate / isolation | PASS | `completed / success`, 12:30:09 UTC. [Run 46418739197, job 141848083830](https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/141848083830) |
| Redirect rules - championlifechurch | PASS | `success`, 12:27:18 UTC. “All redirect rules processed without errors.” [Check 141848110272](https://github.com/eaglevisiondigital/championlife/runs/141848110272) |
| Header rules - championlifechurch | PASS | `success`, 12:27:18 UTC. “All header rules processed without errors.” [Check 141848104185](https://github.com/eaglevisiondigital/championlife/runs/141848104185) |
| Pages changed - championlifechurch | NEUTRAL | `neutral`, 12:27:18 UTC. “All files already uploaded” / “All files already uploaded by a previous deploy with the same commits.” [Check 141848099578](https://github.com/eaglevisiondigital/championlife/runs/141848099578) |
| netlify/championlifechurch/deploy-preview | PASS | `success`, 12:27:19 UTC. “Deploy Preview ready!” [Status target](https://deploy-preview-181--championlifechurch.netlify.app) |

## 3. R14-2 and R14-3 committed outcomes

### R14-2

> Completion stopped at the hosted Chromium gate. GitHub `main` remains `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. PR #179 was squashed into `codex/sowgo-dashboard-verification-20261129` at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` in Round 12. Draft PR #181 stages that exact integration head for `main`. All three fresh GitHub Actions workflows completed successfully. David's November 29, 2026, 20:44 CST approval for the completion merge remains unspent.

```text
dashboard exit 1
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app/staff-outreach-registration.html
curl exit 56
curl: (56) CONNECT tunnel failed, response 403
preview curl_http=000

public route harness exit 1; excerpts
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://sowgo.org/register
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://sowgo.org/go
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://sowgo.org/minden/
page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://championlifefwb.com/minden-serve
```

> **Diagnosed and owned by the Cloud Environment network-policy operator.** The HTTPS proxy denied CONNECT in two independent clients before the preview received a page request. The enforced allowlist and the failed Round 14 confirmation explain the reproduced browser error. The route fix requires a current, enforced, exact-host grant on the actual runner or an authorized operator's runner with equivalent route access. The latest public-route harness exited before any route rendered.

R14-2 found a ready exact-head deploy and prepared a temporary retarget of the harness. It records “Local validation passed for Bash syntax, the Node substitution, and syntax of the generated script.” The old preview’s deployed source differed in `assets/js/outreach-registration-form.js`. The local merge simulation and GitHub test-merge ref both yielded tree `b6ede1f32267325ca754826b81101f9da486bacb`, with `git diff --check` exit 0. The three workflow jobs above and a local backend suite were green. The exact new host was left unprobed in Round 14, pending an exact-host grant. See the committed one-pass pack for the complete run and output requirements. [R14-2][r2]

```text
61 Huntsville registration checks passed
94 Phase C DOM checks passed
95 Phase C database/security checks passed
66 minimal migration safety checks passed
```

The R14-2 closing remainder quotes the predecessor consolidation as follows. R14-5 owned the Round 14 Robert check.

- **Robert Conover, R13-10** — “Current access read-back found no assignment. An authorized administrator verifies the approved Huntsville grant. The account holder signs in on the pinned staff dashboard and checks picker, campaign and check-in totals, and Minden denial without records or totals.”
- **Kelsea Johnson, R13-10** — “Account holder compares the dashboard picker, headings and totals to approved assignments and verifies denied links outside that scope. Check cross-city rendering where both assignments are approved.”
- **Minden staff session, R13-10** — “After both Minden visitor receipts, the authorized Minden account holder reconciles registration and volunteer workspaces and checks Huntsville denial without records or totals.”

R15-2 owns the merge gate and Minden/Kelsea remainder coordination. R15-5 owns the single Robert login-path verification. [R14-2][r2] · [R14-5][r5]

### R14-3

Both candidate names and SHAs are in §1. R14-3 recorded this diagnosis.

> The cause is item (i). The PR deliberately changes Bessemer's confirmation and guidance copy, removes the signup OTP call and registration writes to browser storage, and retains the relationship record insert and resource links. Both scope paths carry that exact Git diff. Main gained PR #180 after the branch point, so the shared migration-order module now evaluates the NMI integration guard when the safety test imports it. The guard compares the actual candidate blobs against its pinned production inventory, including an overlay pinned to the pre-#180 production commit. Its Bessemer expectation equals current main byte for byte. The flag identifies an intentional PR edit.

Both candidates exited 1 on the intended Bessemer edit before their Bessemer safety assertions ran. The second flag is the intended Huntsville English edit. R14-3 records the exact first failure and the full comparison. [R14-3][r3]

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
    at verifyIntegrationInventory (.../tools/backend-tests/nmi-integration-inventory.mjs:68:15)
  actual: '7351ff55988644cf4fd53c9ce30375c211e55dc1'
  expected: 'b4406aa63b0e2b2832b5ed74f43b2bdea69df35f'
Protected inventory 447/449 matched. Flagged 2/449.
```

- **Path A.** With a detached two-blob diagnostic overlay, the candidate still failed at `huntsville-minimal-safety.test.mjs:53:10` with `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:`. [Path A][path-a] · [R14-3][r3]
- **Path B.** With the same diagnostic overlay, the candidate exited 0 with `PASS Bessemer source preserves exact baseline except reviewed reader links and relationship-only registration` and `66 minimal migration safety checks passed`. Both published heads returned `workflow_runs: []` and `statuses: []`. [Path B][path-b] · [R14-3][r3]
- **Both.** Hosted Chromium acceptance stood on byte parity for all three pages with the archived deploy and harness, plus archived logs showing Bessemer and Huntsville EN/ES with `HTTP 200`, synthetic relationship insert and retry, and “zero OTP/storage/external writes.” Fresh GET returned `curl: (56) CONNECT tunnel failed, response 403` and `HTTP 000`. One-parent squash simulations validated the heads' trees and the exact message `Record registration as a relationship only (#178) [skip netlify]`. The active production-side hold still needed the authenticated readback. [Archived Chromium][registration-ci] · [R14-3][r3] · [R14-4][r4]

The R14-3 decision below is verbatim. R15-3 owns the new proof and decision package.

> Should PR #178 carry only the three registration pages, or should it also carry the Huntsville safety-test update?
>
> **Path A.** The merge records relationship-only registration on Bessemer and Huntsville in English and Spanish. It keeps the existing safety test in the PR base. The archived hosted Chromium acceptance applies to the identical page bytes and the planned squash marker passed simulation. The two protected expectations and the legacy Bessemer assertion still require engineer resolution. If chosen, keep the Path B head as a review record and leave it unmerged.
>
> **Path B.** The merge carries those same three pages and the safety-test update already on PR #178. Future CI permits the exact reviewed Bessemer registration edits and continues to enforce equality for other Bessemer content. Both paths produce the same 511-file local build. The archived hosted Chromium acceptance applies to the identical page bytes and the planned squash marker passed simulation. The two protected expectations still require engineer resolution. If chosen, keep the Path A head as a review record and leave it unmerged.
>
> The 05:39 merge authority and 09:23 production-build hold authorization stand. The scope word is the only remaining **scope decision**. Execution still requires the technical gates below and the authenticated Netlify readback (David item (b)). The eventual approved squash uses the held build mechanism. Registration publication follows the normal release path.
>
> Reply **A** for the three registration pages or **B** for the three pages plus the test.

## 4. R14-4 committed outcome

Round 11's approved Netlify and public-domain scope did not change the enforced policy. The Round 13 retry added `championlifefwb.com` and returned “The confirmation did not complete. No settings changed.” On the same four historically approved custom hosts, the Round 14 request returned `INVALID_ARGUMENT` and the following message.

> Could not verify the selected instance. No settings changed.

The recorded follow-up showed `observations_current: true`, `mode: restricted`, `state: enforced`, `allowed_hosts: []`, and `presets: ["package_managers"]`. Both original approved preview-host GETs returned exit 56, CONNECT 403 and HTTP 000. The recorded decision owner was David's Codex session, with the Cloud Environment network-policy operator owning an instance-confirmation failure. This became David item (f), reproduced in §6 exactly as carried in R14-9. The original executed task session proof is part of the owner-record gap. [R14-4][r4] · [R14-9][r14-9]

The production deploy readback returned `locked: null` and `skipped_log: null`. The connected project read excludes build settings and the direct settings reads returned exit 56, CONNECT 403 and HTTP 000. The committed conclusion was “The active production-only hold remains unverified.” The exact four steps are in item (b). The draft ZIP is readback and preparation evidence. The exact six-step David-session upload is in item (c). [R14-4][r4]

Both R13-8 and R14-4 recorded full SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601` for the 1,637,959-byte retained ZIP. R14-4's full 18-entry comparison follows verbatim. Its reverify output was `manifest_payload_hashes=17/17`, `matched=17 changed=1 missing=0 manifest_diff=source_only`, and `unpacked_regular_files=18`. [R14-4][r4] · [R13-8][r13-8] · [Archive][archive]

| Round 13 ordered entry | Round 14 comparison | Compared with |
| --- | --- | --- |
| `_headers` | matched | Generated draft |
| `assets/css/styles-base-20260915.css` | matched | Main Git blob |
| `assets/css/styles.css` | matched | Main Git blob |
| `assets/images/bessemer-qr.svg` | matched | Main Git blob |
| `assets/images/footer-raise-reign-reach.png` | matched | Main Git blob |
| `assets/images/king-kind-cover.svg` | matched | Main Git blob |
| `assets/images/lockliel-powered-logo.webp` | matched | Main Git blob |
| `assets/images/logo-gold.png` | matched | Main Git blob |
| `assets/images/sowgo-go-qr.svg` | matched | Main Git blob |
| `assets/js/champion-life-auth.js` | matched | Main Git blob |
| `assets/js/site.js` | matched | Main Git blob |
| `assets/js/supabase-config.js` | matched | Generated draft with null backend config |
| `bessemer/index.html` | matched | Main Git blob |
| `huntsville/es/index.html` | matched | Main Git blob |
| `huntsville/index.html` | matched | Main Git blob |
| `index.html` | matched | Generated draft entry page |
| `robots.txt` | matched | Generated draft |
| `source-manifest.json` | changed | Rebuild sets `source` to current main while the retained archive records original source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. All other manifest values match. |

The visibility one-liner was issued in R13-8 and R14-4. R14-4 states, “GitHub repository metadata reports `visibility: public` for `eaglevisiondigital/championlife`, settling the earlier private-panel record.” Fresh GitHub metadata returned repository ID `1323316717`, `visibility: public`. [Repository][repo] · [R14-4][r4]

Dependent hosted checkout was attempted at `/nmi-giving.html` on immutable deploy `6b0c8ebaae33973bf3155440` and remains open. R14-4 quotes `curl: (56) CONNECT tunnel failed, response 403`, `HTTP 000`, `exit 56`, and zero provider calls from the blocked probe. The checkout acceptance engineer owns the hosted fallback, designation boundary and browser provider-call count once the scope clears. [R14-4][r4]

## 5. R14-5 through R14-8 committed outcomes

### R14-5 named access

The R14-9 rows identify Kelsea Johnson as the confirmed Outreach staff member, Robert Conover as the Huntsville lead, Tania Deer as the existing manager, and Pastor Danielle Shaffer as the requested manager. The production readback and exact recipient-session outcomes below are copied from R14-5. The Round 13 carried record showed an existing effective grant with a wider scope and missing audit for Tania, and zero Auth matches for Danielle. R15-5 and the authorized access operators own the current closure. [R14-5][r5] · [R14-9][r14-9]

| Account | Production readback | Real-session outcome and closing owner |
| --- | --- | --- |
| Confirmed Outreach staff member | Authorization was confirmed in the round brief. Scoped production searches of exact display name, provider metadata, reviewed Person link and exact normalized login alias returned `candidates=0, matched_name_evidence=0, candidate_sources=[]`. The canonical login and effective campaign assignments remain a private access-record gap. | **NOT ESTABLISHED.** After the preview returned CONNECT 403, the internal Outreach access administrator must recover the canonical verified subject and approved scopes from the access record. In the recipient's authorized session, verify the picker, registration and separate check-in totals for each approved campaign and denial for unassigned campaigns. |
| Huntsville lead | Exact supplied sign-in matched `auth_matches=1, confirmed=true, prior_sign_in=true, directory=[], permissions=[], campaign_admins=[], campaign_assignments=[]`. The signed-off Huntsville responsibility is recorded; the corresponding technical assignment is absent. | **NOT ESTABLISHED.** R14-5 attempted this check once for the round. The preview returned CONNECT 403. The authorized SowGo operator must bind the existing subject to the reviewed Huntsville-only city-lead shape, record the audited assignment, and verify in the recipient's own reachable session that Huntsville opens with registration and check-in totals and direct Minden navigation discloses neither. |
| Existing Outreach manager | Exact supplied sign-in matched `auth_matches=1, confirmed=true, prior_sign_in=true`, two effective account-only directory rows at revision 1, and two effective campaign administrator `manage` rows. `active_reviewed_links=0, matching_staff_access_audit_count=0, matching_grant_payload_audits=0, matching_campaign_access_audit_count=0`. Both directory and both manager rows have reasons. | **NOT ESTABLISHED** for the real session and exact scope/audit approval. The preview returned CONNECT 403. The access administrator must reconcile the two-organization scope with the earlier SowGo-only proposal and match it to the prior approval and expected audited record. In a reachable recipient session verify the reviewed organization picker and Outreach management surfaces. |
| Requested Outreach manager | Exact supplied sign-in matched `auth_matches=0`; there are zero directory, staff permission, campaign administrator or campaign assignment rows attributable to that login. The Auth health and dashboard read paths returned CONNECT 403. | **NOT ESTABLISHED.** A production Auth Admin must use server-side no-email creation if the exact login is still absent, complete account verification privately and hand the verified subject to the authorized `staff.manage` operator for the reviewed link, audited SowGo Outreach grant and campaign `manage` readback. The recipient's own reachable session must verify the resulting surfaces. |

### R14-6 Minden

R14-6 found active `registration_open` at campaign revision 4, attendee intake enabled at revision 3, and volunteer intake enabled at revision 4. The archived hosted Chromium route proof stood against the same live deploy pointers. R14-6 found no verified historical “Registration is not open” cause, separate submit error or Parent retry result. Its fresh visitor-form GET exited 56 at CONNECT 403, HTTP 000. Live proofs stayed open and there was no corrective release. The approved waiver is `2402b492-ba03-48b2-ac34-ca45e6a9530e` v1. Campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` had `total_assignments=0`, `flagged_active=0`, `active_effective=0`, `effective_shapes=[]`. R15-4 owns the live proof and R15-5 owns grant packaging. [R14-6][r6] · [R14-9][r14-9]

R14-6 recorded the following local signer output.

```text
PASS Minden Self plus minor shows actionable signer guidance and focuses the signer field
PASS Minden Self plus minor sends no request and preserves every entered field
PASS Minden correction to Parent sends one household for the pinned waiver with both attendees covered
PASS Minden Parent plus minor renders the confirmation from an accepted synthetic gateway response
98 Phase C DOM checks passed
```

**Event: Saturday, December 19, 2026.** Friday, December 18 CST is this handoff's chosen pre-event completion target for the open proofs.

| Path | Verdict | Clearing action and owner |
| --- | --- | --- |
| `/register`, `/go`, `/minden/`, volunteer route | **GREEN** | Archived hosted redirects and headings still correspond to current production deploys. [Chromium output](https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1) |
| Attendee intake and Parent with a minor | **OPEN** | David or the Cloud Environment owner supplies the approved reachable browser. The Minden engineer completes the security challenge and produces an accepted `R-…` receipt, two attendees and one Parent signature on v1 by December 18 CST. |
| Self with a covered minor | **OPEN live** | David or the Cloud Environment owner supplies the same browser access. The Minden engineer captures the actionable warning, unchanged populated fields, focus and zero requests or Minden records by December 18 CST. |
| Volunteer intake | **OPEN** | David or the Cloud Environment owner supplies the browser. David or the project email operator identifies an existing approved project-controlled inbox by December 18 CST. The Minden engineer completes the separate security challenge and captures the `V-…` receipt and pending record by that date. |
| Host-grant attachment | **GREEN read-only** | Campaign and host attachment verified, with zero effective assignments. David owns Waller account email and role choice under R14-5 item (e). |

### R14-7 Partner Platform

One committed final hosted statement exists. Below are its wording and individual verdicts. The repro steps, local 17 passes and connector diagnosis are in the linked R14-7 report and rows 7.1–7.17. The pinned project lookup returned `NotFoundException: Project not found`; organization inventory found `visible_count=12, matching_ref=0, partner_named_count=0`. That establishes the connector's result, and the owning Supabase administrator still owns the project lifecycle and visibility read. R15-6 owns the hosted line. [R14-7][r7]

**PP08–PP18 are each NOT ESTABLISHED for current hosted acceptance at `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`.** The engineer reached the hosted transport gate and received CONNECT 403. The separate project read returned `NotFoundException: Project not found`. The authenticated Codex Cloud Environment owner owns the exact-host HTTPS access. The Supabase organization and Partner preview owners supply the accepted route, current project and fixture binding, with a reviewed dedicated pin from the Shared Platform build owner if using Gate 0. The R14-7 verification engineer owns the following remaining receipts once the owner dependencies are in place. PP08 and PP15 have historical hosted PASS baselines. [R13-6 evidence](https://github.com/eaglevisiondigital/championlife/blob/e0ec3ecee9a134be6e0292539d4ab8af55642873/tools/partner-platform-preview/acceptance/R13-HOSTED-ACCEPTANCE.md) · [Case definitions](https://github.com/eaglevisiondigital/championlife/blob/d518db35932fc90190b4b9932b43c6716675babd/tools/partner-platform-preview/acceptance/PP08-PP18.json)

| Item | Hosted verdict | Closing receipt and owner action |
| --- | --- | --- |
| PP08 | NOT ESTABLISHED | Engineer records the known private bucket and seeded object privacy results in the ordinary anonymous Storage client. The approved preview administrator supplies the private flag and matching positive PDF/MP4 digest receipts for those same objects. |
| PP09 | NOT ESTABLISHED | Engineer records A's selected members/partners designation and expected published rows under `A_TAGGED`, and B's designation and expected rows under `B_TAGGED`, in each tenant's accepted app route and hosted data response. |
| PP10 | NOT ESTABLISHED | Engineer records denied participant entry and empty or denied scoped rows for `A_UNTAGGED` in A and `B_UNTAGGED` in B. Pair each with its positive tagged control using the same area and rows. |
| PP11 | NOT ESTABLISHED | Engineer records four app and hosted data decisions with the verified dual-linked fixtures. `A_DUAL_LINKED` is admitted to A and denied B. `B_DUAL_LINKED` is admitted to B and denied A. Record distinct IDs for both tenants' same-name required tags. |
| PP12 | NOT ESTABLISHED | Engineer records `A_STAFF` managing a tenant A draft through the ordinary management surface and receiving participant denial for A. Capture both hosted decisions and the positive tagged participant control. |
| PP13 | NOT ESTABLISHED | Engineer records the digest for each applicable approved file delivered through the normal app content path, scoped denial for the corresponding untagged and other-tenant controls, and the owner-verified private Storage result. Use the same fixture for each matched positive and negative pair. |
| PP14 | NOT ESTABLISHED | Preview fixture owner performs the approved disposable tag removal and restoration. Engineer records before and after outcomes for the unchanged signed-in session, hosted rows, protected content and the previously used application link. Record whether the application issued a signed link and its observed disposition if applicable. Record restored access. |
| PP15 | NOT ESTABLISHED | Preview fixture owner performs the approved synthetic Person-link revocation and restoration. Engineer records the unchanged session's before and after scoped decisions, verifies the ordinary participant is denied authority to change another fixture's link, and records link restoration and recovered access. |
| PP16 | NOT ESTABLISHED | Engineer records an approved draft's staff publication and restoration, and participant visibility from both tenant roles at each stage. Record each tenant's own authorized private video, HLS and course control and reciprocal foreign-tenant denials. |
| PP17 | NOT ESTABLISHED | Engineer records two ordinary registration submissions by the same linked fixture Person for the synthetic event. The approved preview operator verifies one stable event relationship and unchanged synthetic Auth account count. |
| PP18 | NOT ESTABLISHED | Engineer records both tenants' configured area designations and tag rules during ordinary preview use. The approved preview operator records disabled workflow flags and unchanged workflow counts across the participant action. |

### R14-8 Roddy

One committed final hosted close-out exists on the canonical $205 fixture (Main $140, Youth $30, Kids $20, Outreach $15). R14-8 corrected the local donor-column and summary-route defect on its published branch. Its local result included `129 GIV-2B database/security checks passed`, `292 GIV-2B DOM/accessibility checks passed`, and five restricted RPC checks verified as `42501`; hosted verification stayed open. R15-6 owns the current hosted line. [R14-8][r8]

The final statement is reproduced below.

| Scope item | Hosted state | Exact remainder and owner |
| --- | --- | --- |
| Giving by fund and fund totals | **NOT ESTABLISHED** | Platform preview owner binds corrected source and route to a ready immutable deploy. Managed environment owner clears exact host access. Preview Supabase owner supplies the canonical fixture. Acceptance engineer records the scoped dashboard render, four fund amounts and $205 total. |
| Period comparisons | **NOT ESTABLISHED** | Preview Supabase owner supplies the hosted fixture period and baseline. After the deploy and network gates clear, acceptance engineer records the displayed current, prior, difference and percentage. |
| Summary CSV | **NOT ESTABLISHED** | Platform preview owner confirms the corrected asset in the approved deploy. After the network and scoped session gates clear, acceptance engineer downloads the hosted export and checks both columns sum to 20500 cents across exactly four fund rows. |
| Five restricted RPC denials | **NOT ESTABLISHED** | Preview Supabase owner supplies the verified reports-only synthetic session in the approved project. After access clears, acceptance engineer records five separate `42501` authorization results for donor detail, refund detail, refund mutation, merchant configuration and staff administration. |
| Donor-detail absence | **NOT ESTABLISHED** | Acceptance engineer verifies the hosted dashboard, CSV and synthetic ledger policy under the same scoped session once the Platform, network and project owners clear the above gates. The local summary-export column defect is corrected on this branch. |

The $205 local canonical fixture passed all five scope items with the reviewed correction. Each hosted item stays open after the one-pass retest, with a named platform, managed network or scoped fixture prerequisite before the corresponding acceptance evidence can be captured.

## 6. R14-9 committed verdicts and David list

The committed consolidation contains 99 verdicts. Its 43 ESTABLISHED and 8 EXECUTED items map to 51 PROVEN. Its 42 NOT ESTABLISHED items map to 42 NOT PROVEN. Its 6 DAVID-STEP-ONLY items retain that state. Each item name, original verdict and evidence cell below preserves the committed wording, including the closing owner and action on each open item. These are the Round 14 verdicts. [Committed consolidation][r14-9]

The R14-9 list contains exactly (a) to (f), in the same order and subjects as the bundle. The unavailable owner final is the record gap for verifying differences in the owner message or any additional item. No additional David item appears in the committed source. [Committed David list](https://github.com/eaglevisiondigital/championlife/blob/c88fb8d075c955374fa7c800bc8d550f7f67e00b/docs/acceptance/round-14/r14-9-consolidation.md#complete-david-list)

| Round 14 item | Original verdict | State | Evidence or finding (verbatim) |
| --- | --- | --- | --- |
| 1.1 Opening refs | ESTABLISHED | PROVEN | The live main, integration, #178, original #179 feature and all ten Round 13 refs matched their supplied heads. R14-1 lists every full SHA. GitHub found four #178 paths and the Partner build branch at `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, correcting the compressed scope and older build-head description. [R14-1][r1] |
| 1.2 R13-1 readiness and gate record | ESTABLISHED | PROVEN | Committed record quotes `page.goto: net::ERR_TUNNEL_CONNECTION_FAILED`, zero fresh integration workflow runs or statuses at the stop, clean combined tree, 59 Gate 0, 61 registration and 66 safety checks locally, and zero frozen-suite provider calls. [R14-1][r1] |
| 1.3 R13-4 inventory, hold and scope record | ESTABLISHED | PROVEN | Reproduced `AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html` and the predecessor's hold mechanism outcomes and remainder from `0262adc0`. [R14-1][r1] |
| 1.4 R13-3 three recorded session remainders | ESTABLISHED | PROVEN | R14-1 quotes the committed Robert, Kelsea and Minden dispositions with the R12 named checklist and distinguishes the missing original task-only wording. [R14-1][r1] |
| 1.5 R13-5 Minden proofs, config and release record | ESTABLISHED | PROVEN | Archived routes green, attendee and volunteer hosted receipts open, no established historical closed cause or corrective release, and isolated signer regression quoted from the commits. [R14-1][r1] |
| 1.6 R13-6 and R13-7 final statements | ESTABLISHED | PROVEN | Verbatim statements exist for all PP08–PP18 hosted cases and all five Roddy items. Each line was an explicit hosted remainder. Prior local results were 17 Partner passes and five canonical Roddy passes. [R14-1][r1] |
| 1.7 R13-8 digest, archive inventory and visibility | ESTABLISHED | PROVEN | Full SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`, 18 paths, 13 Git source matches and the original GitHub public one-liner. [R14-1][r1] |
| 1.8 R13-9 account states | ESTABLISHED | PROVEN | Committed Tania existing-grant readback with wider scope and audit open, and Danielle zero Auth matches. [R14-1][r1] |
| 1.9 R13-10 table and complete committed David list | ESTABLISHED | PROVEN | `PASS exact committed R13-10 table and complete David-list reproduction` and `PASS 68 rows: 26 ESTABLISHED, 40 NOT ESTABLISHED, 2 DAVID-STEP-ONLY`. The committed David list carries items (a)–(e). [R14-1][r1] |
| 1.10 Original owner task and uncommitted details | NOT ESTABLISHED | NOT PROVEN | **Record gap.** `codex cloud status` on task `6b0cf5aa-9a7c-83ea-a980-0f6dbee43011` exited 1, `403 Forbidden; content-type=text/plain; body=Domain forbidden`. The original final message, uncommitted console, and permission-card detail belong with the authenticated owner task. A workspace member with task access exports the relevant final and run evidence and attaches it to the private acceptance record. [R14-1][r1] |
| 2.1 Integration trust and cause | ESTABLISHED | PROVEN | Prior Chromium stopped at the immutable staff dashboard. New run on the unchanged harness also stopped at that host and four public routes before origin HTTP. Chromium `ERR_TUNNEL_CONNECTION_FAILED`, curl `CONNECT tunnel failed, response 403`, HTTP `000`, exit 56. Old Netlify candidate metadata returned `Failed to fetch API: 404`. [R14-2][r2] |
| 2.2 Immutable replacement and draft PR | EXECUTED | PROVEN | Draft #181 opened from integration `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. Netlify returned `state=ready`, `context=deploy-preview`, `review_id=181`, same SHA, unpublished deploy `6b0d6b934ca9d250a75ceb0c`. [Draft PR #181][p181] · [Preview deploy][integration-deploy] |
| 2.3 Current-main merge simulation | ESTABLISHED | PROVEN | Two commits each way, clean `git merge-tree --write-tree` and `git diff --check`. Local tree `b6ede1f32267325ca754826b81101f9da486bacb` exactly matches GitHub draft merge ref `f903b4fcc6ea66f0794dee67a2474eb773dc0eb0`. The combined local suite passed 61 Huntsville registration, 94 Phase C DOM, 95 Phase C database/security and 66 minimal migration safety checks. [R14-2][r2] |
| 2.4 Fresh CI on integration | EXECUTED | PROVEN | Three #181 jobs reported `completed / success` on exact integration head, Gate 0 run 46418739224, Outreach run 46418739197 and NMI run 46418739423. [Gate 0][gate-ci] · [Outreach][outreach-ci] · [NMI][nmi-ci] |
| 2.5 Fresh hosted chromium, public routes and reciprocal city isolation | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** The run stopped at preflight, `page.goto: net::ERR_TUNNEL_CONNECTION_FAILED`, curl exit 56, HTTP `000`, CONNECT 403. The Cloud Environment network-policy operator must apply exact HTTPS egress for the new `6b0d6b934ca9d250a75ceb0c--championlifechurch.netlify.app`, `sowgo.org` and `championlifefwb.com`, retaining the package-manager preset. The preview access owner handles any resulting origin access wall. The R14-2 engineer then runs the pinned synthetic harness and quotes signed-out, both positive city controls, both cross-city denials and route output. [R14-2 one-pass run][r2] |
| 2.6 #179 completion merge and post-merge verification | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** #181 stays draft and unmerged because 2.5 has no hosted pass. The original 20:44 CST approval remains available. After a hosted pass and fresh green integration CI with a clean current-main simulation, the integration engineer executes the approved completion and verifies main's resulting head, checks and added SowGo files. GitHub still verifies original #179 at `a5b87829` in the integration branch. [PR #179][p179] · [Draft PR #181][p181] |
| 2.7 Robert, Kelsea and Minden verbatim carry-forward | ESTABLISHED | PROVEN | R14-2 reproduces the three R13-10 committed dispositions word for word. Robert's only live login verification owner this round is R14-5. His proof and Kelsea's are tracked in 5.5 and 5.3. [R14-2][r2] |
| 2.8 Minden staff dashboard real session | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Integration completion stopped and the account attachment and two visitor receipts remain open. After those prerequisites, the authorized Minden account holder and Outreach acceptance engineer reconcile registration and volunteer workspaces and prove Huntsville denial with zero records or totals in the reachable account session. [R14-2][r2] · [R14-6][r6] |
| 3.1 Live #178 state and R13-4 reconciliation | ESTABLISHED | PROVEN | GitHub #178 is open and ready for review at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. It includes the test as the fourth file. GitHub test merge `464a3392c8cf32980bd07f4fabd1521b5fff02b7` has Path B's tree and exact current-main parent. [PR #178][p178] · [R14-3][r3] |
| 3.2 Protected-file failure diagnosed | ESTABLISHED | PROVEN | Main returned `66 minimal migration safety checks passed`. Each candidate returned `Protected production file: bessemer/index.html`, actual Git blob `7351ff55988644cf4fd53c9ce30375c211e55dc1`, expected `b4406aa63b0e2b2832b5ed74f43b2bdea69df35f`. Full sweep `447/449 matched. Flagged 2/449.` The intended Bessemer and Huntsville English edits conflict with the fixed #180 inventory. [R14-3][r3] |
| 3.3 Exact Path A candidate | EXECUTED | PROVEN | GitHub `c487842c3819117e67c7af639b25d7db69c2cb75` contains only `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html` over current main. [Path A][path-a] |
| 3.4 Exact Path B candidate and test behavior | EXECUTED | PROVEN | GitHub `d6f4f104e86746b992710e1f417eda6d5a4ca13b` adds `tools/backend-tests/huntsville-minimal-safety.test.mjs`. Its PGlite migration and static-source CI checks allow the exact Bessemer consent/relationship changes while enforcing the remaining production bytes. Both local production-context builds contain 511 identical files and exclude the test. [Path B][path-b] · [R14-3][r3] |
| 3.5 Path A green protected inventory and candidate CI | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** GitHub returned `workflow_runs: []` and `statuses: []`. With the two inventory expectations reconciled only in a disposable diagnostic, the A run still failed the legacy Bessemer assertion at line 53. The repo integration/CI owner must reconcile both approved blobs and resolve that assertion through a reviewed mechanism that preserves A's three-page scope, then produce green checks at the selected head. [R14-3][r3] |
| 3.6 Path B green protected inventory and candidate CI | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** GitHub returned `workflow_runs: []` and `statuses: []`. The disposable two-blob diagnostic printed `66 minimal migration safety checks passed`. The repo integration/CI owner must land reviewed protected-expectation reconciliation in the right base and obtain fresh green checks for the selected head. [R14-3][r3] |
| 3.7 Path A standing hosted frontend acceptance | ESTABLISHED | PROVEN | Archived Chromium job 141367651942 passed Bessemer and Huntsville EN/ES synthetic relationship submission and retry with zero OTP, storage or external writes. All three A pages are byte-identical to the accepted preview source. Fresh GET stopped with CONNECT 403, HTTP `000`. [Archived job][registration-ci] · [R14-3][r3] |
| 3.8 Path B standing hosted frontend acceptance | ESTABLISHED | PROVEN | Same archived hosted proof and verified three-page byte parity. The added test is outside production output. Fresh GET stopped with CONNECT 403, HTTP `000`. [Archived job][registration-ci] · [R14-3][r3] |
| 3.9 Path A production hold marker simulation | ESTABLISHED | PROVEN | Exact current-main parent and Path A tree validated with one-parent squash message `Record registration as a relationship only (#178) [skip netlify]`. Live production enforcement readback remains 4.4. [R14-3][r3] |
| 3.10 Path B production hold marker simulation | ESTABLISHED | PROVEN | Exact current-main parent and Path B tree validated with the same message. Netlify still lists the same ready published deploy and build after both branch pushes. Live enforcement readback remains 4.4. [R14-3][r3] |
| 3.11 #178 scope selection | DAVID-STEP-ONLY | DAVID-STEP-ONLY | Decision package (a) records two exact scopes, technical gates, the unchosen branch disposition and one-word replies. [R14-3][r3] |
| 3.12 #178 merge readiness and execution | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** #178 remained held open. The integration/CI owner resolves 3.5 or 3.6 once scope is chosen, and David supplies the authenticated readback in 4.4. The authorized later release engineer can then perform the one-parent scope-specific merge with a proven hold. Round 14 excluded execution of this merge. [R14-3][r3] · [PR #178][p178] |
| 4.1 Prior Netlify archive and approval sequence | ESTABLISHED | PROVEN | R13-8's archive was 1,637,959 bytes with 18 ordered paths and 13 main-derived payloads. Round 11 approval at 20:21 CST did not alter enforcement. DT cleared the Round 13 card at 22:41 CST and received “The confirmation did not complete. No settings changed.” [R14-4][r4] |
| 4.2 Current preview access confirmation | DAVID-STEP-ONLY | DAVID-STEP-ONLY | Scoped R14-4 request returned `INVALID_ARGUMENT`, “Could not verify the selected instance. No settings changed.” Policy was `restricted` / `enforced`, empty custom list, only `package_managers`. Both exact targets returned exit 56, CONNECT 403 and HTTP `000`. David's exact four steps appear in (f). [R14-4][r4] |
| 4.3 Historical registration preview origin availability | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Netlify direct metadata returned `Failed to fetch API: 404` for `6b0c22ecd8ca064a7ef8eff5` while the runner could only observe CONNECT 403. After (f), the Netlify preview owner records the actual origin response and recovers the immutable project/deploy binding if the origin returns 404. [R14-4][r4] |
| 4.4 Production-only build-hold settings readback | DAVID-STEP-ONLY | DAVID-STEP-ONLY | Netlify's project read excludes build settings. Direct API and dashboard GETs both returned CONNECT 403, HTTP `000`, exit 56. Item (b) carries the R13-4 four-step readback for David's authenticated session. [R14-4][r4] |
| 4.5 Acceptance ZIP full hash and file-by-file check | ESTABLISHED | PROVEN | `archive_integrity=PASS ordered_paths=18 manifest_payload_hashes=17/17 isolated_controls=PASS`, `matched=17 changed=1 missing=0 manifest_diff=source_only`, `unpacked_regular_files=18`. All 13 Git payloads match current main. The sole changed rebuild field is the source SHA in `source-manifest.json`. Retained ZIP SHA-256 is `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. [Full inventory and staged archive][r4] |
| 4.6 Isolated Netlify draft upload and receipt | DAVID-STEP-ONLY | DAVID-STEP-ONLY | Site `d0881861-fcf6-4b7a-99ce-57802983f986` verified; the recent deploy list's newest is unrelated Oct 21 preview `6ad8c39b81aaa732917342d5`, ready. This round's ZIP is staged and the checksum/unpack dry run passed. David's six-step upload and route receipt are in (c). [R14-4][r4] · [Acceptance project][acceptance-site] |
| 4.7 GitHub visibility | ESTABLISHED | PROVEN | GitHub reports `visibility: public` for `eaglevisiondigital/championlife`, settling the earlier private-panel record. [Repository][repo] |
| 4.8 Main checkout default | ESTABLISHED | PROVEN | #180 merged at current main. The tracked config reads `window.CHAMPION_NMI_GIVING=null`. R14-4 verified that the PR preview source and main share tree `8c7ab1a91c324adeea2f9a29ac6c9fde778051f8`. [GitHub #180][p180] · [Main config][nmi-config] · [R14-4][r4] |
| 4.9 Hosted default-disabled checkout acceptance | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Immutable preview `6b0c8ebaae33973bf3155440` GET for `/nmi-giving.html` returned CONNECT 403, HTTP `000`, exit 56. The probe made zero provider calls. After (f) clears egress, the checkout acceptance engineer verifies the delivered fallback, designation boundary and zero outbound provider calls in the isolated hosted browser. [R14-4][r4] |
| 5.1 Prior named account record | ESTABLISHED | PROVEN | Both R13-9 original paragraphs reproduced. R14-5 retrieved Tania's existing grant and Danielle's zero-match state. [R14-5][r5] |
| 5.2 Kelsea Johnson standing approval | ESTABLISHED | PROVEN | Bundle confirms approved access. Preserve original scope and verify the effective assignment against the internal source. [R14-5][r5] |
| 5.3 Kelsea Johnson effective grant and real login | NOT ESTABLISHED | NOT PROVEN | **Record gap.** Live reads returned `candidates=0, matched_name_evidence=0, candidate_sources=[]`. The preview returned CONNECT 403, HTTP `000`, exit 56. Internal Outreach access administration recovers the canonical verified identity and effective scopes from the private access record. Kelsea and the Outreach acceptance engineer then verify picker, headings, totals and out-of-scope denials in her own reachable session, including cross-city rendering if both assignments are approved. [R14-5][r5] |
| 5.4 Robert Conover Auth identity | ESTABLISHED | PROVEN | `auth_matches=1, confirmed=true, prior_sign_in=true`. Scoped row read found empty directory, permissions, campaign admin and assignment results. [R14-5][r5] |
| 5.5 Robert Conover Huntsville grant and real login | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Live read found no assignments and staff preview exited 56, CONNECT 403, HTTP `000`. The authorized SowGo grant operator records the audited Huntsville-only `outreach_coordinator` assignment. The network-policy owner supplies egress. R14-5 and Robert then verify Huntsville picker, campaign totals, separate check-in totals and Minden denial without records or totals in his authorized session. R14-2 ran no Robert session. [R14-5][r5] |
| 5.6 Tania Deer existing effective grant | ESTABLISHED | PROVEN | Verified one confirmed Auth identity with a prior sign-in, two effective directory rows, 14 permissions across Champion Life and SowGo, two campaign managers and one active Huntsville `internal_team` assignment. Original write receipt corroborates two directory rows, 14 permissions and two manager rows. [R14-5][r5] |
| 5.7 Tania Deer reviewed scope, audit and live login | NOT ESTABLISHED | NOT PROVEN | **Record gap.** Effective two-organization scope exceeds the recorded SowGo-only proposal. `active_reviewed_links=0` and all three matching audit counts were zero. Preview and production GETs returned CONNECT 403, exit 56. Internal access administration reconciles the reviewed scope and audit in the private access record. Tania and the Outreach acceptance engineer prove reviewed scopes and management views in her own authorized, reachable session. [R14-5][r5] |
| 5.8 Pastor Danielle Shaffer account, grant and real login | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** `auth_matches=0`, `authenticated_actor=false`, `staff_workspace_context={"grants":[],"organizations":[]}`; both Auth probes CONNECT 403. An authorized production Auth Admin creates and securely verifies the account through the approved no-email path. The `staff.manage` operator records the reviewed link, audited SowGo `outreach.view` and `outreach.manage`, and separate reviewed campaign `manage`. Danielle's own reachable session proves those surfaces. The supplied login remains in the private access record. [R14-5][r5] |
| 5.9 Pastor Chris Bessemer grant shape | ESTABLISHED | PROVEN | Two verified Huntsville assignments define `view`, `registration.view`, `registration.manage`, `registration.export` and `checkin.manage`. The package defines one Bessemer-only `outreach_coordinator` assignment from this role pattern. Synthetic generator dry run passed. [R14-5][r5] |
| 5.10 Bessemer assignment attachment and grant execution | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** `canonical_bessemer_campaign_count=0`, `legacy_source_bridge_exists=false`. Outreach engineering reconciles `bessemer_al_2026` with the installed registration and role contracts and obtains reviewed release. The authorized access operator then verifies the identity David supplies, records the audited grant and verifies the real Bessemer-only login. [R14-5][r5] |
| 5.11 Pastor Chris login input | DAVID-STEP-ONLY | DAVID-STEP-ONLY | Exact request in (d). [R14-5][r5] |
| 5.12 Minden host pastor shape | ESTABLISHED | PROVEN | `host_pastor` gives Minden roster and summary read access. Generator printed PASS for exact one-campaign shape, verified target and approver, expiry, conflict handling and audit SQL. [R14-5][r5] |
| 5.13 Minden local coordinator shape | ESTABLISHED | PROVEN | `local_coordinator` gives Minden roster visibility, corrections and check-in. Same scoped dry run PASS. Both options expire at event end, December 19 at 2 p.m. CST. Local `95 Phase C database/security checks passed`. The live attachment is verified in 6.12. [R14-5][r5] |
| 5.14 Minden host grant and real login | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Zero effective assignments and both contact/scope inputs outstanding. After (e), the authorized Auth Admin verifies the identity and the SowGo grant operator executes the reviewed audited transaction. Their acceptance engineer verifies the selected Minden-only behavior in the recipient's authorized session. [R14-5][r5] |
| 5.15 Waller account email and scope selection | DAVID-STEP-ONLY | DAVID-STEP-ONLY | Item (e) carries the exact request and both options. [R14-5][r5] |
| 6.1 Minden predecessor evidence | ESTABLISHED | PROVEN | R13-5 report recovered, archived route green, open settings, signer regression and current visitor receipt remainders quoted. The historical closure and separate error record gaps are tracked below. [R14-6][r6] |
| 6.2 Hosted /register route | ESTABLISHED | PROVEN | Archived hosted Chromium showed `302` at `https://sowgo.org/register`, then `200` at `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`, “Event Registration”. Both production deploy pointers remain current. [Chromium job][minden-ci] · [R14-6][r6] |
| 6.3 Hosted /go and /minden/ routes | ESTABLISHED | PROVEN | `https://sowgo.org/go` returned `302` to `/minden/`. Redirected and direct `https://sowgo.org/minden/` each returned `200`, “Family Fun Day”, on still-current SowGo deploy. [Chromium job][minden-ci] · [R14-6][r6] |
| 6.4 Hosted volunteer route | ESTABLISHED | PROVEN | `https://championlifefwb.com/minden-serve` returned `200`, “Minden Volunteer Application”, on still-current Champion Life deploy. [Chromium job][minden-ci] · [R14-6][r6] |
| 6.5 Campaign, consent, waiver and current intake | ESTABLISHED | PROVEN | `registration_open` campaign rev 4, attendee enabled rev 3 and volunteer enabled rev 4 for Dec 19. Public RPC returned Minden slug, Victory Park, waiver `2402b492-ba03-48b2-ac34-ca45e6a9530e` v1, media consent and initials. Published form names Living Word Minden and the installed terms match the approved Huntsville replication. [R14-6][r6] |
| 6.6 Cause of earlier generic “Registration is not open” | NOT ESTABLISHED | NOT PROVEN | **Record gap.** No matching browser error or failing RPC receipt appears in the release and visitor records. Current anonymous config read is open and runner GET stopped at CONNECT 403. Minden acceptance engineer captures the served JavaScript version, exact public config request status and safe error code if it recurs, and attaches that to the Minden route acceptance record. Any verified fix uses the existing confined production authority and release receipt procedure. [R14-6][r6] |
| 6.7 Attendee accepted in production | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Exact family form stopped at CONNECT 403, HTTP `000`, exit 56. Cloud Environment network owner enables a reachable browser and the Minden engineer runs the normal challenge and captures an accepted `R-…` receipt with two attendees and a signature on Minden's v1 by Dec 18 CST. [R14-6][r6] |
| 6.8 Parent with one minor accepted in production | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Same browser block as 6.7. Minden engineer then records the approved Parent relationship, both attendees, and matching waiver/consent signature against `d26b8337` from the same synthetic accepted receipt by Dec 18 CST. [R14-6][r6] |
| 6.9 Self with minor live guidance and data retention | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Exact site GET stopped before origin HTTP. After reachable browser, the Minden engineer records the actionable Parent or Legal guardian warning, focus, preserved completed fields, and zero submit requests or fixture rows by Dec 18 CST. [R14-6][r6] |
| 6.10 Volunteer accepted in production | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Same network boundary. Internal project email operator identifies an existing approved project-controlled inbox for the automatic receipt. Minden engineer uses the normal separate security challenge and captures `V-…`, one matching pending application and receipt outcome by Dec 18 CST. [R14-6][r6] |
| 6.11 Signer guard from current source and local repro | ESTABLISHED | PROVEN | Exact screenshot warning starts “For a waiver covering children, choose Parent or Legal guardian as the signer relationship.” Published guard returns before submission. Local `98 Phase C DOM checks passed`: Self preserves input and sends zero requests, Parent sends one household with two covered attendees. Volunteer tests passed 29 gateway/email, 17 form parity and 16 staff security checks. [R14-6][r6] |
| 6.12 Host attachment and assignment count | ESTABLISHED | PROVEN | Campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7`, SowGo tenant, Living Word Church of Minden host; `total_assignments=0`, `flagged_active=0`, `active_effective=0`, `effective_shapes=[]`. Read-only confirmation shared with R14-5. [R14-6][r6] |
| 6.13 Historical Self error and Parent retry | NOT ESTABLISHED | NOT PROVEN | **Record gap.** The warning screenshot survives, but the separate error, actual focus or retention and any Parent retry evidence are absent from the original session record. A custodian of the session export can attach any surviving screenshot, receipt or exact result to the private R14-6 record. Current behavior is covered independently by 6.8 and 6.9. [R14-6][r6] |
| 6.14 December 19 close-out statement and release disposition | ESTABLISHED | PROVEN | Published statement reports the green routes, open live proofs, Saturday Dec 19, 2026 event and a handoff-selected Friday Dec 18 CST completion target. The browser did not diagnose a current closure. No correction released and both starting production deploys remain verifiable for rollback. [R14-6][r6] |
| 7.1 Partner predecessor record and current build | ESTABLISHED | PROVEN | R13-6 final statement issued with current hosted items open and earlier PP08/PP15 historical evidence. Quoted `17 pass`, CONNECT 403 and `NotFoundException: Project not found`. GitHub current app and tests match `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`. [R14-7][r7] |
| 7.2 Interpretation of configured Partner reference | ESTABLISHED | PROVEN | Current source and two predecessor reports all pin `bkbmjisprwmkptywtmih`; runner override `unset`. GitHub policy gives `main_gate0_denies_historical_ref=true` and `main_gate0_has_partner_branch_binding=false`. These reads establish the configured values. [R14-7][r7] |
| 7.3 Partner project lifecycle and preview binding | NOT ESTABLISHED | NOT PROVEN | **Record gap.** Exact connector returned `NotFoundException: Project not found`, `error_code=INVALID_ARGUMENT`. Inventory found `visible_count=12, matching_ref=0, partner_named_count=0`. The owning Supabase organization administrator verifies project lifecycle, connector visibility and route/ref pairing from the authoritative dashboard and records the approved binding with the Partner preview owner. If using Gate 0, Shared Platform build owner must supply a reviewed dedicated binding that respects the denylist. [R14-7][r7] |
| 7.4 Partner hosted transport and fixture session | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Credential-free exact Partner health GET returned curl exit 56, `HTTP=000 CONNECT=403`; earlier Netlify scope excluded the Partner hostname. Cloud Environment owner provides scoped access to the approved Partner hostname and accepted service; preview owner supplies the route and projects operator supplies the isolated fixtures. R14-7 runs the ordered hosted pack after preflight. [R14-7][r7] |
| 7.5 Partner local suite and one-pass procedure | EXECUTED | PROVEN | `tests 17`, `pass 17`, `fail 0`, `skipped 0` on Node 24.22.3, Chromium 156.0.8078.79, HLS.js 1.6.13. One-pass run stopped at step 1. [R14-7][r7] |
| 7.6 PP08 anonymous Storage privacy and admin controls | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer captures anonymous PDF/MP4 denials and matched administrator positive controls on approved private objects. [R14-7][r7] |
| 7.7 PP09 same-tenant tagged positive controls | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer captures tenants A and B rendering their tagged designations with matching hosted rows. [R14-7][r7] |
| 7.8 PP10 untagged denials | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer captures A and B untagged denials with matched same-tenant tagged positive controls. [R14-7][r7] |
| 7.9 PP11 reciprocal tenant isolation | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer records A-to-A and B-to-B allows and A-to-B and B-to-A denials across member and partner surfaces with dual-linked independently tagged fixtures. [R14-7][r7] |
| 7.10 PP12 draft-management boundary | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer records ordinary staff draft management and the independent untagged staff participant denial. [R14-7][r7] |
| 7.11 PP13 private document delivery | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer records matched authorized digest and unauthorized app privacy with approved private objects. [R14-7][r7] |
| 7.12 PP14 tag revocation | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer records existing-session tag removal, protected resource/link disposition and recovery after restoration. [R14-7][r7] |
| 7.13 PP15 Person-link revocation | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer records existing-session synthetic Person-link revocation, fixture-scoped management denial and recovery. [R14-7][r7] |
| 7.14 PP16 publishing, tenant limits and media | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer records staff publication and rollback, matched cross-tenant draft/publish decisions, video, HLS and course receipts. [R14-7][r7] |
| 7.15 PP17 repeated event submit | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer records two normal synthetic event submits, one fixture relationship and unchanged Auth count. [R14-7][r7] |
| 7.16 PP18 tenant workflow and designation gates | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 7.3/7.4 stopped hosted execution. Partner acceptance engineer records each tenant's designation and tag rules, disabled flags and unchanged workflow counts. [R14-7][r7] |
| 7.17 Partner final hosted acceptance statement | ESTABLISHED | PROVEN | Published one statement including all 11 named hosted remainders with owners. Report validation printed `PASS exact R13 final statement and R14 test-log excerpts` and `PASS 11 hosted verdicts PP08–PP18 in order`. [Final statement][partner-final] |
| 8.1 Roddy R13 record and fixed scope | ESTABLISHED | PROVEN | R13-7 issued a final statement carrying all five hosted items open and five local canonical-fixture passes. The Nov 27 approved scope covers giving by fund, comparisons, fund totals and summary exports with no donor detail, merchant admin, credentials, refunds or staff admin. [R14-8][r8] |
| 8.2 Donor columns and summary-route defect | EXECUTED | PROVEN | **Diagnosed and fixed on branch.** Opening synthetic export showed `Donors`, `Household`, `Last Gift`; comparison failed “Expected values to be strictly deep-equal”. Reports-only route assertion failed “reports-only dashboard exposes summary CSV”. Restored reviewed blob `69ff4f049ba04140ae0e36fe2218871d8292ef80` and added the regression. Hosted confirmation remains 8.8/8.10. [R14-8][r8] |
| 8.3 Local canonical fixture proof | EXECUTED | PROVEN | `PASS dashboard fund render and $205 total`, `PASS dashboard comparison USD 205.00 / previous USD 100.00 / difference USD 105.00 / 105.00%`, `PASS gross and net reconcile independently to 20500`. All five local restricted RPC checks returned 42501. `PASS donor-detail link count 0`, `PASS synthetic ledger policy 42501`, `129 GIV-2B database/security checks passed`, `292 GIV-2B DOM/accessibility checks passed`. [R14-8][r8] |
| 8.4 Corrected immutable Roddy preview and fixture binding | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Historical deploy `6ad1c90586423e355100bf83` predates the correction; checkout preview carries opening asset; other pinned deploy lookup 404; old Supabase ref `Project not found`; build reported `context=branch-deploy files=511 backend=blocked leadership_route_present=false`. Platform preview owner must bind a ready corrected preview route to an approved isolated backend. Preview Supabase project owner supplies the same approved reports-only fixture scope, canonical organization, period and baseline. [R14-8][r8] |
| 8.5 Hosted Roddy access and route rendering | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** Both bundle-listed preview GETs returned curl 56, `HTTP=000 CONNECT=403`. Managed environment owner provides scoped egress for the exact corrected Netlify and Supabase pair from 8.4, and the acceptance engineer captures the rendered leadership route in the authorized scoped synthetic session. [R14-8][r8] |
| 8.6 Hosted giving by fund and fund totals | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 8.4/8.5 stopped hosted execution. After the named owners clear those prerequisites, the acceptance engineer captures Main $140, Youth $30, Kids $20, Outreach $15 and $205 total in the scoped dashboard. [R14-8][r8] |
| 8.7 Hosted period comparisons | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 8.4/8.5 stopped hosted execution. Preview Supabase owner supplies fixture period and baseline. Acceptance engineer captures hosted current, prior, delta and percentage. [R14-8][r8] |
| 8.8 Hosted summary CSV | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 8.4/8.5 stopped hosted execution. Platform preview owner confirms the corrected export asset. Acceptance engineer downloads the scoped CSV and reconciles gross and net independently to 20500 cents across the four fund rows. [R14-8][r8] |
| 8.9 Five hosted restricted RPC denials | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 8.4/8.5 stopped hosted execution. Once the scoped preview session is available, acceptance engineer captures individual hosted `42501` responses for donor detail, refund detail, refund mutation, merchant configuration and staff administration. [R14-8][r8] |
| 8.10 Hosted donor-detail absence | NOT ESTABLISHED | NOT PROVEN | **Diagnosed and owned.** 8.4/8.5 stopped hosted execution. Acceptance engineer verifies UI, CSV and synthetic ledger boundary in the same scoped session against the corrected asset. The isolated branch fix stands under 8.2. [R14-8][r8] |
| 8.11 Roddy final hosted verification close-out statement | ESTABLISHED | PROVEN | Published the exact five outstanding hosted lines for fund display/totals, period comparison, summary CSV, restricted RPCs and donor-detail absence with per-item owners. [Final statement][roddy-final] |
| 9.1 Consolidated verdict table and David package | EXECUTED | PROVEN | One state per item. The evidence index resolves all eight source handoffs and both candidates. Findings and the six David entries are recorded below. |
| 9.2 Fresh green checks on current main SHA | NOT ESTABLISHED | NOT PROVEN | **Record gap.** Current SHA returns 0 check runs, combined state `pending` with `statuses: []`, 0 Actions runs and one queued Netlify check suite. GitHub/Netlify repository checks owners can recover exact-SHA check history from their Checks and integration records if the supplied “10 checks passed” shorthand is to be reconciled. [Exact checks][main-checks] · [Exact suites][main-suites] |
| 9.3 Main and production state readback | ESTABLISHED | PROVEN | GitHub still advertises `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, #179 stays in integration, and both live Netlify pointers are `current` and `ready`. The full observations and published builds are below. [GitHub main][main] · [Champion Life][champion-prod] · [SowGo][sowgo-prod] |

### Additional establishment findings

| Item | State | Evidence and closing owner |
| --- | --- | --- |
| Round 14 owner final, console and confirmation-card original | NOT PROVEN | Named record gap. The targeted and listing CLI calls both returned 403 `Domain forbidden`. David or an authorized workspace member retrieves the authenticated task final and relevant evidence and provides it through the private record. |
| Round 14 owner 99-verdict table, full David list and historical check-screen display | NOT PROVEN | Named record gap. The linked GitHub branch proves the committed 99 verdicts and six David items. The authenticated owner-task record is required to verify equivalence, additions and the original finish display. David or an authorized workspace member retrieves the transcript or export. |
| Original registration preview metadata and route | NOT PROVEN | Round 14 recorded a metadata lookup 404 and proxy CONNECT 403. Both R15-1 Netlify lookups returned `Failed to fetch API: 404`. R15-3 independently reported a ready result on the archived SHA `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The Netlify preview owner reconciles the metadata discrepancy, and the authorized acceptance runner confirms the live origin response. [R14-4][r4] · [Archived deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8ff5) |
| Exact-main historical ten-check claim | NOT PROVEN | Named record gap. The exact SHA returned zero check runs, statuses and Actions runs, with one queued Netlify check suite. GitHub and Netlify repository check owners can retrieve a historical exact-SHA result. [Exact Checks API][main-checks] · [Exact suites][main-suites] |
| R14-4 live checkout hosted result | NOT PROVEN | Diagnosed and owned. Its exact GET failed before an HTTP response, and the branch names the approved runner route and checkout acceptance owner. The original scope confirmation remains David item (f). [R14-4][r4] |

### Committed David list, verbatim

#### (a) PR #178 scope decision

Should PR #178 carry only the three registration pages, or should it also carry the Huntsville safety-test update?

**Path A.** Reply **A** for Bessemer and Huntsville EN/ES HTML only. Those pages separate registration as a relationship from account access. Archived hosted Chromium evidence applies, and the squash hold marker passed simulation. Preserve Path B's candidate as an unmerged review record. [Exact Path A][path-a]

**Path B.** Reply **B** for the same pages plus the existing Huntsville safety-test update. CI permits the exact approved Bessemer edits while preserving the other Bessemer bytes, a policy future edits must account for. Archived hosted Chromium evidence applies, and the same squash hold marker passed simulation. The build payload is identical to A's. Preserve Path A's candidate as an unmerged review record. [Exact Path B][path-b]

David's November 29 05:39 CST merge authority and 09:23 CST hold authorization stand. **A** or **B** is the only remaining scope decision. For A, the repo integration/CI owner still must reconcile the two pinned blobs, clear the legacy Bessemer assertion while preserving the three-file scope, and obtain green checks. For B, the same owner must reconcile the two pinned blobs and obtain green checks. Both paths need the production-hold readback under (b). Round 14 ends with both candidates staged and #178 held before merge. [R14-3 decision record][r3]

#### (b) Netlify production build-hold readback

These four steps come from R13-4's authenticated-session procedure, carried forward for readback only. [R13-4 session procedure][r13-4]

1. Open the `championlifechurch` project, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, and filter **Deploys** to **Production**. Record the currently published live deploy ID and commit SHA. [Production Deploys][prod-deploys]
2. Open **Project configuration → Developer settings → Continuous deployment**. Capture the values under **Build settings** and **Branches and deploy contexts**. Record the production branch, Deploy Previews status and the current value of any production-only build suppression control for `main`. If the screen has no such control, report it as absent. [Project configuration][prod-config]
3. If the production-only control is unavailable, filter **Deploys** to **Production** and **Unsuccessful** and inspect historical `main` candidates `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. Record the deploy URL, production context, full commit SHA and exact skipped-for-`[skip netlify]` reason if a matching entry is present. If no entry shows those fields, report that outcome. [Deploy filtering reference][netlify-filtering]
4. Return the project name, production branch, Deploy Previews status and the production-only control value or matching historical skip evidence. Include the **Production** list showing the live deploy and whether a new production build appears. Include the screen values or log text for any field that could not be read. [Production Deploys][prod-deploys]

#### (c) Isolated Netlify draft upload

This is the staged Round 13 procedure with its original pinned CLI and deploy message. Its checksum and unpack step ran successfully here. [R13-8 staged upload][r13-8]

1. Download the ZIP with GitHub’s **Download raw file** control. Run `npx --yes netlify-cli@27.20.1 status` in a terminal with Node.js 22.13.0 or later. If authentication is needed, run `npx --yes netlify-cli@27.20.1 login` and approve it in your Netlify session. [Registration draft ZIP][archive]
2. Open the isolated project and confirm `champion-life-unified-outreach-acceptance` with site ID `d0881861-fcf6-4b7a-99ce-57802983f986`. [Project Deploys][acceptance-project]
3. From the download directory, verify the hash and unpack into a fresh directory.

   ```sh
   printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
     'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
   draft_dir="$(mktemp -d)" &&
   unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
   cd "$draft_dir"
   ```

4. Upload from that directory with the explicit draft flag.

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message "R13-8 registration acceptance 34b1bdce 4abee81f"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url`, and `logs` from the JSON. Confirm **Ready** and draft status in Deploys and open the unique `deploy_url`. If the CLI reports an error or returns no ID, check Deploys for the exact message before retrying.
6. Open `/bessemer/`, `/huntsville/`, and `/huntsville/es/` on the draft permalink. At desktop and mobile widths, verify the forms and both Huntsville language links. Confirm the headers contain `X-Robots-Tag: noindex, nofollow` and `connect-src 'none'`. For an optional submit check, use synthetic values and confirm the localized failure message and zero registration or Auth requests in the browser Network panel. Record the three route outcomes and draft ID. Leave the deploy in draft.

#### (d) Pastor Chris

David input needed: the login/Auth email for Pastor Chris (Bessemer).

#### (e) Minden host grant

David input needed: the Waller account email for Living Word Minden.

- `host_pastor` gives read-only Minden roster and summary access.
- `local_coordinator` gives Minden roster visibility, corrections and event check-in.

Choose one role. The grant is limited to campaign `d26b8337` and expires December 19 at 2 p.m. CST. [R14-5 grant package][r5]

#### (f) Preview access confirmation from R14-4

The scoped tool returned `INVALID_ARGUMENT`, “Could not verify the selected instance. No settings changed.” David’s running task session owns this R14-4 procedure. [R14-4][r4]

1. Open the **Round 14 Codex task** on Codex desktop in David's session. Open its **Cloud Environment** approval card if visible. If there is no card, open the running task's **Environment settings → Network access** when offered. Verify that the screen refers to this running task and its `championlife` environment.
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

The live giving switch is outside Round 14. Will’s written multi-MID confirmation, David’s secure key entry, a genuine sandbox run and reconciliation remain gated and untouched. GiveHub stays live.

[r14-9]: https://github.com/eaglevisiondigital/championlife/blob/c88fb8d075c955374fa7c800bc8d550f7f67e00b/docs/acceptance/round-14/r14-9-consolidation.md
[r1]: https://github.com/eaglevisiondigital/championlife/blob/17ca649ced9410a06c1eb1410fac85a56c41c82c/docs/acceptance/round-14/r14-1-round13-establishment.md
[r2]: https://github.com/eaglevisiondigital/championlife/blob/215f1bc264574428413705c0581acc4c18c3b6d9/docs/acceptance/round-14/r14-2-pr179-completion.md
[r3]: https://github.com/eaglevisiondigital/championlife/blob/3ffc7511e3def452a3d466a6fbeb1259e59ae2c3/docs/acceptance/round-14/r14-3-pr178-scope-paths.md
[r4]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md
[r5]: https://github.com/eaglevisiondigital/championlife/blob/3bc0c741226a53e1efd1142c8fe29932c8673840/docs/acceptance/round-14/r14-5-named-access.md
[r6]: https://github.com/eaglevisiondigital/championlife/blob/1cdb796a43e2bb62c21e5cde995780680a666c9d/docs/acceptance/round-14/r14-6-minden-closeout.md
[r7]: https://github.com/eaglevisiondigital/championlife/blob/d518db35932fc90190b4b9932b43c6716675babd/tools/partner-platform-preview/acceptance/R14-HOSTED-ACCEPTANCE.md
[r8]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md
[path-a]: https://github.com/eaglevisiondigital/championlife/commit/c487842c3819117e67c7af639b25d7db69c2cb75
[path-b]: https://github.com/eaglevisiondigital/championlife/commit/d6f4f104e86746b992710e1f417eda6d5a4ca13b
[repo]: https://github.com/eaglevisiondigital/championlife
[p178]: https://github.com/eaglevisiondigital/championlife/pull/178
[p179]: https://github.com/eaglevisiondigital/championlife/pull/179
[p180]: https://github.com/eaglevisiondigital/championlife/pull/180
[p181]: https://github.com/eaglevisiondigital/championlife/pull/181
[integration-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0d6b934ca9d250a75ceb0c
[gate-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739224/job/141848084272
[outreach-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739197/job/141848083830
[nmi-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46418739423/job/141848084161
[registration-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[minden-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1
[partner-final]: https://github.com/eaglevisiondigital/championlife/blob/d518db35932fc90190b4b9932b43c6716675babd/tools/partner-platform-preview/acceptance/R14-HOSTED-ACCEPTANCE.md#final-hosted-acceptance-statement
[roddy-final]: https://github.com/eaglevisiondigital/championlife/blob/a30b09a3eb97ecb8c4036332af064c2a4ca75f64/docs/acceptance/round-14/r14-8-roddy-hosted.md#3-final-hosted-close-out
[r13-4]: https://github.com/eaglevisiondigital/championlife/blob/0262adc00d86a692aef25440003d5fd6af135c23/docs/acceptance/round-13/r13-4-registration-hold.md#outstanding-decision-and-session-procedure
[r13-8]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/R13-8-reverification.md
[archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[acceptance-site]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[acceptance-project]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[prod-deploys]: https://app.netlify.com/projects/championlifechurch/deploys
[prod-config]: https://app.netlify.com/projects/championlifechurch/configuration/deploys
[netlify-filtering]: https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#find-a-deploy
[nmi-config]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/assets/js/nmi-giving-config.js
[main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[main-checks]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/check-runs
[main-status]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/status
[main-actions]: https://api.github.com/repos/eaglevisiondigital/championlife/actions/runs?head_sha=34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[main-suites]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/check-suites
[p180-checks]: https://api.github.com/repos/eaglevisiondigital/championlife/commits/dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb/check-runs
[champion-prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sowgo-prod]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
