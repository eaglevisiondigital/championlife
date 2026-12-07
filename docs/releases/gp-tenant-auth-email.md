# Tenant Auth email preview and rollback

Use the dedicated synthetic Supabase preview project and its matching Netlify Deploy Preview. Check the preview project reference, the deployed browser configuration, and the immutable deploy commit before applying an Auth patch. The manifest records the production origin for later review. For preview, substitute the exact tested HTTPS preview origin as `site_url` with no trailing slash.

## Auth configuration

- Set `site_url` and add the two manifest finish URLs on the same origin to `uri_allow_list`. Retain existing reviewed compatibility callbacks during migration. If the provider requires an allow-list pattern for a query parameter, limit it to the two exact finish paths and the query boundary. Test the allowed destinations and refusal of lookalike hosts and paths.
- Load the four subject settings from the manifest and the literal HTML from its four template files. Apply the four templates and callback settings in one preview Auth patch. Confirm the resulting fields by reading back the same preview project.
- Send each invite, recovery, confirmation, and sign-in message through the matching finish URL. The exact SowGo route selects the outreach logo and body. Each email link comes from the provider's `ConfirmationURL`. The confirmation and sign-in templates also show the provider's one-time code for manual entry.
- Verify the account-ready mail and invite sender against the same routes and branding. Exercise old links through their compatibility routes. Reissue links from a different Supabase project using the authorized sender on the intended project.

## Preview evidence

Use synthetic recipients. For both brands, capture the provider email and verify the expected subject, logo, button, and link. Follow each invitation and recovery link into the shared finish page, save a password, and sign in again. Check expired and reused links, disallowed return destinations, and callback identity. Verify sign-in via the typed one-time code and via the email button. Keep link tokens and passwords out of logs and proof artifacts.

The disposable GoTrue and Mailpit preview applies the same template manifest and delivers mail only to a local capture inbox. Run `node tools/backend-tests/tenant-auth-email.preview.mjs` with Docker Compose. On the sign-in and finish draft, set `TENANT_AUTH_BROWSER_PROOF=1` to include Chromium checks against that inbox.

## Rollback

Before the preview patch, save the current values of `site_url`, `uri_allow_list`, and the eight Auth fields named in the manifest. Preserve the distinction between unset and configured fields. Compare the current values with the exact candidate before rollback so any intervening edits can be reviewed. Restore only the captured fields on the same preview project. Read back the restored values and verify the original preview callback and sign-in behavior.
