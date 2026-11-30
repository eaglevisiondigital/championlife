# Round 14 Partner Platform hosted acceptance

## Round 13 record

GitHub returned `e0ec3ecee9a134be6e0292539d4ab8af55642873` for `r13-6-partner-acceptance`. The checked-in record is byte-identical to the copy recovered for this round. R14-1 established the following console output and the final statement from that record. The original owner task `6b0cf5aa-9a7c-83ea-a980-0f6dbee43011` returned `403 Forbidden; content-type=text/plain; body=Domain forbidden` to R14-1. David or a workspace member with task access can recover any task-only wording from the authenticated transcript or export. [R14-1 establishment][r14-1] · [R13-6 record][r13-6]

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

R13-6 also recorded `curl: (56) CONNECT tunnel failed, response 403`, `HTTP=000 CONNECT=403`, `curl_exit=56` and the separate `NotFoundException: Project not found`. It issued this final hosted acceptance statement. [R13-6 record][r13-6]

> PP08, PP09, PP10, PP11, PP12, PP13, PP14, PP15, PP16, PP17 and PP18 are each **NOT ESTABLISHED** for current hosted acceptance. The ordered run stopped at the common transport gate before any hosted case action. Each case needs an authorized preview runner with HTTPS egress to the pinned project and the secure project and fixture access in steps 1–3, followed by its individual receipt in step 4. PP08 and PP15 retain historical hosted PASS baselines and both passed the Round 13 local regression. The remaining historical observations are recorded per case above.

## Round 14 diagnosis

GitHub readback for `dev/partner-platform-20261129` was `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`. The bundle's `6c5b1f2ccf2466e0471190731a807f9b46ad6033` is its earlier build ancestor. The Partner application and test files on the R14-7 branch match `1d23f7e1` exactly. The startup allowlist at that head, R12-6 and R13-6 all specify the same hosted preview ref. A separate checked-in acceptance migration receipt also records that project ID. [Partner build][build] · [Startup allowlist](../server.mjs#L179) · [R12-6 evidence](./R12-HOSTED-ACCEPTANCE.md) · [Earlier acceptance migration receipt][preview-history]

```text
184:    'https://bkbmjisprwmkptywtmih.supabase.co'
PARTNER_PREVIEW_SUPABASE_URL: unset
PARTNER_PREVIEW_PUBLISHABLE_KEY: unset
PARTNER_PREVIEW_STORAGE_KEY: unset
original_build_is_ancestor=true
partner_source_and_test_tree_diff=empty
```

The exact Supabase connector request `get_project({id:"bkbmjisprwmkptywtmih"})` and a filter of the connector's project inventory gave the following. The inventory counts include only projects visible to the current connector identity.

```text
{"error":{"name":"NotFoundException","message":"Project not found"}}
error_code=INVALID_ARGUMENT
{"visible_count":12,"matching_ref":0,"partner_named_count":0}
```

**Named project record gap.** The configured reference is consistent with the historical preview record, and this runner has no URL override. Present ownership, lifecycle and access for the pinned ref remain unverified. The Supabase organization owner should open the project or branch inventory under the organization that administered `bkbmjisprwmkptywtmih` and provide its current reference, status and project or branch label from the dashboard. If it exists under that ref, the owner binds scoped read access and preview-only inputs to the authorized operator. If a lifecycle change retired or replaced it, the owner supplies an authoritative replacement mapping for an isolated preview and a readback of migration `20261129160458` before an engineer corrects any binding. The current connector response alone establishes that the ref is unavailable to this identity. [Earlier acceptance migration receipt][preview-history] · [Supabase branch inventory][supabase-branches]

**Current shared-build target.** GitHub `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` lists the historical ref in the Gate 0 denylist and has no Partner branch binding. The shared builder requires an explicit, reviewed, non-denied pin for the actual source branch. The Partner source at `1d23f7e1` uses its standalone server allowlist, and the standalone source is absent from `main`. This establishes a separate configuration blocker for a current Gate 0 Partner artifact. The Shared Platform build owner supplies a reviewed dedicated isolated-branch binding if using a Gate 0 artifact. Preserve the denylist and use the Partner preview release owner's confirmed route and ref for the accepted application. [Current Gate 0 targets][gate0-targets] · [Current shared builder][gate0-builder] · [Shared build policy][gate0-policy]

