# Round 13 Partner Platform hosted acceptance

## Recovered Round 12 record

The owner Round 12 task transcript was unavailable in this task. GitHub returned two separate R12-6 evidence branches. Both preserve the Partner application and tests at `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`. The development branch `dev/partner-platform-20261129` and the Round 11 branch `r11-5-partner-acceptance` also returned that head. The original build commit `6c5b1f2ccf2466e0471190731a807f9b46ad6033` is an ancestor. [Development branch](https://github.com/eaglevisiondigital/championlife/tree/dev/partner-platform-20261129) · [Round 11 branch](https://github.com/eaglevisiondigital/championlife/tree/r11-5-partner-acceptance)

`r12-6-partner-acceptance` at `d1255f60bfac2370b72308e1b56bb813e744283e` recorded 17 local passes, a preview health request stopped at proxy CONNECT 403, and a connector project lookup that returned `NotFoundException`. Its final availability statement reads as follows. [Round 12 record](https://github.com/eaglevisiondigital/championlife/blob/d1255f60bfac2370b72308e1b56bb813e744283e/tools/partner-platform-preview/acceptance/R12-HOSTED-ACCEPTANCE.md)

> PP08, PP09, PP10, PP11, PP12, PP13, PP14, PP15, PP16, PP17 and PP18 remain **NOT ESTABLISHED hosted at the current head**. Each stopped before its first hosted data-plane action at the same missing preview egress grant. Each still needs the corresponding hosted receipt in steps 3–13 once the authorized runner and preview fixture binding are available. PP08 and PP15 retain historical PASS baselines. Round 12 established 17 local passes and zero local failures. The exact network failure applies to the acceptance run, with no case-level hosted failure or pass recorded.

`r12-6-partner-hosted-acceptance` at `d19cf3d00d5af31b3272d23947c671b250ed2b8f` independently records the same outcomes and the same per-case historical limits. The published consolidation points to this second branch. The owner transcript is needed to attribute either branch to a specific task. [Second Round 12 record](https://github.com/eaglevisiondigital/championlife/blob/d19cf3d00d5af31b3272d23947c671b250ed2b8f/tools/partner-platform-preview/acceptance/round-12-hosted.md) · [Round 12 consolidation](https://github.com/eaglevisiondigital/championlife/blob/df9462be46ced9ecbc923fb6b95a88fb09ff0df8/docs/acceptance/r12-10-round12-closeout.md)

> PP08 and PP15 retain historical hosted PASS evidence and both passed the Round 12 local regression. PP09–PP14, PP16 and PP18 have the limited historical observations above, while PP17 has no bound hosted acceptance evidence. PP08, PP09, PP10, PP11, PP12, PP13, PP14, PP15, PP16, PP17 and PP18 are each **NOT ESTABLISHED** for the current hosted preview. The common boundary is the observed CONNECT 403 before Auth, Data API or Storage, and the connector cannot resolve the exact preview project. Each case needs HTTPS egress to `bkbmjisprwmkptywtmih.supabase.co` and the existing preview capabilities in steps 2–4 to reach its individual evidence check. There was no current hosted application assertion failure to reproduce.

The inherited record attributes migration `20261129160458`, `17/17` checks, and `23/23` hosted PostgreSQL assertions to Round 3. The underlying per-case receipts were unavailable. The Round 4 carry records CONNECT 403 with PP09–PP18 still lacking hosted evidence. Round 5 returned no recoverable case receipts. The November 28 observations survive in the case definitions. [Case definitions](./PP08-PP18.json)

Both Round 12 branches preserve the following Round 11 permission prompt and record its approval at 20:21 CST on November 29. The Partner preview backend was outside the listed scope.

> Allow this running task to verify the two exact Netlify deploy previews referenced by PRs #179 and #180 and the public SowGo Minden routes. All three destinations currently return proxy CONNECT 403. Existing package-manager grants stay in place. Public internet access. Restricted to 6b0c8eaae33973bf3155440--championlifechurch.netlify.app, 6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app, sowgo.org, package manager domains.

The preserved Round 11 finish line reads as follows. [Round 12 quotation](https://github.com/eaglevisiondigital/championlife/blob/d19cf3d00d5af31b3272d23947c671b250ed2b8f/tools/partner-platform-preview/acceptance/round-12-hosted.md)

> Netlify permission prompt RESOLVED inside task: Cloud Environment access request did NOT change enforced network policy; hosted checkout NOT established (proxy CONNECT 403).

## Round 13 transport and local evidence

On November 29 CST the current Cloud Environment reported an enforced restricted policy, the package-manager preset, and no custom hosts or configured secrets. The credential-free GET to the preview host pinned in the application returned the following. The Supabase connector's exact-project lookup separately returned `NotFoundException: Project not found`. [Preview source](../server.mjs)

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

The local test suite ran against the Partner source at `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` from the Round 12 evidence branch. Node v24.22.3, Chromium 156.0.8078.79, HLS.js 1.6.13 and the repository lockfile were used. PGlite exercised the policy fixtures and the Chromium tests substituted Auth and Storage transport. [Database and Chromium tests](../../backend-tests/partner-platform-preview.test.mjs) · [DOM test](../../backend-tests/partner-platform-preview.dom.mjs)

```sh
PARTNER_TEST_CHROMIUM=/usr/bin/chromium PARTNER_TEST_HLS=/path/to/hls.min.js \
  node --test tools/backend-tests/partner-platform-preview.test.mjs \
    tools/backend-tests/partner-platform-preview.dom.mjs
```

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

## Ordered hosted acceptance run

1. From an authorized runner with HTTPS egress to `bkbmjisprwmkptywtmih.supabase.co:443`, perform the health GET above and retain its transport output. The Round 13 dry run reached this step and stopped at `CONNECT=403` before Auth, PostgREST or Storage. The exact preview project also needs to be accessible to the operator for database receipts and fixture verification. An architecture or browser result alone cannot establish an RLS denial.
2. Verify the target is the existing isolated Partner preview project, record the application SHA `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`, and obtain migration read-back for `20261129160458`. Read back the installed Partner route and policies and the private `partner-platform-preview-private` bucket. Bind the securely supplied `PARTNER_PREVIEW_SUPABASE_URL`, `PARTNER_PREVIEW_PUBLISHABLE_KEY` and server-only `PARTNER_PREVIEW_STORAGE_KEY`. Start the isolated source preview using the established setup, with signed-in preview identities and their ordinary grants. [Preview setup](../README.md)
3. Fill the fixture manifest from the preview inventory before grading any case. Record both synthetic tenant slugs and organization IDs, designated area IDs, required tag IDs, and verified Person link and disposable assignment IDs. Label confirmed tenant A and B tagged participant sessions `A_TAGGED` and `B_TAGGED`, a linked account with the required tag in neither tenant `A_UNTAGGED`, a linked account with the required tag in B only `B_DUAL_LINKED`, and a tenant A manager with no participant tag `A_STAFF`. Link each label to the matching preview fixture privately. Also record verified fixture IDs for known PDF, MP4 and HLS objects and their digests, a draft and published resource in each tenant, a course and a published test event. Capture the unconfirmed control where available. Use the committed test bytes only when the hosted fixture inventory identifies them. Obtain authorization before any disposable fixture action and record the initial state for restoration.
4. Run the table in order. For each case capture its status, UTC time, preview and app identifiers, fixture labels, safe response summary and database or request receipt. For isolation, pair the denied or empty database read with a matched authorized control proving the fixture exists. On a failed case retain its evidence and continue only while the following fixtures remain in their expected state.

| Case | Recoverable November 28 evidence | Current hosted receipt required in step 4 |
| --- | --- | --- |
| PP08 | Historical PASS. Anonymous listing `200 []` and exact-bucket `400 NoSuchBucket`; private metadata and digest-matched PDF and MP4 via administrator `200`. | Capture private bucket and object denial from the standard anonymous client and matched authorized metadata and digest controls. |
| PP09 | Tagged participants saw their tenant area and published canaries in the Data API. | Open each tenant's participant area as its verified tagged fixture and record the rendered designation and matching authorized hosted rows. |
| PP10 | Linked untagged sessions returned `200 []` where tagged controls saw rows. | Record the ordinary untagged participant denial and hosted empty rows with the same tagged control returning the expected row. |
| PP11 | The B-tagged dual-linked fixture saw B data and A returned `200 []`. | Record the eligible tenant's positive and the other tenant's empty or denied database result using the approved dual-linked fixture. |
| PP12 | Untagged operations staff saw management data including a draft. | Use `A_STAFF` for allowed tenant A draft management and existing participant data denial. Record database-layer decisions for both. |
| PP13 | Administrator bytes matched digests and ordinary direct Storage requests were denied. | Use the normal authenticated content path for known private bytes, match their digest, and capture the unauthorized fixture's denial and ordinary Storage privacy result. |
| PP14 | Existing GoTrue session remained valid after tag removal and generic rows returned `200 []`. A service-control URL still returned `200`. | Use the existing synthetic session before and after the approved removal of its test assignment. Capture session status, hosted row and application delivery outcomes, and the disposition of any app-issued link. Restore the assignment and record the recovered positive. |
| PP15 | Historical PASS. A revoked Person link left GoTrue valid, scoped rows returned `200 []`, and the database rejected an unrelated link change. | Capture fixture-link authorization and current session/database outcomes before and after the approved revocation. Verify the fixture-scoped management denial and record restoration and recovery. |
| PP16 | Authorized publishing exposed a same-tenant draft, restoration hid it, and a foreign draft update returned `200 []`. | Record the tenant staff publication and rollback of a disposable draft, participant visibility by tenant at the database layer, and private video, HLS and course receipts. |
| PP17 | No source-bound hosted event registration receipt recovered. | Register the linked synthetic Person for the fixture event and repeat once. Record the single stable relationship and unchanged synthetic Auth user count. |
| PP18 | Workflows were disabled for both tags, no workflow runs were initiated, and generic area titles differed. | Verify tenant-specific designation and tag settings with approved preview fixtures. Record settings, disabled workflow flags and unchanged preview workflow counts before and after the participant action. |

5. Confirm any disposable fixture restoration and preserve the PP08 and PP15 matched positive controls. Issue one hosted verdict per case from the collected evidence.

## Final hosted acceptance statement

PP08, PP09, PP10, PP11, PP12, PP13, PP14, PP15, PP16, PP17 and PP18 are each **NOT ESTABLISHED** for current hosted acceptance. The ordered run stopped at the common transport gate before any hosted case action. Each case needs an authorized preview runner with HTTPS egress to the pinned project and the secure project and fixture access in steps 1–3, followed by its individual receipt in step 4. PP08 and PP15 retain historical hosted PASS baselines and both passed the Round 13 local regression. The remaining historical observations are recorded per case above.
