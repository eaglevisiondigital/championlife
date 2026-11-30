# Partner Platform PP08–PP18, Round 12

## Recovered record

The Round 11 task record `6b0cd995` could not be read. The task history request returned HTTP 403 `Domain forbidden`. GitHub readback shows `r11-5-partner-acceptance` and its Round 10 predecessor `codex/r10-5-partner-hosted` both point to `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`. Round 7 through 9 evidence refs also point to that commit. No Round 11-specific test output, per-item table, or final hosted statement was found on the branch. The current `dev/partner-platform-20261129` head also resolves to `1d23f7e1`, which contains the original build `6c5b1f2ccf2466e0471190731a807f9b46ad6033`.

The bundle attributes migration `20261129160458` and counts of 17/17 and 23/23 hosted PostgreSQL assertions to Round 3. The underlying assertion mapping and migration readback were unavailable. The Round 4 carry records a data-plane `CONNECT 403` and says PP09–PP18 lacked hosted evidence. The Round 5 task output was unavailable. The earlier branch observations below come from the separately preserved November 28 record [PP08–PP18 acceptance inputs](PP08-PP18.json), introduced in `d51cebbc2457c9ffb7382907efddd5bcb027f072`.

| Case | Last recoverable hosted observation, November 28 | Round 12 hosted evidence still required |
| --- | --- | --- |
| PP08 | Historical PASS. Anonymous listing `200 []`, exact bucket `400 NoSuchBucket`, private metadata control `200`, known PDF and MP4 digests matched under admin, and direct anonymous calls were denied. | Rerun the same known-object positive and negative controls on the current private bucket and application. |
| PP09 | Same-tenant tagged sessions received area and published canaries through Data API. | Bind the actual participant route and `read_partner_platform` to a confirmed tagged designee and scoped rows. |
| PP10 | Both confirmed untagged sessions received Data API `200 []` with matched positive controls. | Bind the accepted participant route and resource gateway to the same untagged denial. |
| PP11 | B's identically named tag with active links in both tenants yielded B data and `200 []` for A. | Show reciprocal hosted row and resource denial alongside positive controls from the current participant route. |
| PP12 | Untagged portal staff could see generic management data, including the draft. | Verify the separate management positive and participant database and delivery denials using the same session. |
| PP13 | Genuine admin bytes matched their digests. Generic direct and sign endpoints denied every fixture session. | Establish the current application delivery positive, against the exact known object, with unauthorized negative controls. |
| PP14 | Same GoTrue token still authenticated. Generic area/resources changed to `200 []` after tag removal. A preissued 180-second service-control URL still returned `200`. | Reuse the same genuine token and previously working application URL after changing only the synthetic tag. Record actual behavior of any application-issued URL. |
| PP15 | Historical PASS. The same token remained authenticated after link revocation. Data API returned `200 []` and cross-person substitution returned `403 / 42501`. | Revalidate link and substitution behavior on the accepted route and matching asset, with restoration. |
| PP16 | Staff could publish the local draft at the generic Data API. Wrong-tenant draft update returned `200 []`. | Bind current staff authoring and verify database, private media, and course boundaries under genuine sessions. |
| PP17 | No hosted proof of the accepted registration action or its side effects. | Capture the one existing Person–event relationship and unchanged Auth account count under the accepted action. |
| PP18 | Two tags had workflows disabled with no workflow runs. Generic titles differed and generic authenticated clients could not update titles. | Bind the current designation and tag controls and show workflow state before and after. |

## Current boundary and regression check

The Round 11 prompt approved by DT at 20:21 CST on November 29 was quoted in the supplied record:

> Allow this running task to verify the two exact Netlify deploy previews referenced by PRs #179 and #180 and the public SowGo Minden routes. All three destinations currently return proxy CONNECT 403. Existing package-manager grants stay in place. Public internet access. Restricted to 6b0c8eaae33973bf3155440--championlifechurch.netlify.app, 6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app, sowgo.org, package manager domains.

Its finish record says:

> Netlify permission prompt RESOLVED inside task: Cloud Environment access request did NOT change enforced network policy; hosted checkout NOT established (proxy CONNECT 403).

The Partner preview source pins a different host, `bkbmjisprwmkptywtmih.supabase.co`. In this task the Cloud Environment status was current and `restricted/enforced`, with no custom hosts and the `package_managers` preset. The first network-dependent step below, a credential-free GET of `https://bkbmjisprwmkptywtmih.supabase.co/auth/v1/health`, exited 56 with `HTTP 000` and `curl: (56) CONNECT tunnel failed, response 403`. The Supabase connector metadata lookup for `bkbmjisprwmkptywtmih` independently returned `NotFoundException: Project not found`. These results did not reach hosted GoTrue, PostgREST, or Storage from the runner. The case execution capability is a runner with enforced HTTPS egress to that exact preview host, plus existing preview fixture and database/Storage access through securely bound credentials. The connector alternative requires explicit access to this exact preview project. No production endpoint was queried.

