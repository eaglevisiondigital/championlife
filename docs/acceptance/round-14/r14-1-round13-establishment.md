# R14-1 · Round 13 establishment

## 1. Opening GitHub readback

`git ls-remote origin` returned the following full SHAs. Each of the required fourteen branch and PR heads agrees with the bundle's stated SHA or prefix. The bundle abbreviated PR #179's original branch name. GitHub supplies the full name below and returns the same SHA under `refs/pull/179/head`. [Repository](https://github.com/eaglevisiondigital/championlife)

| GitHub ref | SHA |
| --- | --- |
| `main` and remote HEAD | `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` |
| `codex/sowgo-dashboard-verification-20261129` | `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` |
| PR #178 head and `codex/registration-relationship-only-20261128` | `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` |
| PR #179 head and `codex/r2-7-sowgo-hosted-20261129` | `1349171af7593e781c00103c93e356b3014b5b1a` |
| `r13-1-round12-establishment` | `59d6fdef1fd6b18f0c21e1551157f58c2f664fe5` |
| `r13-2-checkout-verification` | `2b9906193423e8879f24a71addf36d2d0824c8bb` |
| `r13-3-sowgo-readiness` | `2fb2053327b723835a11e71fb143bc82d792f899` |
| `r13-4-registration-hold` | `0262adc00d86a692aef25440003d5fd6af135c23` |
| `r13-5-minden-closeout` | `c53e726243655a4a733f825d8fd9dfa105dc1589` |
| `r13-6-partner-acceptance` | `e0ec3ecee9a134be6e0292539d4ab8af55642873` |
| `r13-7-roddy-acceptance` | `0f9ddd8b1da8ac28e8f695edc866dd691a1182df` |
| `r13-8-netlify-package` | `76f2361beed36d9629fabd8a5313cd0859802ad2` |
| `r13-9-named-access` | `0af443f7b382223282f6aabf20c8607cee835642` |
| `r13-10-consolidation` | `84773c23baeea6aba31ba02d85ba7be5e7ca452e` |

GitHub reports #178 open and non-draft with four changed paths, including the three registration HTML files and the safety test. The bundle gave three paths as the current scope. Three HTML files is the prepared exclusion option. #179 reads merged into the named integration branch at `a5b87829`. #180 reads merged into `main` at `34b1bdce`. A separate read of the named Partner Platform build branch `dev/partner-platform-20261129` returned `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`; the bundle's `6c5b1f2c` was an older build-head value. R13-6 identifies `1d23f7e1` as its test source. [PR #178][pr178] · [PR #179][pr179] · [PR #180][pr180] · [Partner Platform build branch](https://github.com/eaglevisiondigital/championlife/tree/dev/partner-platform-20261129) · [R13-6][r13-6]

The owner task lookup exited `1`. The document search of supplied and shared files found the task ID only in the Round 14 bundle. The exact owner-task final and any differences between it and the GitHub records are a record gap. David or a workspace member with access to the task can supply the authenticated transcript or export. The quoted sources below are content recovered from the GitHub refs displayed above or specifically identified predecessor records.

```text
codex cloud status 6b0cf5aa-9a7c-83ea-a980-0f6dbee43011
Error: http error: get_task_details failed: GET https://chatgpt.com/backend-api/wham/tasks/6b0cf5aa-9a7c-83ea-a980-0f6dbee43011 failed: 403 Forbidden; content-type=text/plain; body=Domain forbidden
```

## 2. R13-1 and R13-4

### R13-1 · Integration readiness and acceptance gate

R13-1 recorded the integration head, proposed combined tree, test output and stop as follows. [R13-1][r13-1]

> - `main` contains `c50b2eafa66a0de36b643efdb0c263828c6d60e1` (Apply approved household consent to Minden preregistration) and `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` (Integrate default-disabled multi-fund checkout). The integration branch contains `01c65cd9007eb8671c41e633e7d25dbd1f9f2e0b` (Verify reciprocal SowGo city dashboard isolation) and `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` (Verify SowGo dashboards on the existing hosted preview). GitHub reports divergence of two commits in each direction. [GitHub comparison](https://github.com/eaglevisiondigital/championlife/compare/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b...a5b87829c01e40ed2e0c8955ee72bc6d404d1a83)
> - `git merge-tree --write-tree --name-only` exited `0` with tree `b6ede1f32267325ca754826b81101f9da486bacb`. The tree differs from `main` only in the hosted workflow, the Huntsville registration test, the hosted dashboard browser test, and the public-route browser test. `git diff --check` on the proposed tree exited `0`.
> - On that proposed combined tree, no changed paths intersected either NMI protected manifest. `npm test --prefix tools/backend-tests` exited `0`, including `59 Gate0 composition/build checks passed`. The separate local Huntsville registration and safety tests returned `61 Huntsville registration checks passed` and `66 minimal migration safety checks passed`. The frozen NMI suite exited `0`, including the default-disabled checkout guard and zero provider network calls.
> - GitHub returned zero PR workflow runs and zero combined-status entries on the integration head. No open integration-to-main PR was found. A main-targeted PR can trigger Isolated Outreach, NMI Friday Integration, and Shared Platform Gate 0. The dedicated hosted workflow listens only to a PR targeting the integration branch and requires the original feature head. It offers no push or manual trigger. [Hosted workflow](https://github.com/eaglevisiondigital/championlife/blob/a5b87829c01e40ed2e0c8955ee72bc6d404d1a83/.github/workflows/sowgo-hosted-dashboard.yml)
> - `npm test --prefix tools/backend-tests` exited `0` on the exact integration checkout. The separate Huntsville run exited `0` and printed `61 Huntsville registration checks passed`, including reciprocal exclusion and direct-link denial for Huntsville-only and Minden-only fixtures. The full local run also printed `94 Phase C DOM checks passed` and `95 Phase C database/security checks passed`.
> - The exact integration checkout passed Node syntax checks for both hosted scripts. Running the dashboard script with Chromium exited `1` at `page.goto: net::ERR_TUNNEL_CONNECTION_FAILED` on the pinned deploy. The route script exited `1` with the same error for all four recorded routes. A direct HTTPS GET to the pinned preview exited `56` with `CONNECT tunnel failed, response 403` and HTTP `000`. This runner lacks `pg_config` for the workflows' native PostgreSQL jobs.
> - The integration completion stops before merge. The gate requires a fresh GitHub CI path covering the integration candidate and a hosted browser runner with effective HTTPS access to the exact pinned deploy and route hosts.

The dashboard target was the staff registration preview at immutable deploy `6b0c22ecd8ca064a7ef8ff5`. R13-3 identified the first blocked staff GET and public `/register`, `/go`, `/minden/` and `/minden-serve` GETs. R13-1 preserved the Chromium error text and exit outcome. Its checked-in document contains no raw per-route Chromium logs. The exact owner-task console and any further route-level lines remain with the owner record. R14-2 owns fresh CI and hosted completion evidence. [R13-1][r13-1] · [R13-3][r13-3]

R13-10 quotes the Round 13 response as “The confirmation did not complete. No settings changed.” The bundle places the approval-card clearance at 22:41 CST. The prior Round 11 quote preserved by R13-2 used `6b0c8eaae33973bf3155440--championlifechurch.netlify.app`. Netlify associated the verified PR #180 deploy with `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`, the host named in the Round 14 bundle. R13-2 probed both and recorded exit 56, CONNECT 403, and HTTP 000 on each. The exact Round 13 approval-card text and per-host applied settings are missing from accessible sources. David or the workspace record owner can supply the original task record. R14-4 owns the current access result. [R13-2][r13-2] · [R13-10][r13-10]

### R13-4 · Scope, hold and protected inventory

The R13-4 scope extraction quotes the two options from the prior consolidation. No selection appears in R13-4, the R13-10 David list or the PR discussion reported by R13-4. [R13-4][r13-4] · [R13-10][r13-10]

> **Include `tools/backend-tests/huntsville-minimal-safety.test.mjs`.** The test continues to enforce exact equality with the Bessemer baseline except for the three reviewed reader-link changes and the relationship-only registration edits. Current test output was `66 minimal migration safety checks passed`.
>
> **Exclude `tools/backend-tests/huntsville-minimal-safety.test.mjs`.** The application diff contains only the three registration HTML files. The old exact Bessemer assertion would remain and rejects the relationship-only edits. Combining the three HTML files with the unchanged main test returned exit 1 and `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at that test's line 53. Exclusion requires separately resolving the assertion and obtaining a green head before merge.

The recorded mechanism outcomes were as follows. [R13-4][r13-4]

> 1. Production build settings. The tracked `netlify.toml` has a normal build command and no production ignore rule. Netlify's connected project record does not expose live build settings. Direct read-only requests to the site configuration API and dashboard both ended at `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000`.
> 2. Branch/deploy controls. The connected records establish the production branch and ready previews. Live branch controls could not be read back. Netlify documents the build-status stop as site-wide. [Build status](https://docs.netlify.com/build/configure-builds/stop-or-activate-builds/)
> 3. Deploy lock. The currently published deploy returned `locked: null`. The documented lock stops automatic publication while builds still run. [Deploy locks](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#locked-deploys)
> 4. Production skip marker. GitHub main commit `34b1bdce` carried `[skip netlify]` and the current published deploy predates it. The retrieved deployment list has no production skip tied to that commit. The unsuccessful list exposed production skips `6b032ba10da4112d6bdda671` and `6b0328a092d58db9dfb944ad`, but their commits `2cd4525b` and `2cab1bd8` do not carry the marker, and both records reported `skipped_log: null`. No production-specific hold has been proven. [PR #180 merge](https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b) · [First unrelated skip](https://app.netlify.com/projects/championlifechurch/deploys/6b032ba10da4112d6bdda671) · [Second unrelated skip](https://app.netlify.com/projects/championlifechurch/deploys/6b0328a092d58db9dfb944ad)

The current-main merge tree was `d07e816a3947fc6b5fc5707120e43da81d7a3106`. R13-4 recorded the failure and diagnosed the protected inventory. [R13-4][r13-4]

```text
AssertionError [ERR_ASSERTION]: Protected production file: bessemer/index.html
actual:   7351ff55988644cf4fd53c9ce30375c211e55dc1
expected: b4406aa63b0e2b2832b5ed74f43b2bdea69df35f
at verifyIntegrationInventory (tools/backend-tests/nmi-integration-inventory.mjs:68:15)
```

PR #180's migration helper imports the inventory check and applies a fixed Git blob hash to each of 449 protected files. The registration change intentionally changes two paths in that inventory, `bessemer/index.html` and `huntsville/index.html`. The resulting integration suite fails on that candidate. A reviewed, narrowly scoped reconciliation of the protected expectations is required outside the existing four-file PR scope. [Inventory implementation](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/nmi-integration-inventory.mjs#L49) · [Protected source inventory](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/backend-tests/fixtures/nmi-current-main-protected.json)

> Squash merge requires the recorded scope ruling, authenticated production-build hold evidence, and a green candidate on current main after reconciliation of the protected source inventory. An exclusion decision also requires resolving the older Bessemer assertion for the three-file candidate.

R14-3 owns the two candidate paths and hold proof. David owns the open include/exclude choice and the authenticated hold readback if engineer-side settings remain unavailable. [Four authenticated steps][registration-r13-session]

## 3. R13-3, R13-5, R13-6 and R13-7

### R13-3 · Three real-session remainders

R13-3 gives the authorized-session and Minden reconciliation instructions verbatim below. R13-10 records open outcomes for all three real sessions. Its labels are Huntsville, approved-scope/cross-city, and Minden-only. The linked R12-3 names Robert Conover and Kelsea Johnson. R14-2 owns the fresh real-session remainders. [R13-3][r13-3] · [R13-10][r13-10] · [Named R12-3 checklist][r12-sowgo-session]

> 4. In each authorized staff account's own session, compare the approved campaign assignments with the dashboard picker and capture aggregate registration and separate check-in totals for assigned campaigns. Using the selected preview's campaign identifiers from authorized configuration, confirm the application denies normal navigation outside the approved scope and displays no registration records or totals. Check Huntsville-to-Minden and Minden-to-Huntsville separately. Count cross-city rendering only for an account approved for both cities.
> 5. After the Minden intake handoff returns accepted attendee and volunteer records, reconcile the attendee proof to the Minden registration dashboard and the volunteer proof to the relevant volunteer workspace in an authorized Minden staff session. Record acceptance references and before-and-after counts without copying visitor records.

The exact named checklist in R12-3 reads as follows. Original Round 13 task wording with names remains a transcript gap. [Named R12-3 checklist][r12-sowgo-session]

> 1. **Robert Conover:** Confirm the approved Huntsville grant is present through authorized access administration. In his authorized staff session on the pinned `/staff-outreach-registration.html`, record successful sign-in, the Huntsville picker entry, the campaign and separate check-in totals, and the direct Minden link's access-unavailable result with zero records and totals.
> 2. **Kelsea Johnson:** In her authorized staff session on the same dashboard, compare the picker with her approved assignments, record the headings and totals for every permitted city, and capture the denial and absence of records and totals for direct links outside her scope. Record cross-city rendering only if both cities are approved.
> 3. **Authorized Minden-only staff session:** After R12-5 establishes accepted attendee and volunteer records, open the same dashboard, reconcile Minden's registration totals and the relevant volunteer workspace against their respective acceptance records, and capture denial and zero records or totals on the direct Huntsville link.

R13-10 additionally recorded “Current access read-back found no assignment” for the Huntsville session. The historical readback found a verified identity and prior sign-in, and left the original invitation send unverified. [R13-10][r13-10] · [R12-3][r12-sowgo-session]

### R13-5 · Minden proofs and signer relationship

R13-5 recorded the deployed sources and campaign state, local signer behavior, and failed fresh route transport. [R13-5][r13-5]

> Round 13 verified that Netlify still serves the same production deploys. SowGo serves `e778cf0a999be530a1648a45c8cb8217e719fdb7` from `6b0c4e1365298161d49aa47d`. Champion Life serves `c50b2eafa66a0de36b643efdb0c263828c6d60e1` from `6b0c4de11dd24fb07cc5c9ef`. The relevant Champion Life form and intake sources match the Round 13 opening main at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. [SowGo deploy](https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d) [Champion Life deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef)
>
> The production campaign and its public configuration returned an open attendee window, a separately enabled volunteer application, the Minden slug, and waiver version 1 with required media consent and initials. Living Word Minden is the event host and Victory Park is the venue. The deployed form's Self relationship guard intentionally stops the submission when the waiver covers a minor and directs the visitor to the signer field. The isolated regression confirms that this guard preserves the fields and that selecting Parent sends the expected payload and renders confirmation with a synthetic response. The live challenge and accepted records remain open. [Published form controller](https://github.com/eaglevisiondigital/championlife/blob/c50b2eafa66a0de36b643efdb0c263828c6d60e1/assets/js/outreach-registration-form.js#L43-L52)
>
> The managed execution dry run reached the network boundary on the first public GET. All three SowGo paths and both Champion Life intake paths returned HTTP `000` with `CONNECT tunnel failed, response 403`. The earlier public Chromium job independently recorded the navigation below, and its production deploys remain current. [Public Chromium output](https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629#step:6:1)

| Starting route | Recorded route and heading |
| --- | --- |
| `https://sowgo.org/register` | `302` to `https://championlifefwb.com/outreach-register.html?campaign=minden-2026`, then `200`, “Event Registration” |
| `https://sowgo.org/go` | `302` to `https://sowgo.org/minden/`, then `200`, “Family Fun Day” |
| `https://sowgo.org/minden/` | `200`, “Family Fun Day” |
| `https://championlifefwb.com/minden-serve` | `200`, “Minden Volunteer Application” |

The attendee and volunteer checks remained open. The required receipt prefixes are `R-…` and `V-…`. The following items come from the committed Round 13 consolidation. [R13-5][r13-5] · [R13-10][r13-10]

> **Minden original closure and corrected Parent outcome · NOT ESTABLISHED**
>
> Current open campaign and the pre-network Self-with-minor guard explain the observed warning. Historical closure cause and an accepted corrected Parent live attempt remain unverified. Engineer investigates new browser and gateway evidence after the controlled visitor attempt. [R13-5][r13-5]

> **Minden fix and release disposition · ESTABLISHED**
>
> Current campaign and production build reads support leaving the existing release in place. Champion Life remains on `6b0c4de11dd24fb07cc5c9ef`, SowGo on `6b0c4e1365298161d49aa47d`. [R13-5][r13-5]

> **Minden attendee submission · NOT ESTABLISHED**
>
> Engineer and authorized visitor runner capture a live synthetic `R-…` receipt and reconcile the campaign row, both attendees and waiver. [R13-5][r13-5]

> **Minden volunteer submission · NOT ESTABLISHED**
>
> Engineer and authorized visitor runner use a project-controlled mailbox, capture a live synthetic `V-…` receipt and reconcile the pending campaign application. [R13-5][r13-5]

> **Minden Self with minor, live · NOT ESTABLISHED**
>
> Local test showed guidance, focus, retained fields and zero submit calls. Capture the same evidence and reconcile zero accepted rows for the live fixture. [R13-5][r13-5]

> **Minden Parent with minor, live · NOT ESTABLISHED**
>
> Local mock confirmed one case with both covered attendees and the approved waiver. Capture real challenge, receipt and campaign-scoped Parent signature read-back. [R13-5][r13-5]

> **Minden local regression and runbook · ESTABLISHED**
>
> 98 DOM, 95 database/security, 32 intake gateway, 29 volunteer gateway/email, 17 volunteer form and 16 staff checks passed. The deployed runbook already requires `/register` and `/registration` retargeting and `/go` verification. [R13-5][r13-5]

The tests committed by R13-5 identify these four synthetic assertions. R13-10 records 98 DOM checks for the local suite. [R13-5 test source](https://github.com/eaglevisiondigital/championlife/blob/c53e726243655a4a733f825d8fd9dfa105dc1589/tools/backend-tests/outreach-registration.dom.mjs) · [R13-10][r13-10]

```text
Minden Self plus minor shows actionable signer guidance and focuses the signer field
Minden Self plus minor sends no request and preserves every entered field
Minden correction to Parent sends one household for the pinned waiver with both attendees covered
Minden Parent plus minor renders the confirmation from an accepted synthetic gateway response
```

The previous release IDs are `6b0c4de11dd24fb07cc5c9ef` on Champion Life and `6b0c4e1365298161d49aa47d` on SowGo. R13-5 recorded the decision to keep that release in place. R14-6 owns the historical closure diagnosis if evidence becomes available and the fresh route, attendee, volunteer and signer checks. [R13-5][r13-5] · [R13-10][r13-10]

### R13-6 · PP08–PP18 acceptance statement

R13-6 records `curl: (56) CONNECT tunnel failed, response 403`, `HTTP=000 CONNECT=403` and the independent connector error `NotFoundException: Project not found`. The local run recorded the following counts. [R13-6][r13-6]

```text
✔ PP08 local: bucket and exact object hidden, with service-role controls (30.294936ms)
✔ PP15 local: account link revocation and cross-person substitution (11.72313ms)
✔ local Chromium: preview opens PDF, MP4 and HLS, loads course and registers (1250.278359ms)
✔ local Chromium: ordinary staff create, upload, edit lessons and publish for participants (3670.084203ms)
ℹ tests 17
ℹ pass 17
ℹ fail 0
ℹ skipped 0
```

The committed final hosted acceptance statement reads as follows. R14-7 owns fresh per-case hosted checks. [R13-6][r13-6]

> PP08, PP09, PP10, PP11, PP12, PP13, PP14, PP15, PP16, PP17 and PP18 are each **NOT ESTABLISHED** for current hosted acceptance. The ordered run stopped at the common transport gate before any hosted case action. Each case needs an authorized preview runner with HTTPS egress to the pinned project and the secure project and fixture access in steps 1–3, followed by its individual receipt in step 4. PP08 and PP15 retain historical hosted PASS baselines and both passed the Round 13 local regression. The remaining historical observations are recorded per case above.

### R13-7 · Roddy canonical fixture close-out

R13-7 records the local fixture run as exit 0. The output follows. [R13-7][r13-7]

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

The committed final hosted close-out reads as follows. R14-8 owns current hosted acceptance. [R13-7][r13-7]

> **Round 13 hosted close-out.** All five items remain NOT ESTABLISHED for the $205 canonical fixture. Local checks passed across every item. The current environment denied preview access at the proxy, and the immutable candidate and preview fixture session still require verified bindings.

## 4. R13-8 and R13-9

### R13-8 · ZIP digest, archive inventory and visibility

The full digest and repository-visibility statement both appear in the committed report. Current GitHub metadata independently reports `visibility: public`. [R13-8][r13-8] · [Repository](https://github.com/eaglevisiondigital/championlife)

> The registration acceptance ZIP is staged for the isolated Netlify project. It is 1,637,959 bytes and has SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`.
>
> GitHub reports `eaglevisiondigital/championlife` as public.

```text
source_payloads_equal_git_c50b2eafa66a0de36b643efdb0c263828c6d60e1=13/13
source_payloads_equal_git_34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b=13/13
round_2_entry_path_and_order_match=18/18
zip_integrity=PASS manifest_payload_hashes=17/17
backend_config_null_csp_headers_robots_credentials_route_links=PASS
current_tree_rebuild_payload_bytes=17/17 manifest_diff=source_only
round_4_and_pinned_rebuild_complete_archive_bytes_identical=PASS
retained_zip_size=1637959
retained_zip_sha256=4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601
```

The archive entry names and order match the Round 2 inventory. [Round 2 archive](https://github.com/eaglevisiondigital/championlife/blob/3b41887e0009f65d5bdc4735e81b2fec3ed646dc/docs/acceptance/r2-5/global-propel-registration-draft.zip)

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

R14-4 owns the fresh ZIP and settings readback. The committed six-step isolated draft upload belongs to David. [R13-8][r13-8]

### R13-9 · Named account execution

R13-9 identifies the accounts by order in the handoff. The explicit named R12-9 records and R13-10 account rows link Tania Deer to the existing grant and Danielle Shaffer to the unmatched identity. Round 13 verified Tania’s existing grant and continued to leave Danielle pending. [R13-9][r13-9] · [Named R12-9 record][r12-named] · [R12-9 grant receipt][r12-grant] · [R13-10][r13-10]

> The original Round 12 task was unavailable (`403 Forbidden`, `Domain forbidden`). The Round 12 branch contains both the initial proposed scope and a subsequent execution record. A fresh read-only production check corroborated the subsequent existing-grant record. The effective grant exceeds the initial SowGo-only proposal, and the expected staff-access audit remains unverified. Review the authorization and audit in the approved access administration channel. [Round 12 branch](https://github.com/eaglevisiondigital/championlife/tree/r12-9-named-access)
>
> The second supplied identity lookup returned zero matches. Both the production Auth health request and the Auth dashboard request returned `curl: (56) CONNECT tunnel failed, response 403` and `HTTP=000 CONNECT=403`. The current connector exposes SQL. The remaining capability is an approved server-side production Auth Admin context with no-email creation, followed by verified identity, a reviewed account link and an audited grant in the authorized access operator's session. Read back the active SowGo directory entry, the reviewed `outreach.view` and `outreach.manage` keys, and the separate campaign-management capability as approved. The audited editor requires an active reviewed account link and `staff.manage` for the acting account. [Auth Admin API](https://supabase.com/docs/reference/javascript/auth-admin-createuser) · [Audited staff editor](https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/supabase/migrations/20260928172557_people_staff_v1.sql#L319)

R13-10 records the scope and audit finding as “The installed scope exceeds the earlier staged scope. The fresh read-back returned zero reviewed account links and zero matching staff-access audit events.” R12-9’s existing-grant write receipt reported `staff_assignments_created=2`, `permissions_created=14`, `outreach_managers_created=2`. Round 13 corroborated that grant through read-only production verification. R14-5 owns scope/audit verification and the approved Auth Admin and audited grant path for Danielle. The original Round 13 owner-task per-account wording remains a record gap. [R13-10][r13-10] · [R12-9 grant receipt][r12-grant]

## 5. R13-10 table and David list

The committed Round 13 final state contains 68 rows, with 26 ESTABLISHED, 40 NOT ESTABLISHED and two DAVID-STEP-ONLY. The appendix reproduces its table, list and link definitions verbatim. The committed David list maps to all five bundle items. Item (a) is the #178 scope choice, (b) is the production-build hold readback, (c) is the isolated Netlify draft upload, (d) is Pastor Chris’s login/Auth email, and (e) is the Waller account email and role choice. The committed list contains zero additional items. The original owner-task table and list still require the task transcript to verify whether the wording matches or another item appeared there. [R13-10][r13-10]

## 6. Round 13 disposition and closing owner

| Item | State | Evidence and closing owner |
| --- | --- | --- |
| Original Round 13 owner task final, detailed console and task-only wording | NOT ESTABLISHED | CLI exit 1, HTTP 403 `Domain forbidden`. David or a workspace member with task access supplies an authenticated transcript or export. |
| Ten Round 13 evidence branches and opening refs | ESTABLISHED | All published refs read back directly from GitHub in §1. |
| #179 integration squash | EXECUTED | Earlier squash at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83` into integration. [PR #179][pr179] |
| #179 conflict-free combined tree and local checks | ESTABLISHED | `b6ede1f32267325ca754826b81101f9da486bacb`; 61 registration, 66 safety, and 59 Gate 0 composition checks. [R13-1][r13-1] |
| #179 fresh hosted CI, browser output and completion into main | NOT ESTABLISHED | Zero integration workflow runs and combined statuses, browser exit 1 `ERR_TUNNEL_CONNECTION_FAILED`. R14-2 owns fresh acceptance and CI. [R13-1][r13-1] |
| #179 real sessions for Robert, Kelsea and Minden | NOT ESTABLISHED | Committed generic remainders and prior named checklist recovered in §3. R14-2 owns current checks after grants and Minden receipts are verified. [R13-3][r13-3] · [R13-10][r13-10] |
| #178 historical hosted frontend acceptance | ESTABLISHED | Archived Chromium job `141367651942` passed for three byte-identical forms. [Archived job][registration-ci] |
| #178 current-main integration and hold mechanisms | NOT ESTABLISHED | Fixed protected hashes caused `Protected production file: bessemer/index.html`; no production-only hold proof. R14-3 owns both candidate paths and evidence. [R13-4][r13-4] |
| #178 include or exclude scope | DAVID-STEP-ONLY | David chooses the safety-test scope. [R13-4][r13-4] |
| Netlify build-hold readback | DAVID-STEP-ONLY | R14-3 and R14-4 verify the engineer-side proof path and retain the four authenticated steps. [R13-4][r13-4] |
| #180 code-only squash | EXECUTED | GitHub records the earlier squash into main at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. [PR #180][pr180] |
| #180 default-disabled state and isolated local checkout | ESTABLISHED | 511 identical production files, local browser three captured designation legs, receipt `15500`, zero provider network calls. GiveHub wiring had an empty diff. [R13-2][r13-2] |
| #180 hosted checkout | NOT ESTABLISHED | CONNECT 403 before rendering. R14-4 owns the scoped hosted checkout rerun. [R13-2][r13-2] |
| Round 13 Netlify access confirmation | NOT ESTABLISHED | Committed R13-10 recorded “The confirmation did not complete. No settings changed.” The bundle places the approval-card clearance at 22:41 CST. R14-4 owns current confirmation or the exact remaining operator steps. [R13-10][r13-10] |
| Minden route proof, current open state and local signer behavior | ESTABLISHED | Archived hosted route outputs, current production and open-campaign reads, and local Self/Parent behavior are in §3. [R13-5][r13-5] · [R13-10][r13-10] |
| Minden fresh route, historical closure cause, live attendee/volunteer and signer receipts | NOT ESTABLISHED | Fresh HTTP 000/CONNECT 403 and no accepted visitor receipt. R14-6 owns the fresh run and cause or evidence gap. [R13-5][r13-5] |
| PP08–PP18 close-out record and local checks | ESTABLISHED | Final statement in §3 and `17` pass, `0` fail. [R13-6][r13-6] |
| PP08–PP18 current hosted | NOT ESTABLISHED | Preview CONNECT 403 and exact project `NotFoundException: Project not found`. R14-7 owns access and per-case hosted receipts. [R13-6][r13-6] |
| Roddy close-out record and canonical local checks | ESTABLISHED | Final statement in §3 and canonical $205 local fixture. [R13-7][r13-7] |
| Roddy five current hosted checks | NOT ESTABLISHED | Preview CONNECT 403 and immutable candidate/fixture bindings unverified. R14-8 owns matching candidate, authorized session and evidence. [R13-7][r13-7] |
| Netlify package and visibility | ESTABLISHED | Full digest and 18 paths recovered in §4. GitHub visibility public. [R13-8][r13-8] |
| Netlify draft upload | DAVID-STEP-ONLY | Site `d0881861-fcf6-4b7a-99ce-57802983f986` and committed six-step procedure. [R13-8][r13-8] |
| Tania Deer existing installed grant | EXECUTED | Prior execution receipt and Round 13 readback corroborated grant across Champion Life and SowGo. [R12-9 grant receipt][r12-grant] · [R13-9][r13-9] |
| Tania scope/audit and Danielle Auth/grant | NOT ESTABLISHED | Tania's current scope exceeds the original proposal and the audit and reviewed links are absent from the readback. Danielle's Auth lookup returned zero. R14-5 owns the approved access operator and Auth Admin checks. [R13-9][r13-9] · [R13-10][r13-10] |
| Pastor Chris login/Auth email | DAVID-STEP-ONLY | Account email due from David. R14-5 owns the separate scoped installation remainder. [R13-9][r13-9] |
| Waller account email and role | DAVID-STEP-ONLY | David provides the family-supplied account email and selects `host_pastor` or `local_coordinator`. R14-5 owns the account pack and R14-6 owns campaign acceptance evidence. [R13-9][r13-9] |
| R13-10 committed 68-row table and action list | ESTABLISHED | Text recovered in full from `84773c23baeea6aba31ba02d85ba7be5e7ca452e`. Exact owner-task version remains with the record owner. [R13-10][r13-10] |

## Appendix · Verbatim committed R13-10 table and action list

## Round 13 final state

| Item | State | Evidence or remaining work |
| --- | --- | --- |
| #178 conditional squash | NOT ESTABLISHED | Open at `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f`. Scope decision, production-only hold proof and a green combined tree remain required. [R13-4][r13-4] |
| #178 exact-head checks | ESTABLISHED | Four successes. The fifth, `Pages changed - championlifechurch` (`141368687337`), was neutral with “All files already uploaded by a previous deploy with the same commits.” [R13-4][r13-4] |
| #178 archived hosted frontend acceptance | ESTABLISHED | Archived Chromium exercised Bessemer EN, Huntsville EN and Huntsville ES with HTTP 200, synthetic error and retry, correct relationship inserts and zero OTP, storage or external writes. All three forms match the current head byte for byte. [Archived job][registration-ci] · [R13-4][r13-4] |
| #178 safety-test scope | NOT ESTABLISHED | David's include/exclude ruling is outstanding. The exact-head test passes 66 checks with the file and fails at line 53 against the old test. [Current decision and archived procedure][registration-r13-session] |
| #178 production-build hold | NOT ESTABLISHED | The published production deploy is `6b0c4de11dd24fb07cc5c9ef`, build `6b0c4de11dd24fb07cc5c9ed`, from `c50b2eaf`. Settings requests stopped at CONNECT 403, deploy lock was null and no production skip tied to the `34b1bdce` marker was retrieved. David or an authorized Netlify operator supplies a production-only control read-back or logged production-specific skip proof. [R13-4][r13-4] |
| #178 integration on current main | NOT ESTABLISHED | The conflict-free tree `d07e816a` exits 1 at `Protected production file: bessemer/index.html`. The #180 inventory pins hashes for Bessemer and Huntsville EN. An engineer needs approval for a narrowly scoped reconciliation and a green combined-tree rerun. [R13-4][r13-4] |
| #179 integration-branch squash | ESTABLISHED | GitHub records #179 squashed into `codex/sowgo-dashboard-verification-20261129` at `a5b87829c01e40ed2e0c8955ee72bc6d404d1a83`. [PR #179][pr179] |
| #179 integration candidate on main | ESTABLISHED | Integration is two ahead and two behind. The conflict-free candidate tree `b6ede1f32267325ca754826b81101f9da486bacb` passed local `npm test`, Huntsville registration 61, minimal safety 66, Gate 0 composition 59 and the frozen NMI suite. [R13-1][r13-1] |
| #179 fresh hosted CI | NOT ESTABLISHED | No integration-head CI runs or combined statuses. Both hosted Chromium scripts exited 1 with `ERR_TUNNEL_CONNECTION_FAILED`. The engineer needs fresh integration-targeted CI and a runner with effective access to the pinned preview and route hosts. The environment change returned “The confirmation did not complete. No settings changed.” [R13-1][r13-1] |
| #179 main completion and in-main verification | NOT ESTABLISHED | Main still reads `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The hosted workflow and its browser scripts remain integration-only. R13-1 stopped at the CI gate. [R13-1][r13-1] · [R13-3][r13-3] |
| #179 hosted synthetic rendering and city isolation | ESTABLISHED | Archived job `141611227629` captured sign-in gate, Huntsville, Minden and cross-city synthetic rendering and reciprocal denials. Fresh combined-tree local checks passed both city directions. [Archived SowGo job][sowgo-ci] · [R13-3][r13-3] |
| #179 real Huntsville session | NOT ESTABLISHED | Current access read-back found no assignment. An authorized administrator verifies the approved Huntsville grant. The account holder signs in on the pinned staff dashboard and checks picker, campaign and check-in totals, and Minden denial without records or totals. [R13-3][r13-3] · [R13-9][r13-9] |
| #179 real approved-scope and cross-city session | NOT ESTABLISHED | Account holder compares the dashboard picker, headings and totals to approved assignments and verifies denied links outside that scope. Check cross-city rendering where both assignments are approved. [R13-3][r13-3] |
| #179 real Minden-only staff session | NOT ESTABLISHED | After both Minden visitor receipts, the authorized Minden account holder reconciles registration and volunteer workspaces and checks Huntsville denial without records or totals. [R13-3][r13-3] · [R13-5][r13-5] |
| #180 squash, exact candidate and prior CI | ESTABLISHED | Main is `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. The deployed PR head and squash trees match. Round 12 jobs `141611306414`, `141611328760` and `141611286070` passed. [PR #180][pr180] · [R13-2][r13-2] |
| #180 disabled production path and GiveHub continuity | ESTABLISHED | Production checkout defaults both null, dedicated acceptance pin empty and 511 production files byte-identical to the merge parent. Netlify still publishes `6b0c4de11dd24fb07cc5c9ef`. GiveHub wiring has an empty diff. [R13-2][r13-2] |
| #180 isolated local checkout | ESTABLISHED | Chromium showed three distinct designation legs, $155 held receipt and zero provider calls. SQL returned $205 full and $160 with Youth decline. The site-build suite passed. [R13-2][r13-2] |
| #180 hosted checkout | NOT ESTABLISHED | Both the verified immutable preview `6b0c8ebaae33973bf3155440` and the earlier approval literal returned exit 56, CONNECT 403 and HTTP 000. The engineer needs effective HTTPS egress from the isolated Chromium runner to the verified host and the ordered pack's fixture access. [R13-2][r13-2] |
| Giving-switch sequence | ESTABLISHED | The code-only merge preserved the existing status of all four gates. Written multi-MID confirmation, secure key entry, genuine sandbox and reconciliation remain pending. Confirmation at cutover remains required. [R13-2][r13-2] |
| Minden current registration configuration | ESTABLISHED | Read-back showed `registration_open` revision 4, attendee intake enabled with no bounds, December 19 volunteer intake enabled and anonymous configuration returning approved waiver v1 with host named separately from venue. [R13-5][r13-5] |
| Minden original closure and corrected Parent outcome | NOT ESTABLISHED | Current open campaign and the pre-network Self-with-minor guard explain the observed warning. Historical closure cause and an accepted corrected Parent live attempt remain unverified. Engineer investigates new browser and gateway evidence after the controlled visitor attempt. [R13-5][r13-5] |
| Minden fix and release disposition | ESTABLISHED | Current campaign and production build reads support leaving the existing release in place. Champion Life remains on `6b0c4de11dd24fb07cc5c9ef`, SowGo on `6b0c4e1365298161d49aa47d`. [R13-5][r13-5] |
| Minden `/register` route | ESTABLISHED | Archived hosted job recorded 302 to Minden intake and 200 `Event Registration`. Current immutable production deploys match that proof. [Archived SowGo job][sowgo-ci] · [R13-5][r13-5] |
| Minden `/go` route | ESTABLISHED | Archived hosted job recorded 302 to `/minden/` and 200 `Family Fun Day`. Current immutable production deploys match that proof. [Archived SowGo job][sowgo-ci] · [R13-5][r13-5] |
| Minden `/minden/` route | ESTABLISHED | Archived hosted job recorded direct 200 `Family Fun Day`. Current immutable production deploys match that proof. [Archived SowGo job][sowgo-ci] · [R13-5][r13-5] |
| Minden `/minden-serve` route | ESTABLISHED | Archived hosted job recorded 200 `Minden Volunteer Application`. Current immutable production deploys match that proof. [Archived SowGo job][sowgo-ci] · [R13-5][r13-5] |
| Minden fresh browser transport | NOT ESTABLISHED | Current public probes returned HTTP 000 and CONNECT 403. The visitor runner needs allowed reachability to the sites, public backend, CDN and genuine security challenge. [R13-5][r13-5] |
| Minden attendee submission | NOT ESTABLISHED | Engineer and authorized visitor runner capture a live synthetic `R-…` receipt and reconcile the campaign row, both attendees and waiver. [R13-5][r13-5] |
| Minden volunteer submission | NOT ESTABLISHED | Engineer and authorized visitor runner use a project-controlled mailbox, capture a live synthetic `V-…` receipt and reconcile the pending campaign application. [R13-5][r13-5] |
| Minden Self with minor, live | NOT ESTABLISHED | Local test showed guidance, focus, retained fields and zero submit calls. Capture the same evidence and reconcile zero accepted rows for the live fixture. [R13-5][r13-5] |
| Minden Parent with minor, live | NOT ESTABLISHED | Local mock confirmed one case with both covered attendees and the approved waiver. Capture real challenge, receipt and campaign-scoped Parent signature read-back. [R13-5][r13-5] |
| Minden local regression and runbook | ESTABLISHED | 98 DOM, 95 database/security, 32 intake gateway, 29 volunteer gateway/email, 17 volunteer form and 16 staff checks passed. The deployed runbook already requires `/register` and `/registration` retargeting and `/go` verification. [R13-5][r13-5] |
| Partner Platform local regression and hosted run pack | ESTABLISHED | 17/17 passed with two Chromium journeys, including PP08 and PP15. The hosted health request returned CONNECT 403 and the exact project lookup returned `NotFoundException: Project not found`. Each hosted case needs egress and securely scoped project and fixture access. [R13-6][r13-6] |
| PP08 anonymous private Storage | NOT ESTABLISHED | Historical hosted PASS. Engineer reruns anonymous denials and approved private-object control on current preview. [R13-6][r13-6] |
| PP09 tagged same-tenant admission | NOT ESTABLISHED | Engineer records current allowed application render and matching scoped data for the approved tagged fixtures. [R13-6][r13-6] |
| PP10 untagged denial | NOT ESTABLISHED | Engineer records current untagged denials and an approved tagged positive control. [R13-6][r13-6] |
| PP11 tenant and tag isolation | NOT ESTABLISHED | Engineer records reciprocal scoped data outcomes and the permitted result on the approved preview fixture. [R13-6][r13-6] |
| PP12 staff and participant distinction | NOT ESTABLISHED | Engineer records permitted staff management and denied participant access for the scoped fixture. [R13-6][r13-6] |
| PP13 authorized private content | NOT ESTABLISHED | Engineer captures approved private content delivery and verifies the known digest and unauthorized denial. [R13-6][r13-6] |
| PP14 tag removal | NOT ESTABLISHED | Engineer captures approved synthetic before/after session behavior and assignment restoration. [R13-6][r13-6] |
| PP15 link revocation | NOT ESTABLISHED | Historical hosted PASS. Engineer reruns link and authorization outcomes with the synthetic preview fixture and restores it. [R13-6][r13-6] |
| PP16 publishing and content boundaries | NOT ESTABLISHED | Engineer records scoped draft publication, visibility and restoration, plus private media and course receipts. [R13-6][r13-6] |
| PP17 Person–event relationship | NOT ESTABLISHED | Engineer records one stable synthetic relationship after retry and unchanged Auth count. [R13-6][r13-6] |
| PP18 scoped designation and automation | NOT ESTABLISHED | Engineer records tenant-specific settings, disabled workflow flags and unchanged workflow run counts. [R13-6][r13-6] |
| Roddy local canonical regression and hosted run pack | ESTABLISHED | Canonical local total $205, Main $140, Youth $30, Kids $20, Outreach $15. Prior period $100, delta $105 and 105%. Totals-only CSV, five expected `42501` denials and no donor-detail access passed. [R13-7][r13-7] |
| Roddy giving by fund, hosted | NOT ESTABLISHED | Preview owner supplies a ready immutable preview, scoped egress and canonical reports-only fixture. Existing deploy `6ad1c90586423e355100bf83` uses an earlier source and fixture. Engineer verifies the hosted four-fund totals and $205 rollup. [R13-7][r13-7] |
| Roddy period comparison, hosted | NOT ESTABLISHED | Engineer reconciles current $205 and prior $100, including the $105 and 105% comparison, on the hosted preview. [R13-7][r13-7] |
| Roddy totals-only CSV, hosted | NOT ESTABLISHED | Engineer verifies hosted export bytes, four fund rows and the absence of donor, household and last-gift data. [R13-7][r13-7] |
| Roddy five restricted RPC checks, hosted | NOT ESTABLISHED | Engineer captures five denial outcomes against the existing authorized preview fixture. [R13-7][r13-7] |
| Roddy donor-detail boundary, hosted | NOT ESTABLISHED | Engineer records the approved negative UI, CSV and data-layer checks under the same hosted fixture. The hosted probes were blocked and the connector could not resolve the preview project. [R13-7][r13-7] |
| Netlify draft archive | ESTABLISHED | SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`, 1,637,959 bytes. Pinned rebuild byte-identical, 18 ordered paths, 17 manifest payload checks and all 13 repository-derived files byte-identical to `main` `34b1bdce`. The current-tree build matched all 17 payloads and differed only in manifest source metadata. [R13-8][r13-8] |
| Netlify draft upload | DAVID-STEP-ONLY | David-session step: Netlify draft upload for site d0881861. The checked-in procedure carries the verified ZIP, target and six steps. [R13-8][r13-8] |
| GitHub repository visibility | ESTABLISHED | GitHub reports `eaglevisiondigital/championlife` public. [R13-8][r13-8] |
| First supplied outreach account | ESTABLISHED | Fresh production read-back verified the existing installed grant across both organizations and the pre-existing Huntsville grant. [R13-9][r13-9] |
| First supplied outreach account scope and audit | NOT ESTABLISHED | The installed scope exceeds the earlier staged scope. The fresh read-back returned zero reviewed account links and zero matching staff-access audit events. The authorized access owner confirms the wider intended scope and its audit evidence. [R13-9][r13-9] |
| Second supplied outreach account | NOT ESTABLISHED | Read-back found no matching Auth account. Auth GET returned CONNECT 403 and the connector lacks the required Auth Admin operation. The authorized access operator needs the supported production Auth Admin path and audited grant session. [R13-9][r13-9] |
| Bessemer city-lead scope | NOT ESTABLISHED | The production lookup found no canonical Bessemer campaign or installed legacy source bridge. The engineer needs reviewed installation and verification of the staged campaign-only scaffold and legacy source mapping. [R13-9][r13-9] |
| Bessemer city-lead login email | DAVID-STEP-ONLY | The login/Auth email is the remaining owner input. The scope installation has its own row above. [R13-9][r13-9] |
| Minden host organization and assignment path | ESTABLISHED | Verified host organization and zero campaign assignments. An audited campaign-scoped assignment path exists. [R13-5][r13-5] · [R13-9][r13-9] |
| Minden host grant preparation | ESTABLISHED | The installed role contract accepts both proposed labels and the existing reader and coordinator models supply capability patterns. Both synthetic generator runs passed. The two exact roles have no active reference assignments. [R13-5][r13-5] · [R13-9][r13-9] |
| Minden host account and live grant | NOT ESTABLISHED | The account email and approved role choice remain due. Actual execution also needs a verified Auth subject, approved no-email Auth Admin access if creation is needed, and an authorized approver session. The operator then applies the audited campaign-only grant and verifies the actual login. [R13-9][r13-9] |
| Round 12 original final transcripts and attribution | NOT ESTABLISHED | Both task endpoints returned HTTP 403 `Domain forbidden`. Record owner supplies the authenticated originals or an export. [R13-1][r13-1] |
| Round 12 committed tables and merge geometry | ESTABLISHED | Both full tables are committed and GitHub verifies the distinct merge targets. [Earlier table][r12-early] · [Later table][r12-late] · [R13-1][r13-1] |
| PRs opened during Round 12 | ESTABLISHED | GitHub search returned only #178, #179 and #180, which predate Round 12. [R13-1][r13-1] |
| Round 11 opening rebuild and disposition of its findings | ESTABLISHED | Later committed closeout linked the 46-row opening rebuild and assigned outcomes and owners to the 36 open findings. Current evidence or exact remaining work is in the rows above. [Carry-over][r12-late-carry] · [Finding dispositions][r12-late-findings] |
| Round 11 exact line-handoff reports | NOT ESTABLISHED | Original prompt chronology, staff-session dispositions, #178 scope and hold wording, Minden per-proof and release results, Partner and Roddy statements, Netlify task output, and named-access receipts remain transcript gaps where omitted from committed records. Record owner supplies authenticated exports. Current outcomes have separate evidence above. [Earlier carry-over][r12-early-carry] · [Later carry-over][r12-late-carry] |
| R11-9 original final table and David list | NOT ESTABLISHED | GitHub ref equals opening main and task history was denied. Record owner supplies authenticated transcript access or an export. [Carry-over][r12-late-carry] |
| R10-9 carry-over as originally stated by R11-9 | NOT ESTABLISHED | Both historical refs resolve to the opening `main` tree. Record owner supplies the original extract or rebuild through the same authenticated path. [Carry-over][r12-late-carry] |

## Complete David list

### PR #178 scope decision and production-build hold

The Round 12 record gives the two scope options in these words. Both options now require resolving the protected-source inventory failure on current `main` before a merge. [Round 13 checks and scope record][registration-r13-session]

> **Include `tools/backend-tests/huntsville-minimal-safety.test.mjs`.** The test continues to enforce exact equality with the Bessemer baseline except for the three reviewed reader-link changes and the relationship-only registration edits. Current test output was `66 minimal migration safety checks passed`.
>
> **Exclude `tools/backend-tests/huntsville-minimal-safety.test.mjs`.** The application diff contains only the three registration HTML files. The old exact Bessemer assertion would remain and rejects the relationship-only edits. Combining the three HTML files with the unchanged main test returned exit 1 and `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` at that test's line 53. Exclusion requires separately resolving the assertion and obtaining a green head before merge.

The four authenticated Netlify steps are quoted in the Round 13 readiness record. They cover the production deploy read-back, production-only suppression while previews remain active, the alternative logged production-specific skip, and the read-back and restoration inputs. [Exact numbered session procedure][registration-r13-session]

### Draft upload and account inputs

- David-session step: Netlify draft upload for site d0881861. [Verified ZIP and six authenticated steps][r13-8]
- Provide the Bessemer pastor's login/Auth email. [R13-9][r13-9]
- Provide the Minden host account email from David's family and choose `host_pastor` or `local_coordinator`. [R13-9][r13-9]

[pr178]: https://github.com/eaglevisiondigital/championlife/pull/178
[pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[pr180]: https://github.com/eaglevisiondigital/championlife/pull/180
[r12-early]: https://github.com/eaglevisiondigital/championlife/blob/5dc9257cdf0803366ff0551fb88eafffd3964e76/docs/acceptance/round-12/r12-10-consolidation.md#round-12-final-state
[r12-early-carry]: https://github.com/eaglevisiondigital/championlife/blob/5dc9257cdf0803366ff0551fb88eafffd3964e76/docs/acceptance/round-12/r12-10-consolidation.md#round-11-close-and-round-10-carry-over
[r12-late]: https://github.com/eaglevisiondigital/championlife/blob/df9462be46ced9ecbc923fb6b95a88fb09ff0df8/docs/acceptance/r12-10-round12-closeout.md#round-12-final-state
[r12-late-carry]: https://github.com/eaglevisiondigital/championlife/blob/df9462be46ced9ecbc923fb6b95a88fb09ff0df8/docs/acceptance/r12-10-round12-closeout.md#round-11-close-and-round-10-carry-over
[r12-late-findings]: https://github.com/eaglevisiondigital/championlife/blob/df9462be46ced9ecbc923fb6b95a88fb09ff0df8/docs/acceptance/r12-10-round12-closeout.md#findings-carried-from-the-opening-accounting
[registration-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46269716500/job/141367651942
[registration-session]: https://github.com/eaglevisiondigital/championlife/blob/8924345290ee5a3770d57587102d2b8691db5714/docs/PR-178-ROUND-12-READINESS.md#davids-authenticated-netlify-session
[registration-r13-session]: https://github.com/eaglevisiondigital/championlife/blob/0262adc00d86a692aef25440003d5fd6af135c23/docs/acceptance/round-13/r13-4-registration-hold.md#outstanding-decision-and-session-procedure
[sowgo-ci]: https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141611227629
[r13-1]: https://github.com/eaglevisiondigital/championlife/blob/59d6fdef1fd6b18f0c21e1551157f58c2f664fe5/docs/acceptance/round-13/r13-1-establishment.md
[r13-2]: https://github.com/eaglevisiondigital/championlife/blob/2b9906193423e8879f24a71addf36d2d0824c8bb/docs/releases/r13-2-nmi-hosted-checkout.md
[r13-3]: https://github.com/eaglevisiondigital/championlife/blob/2fb2053327b723835a11e71fb143bc82d792f899/docs/acceptance/r13-3-sowgo-dashboard.md
[r13-4]: https://github.com/eaglevisiondigital/championlife/blob/0262adc00d86a692aef25440003d5fd6af135c23/docs/acceptance/round-13/r13-4-registration-hold.md
[r13-5]: https://github.com/eaglevisiondigital/championlife/blob/c53e726243655a4a733f825d8fd9dfa105dc1589/docs/MINDEN-R13-VISITOR-VERIFICATION.md
[r13-6]: https://github.com/eaglevisiondigital/championlife/blob/e0ec3ecee9a134be6e0292539d4ab8af55642873/tools/partner-platform-preview/acceptance/R13-HOSTED-ACCEPTANCE.md
[r13-7]: https://github.com/eaglevisiondigital/championlife/blob/0f9ddd8b1da8ac28e8f695edc866dd691a1182df/docs/acceptance/round-13/r13-7-leadership-hosted.md
[r13-8]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/R13-8-reverification.md
[r13-9]: https://github.com/eaglevisiondigital/championlife/blob/0af443f7b382223282f6aabf20c8607cee835642/docs/acceptance/round-13/r13-9-named-access.md
[r13-10]: https://github.com/eaglevisiondigital/championlife/blob/84773c23baeea6aba31ba02d85ba7be5e7ca452e/docs/acceptance/round-13/r13-10-consolidation.md
[r12-sowgo-session]: https://github.com/eaglevisiondigital/championlife/blob/8d640d371b01e4ce7e65038e051d56754534367f/docs/acceptance/r12-3-sowgo-readiness.md#interactive-boundary-and-one-pass-acceptance
[r12-named]: https://github.com/eaglevisiondigital/championlife/blob/e52e08b606154d2579ce0596ed3b3927e3de3d25/docs/acceptance/r12-9-named-access.md#named-accounts
[r12-grant]: https://github.com/eaglevisiondigital/championlife/blob/e52e08b606154d2579ce0596ed3b3927e3de3d25/docs/acceptance/round-12/r12-9-named-access.md#production-grants
