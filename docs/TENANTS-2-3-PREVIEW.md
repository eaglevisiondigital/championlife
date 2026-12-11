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

## Partner Platform on an authenticated Cloud preview

Build the tenant preview as above against a disposable Auth and PostgREST gateway. Configure the Auth email template to deliver `{{ .Token }}` as a code to a local mail sink and create fictional reviewers with `.test` addresses. Give each reviewer the intended tenant membership and review access in the disposable database.

Use the port and HTTPS origin from the authenticated Cloud HTTP preview. The organization UUID is the provisioned tenant ID in the disposable database.

```sh
node tools/platform/serve-partner-tenant-preview.mjs \
  --site remnant-nation --organization "$PREVIEW_ORGANIZATION_ID" \
  --port 4177 --hosted-origin "$AUTHENTICATED_PREVIEW_ORIGIN" \
  reviewer-one@preview.example.test reviewer-two@preview.example.test
```

For a loopback-only check, omit `--hosted-origin`. The Partner Platform is at `/tenants/remnant-nation/partner-platform.html`. The browser connects to Auth and approved Partner Platform RPCs on the same origin. The server forwards them to the isolated loopback gateway and scopes organization requests to the selected tenant. The build and gateway use the local browser key. Private review text belongs in the disposable backend, where the review RPC checks each reviewer's access.

After catalog provisioning, a database operator inserts each draft into `private.partner_book_reviews` with its `organization_id`, `book_id`, and `content`. The content object has `title`, `approval`, and `chapters`. A chapter has `id`, `title`, `pages`, and `workbook`. A page has a `paragraphs` array of text. A workbook has `questions`, `blanks`, `declaration`, `keyPoint`, and `sharePoint`. Use `Pending David’s approval` for the two manuscripts and `COMPILED / PENDING David’s approval` for the compiled study. The review service applies the label to each page.

For each study, insert a corresponding `organization_id`, `book_id`, and `user_id` into `private.partner_book_reviewers` for each existing tagged reviewer. Keep manuscript payloads, review grants, and account credentials out of Git and static build artifacts.

Stage an owner-approved study by copying its exact approved text and workbooks to the tenant's `private.partner_books.approved_content` in the disposable database and recording `approved_at`. Remove the draft approval fields and use `format: "manuscript"` to retain the reader's heading and line-break formatting. Set `study_only` for approval limited to the study. The shelf uses its own lookup and continues to show its pending state until it has separate approval.

When the approved snapshot preserves the reviewed chapter IDs and page order, copy review-mode positions and workbook answers to the approved channel without overwriting existing approved state. Retire the old reviewer grants for that snapshot. Existing review links still open the approved chapter for admitted partners.

## Verify

```sh
npm ci --ignore-scripts --prefix tools/backend-tests
npm run test:tenant-2 --prefix tools/backend-tests
npm run test:tenant-preview:browser --prefix tools/backend-tests
node tools/backend-tests/partner-value-adds.test.mjs
```

The database test provisions both sites, claims their invitations, and checks each ordered pair among Remnant Nation, LOCKLIEL, and Champion Life. It checks People, household, tag, settings, giving, and canonical course boundaries, including attempts to write foreign records. The Chromium test uses tenant-specific synthetic broadcasts, sermon notes, and giving presets to check the website in both directions within one browser session. It also verifies the Bible and tenant-specific learner state. Set `TEST_CHROMIUM_EXECUTABLE` to an installed Chromium binary if the browser is unavailable to Playwright.

The preview branch also passed an end-to-end check on disposable PostgreSQL, GoTrue, and PostgREST. Both synthetic owners received an email code through local Mailpit, signed in with Chromium, and claimed their own invitation. The authenticated REST checks covered all six ordered tenant pairs, including rejected foreign settings reads and writes and empty foreign People, tag, and household queries. A local production-mode build matched all 522 public files from `b4c5443` byte-for-byte.
