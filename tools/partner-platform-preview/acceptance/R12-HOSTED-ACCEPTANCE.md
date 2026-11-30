# Round 12 Partner Platform hosted acceptance

## Round 11 record

The Round 11 task transcript (`6b0cd995`) was unavailable in this task. The GitHub read-back for `r11-5-partner-acceptance`, `codex/r10-5-partner-hosted`, and `dev/partner-platform-20261129` was `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` for all three. The older build marker `6c5b1f2c` is an ancestor of that head. The identical Round 10 and Round 11 branch heads contain no new Round 11 commit, final statement, or case table for R11-5. Whether R11-5 issued a statement or ran cases in its task remains unevidenced. [Round 11 branch](https://github.com/eaglevisiondigital/championlife/tree/r11-5-partner-acceptance)

Supply Note 6 records the Round 11 prompt as follows.

> Allow this running task to verify the two exact Netlify deploy previews referenced by PRs #179 and #180 and the public SowGo Minden routes. All three destinations currently return proxy CONNECT 403. Existing package-manager grants stay in place. Public internet access. Restricted to 6b0c8eaae33973bf3155440--championlifechurch.netlify.app, 6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app, sowgo.org, package manager domains.

The note records that DT accepted at 20:21 CST and six agents resumed. Its quoted finish record says “Cloud Environment access request did NOT change enforced network policy; hosted checkout NOT established (proxy CONNECT 403).” The named grant did not include the Partner Supabase host.

The inherited lane record describes Round 3 application of `20261129160458` to the preview, `17/17` checks, and `23/23` hosted PostgreSQL assertions. Without a case-by-case receipt, those aggregate counts are not assigned to individual cases here. The Round 4 summary records `CONNECT 403` on the hosted data plane and PP09–PP18 unevidenced hosted. No Round 5 case receipts were available. The table uses the November 28 observations committed in [PP08–PP18 case definitions](./PP08-PP18.json). Its own notice says those observations are not November 29 application verdicts.

| Case | Historical hosted evidence from November 28 | Round 12 missing hosted evidence |
| --- | --- | --- |
| PP08 | PASS baseline. Anonymous listing `200 []`, exact private bucket lookup `400 NoSuchBucket`, private metadata and digest-matched PDF/MP4 via admin `200`. Anonymous object access denied. | Revalidate those controls on the current preview. |
| PP09 | Tagged participants saw their tenant's area and both canaries through Data API. | Genuine tagged entry via the current application and database evidence for the matching tenant. |
| PP10 | Both linked untagged users received `200 []` where tagged counterparts saw rows. | Current participant endpoint denial with positive control and hosted database read result. |
| PP11 | SowGo-tagged dual-linked user saw SowGo data and Champion Life returned `200 []`. | Current participant endpoint and hosted database-layer evidence across both synthetic tenants. |
| PP12 | Untagged Church portal admin could see management-capable records including the draft. | Current participant entry denied for the staff fixture and management allowed, with database evidence for each. |
| PP13 | Known PDF and MP4 matched admin digests. Ordinary direct Storage requests were denied, including for tagged users. | Current application's authorized-file receipt with matched digest and hosted denied-access evidence. |
| PP14 | Same GoTrue token stayed valid after tag removal, area/resource reads went to `200 []`, and a 180-second service-control URL still returned `200`. | Current application delivery before and after revocation, hosted database read results and actual app-issued signed-URL behavior if applicable. |
| PP15 | PASS baseline. Same GoTrue token stayed valid after link revocation, data reads were `200 []`, and the database rejected a cross-person link change with `403 / 42501`. | Revalidate link revocation and authorization using the current hosted preview and disposable fixtures. |
| PP16 | Authorized publishing revealed same-tenant draft, restoration hid it, and explicit foreign draft update returned `200 []`. | Current authoring and published content workflow, private video/live/course receipts, and database-layer scope. |
| PP17 | No source-bound Partner event workflow verified. | Relationship receipt, idempotence and distinct unchanged Auth count under the actual workflow. |
| PP18 | Workflows remained disabled for both tags, zero runs were initiated and generic area titles differed. | Current authorized designation and tag settings plus preview-side evidence of unchanged financial workflow configuration and run counts. |

## Round 12 boundary and regression checks

A credential-free health request to the exact backend allowlisted by `server.mjs` produced the following. The current environment status reported enforced restricted egress with the package-manager preset and no custom host entries. The Supabase connector exact project lookup also returned `NotFoundException` with `Project not found`; it did not establish a usable preview connection.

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

The connection stopped before reaching Auth. No preview credentials were sent and no hosted case ran. The network capability needed is enforced HTTPS egress to `bkbmjisprwmkptywtmih.supabase.co:443`, or execution from an authorized preview runner with access to it. The configuration inputs for that runner are the existing preview-only credentials and synthetic fixture bindings listed below. The selected Cloud environment reports no configured runtime secrets for them.

The repository's existing local test and Chromium journeys ran at `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c` under Node `v24.22.3`, the installed Chromium, and HLS.js `1.6.13`. Local PostgreSQL assertions used PGlite, and the browser journeys substituted Auth and Storage transport.

```sh
PARTNER_TEST_CHROMIUM=/usr/bin/chromium PARTNER_TEST_HLS=/path/to/hls-1.6.13.js \
  node --test tools/backend-tests/partner-platform-preview.test.mjs \
  tools/backend-tests/partner-platform-preview.dom.mjs
```

```text
✔ PP08 local: bucket and exact object hidden, with service-role controls (32.587413ms)
✔ PP15 local: account link revocation and cross-person substitution (12.25792ms)
✔ local Chromium: preview opens PDF, MP4 and HLS, loads course and registers (1306.492822ms)
✔ local Chromium: ordinary staff create, upload, edit lessons and publish for participants (2735.688411ms)
ℹ tests 17
ℹ pass 17
ℹ fail 0
ℹ skipped 0
```

No local PP08 or PP15 regression was observed. Current hosted regression results remain open for both.

## Ordered hosted run and receipts

1. From an authorized runner, repeat the exact health request above and record the proxy and upstream status. Round 12 reached this step and stopped at `CONNECT=403`. Once reachable, confirm by project and migration read-back that the isolated target is `bkbmjisprwmkptywtmih` and that the recorded migration `20261129160458` is applied. Record the app source SHA and tenant preview route from the [existing setup](../README.md). Use the existing `PARTNER_PREVIEW_SUPABASE_URL`, `PARTNER_PREVIEW_PUBLISHABLE_KEY`, and server-only `PARTNER_PREVIEW_STORAGE_KEY` through secure configuration. The preview app may run on the authorized runner while the tested Supabase data plane is hosted. Reuse existing synthetic fixtures and authenticated sessions. Keep the service-role client separate from participant and staff clients.
2. Record non-secret identifiers for the two disposable tenant slugs and organization IDs; the required tag and Partner area ID for each; the tagged participants, dual-linked participant, untagged mapped participants, untagged operational staff and authorized tenant managers; the synthetic Person link IDs; the private bucket `partner-platform-preview-private` and resource/object IDs and SHA-256 digests for known PDF/MP4/HLS; and the course, lesson and event IDs. Resolve these from the preview fixture inventory. Use the committed `fixture.pdf`, `fixture.mp4`, and `segment-1.ts` bytes where those correspond to the selected fixture. Keep real accounts, production targets, credentials and private data outside the run. Record UTC timestamp, fixture role and tenant, outcome and request ID or database receipt for each case. For tenant isolation require a hosted denied or empty database read paired with the authorized control; UI behavior alone cannot grade it.
3. PP08. Check anonymous private Storage discovery with the scoped bucket and known objects, and pair it with authorized metadata and object digest controls. Record listing/lookup/access statuses, the private flag and matching digests.
4. PP09. Open the Partner area as each tenant's confirmed linked tagged participant. Record rendered designation, area/resource IDs and the authorized hosted database read for that tenant.
5. PP10. Open that same area as the confirmed linked untagged control. Record the denied hosted read and the matched tagged read returning the expected fixture rows.
6. PP11. With the approved synthetic dual-linked fixture, verify each tenant's configured tag is tenant scoped. Record the same-tenant positive read and the denied foreign hosted database read for the otherwise linked account.
7. PP12. Use the untagged operational staff fixture in management and participant views. Record authorized management and denied participant reads at the database layer.
8. PP13. Read the known PDF through the authorized application delivery path and compare its digest. Record the ordinary Storage access result and the hosted denial for a fixture lacking permission to the same object.
9. PP14. Keep the authorized synthetic participant's session active, verify the initial area/file controls and disable its disposable tag assignment through the authorized preview management path. Recheck the application and hosted reads in the original session, record served status and the actual lifetime of any application-issued signed URL, and restore the assignment. The application source documents an authenticated content gateway with no application-issued bearer URLs. Record observed behavior and label any service-control URL separately.
10. PP15. Confirm the restored tagged control, revoke the disposable fixture's Person link using the approved manager action, then record the existing session status, read denials and the application/database authorization result protecting the other synthetic Person link. Restore the fixture access and record the recovery read.
11. PP16. Use authorized tenant staff publishing on preview-only draft PDF/video/HLS/course resources. Record draft and published read states, the foreign tenant denial at the database layer and the media/course access receipts. Restore fixture content state.
12. PP17. Register a linked participant for the named synthetic event via the Partner form, then retry once to verify idempotence. Record stable relationship ID and unchanged synthetic Auth user count.
13. PP18. Read each tenant's designation and required tag, and record the preview settings plus workflow counts before and after the run. Confirm the tested participant actions left financial thresholds, grace, cancellation, suspension, expiration and financial eligibility inactive. Record the restoration of any modified preview fixtures and issue one case-by-case result statement.

## Final availability statement

PP08, PP09, PP10, PP11, PP12, PP13, PP14, PP15, PP16, PP17 and PP18 remain **NOT ESTABLISHED hosted at the current head**. Each stopped before its first hosted data-plane action at the same missing preview egress grant. Each still needs the corresponding hosted receipt in steps 3–13 once the authorized runner and preview fixture binding are available. PP08 and PP15 retain historical PASS baselines. Round 12 established 17 local passes and zero local failures. The exact network failure applies to the acceptance run, with no case-level hosted failure or pass recorded.