The local source-bound regression command ran with the repository's exact dependency versions, `/usr/bin/chromium`, and HLS.js 1.6.13. It reported `tests 17`, `pass 17`, `fail 0`, and `skipped 0`, including:

```text
✔ PP08 local: bucket and exact object hidden, with service-role controls
✔ PP15 local: account link revocation and cross-person substitution
✔ local Chromium: preview opens PDF, MP4 and HLS, loads course and registers
✔ local Chromium: ordinary staff create, upload, edit lessons and publish for participants
```

No PP08 or PP15 local regression was observed. The PGlite and Chromium suite uses synthetic claims and substitutes Auth and Storage transport. Its output establishes local behavior.

## One-pass hosted run

1. On the isolated runner, check out application commit `1d23f7e1ddd6d43445367802c8a93ddc6ca6877c`. Record the exact target and UTC time, then run:

   ```sh
   curl --silent --show-error --max-time 15 --output /dev/null \
     --write-out 'HTTP %{http_code}\n' \
     https://bkbmjisprwmkptywtmih.supabase.co/auth/v1/health
   ```

   Retain the transport output. A service-layer response allows the next check. A proxy error stops the run here. This is the step reached in the Round 12 dry run.

2. Confirm the project ref is the disposable synthetic preview `bkbmjisprwmkptywtmih`. Capture its migration record for `20261129160458` and presence of `read_partner_platform`, `partner_platform_asset`, `read_partner_course`, `register_partner_event`, `read_partner_authoring`, `set_partner_resource_publication`, and `set_partner_platform_designation`. Check the two Storage policies in `storage.sql` and the private bucket `partner-platform-preview-private`. Use the installed branch readback for these checks. The source setup order and authoring upgrade path are in the [preview README](../README.md). Record a concrete missing prerequisite if this qualified preview is incomplete.

3. Choose the isolated fixtures and write a run manifest before capturing verdicts. Bind tenant slots `A` and `B` to their actual synthetic organization UUIDs and slugs, `partner_platform` and legacy area IDs, and distinct tenant-local `Partner` tag IDs with workflows disabled. Bind `A_TAGGED` to a confirmed guest-linked, tagged Person, `A_UNTAGGED` to a confirmed linked untagged participant, `B_TAGGED` to a confirmed account with verified links in both A and B but the tag in B only, `A_STAFF` to the untagged A manager with `people.read`, `tags.read`, `tags.manage`, `portal.manage`, and `staff.manage`, and `A_OTHER_PERSON` to a separate confirmed synthetic Person. Set aside an unconfirmed A fixture for PP09's negative control. Record the actual Auth and Person UUIDs, area, tag-assignment and link row IDs and revisions, and exact PDF, MP4, HLS, course, published event and draft event resource IDs tagged to their fixture tenant. Bind one draft MP4 and one published PDF per tenant and qualify known Storage bytes with the repository fixture digests. Use fresh synthetic setup following the preview README if fixture slots are absent, with the authorized preview owner provisioning and binding the existing service access. Save only synthetic identifiers and response summaries.

4. Bind `PARTNER_PREVIEW_SUPABASE_URL=https://bkbmjisprwmkptywtmih.supabase.co`, `PARTNER_PREVIEW_PUBLISHABLE_KEY` and server-only `PARTNER_PREVIEW_STORAGE_KEY` from the existing preview environment. Start `node tools/partner-platform-preview/server.mjs` on a runner with local port 8080 free, and verify the real Chromium page at `http://127.0.0.1:8080/tools/partner-platform-preview/?tenant=<manifest-slug>`. Retain genuine confirmed GoTrue session evidence without logging any JWT or credentials. Record the browser results and the real hosted PostgREST and Storage responses for the cases below. Capture zero rows or the actual database denial code for isolation checks. Rendering alone does not establish isolation. Use administrator credentials only for scoped controls, fixture management and audit counts.

