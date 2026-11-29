# Partner Platform preview

The preview uses Champion Life's shared confirmed account, Person link, organization and tag rules. A tenant chooses its area title and designated tag. A verified, active link and active assignment to that tenant's enabled tag control participant entry. Existing portal staff permissions govern management operations separately.

## Isolated preview setup

1. On a requalified synthetic Supabase environment with the existing Champion Life schema, apply `install.sql`, `storage.sql`, and `authoring.sql` in that order. The Storage script provisions the private `partner-platform-preview-private` bucket. For an environment already running the prior preview schema and bucket, apply only `authoring.sql`.
2. For each synthetic organization, provision a `portal_areas` record with `area_key = 'partner_platform'` and the tenant's display title. Use `set_portal_tag_rule` to configure the tenant's tag. Link a confirmed synthetic Auth account to a Person and assign the tag. Seed optional directory listings in `private.partner_platform_directory`. Keep the test tags' workflows disabled.
3. Supply `PARTNER_PREVIEW_SUPABASE_URL`, `PARTNER_PREVIEW_PUBLISHABLE_KEY`, and `PARTNER_PREVIEW_STORAGE_KEY` from the existing isolated environment. The Storage key is the existing server-only service-role JWT. Run `node tools/partner-platform-preview/server.mjs` and visit `http://127.0.0.1:8080/tools/partner-platform-preview/?tenant=<synthetic-slug>`. The preview binds to loopback and serves a fixed file list. Its startup allowlist covers local Supabase and the specified acceptance ref.
4. Sign in with the tenant's existing portal-management role and follow **Staff authoring**. Choose the type and save a draft. Upload PDF or MP4 files, add course lessons, or enter event details. For an HLS package, use `stream.m3u8` and `segment-<sequence>.ts`; the editor uploads segments before the playlist. After publishing, a tagged participant can open the resource. Returning it to draft closes subsequent participant requests.

Kind is fixed when a draft is created. Media objects are uploaded once, so changing bytes requires a new resource. HLS authoring publishes a single immutable MPEG-TS package with local segment names. It has no live encoder or rolling-playlist editor. Video files and segments are limited to 32 MiB per object, and playlists to 64 KiB.

## Source to endpoint mapping

| Behavior | Source and endpoint |
| --- | --- |
| Sign-in and tenant entry | `preview.js` and the shared `champion-life-auth.js` client call GoTrue and `POST /rest/v1/rpc/read_partner_platform`. |
| Resource delivery | `server.mjs` serves `GET /api/partner-content/<tenant>/<resource UUID>/<file>`. Every PDF, video, playlist, and segment request checks the caller's JWT through `POST /rest/v1/rpc/partner_platform_asset` before reading private Storage. |
| Direct and copied links | `storage.sql` denies the bucket through ordinary Storage policies. Application URLs carry no credential. The preview issues no signed bearer URLs. Previously downloaded bytes remain on the recipient's device. |
| Staff authoring | `authoring.js` calls `read_partner_authoring`, `save_partner_resource`, and `set_partner_resource_publication` in `authoring.sql`. The server resolves the management area and uses existing portal permissions, resource audit triggers, and optimistic revisions. The publication readiness trigger also covers the inherited staff PATCH. |
| Private upload | `PUT /api/partner-authoring/<tenant>/<resource UUID>/<file>` calls `partner_authoring_upload` with the staff token. The gateway validates the allowlisted file format and uses server-only Storage credentials to create the scoped object without overwrite. |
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

The isolated database test replays the Champion Life migrations through PGlite. It exercises the real SQL, resource gateway and synthetic PDF/MP4/TS bytes. The Chromium authoring journey creates resources, uploads bytes, edits draft lessons, publishes and consumes them as a participant. It substitutes the Auth and Storage transports. DOM checks also use a mock session. Hosted acceptance requires qualified branch access and genuine confirmed users and Storage controls. The recovered acceptance input is in `acceptance/PP08-PP18.json`.
