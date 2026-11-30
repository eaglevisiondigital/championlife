# Global Propel Round 12 opening record

GitHub's opening readback gave `main` at `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. PRs [#178](https://github.com/eaglevisiondigital/championlife/pull/178), [#179](https://github.com/eaglevisiondigital/championlife/pull/179), and [#180](https://github.com/eaglevisiondigital/championlife/pull/180) were open, ready for review and mergeable. These are observations at opening.

The Codex task-history page returned HTTP 403, `Domain forbidden`. The workspace carried the Round 12 bundle, with no Round 11 or Round 10 transcript, and the available connectors did not expose prior task history. The original transcripts or authenticated read access are needed to establish exact task-only wording. The record below cites GitHub directly and marks each unavailable historical result accordingly.

| GitHub evidence ref | Remote SHA | Commit time (CST) |
| --- | --- | --- |
| [r11-1-checkout-readiness](https://github.com/eaglevisiondigital/championlife/tree/r11-1-checkout-readiness) | `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb` | Nov 29 14:44:37 |
| [r11-2-sowgo-readiness](https://github.com/eaglevisiondigital/championlife/tree/r11-2-sowgo-readiness) | `1349171af7593e781c00103c93e356b3014b5b1a` | Nov 29 10:51:44 |
| [r11-3-registration-hold](https://github.com/eaglevisiondigital/championlife/tree/r11-3-registration-hold) | `94f0ec3f693d969d877af8ea35a1ecd2c4ee8b9f` | Nov 29 07:54:04 |
| [r11-4-minden-registration](https://github.com/eaglevisiondigital/championlife/tree/r11-4-minden-registration) | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` | Nov 29 10:07:32 |
| [r11-5-partner-acceptance](https://github.com/eaglevisiondigital/championlife/tree/r11-5-partner-acceptance) | `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` | Nov 29 07:05:06 |
| [r11-6-roddy-acceptance](https://github.com/eaglevisiondigital/championlife/tree/r11-6-roddy-acceptance) | `f3bf1d4d00c864c7fb658deda60ed7d86af3287c` | Nov 29 07:50:53 |
| [r11-7-netlify-package](https://github.com/eaglevisiondigital/championlife/tree/r11-7-netlify-package) | `fd3261102dfd75b5c72e565b5765de9fc2e2185f` | Nov 29 10:53:09 |
| [r11-8-named-access](https://github.com/eaglevisiondigital/championlife/tree/r11-8-named-access) | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` | Nov 29 10:07:32 |
| [r11-9-record-integrity](https://github.com/eaglevisiondigital/championlife/tree/r11-9-record-integrity) | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` | Nov 29 10:07:32 |

The tips predate the Round 11 task. The Minden, named-access and record-integrity refs have empty tree diffs against the opening `main`. `git log --all` over the fetched evidence refs returned no subject naming Round 11, Round 10, their handoff labels or the supplied task IDs.

## 1. Hosted checkout

The PR #180 section **Round 11 merge readiness** records:

> Hosted checkout remains open. The immutable preview GET returned `curl: (56) CONNECT tunnel failed, response 403` and HTTP `000`. The provider-free Chromium fixture against the same immutable preview exited 1 with `page.waitForResponse: Target page, context or browser has been closed`. Completion requires an isolated Chromium runner with HTTPS egress to `6b0c8eaae33973bf3155440--championlifechurch.netlify.app` and the existing fixture intercepting payment, challenge, and database traffic.

> The diff audit found 511 byte-identical tracked production manifest assets, zero changes to production redirects, the Netlify build configuration and the public backend configuration, and 74 preview-only assets. GiveHub remains the live giving path. Both NMI public configuration defaults are disabled, the dedicated acceptance pin is unset, the checkout scan found no Collect.js configuration, and Netlify's secret scan found zero matches across 968 files. No payment key or provider credential was added and the local verification made zero provider network calls.

The same section's historical merge remainder is “**Remaining merge step: David's merge word for PR #180.**” The current round's approval supersedes that historical remainder. The timestamps and order of the individual probes relative to the Round 11 permission prompt require the task transcript. CI run IDs `46308221526`, `46308221688` and `46308221580` were reported successful. [PR #180](https://github.com/eaglevisiondigital/championlife/pull/180#round-11-merge-readiness)

## 2. SowGo real sessions

The PR #179 section **Round 11 merge readiness** records:

> An interactive GET to the pinned `/staff-outreach-registration.html` returned `CONNECT tunnel failed, response 403`, with HTTP `000`. The authorized Huntsville and cross-city sessions remain outstanding. Confirm the intended Huntsville campaign grant and each account's approved scope before following the authenticated-session checklist above. The Minden handoff confirmed live routes and left attendee and volunteer submission acceptance open. Minden dashboard reconciliation requires those accepted records plus an authorized Minden-only session.

[Job 141585373387](https://github.com/eaglevisiondigital/championlife/actions/runs/46286404138/job/141585373387) covered the anonymous gate at deploy `6b0c22ecd8ca064a7ef8eff5` and the browser-local synthetic Auth and RPC scenarios. The public PR checklist requires Robert's Huntsville and reciprocal denial checks, Kelsea's approved campaign scope, totals and reciprocal denial checks, and a Minden-only session reconciled to accepted visitor records. The Round 11 transcript-specific remainder wording for each of the three sessions remains unavailable. The current round's approval supersedes the historical merge-word remainder. [PR #179](https://github.com/eaglevisiondigital/championlife/pull/179#round-11-merge-readiness)

## 3. Registration PR and production-build hold

At opening PR #178 remained open. GitHub listed a ready Netlify Deploy Preview `6b0c2e8041f72628c8846224` and one successful [Isolated Outreach candidate job](https://github.com/eaglevisiondigital/championlife/actions/runs/46269897326/job/141368225450). The PR body states “Hosted acceptance remains required before merge.” The preview-ready status and isolation job evidence build and candidate checks. [PR #178](https://github.com/eaglevisiondigital/championlife/pull/178)

The four-file diff contains `bessemer/index.html`, `huntsville/index.html`, `huntsville/es/index.html`, and `tools/backend-tests/huntsville-minimal-safety.test.mjs`. The test change is visible in [commit 5f541c35041fa896cbc055d61ee5a635e25c54b9](https://github.com/eaglevisiondigital/championlife/commit/5f541c35041fa896cbc055d61ee5a635e25c54b9).

- Finding against R11-3's close. The verbatim earlier-record extraction remains unavailable.
- Finding against R11-3's close. The per-mechanism production hold proof remains unavailable.
- Finding against the consecutive scope closes. The historical decision text, options, consequences and any resolution remain unavailable. The fourth diff path is independently established.
- Finding against the consecutive session-step closes. The historical David-session list, including whether it was part of the merge remainder, remains unavailable.
- Finding against R11-3's close. The verbatim closing remainder and exact Round 11 fifth-check record remain unavailable.

## 4. Minden

The R11-4 and R10-4 refs both resolve to [`c50b2ea`](https://github.com/eaglevisiondigital/championlife/commit/c50b2eafa66a0de36b643efdb0c263828c6d60e1), the existing household-consent source change. The R11-2 public PR wording confirms routes and says both submission acceptances remained open. The exact predecessor extraction, diagnosis and surviving candidates, fix or release receipt and deploy ID, per-route output, attendee and volunteer receipts, runbook confirmation, and host-grant gate wording are each unavailable from an R11-4 primary record. The existing source and the indirect route report are the available GitHub record.

## 5. Partner PP08–PP18

The staged [case definitions and historical observations](https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview/acceptance/PP08-PP18.json) expressly say “Their status values are not verdicts for the November 29 application commit.” The historical status map is PP08 PASS, PP09 BLOCKED, PP10 BLOCKED, PP11 BLOCKED, PP12 BLOCKED, PP13 BLOCKED, PP14 BLOCKED, PP15 PASS, PP16 BLOCKED, PP17 BLOCKED and PP18 BLOCKED. The document has per-case explanation and controls. R11-5 and R10-5 resolve to the same head. GitHub also resolves `dev/partner-platform-20261129` to `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, ahead of the bundle's listed development checkpoint. R11-5's refreshed hosted evidence table and final statement remain unavailable.

## 6. Roddy

[The existing fixture](https://github.com/eaglevisiondigital/championlife/blob/f3bf1d4d00c864c7fb658deda60ed7d86af3287c/tools/backend-tests/giving-leadership-acceptance.mjs) uses Main $100, Youth $50, Kids $35 and Outreach $20 in local PGlite and JSDOM. R11-6 and R10-6 resolve to the same head. The Round 11 task's actual allocation and its five hosted results and final close-out statement remain unavailable. The Round 12 canonical allocation is Main $140, Youth $30, Kids $20 and Outreach $15.

## 7. Netlify

The archived branch document says “The Round 3 ZIP was unavailable. This reconstruction uses the Round 2 build specification and matches main at `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The 18 entry paths match the Round 2 ZIP.” The archive read from `fd3261102dfd75b5c72e565b5765de9fc2e2185f` gave SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. The [branch README](https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/README.md) records the same full hash and the six numbered upload steps.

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

GitHub currently shows `eaglevisiondigital/championlife` as **public**. The earlier R11-7 task's visibility line and exact report remain unavailable. [GitHub repository](https://github.com/eaglevisiondigital/championlife) · [GitHub repository metadata](https://api.github.com/repos/eaglevisiondigital/championlife)

## 8. Named access

Finding against R11-8's close. The branch contains the opening main tree. For each of the two supplied grants, the identity, role, scope and readback or verbatim historical remainder are unavailable. The verbatim Bessemer input line and Minden host record shape, per-option permissions and staged steps are also unavailable from a Round 11 primary record. R12-9 owns the current access checks and staging.

## 9. Round 11 integrity close

Finding against R11-9's close. Its table, exact David list and R10-9 carry-over disposition could not be inspected. R11-9 and R10-9 point to the opening main tree. Their unavailable outcomes carry forward in the evidence-based opening accounting below. No historical verdict has been attributed to R11-9.

## 10. Round 12 opening state

| Item | State | Evidence or remainder |
| --- | --- | --- |
| Round 11 evidence refs | ESTABLISHED | Nine remote heads verified above. |
| PR #180 readiness and audit | ESTABLISHED | PR section, head, three CI runs, pinned preview metadata and gated diff audit above. |
| PR #180 hosted checkout | NOT ESTABLISHED | Round 11 pinned GET and Chromium failure above. |
| PR #180 merge authorization | ESTABLISHED | Round 12 amendment supplies the approval, subject to the readiness refresh. |
| PR #179 readiness | ESTABLISHED | PR section and fresh hosted synthetic job above. |
| Robert's authorized Huntsville session | NOT ESTABLISHED | Interactive probe failed. Genuine session, approved scope and reciprocal denial required. |
| Kelsea's authorized session | NOT ESTABLISHED | Interactive probe failed. Genuine session, approved campaign list, totals and out-of-scope denial required. |
| Authorized Minden staff session | NOT ESTABLISHED | Accepted attendee and volunteer records and a genuine authorized Minden-only session required. |
| PR #179 merge authorization | ESTABLISHED | Round 12 amendment supplies the approval, subject to the readiness refresh. |
| PR #178 held state | ESTABLISHED | GitHub open state and opening main verify the historical hold. |
| PR #178 hosted frontend acceptance | NOT ESTABLISHED | Candidate CI and preview availability do not record the required frontend acceptance. |
| PR #178 production hold proof | NOT ESTABLISHED | Per-mechanism proof unavailable. |
| PR #178 scope decision and historical session list | NOT ESTABLISHED | Fourth diff path known. Exact historical wording, decision and any list remain unavailable. |
| Minden predecessor extraction and diagnosis | NOT ESTABLISHED | R11-4 and R10-4 trees match main with no diagnosis record. |
| Minden fix or release | NOT ESTABLISHED | Prior source identified. Round 11 fix disposition, pre-release state and deploy receipt unavailable. |
| Minden routes | NOT ESTABLISHED | R11-2 corroborates the route result. R11-4 per-route output unavailable. |
| Minden attendee submission | NOT ESTABLISHED | PR #179 describes acceptance as open. R11-4 receipt unavailable. |
| Minden volunteer submission | NOT ESTABLISHED | PR #179 describes acceptance as open. R11-4 receipt unavailable. |
| Minden runbook confirmation | NOT ESTABLISHED | R11-4 confirmation unavailable. |
| Minden host grant and attachment points | NOT ESTABLISHED | R11-4 gate wording and engineer-side current attachment-point proof unavailable. Account email and approved scope still required. |
| PP08 | NOT ESTABLISHED | Historical fixture PASS. Round 11 hosted rerun unavailable. |
| PP09 | NOT ESTABLISHED | Historical BLOCKED. Round 11 hosted rerun unavailable. |
| PP10 | NOT ESTABLISHED | Historical BLOCKED. Round 11 hosted rerun unavailable. |
| PP11 | NOT ESTABLISHED | Historical BLOCKED. Round 11 hosted rerun unavailable. |
| PP12 | NOT ESTABLISHED | Historical BLOCKED. Round 11 hosted rerun unavailable. |
| PP13 | NOT ESTABLISHED | Historical BLOCKED. Round 11 hosted rerun unavailable. |
| PP14 | NOT ESTABLISHED | Historical BLOCKED. Round 11 hosted rerun unavailable. |
| PP15 | NOT ESTABLISHED | Historical fixture PASS. Round 11 hosted rerun unavailable. |
| PP16 | NOT ESTABLISHED | Historical BLOCKED. Round 11 hosted rerun unavailable. |
| PP17 | NOT ESTABLISHED | Historical BLOCKED. Round 11 hosted rerun unavailable. |
| PP18 | NOT ESTABLISHED | Historical BLOCKED. Round 11 hosted rerun unavailable. |
| Partner final hosted acceptance statement | NOT ESTABLISHED | R11-5 final statement unavailable. |
| Roddy canonical fund totals | NOT ESTABLISHED | Hosted result unavailable. Existing local allocation differs. |
| Roddy period comparison | NOT ESTABLISHED | Hosted result unavailable. |
| Roddy summary export | NOT ESTABLISHED | Hosted UI export unavailable. |
| Roddy five restricted RPCs | NOT ESTABLISHED | Hosted scoped role readback unavailable. |
| Roddy donor-detail boundary | NOT ESTABLISHED | Hosted UI, export and direct-query result unavailable. |
| Roddy final close-out | NOT ESTABLISHED | R11-6 statement unavailable. |
| Netlify archive and full SHA-256 | ESTABLISHED | Actual archive and README at `fd326110` agree on the full hash, with 18 entries. R12-8 owns re-verification against final main. |
| Netlify draft upload | DAVID-STEP-ONLY | David-session step: Netlify draft upload for site d0881861. Six steps in the existing package README. |
| Repository visibility | ESTABLISHED | GitHub repository metadata says public. |
| First supplied named-access grant | NOT ESTABLISHED | R11-8 execution or remainder unavailable. |
| Second supplied named-access grant | NOT ESTABLISHED | R11-8 execution or remainder unavailable. |
| Bessemer named-access input | DAVID-STEP-ONLY | David input needed: the login/Auth email for Pastor Chris. |
| Minden host grant preparation | NOT ESTABLISHED | R11-8 record shape, scope options and steps unavailable. R12-9 owns current staging. |
| R11-9, R10-9 integrity carry-over | NOT ESTABLISHED | The original table, exact action list and carry-over disposition remain unavailable. |