5. Run these cases in order. Preserve the real response status, safe response shape, synthetic ID, and expected or actual assertion. On an assertion failure retain the same case's fixture and reproduction evidence and continue only if the next case's controls remain valid.

   | Case | Hosted action and expected evidence |
   | --- | --- |
   | PP08 | Compare `GET /storage/v1/bucket` and exact private bucket/known PDF and MP4 object access under anonymous and administrator controls. Anonymous listing excludes the named bucket and exact object operations deny. Admin bucket is private, downloads return `200` and match the recorded digests. |
   | PP09 | Use `A_TAGGED` on the exact A participant route. Capture confirmed GoTrue session, A-specific title and resource IDs from `read_partner_platform(p_tenant)`, and no B IDs. The otherwise matched unconfirmed account cannot use the participant path. |
   | PP10 | Use `A_UNTAGGED` on the same A route and known PDF while retaining the `A_TAGGED` positive. Record RPC `null`, selective `portal_resources?area_id=eq.<A_AREA_ID>` returning no rows, and asset denial. |
   | PP11 | Test `B_TAGGED` against its B route/resource positive and the A route, exact published rows and known A PDF. Record the A RPC `null` and database-policy filtered `[]`, plus the denied asset. Repeat the cross-tenant denial with `A_TAGGED` against B. |
   | PP12 | `A_STAFF` opens A's staff authoring route using `?tenant=<A_SLUG>&mode=manage` and reads the exact draft through `read_partner_authoring`. The same session gets `null` from `read_partner_platform` and a denied known A PDF. |
   | PP13 | `A_TAGGED` opens the published A PDF through `/api/partner-content/<A_SLUG>/<A_PDF_ID>/document.pdf`. Capture positive response, `application/pdf`, `private, no-store` and SHA-256 `c25b0f5e7b844361ecb551d7b5c6800656ac03b0ce7d522b38c24df14c3517d9`. Replay that exact URL under anonymous, A untagged and B tagged contexts and capture deny results. Verify direct Storage public, authorized and signing requests deny ordinary actors for the same known object. |
   | PP14 | After PP13's `200`, have `A_STAFF` disable only `A_TAGGED`'s fixture assignment. Reuse the same access token and exact application URL. Capture a still-valid `GET /auth/v1/user`, `read_partner_platform` returning `null`, and download denial. The source uses an authenticated gateway rather than emitting a signed bearer URL. Record any actual URL behavior and expiry encountered. Restore the assignment and capture the same session's positive controls again. |
   | PP15 | Retain the same token and tagged positive, then verify `A_TAGGED` cannot edit `A_OTHER_PERSON`'s synthetic link with `set_portal_account_link(p_org,p_person,p_email,p_active,p_note,p_revision)` (`403 / 42501`). Through `A_STAFF`, revoke only `A_TAGGED`'s verified fixture link, verify GoTrue still authenticates and capture participant `null`, scoped database `[]`, and PDF denial. Restore with `p_email: null`, a 10–500 character synthetic audit reason, and the live revision, then capture recovery. |
   | PP16 | With `A_STAFF`, create and publish an A draft via `save_partner_resource` and `set_partner_resource_publication`, supplying its live revision. Show B's draft is excluded from A's management read and unchanged after the cross-tenant publication authorization check. `A_TAGGED` cannot read its own draft before publish and can then load the approved private MP4 (`200` or `206`), HLS playlist and segment, and course contents. Verify B cannot read those exact A resources at the database and delivery layers, and repeat A→B on the B equivalents. Save before/after status and restore the draft. |
   | PP17 | Capture baseline preview Auth count and scoped fixture rows in `private.partner_event_registrations`. In `A_TAGGED`, register for the published A event through the preview and repeat the same action. Capture `true`, the UI confirmation, exactly one `(organization_id,event_id,person_id)` row and unchanged Auth count. Deny the untagged, wrong-tenant and draft event controls without additional rows. |
   | PP18 | Compare A and B baseline designations, their `portal_tag_rules`, both tag `workflow_enabled` values and scoped `tag_workflow_runs` counts. `A_STAFF` changes only A via `set_partner_platform_designation`, confirms A's display and denies B update. Disable only A's current rule with `set_portal_tag_rule` and capture A denial, continued access to its legacy area when permitted, and unaffected B. Both workflow flags remain disabled and no new scoped workflow run or payment operation appears. Restore A's prior designation and rule and read back both tenants. |

6. Save the case table and authorized cleanup readback for synthetic fixtures. Keep separate case verdicts for current hosted evidence, historical observations and local results. Retain the PP08 known-object positive controls and the PP15 original-session and restored-link controls.

## Final hosted acceptance statement

PP08 and PP15 retain historical hosted PASS evidence and both passed the Round 12 local regression. PP09–PP14, PP16 and PP18 have the limited historical observations above, while PP17 has no bound hosted acceptance evidence. PP08, PP09, PP10, PP11, PP12, PP13, PP14, PP15, PP16, PP17 and PP18 are each **NOT ESTABLISHED** for the current hosted preview. The common boundary is the observed CONNECT 403 before Auth, Data API or Storage, and the connector cannot resolve the exact preview project. Each case needs HTTPS egress to `bkbmjisprwmkptywtmih.supabase.co` and the existing preview capabilities in steps 2–4 to reach its individual evidence check. There was no current hosted application assertion failure to reproduce.