```text
main_gate0_denies_historical_ref=true
main_gate0_has_partner_branch_binding=false
partner_checkout_contains_gate0_target_file=false
main_contains_partner_preview_source=false
```

Rounds 11 and 13 recorded prior scoped approvals at 20:21 CST and 22:41 CST on November 29, respectively. Round 11 reported that the enforced network policy did not change. Round 13's confirmation returned “The confirmation did not complete. No settings changed.” The approval covered the two designated Netlify previews, `sowgo.org` and package-manager domains and, in Round 13, `championlifefwb.com`. The Partner Supabase hostname was outside that list. In this task, R14-4 received “Could not verify the selected instance. No settings changed.” Its status showed `restricted`, `enforced`, `allowed_hosts: []` and `presets: ["package_managers"]`. Both Netlify preview reads stopped at CONNECT 403. [R13-6 access history][r13-6] · [R14-4 access record][r14-4]

**Transport diagnosed and owned.** The following credential-free, single-pass request from the current runner stopped at the enforced HTTPS proxy before any Supabase application response. The authenticated Codex Cloud Environment owner should enable exact-host HTTPS egress to the owner-confirmed isolated preview endpoint for the acceptance runner. For the currently pinned ref that is `bkbmjisprwmkptywtmih.supabase.co:443`. David's R14-4 Netlify confirmation covers its own destinations. A fresh health receipt is required for the Partner Supabase endpoint. [R14-4 access procedure][r14-4]

```sh
curl -sS --max-time 15 -o /dev/null \
  -w 'HTTP=%{http_code} CONNECT=%{http_connect}\n' \
  https://bkbmjisprwmkptywtmih.supabase.co/auth/v1/health
```

```text
curl: (56) CONNECT tunnel failed, response 403
HTTP=000 CONNECT=403
curl_exit=56
```

## Completed local prerequisites

`npm ci --prefix tools/backend-tests` installed the repository lockfile dependencies. Node `v24.22.3`, Chromium `156.0.8078.79` and HLS.js `1.6.13` ran the following. The test suite uses PGlite and test Auth and Storage transport. The two Chromium journeys covered file playback, course and registration, and ordinary staff authoring and publication. [Database and browser tests](../../backend-tests/partner-platform-preview.test.mjs) · [DOM tests](../../backend-tests/partner-platform-preview.dom.mjs)

```sh
PARTNER_TEST_CHROMIUM=/usr/bin/chromium PARTNER_TEST_HLS=/path/to/hls-1.6.13.min.js \
  node --test tools/backend-tests/partner-platform-preview.test.mjs \
    tools/backend-tests/partner-platform-preview.dom.mjs
```

```text
✔ PP08 local: bucket and exact object hidden, with service-role controls (39.799032ms)
✔ PP11 local: same-name tags and dual links do not cross tenants (16.226915ms)
✔ PP15 local: account link revocation and cross-person substitution (23.274768ms)
✔ local Chromium: preview opens PDF, MP4 and HLS, loads course and registers (1233.873513ms)
✔ local Chromium: ordinary staff create, upload, edit lessons and publish for participants (2639.261683ms)
ℹ tests 17
ℹ pass 17
ℹ fail 0
ℹ skipped 0
```

## One-pass hosted acceptance run

