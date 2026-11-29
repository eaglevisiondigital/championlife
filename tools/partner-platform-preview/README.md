# Partner Platform preview

The preview uses Champion Life's shared confirmed account, Person link, organization and tag rules. A tenant chooses its area title and designated tag. A verified, active link and active assignment to that tenant's enabled tag control participant entry. Existing portal staff permissions govern management operations separately.

## Isolated preview setup

1. On a requalified synthetic Supabase environment with the existing Champion Life schema, apply `install.sql` and `storage.sql` once. The latter provisions the private `partner-platform-preview-private` bucket.
2. For each synthetic organization, provision a `portal_areas` record with `area_key = 'partner_platform'` and the tenant's display title. Use `set_portal_tag_rule` to configure the tenant's tag. Link a confirmed synthetic Auth account to a Person and assign the tag. Seed optional directory listings in `private.partner_platform_directory`. Keep the test tags' workflows disabled.
3. Provision resources in `portal_resources` with the appropriate `partner_kind`. Use the existing authorized portal-resources management API to publish them. Store PDF and MP4 objects as `<organization UUID>/<resource UUID>/document.pdf` and `.../video.mp4`. For a live resource, provide `stream.m3u8` and MPEG-TS segments named `segment-<sequence>.ts` under the same prefix. The stream supports a single rendition and relative segment names. Add course lessons to `private.partner_course_lessons`. A published `registration` resource records the existing Person's relationship to that event in `private.partner_event_registrations`.
4. Supply `PARTNER_PREVIEW_SUPABASE_URL`, `PARTNER_PREVIEW_PUBLISHABLE_KEY`, and `PARTNER_PREVIEW_STORAGE_KEY` from the existing isolated environment. The Storage key is the existing server-only service-role JWT. Run `node tools/partner-platform-preview/server.mjs` and visit `http://127.0.0.1:8080/tools/partner-platform-preview/?tenant=<synthetic-slug>`. The preview binds to loopback and serves a fixed file list. Its startup allowlist covers local Supabase and the specified acceptance ref.

## Source to endpoint mapping

| Behavior | Source and endpoint |
| --- | --- |
| Sign-in and tenant entry | `preview.js` and the shared `champion-life-auth.js` client call GoTrue and `POST /rest/v1/rpc/read_partner_platform`. |
| Resource delivery | `server.mjs` serves `GET /api/partner-content/<tenant>/<resource UUID>/<file>`. Every PDF, video, playlist, and segment request checks the caller's JWT through `POST /rest/v1/rpc/partner_platform_asset` before reading private Storage. |
| Direct and copied links | `storage.sql` denies the bucket through ordinary Storage policies. Application URLs carry no credential. The preview issues no signed bearer URLs. Previously downloaded bytes remain on the recipient's device. |
| Publishing | The existing staff `PATCH /rest/v1/portal_resources?id=eq.<resource UUID>` and row-level policies limit staff to their tenant. Participant reads require published status even for staff. |
| Course and registration | The preview calls `POST /rest/v1/rpc/read_partner_course` and `POST /rest/v1/rpc/register_partner_event`. The database resolves tenant and Person from the current verified account link. Registration inserts an idempotent event relationship and has no Auth write path. |
| Revocation and configuration | Existing authorized updates to `organization_person_tags` and the `set_portal_account_link` RPC take effect on the next authorization read. Tenant administrators update their designation through `set_partner_platform_designation` and choose the tag through `set_portal_tag_rule`. The preview has no financial benefit settings or payment calls. |

## Local verification

```sh
npm ci --prefix tools/backend-tests
node --test tools/backend-tests/partner-platform-preview.test.mjs tools/backend-tests/partner-platform-preview.dom.mjs
```

To include the local Chromium journey, supply an installed Chromium executable and the pinned HLS.js file:

```sh
curl -fsSL https://cdn.jsdelivr.net/npm/hls.js@1.6.13/dist/hls.min.js -o /tmp/partner-hls-1.6.13.js
PARTNER_TEST_CHROMIUM=/usr/bin/chromium PARTNER_TEST_HLS=/tmp/partner-hls-1.6.13.js \
  node --test tools/backend-tests/partner-platform-preview.test.mjs tools/backend-tests/partner-platform-preview.dom.mjs
```

The isolated database test replays the Champion Life migrations through PGlite. It exercises the real SQL, resource gateway and synthetic PDF/MP4/TS bytes. It substitutes the Auth and Storage transports. DOM checks also use a mock session. Hosted acceptance requires qualified branch access and genuine confirmed users and Storage controls. The recovered acceptance input is in `acceptance/PP08-PP18.json`.
