# Champion Life and SowGo sign-in email release

Netlify publishes the sign-in and finish pages. Supabase Auth stores the email subjects and HTML separately. A site deploy leaves the live mail settings unchanged.

## Scope

The [manifest](gp-tenant-auth-email.json) lists four subjects and four HTML files. Each email uses the provider’s `ConfirmationURL`. Confirmation and sign-in emails also show the one-time code. Invitations and recovery emails link to password setup.

| Message | Subject field | HTML field |
| --- | --- | --- |
| Invitation | `mailer_subjects_invite` | `mailer_templates_invite_content` |
| Recovery | `mailer_subjects_recovery` | `mailer_templates_recovery_content` |
| Confirmation | `mailer_subjects_confirmation` | `mailer_templates_confirmation_content` |
| Sign-in code and link | `mailer_subjects_magic_link` | `mailer_templates_magic_link_content` |

The project shares these templates across its users. The exact `/account/champion-life/finish/sowgo` route with or without a query selects SowGo. The default is Champion Life. Check other tenants using this project before rollout. Another tenant needs its own approved branding and routing before these templates can represent it.

Review any enabled Send Email hook because it can handle delivery outside the built-in templates. Check other enabled emails separately, including email changes, reauthentication, security alerts and the [account-ready worker](gp-tenant-account-delivery.md). They are outside this patch.

## Preview

Run the offline checks from the repository root.

```sh
node --test tools/backend-tests/tenant-auth-config.test.mjs tools/backend-tests/tenant-auth-email.test.mjs
```

With Docker Compose, run `node tools/backend-tests/tenant-auth-email.preview.mjs` for disposable GoTrue and Mailpit delivery. Set `TENANT_AUTH_BROWSER_PROOF=1` to exercise the browser flow. For a hosted preview, verify the isolated Supabase ref, browser configuration, Netlify deploy commit and exact preview origin. Use a dedicated project already configured for that Site URL and both finish paths. Keep all preview mail in a capture inbox and use synthetic recipients.

Use the following command to exercise signup, password sign-in and a later reopen in the same Chromium profile. It writes screenshots with the one-time code, link and account details concealed. The disposable provider issues a 120-second access token for this test. The browser closes, waits for expiry and reopens the same profile to check automatic refresh. Keep the standard access token lifetime and renew the session through the existing SDK. Never store a password as a device credential.

```sh
TENANT_AUTH_BROWSER_PROOF=1 TENANT_AUTH_EVIDENCE_DIR=../tenant-auth-evidence node tools/backend-tests/tenant-auth-email.preview.mjs
```

For each brand, verify the subject, logo, action and destination of all four messages. Use separate fresh emails for the typed code and sign-in link. Check the intended account and return path, then confirm expired or reused links and external destinations fail safely. Follow each invitation and recovery link, save a password and sign in again. Keep passwords, codes and links out of evidence.

## Production check

The read-only command targets only Supabase project `exdocjbmylgxssanymjk`. Supply `SUPABASE_ACCESS_TOKEN` through the operator’s protected environment. Use a management credential with Auth configuration read access. Keep it out of command arguments, logs and browser code.

```sh
node tools/tenant-auth/email-config.mjs --check
```

This sends one `GET /v1/projects/exdocjbmylgxssanymjk/config/auth`. The report compares each field exactly, including HTML whitespace, and checks that `site_url` is `https://championlifefwb.com` without a trailing slash. Exit 0 means the site and eight fields match. Exit 2 means a mismatch or missing field. Exit 1 means the check could not run. The report omits provider values and credentials.

For both finish paths, `sameOriginWithQuery` checks coverage under the [documented same-origin rule](../OUTREACH-AUTH-CALLBACK-CONFIG.md). `exactAllowListEntry` separately reports literal membership in `uri_allow_list`. A bare entry alone cannot establish coverage for a URL with a query. The check does not interpret wildcards or follow a live email link. Confirm both destinations with a real provider flow in the approved environment.

The report also shows whether a session lifetime, inactivity timeout or single-session restriction is configured and whether the Send Email hook is enabled. An unknown result requires a dashboard check. The comparison does not change or grade those settings. Record them separately from the template result.

## Manual release

1. Confirm the reviewed site build is serving both finish routes on the production origin. Run the production check. Stop for review if the Site URL differs, callback coverage is unclear, a hook overrides delivery or any required setting cannot be read.
2. Save a private rollback copy of just the eight original fields on this project. Preserve unset values and any provider defaults. Record the current callback and session checks separately. Keep the full provider response out of files and logs.
3. Run `node tools/tenant-auth/email-config.mjs --export-patch` from the reviewed commit. It prints only the eight local JSON fields and makes no request. Compare them to the approved manifest and template files. The tool has no apply command.
4. Immediately before saving, confirm the baseline still matches. In the authorized release window, use the Supabase Auth email editor or an approved [Management API client](https://supabase.com/docs/reference/api/v1-update-auth-service-config) to apply only those eight values to `PATCH /v1/projects/exdocjbmylgxssanymjk/config/auth`. Leave Site URL, redirects, SMTP, sender, hooks, session limits, OTP settings and all other templates unchanged.
5. Rerun `--check`. Record the project, UTC time, reviewed commit, eight field results and both callback checks. Verify the other settings stayed unchanged. Report delivery and signed-in browser results separately when an approved recipient and test window are available.

## Rollback

Read back the same project before restoring. Compare each affected field with the released value and stop on any intervening edit. For a partial save, restore only fields changed by this release. Restore the captured values or original defaults in the same editor or approved client. Verify the restored fields against the private baseline and recheck sign-in. The candidate check can show differences after rollback. A site rollback alone leaves Auth mail in place.
