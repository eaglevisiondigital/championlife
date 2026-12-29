# Remnant Nation and LOCKLIEL preview

The tenant preview uses the provisioning, verified first-owner invitation, and organization-scoped People workspace from PR #194. It adds these public website routes to the loopback preview build.

| Tenant | Home | Courses | Watch Live | Sermon notes | Quick Giving |
| --- | --- | --- | --- | --- | --- |
| 2 · Remnant Nation | `/tenants/remnant-nation/` | `/tenants/remnant-nation/courses.html` | `/tenants/remnant-nation/watch.html` | `/tenants/remnant-nation/sermon-notes.html` | `/tenants/remnant-nation/give.html` |
| 3 · LOCKLIEL | `/tenants/lockliel/` | `/tenants/lockliel/courses.html` | `/tenants/lockliel/watch.html` | `/tenants/lockliel/sermon-notes.html` | `/tenants/lockliel/give.html` |

The [preview site configuration](../config/platform/tenant-preview-sites.json) selects each tenant's name, accent color, courses, gathering schedule, exact broadcast sources, published notes, and giving presets. Keep approved public content in the relevant tenant's entry. Both tenants have a sample three-lesson course. Answers, notes, and course progress are device-local and keyed by tenant and course. Watch Live includes the World English Bible, published and temporary personal notes, native player controls, chat and provider handoffs, and TV guidance. Tenant broadcast channels, schedules, and sermon notes await verified content. The configured YouTube detector uses the requested site's channel and verifies that the video belongs to that channel.

Quick Giving shows a one-time donation configuration with sample USD amounts. The provisioning RPC creates the organization with all six giving switches disabled and no default fund or destination. The Quick Giving page has no payment controls or provider integrations.

## Build and provision locally

Apply the same baseline and provisioning migrations as in [Tenant 2 readiness](TENANT-2-READINESS.md) to a disposable local Supabase instance. Use its loopback URL and browser key for the build and keep its service-role JWT in the operator's process. A new build picks up changes to the public site configuration.

```sh
CONTEXT=tenant-preview node tools/site-build/build.mjs
node tools/platform/serve-tenant-preview.mjs --port 4177
```

Run the command below for `remnant-nation` and `lockliel` with the respective verified owner details. It uses the name, kind, color, and giving label from the selected site's entry. Share the returned invitation privately. For acceptance tests, use synthetic owners and a local mail sink.

```sh
node tools/platform/provision-preview-tenant.mjs \
  --site "$TENANT_SLUG" \
  --site-origin http://127.0.0.1:4177 \
  --owner-email "$TENANT_OWNER_EMAIL" \
  --owner-first-name "$TENANT_OWNER_FIRST_NAME" \
  --owner-last-name "$TENANT_OWNER_LAST_NAME"
```

The build reads `TENANT_PREVIEW_SUPABASE_URL` and `TENANT_PREVIEW_SUPABASE_PUBLISHABLE_KEY`. The provisioning command reads `CHAMPION_TENANT_LOCAL_SERVICE_ROLE_KEY`. The preview configuration accepts only loopback database URLs. Its public site artifacts go to `.supabase/tenant-preview`.

## Verify

```sh
npm ci --ignore-scripts --prefix tools/backend-tests
npm run test:tenant-2 --prefix tools/backend-tests
npm run test:tenant-preview:browser --prefix tools/backend-tests
```

The database test provisions both sites, claims their invitations, and checks each ordered pair among Remnant Nation, LOCKLIEL, and Champion Life. It checks People, household, tag, settings, giving, and canonical course boundaries, including attempts to write foreign records. The Chromium test uses tenant-specific synthetic broadcasts, sermon notes, and giving presets to check the website in both directions within one browser session. It also verifies the Bible and tenant-specific learner state. Set `TEST_CHROMIUM_EXECUTABLE` to an installed Chromium binary if the browser is unavailable to Playwright.

The preview branch also passed an end-to-end check on disposable PostgreSQL, GoTrue, and PostgREST. Both synthetic owners received an email code through local Mailpit, signed in with Chromium, and claimed their own invitation. The authenticated REST checks covered all six ordered tenant pairs, including rejected foreign settings reads and writes and empty foreign People, tag, and household queries. A local production-mode build matched all 522 public files from `b4c5443` byte-for-byte.

## Verify Partner Platform admission

From the repository root, install the backend-test dependencies as above, then run the following commands with Playwright Chromium installed or set `TEST_CHROMIUM_BIN` to a local Chromium executable.

```sh
CONTEXT=deploy-preview NETLIFY=true HEAD=codex/gp-partner-proof-20261216 \
  DEPLOY_PRIME_URL=https://deploy-preview-242--championlifechurch.netlify.app \
  node tools/site-build/build.mjs
node tools/backend-tests/partner-platform.browser.mjs
node tools/backend-tests/partner-access.browser.mjs
```

The first browser check uses synthetic RPC responses and exercises the shared lesson templates, including Netlify’s clean links. The second connects the actual Family Hub and Partner scripts to migrated in-memory PostgreSQL. Each test identity has four reviewed links and receives a Partner tag in one organization. The same session must lose access after revocation and a token refresh. The test checks both the tenant selected in Family Hub and direct course URLs. Set `EVIDENCE_DIR` to retain screenshots.

By default the browser checks use local build files. Set `PARTNER_PREVIEW_ORIGIN=https://deploy-preview-242--championlifechurch.netlify.app` to load the deployed pages. The Partner workflow checks the deployed configuration revision and compares scripts, styles and the logo with the PR commit before and after the tests. Access checks use disposable local PostgreSQL and synthetic Auth. The tests never sign in to a hosted tenant or provision a real user.

Remnant Nation uses `#784434` and LOCKLIEL uses `#34564b`. Only LOCKLIEL receives the repository's LOCKLIEL mark. The test measures the sign-in border, Partner header and selected tab with both test database rows deliberately set to the old blue. The two extra Partner test fixtures use the [Champion Life gold](../assets/css/styles-base-20260915.css) and [Dustin Courageous red](https://github.com/eaglevisiondigital/dustincourageous/blob/8ad84a1/assets/css/styles.css).

Only the exact #242 Netlify build and local tenant build add `partnerPreview` to the generated public configuration. This setting carries the validated colors. It enables clean lesson links, tenant-specific navigation, Watch sharing and membership rechecks on those pages. Access still comes from the signed-in user's memberships. The production build omits this setting, both tenant entry pages, the sign-in branding script and intake. Run `node tools/backend-tests/site-build.test.mjs` to check production defaults and rejected preview combinations.