1. **Read the transport gate.** Run the credential-free health request above from the authorized runner and record UTC, exact endpoint, curl exit, CONNECT result and upstream HTTP status. Expect a successful connection and an upstream health response. The Round 14 dry run reached this step and stopped with `HTTP=000 CONNECT=403` and `curl_exit=56`. Resolve the owner dependencies above before sending authenticated requests. Use the Netlify access procedure if the accepted application binding identifies a Netlify preview. [R14-4 access procedure][r14-4]
2. **Read back the isolated environment.** The Supabase owner or scoped operator records the dashboard-confirmed ref, application commit `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, migration `20261129160458`, installed Partner routes and policies, and the private flag of `partner-platform-preview-private`. Bind the existing `PARTNER_PREVIEW_SUPABASE_URL`, `PARTNER_PREVIEW_PUBLISHABLE_KEY` and server-only `PARTNER_PREVIEW_STORAGE_KEY` via the secure environment. Use the accepted isolated Partner route for the verified commit. The source supports `/tools/partner-platform-preview/?tenant=<synthetic-slug>` on its isolated runner, with hosted Auth, Data API and Storage. Record the route and the service actually reached for each receipt. [Isolated preview setup](../README.md)
3. **Bind the fixture manifest.** The preview fixture owner supplies the synthetic A and B tenant slugs and organization IDs, each chosen area designation and ID, each required tag name and ID, verified Person link and assignment IDs, and the disposable restoration baseline. Bind `A_TAGGED` and `B_TAGGED` to confirmed linked participant fixtures with only their own tenant's required tag. Bind `A_UNTAGGED` and `B_UNTAGGED` to confirmed linked fixtures missing the required tag in their own tenant. Bind `A_DUAL_LINKED` and `B_DUAL_LINKED` to confirmed fixtures with verified links in both tenants and only their own tenant's required tag. Check that the two tenants' tags have the same display name and distinct identifiers for PP11. Bind `A_STAFF` to the existing management role in A without the participant tag. Record approved fixture resource IDs and expected digests for the private PDF, MP4 and HLS files, each tenant's draft and published controls, the course and event IDs, and the baseline relationship, Auth and workflow counts. Verify the fixture owner has cleared any necessary disposable assignment, link, publication, designation or registration action and its restoration. [Case definitions](./PP08-PP18.json)
4. **Record PP08–PP18 in order.** For each receipt, use the ordinary approved fixture role and supported product surface. Record UTC, case ID, preview ref and app SHA, fixture label, application result, and hosted response status or scoped row summary. For denials, capture the matched authorized control against the same known fixture. Keep identifiers private where they identify a synthetic account or resource, record only the evidence required to grade the result, and leave session material out of receipts. The last section gives the receipt required for each case.
5. **Reconcile and grade.** Restore any modified fixture assignment, link, visibility, or designation. For the disposable event record, follow the fixture owner's cleanup plan and verify the designated test relationship is in the expected final state. Read back fixture status and retain one bundle of sanitized receipts with one verdict per case. If a check cannot start, record its exact missing capability and owner. If a hosted check reaches the application and fails, retain its observed and expected results with the case ID. Keep the original receipt separate from any corrected result after remediation.

## Final hosted acceptance statement

**PP08–PP18 are each NOT ESTABLISHED for current hosted acceptance at `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`.** The engineer reached the hosted transport gate and received CONNECT 403. The separate project read returned `NotFoundException: Project not found`. The authenticated Codex Cloud Environment owner owns the exact-host HTTPS access. The Supabase organization and Partner preview owners supply the accepted route, current project and fixture binding, with a reviewed dedicated pin from the Shared Platform build owner if using Gate 0. The R14-7 verification engineer owns the following remaining receipts once the owner dependencies are in place. PP08 and PP15 have historical hosted PASS baselines. [R13-6 evidence][r13-6] · [Case definitions](./PP08-PP18.json)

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

[r14-1]: https://github.com/eaglevisiondigital/championlife/blob/17ca649ced9410a06c1eb1410fac85a56c41c82c/docs/acceptance/round-14/r14-1-round13-establishment.md#r13-6--pp08pp18-acceptance-statement
[r13-6]: https://github.com/eaglevisiondigital/championlife/blob/e0ec3ecee9a134be6e0292539d4ab8af55642873/tools/partner-platform-preview/acceptance/R13-HOSTED-ACCEPTANCE.md
[r14-4]: https://github.com/eaglevisiondigital/championlife/blob/01447f7de535a7bf0952480aca65418f52074d30/docs/acceptance/round-14/r14-4-netlify-access-package.md#davids-preview-confirmation-procedure
[build]: https://github.com/eaglevisiondigital/championlife/tree/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/tools/partner-platform-preview
[preview-history]: https://github.com/eaglevisiondigital/championlife/blob/1d23f7e1ddd6d43445367802c8a93ddc6ca6877c/docs/DREAM-TRACK-V1.md#acceptance-application-record
[supabase-branches]: https://supabase.com/docs/guides/deployment/branching/dashboard
[gate0-targets]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/config/platform/acceptance-targets.json
[gate0-builder]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/tools/site-build/build.mjs#L158
[gate0-policy]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/docs/SHARED-PLATFORM-GATE0.md#L65
