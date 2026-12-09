# Champion Life account invitation delivery

The operator tool issues a Supabase Auth invitation to the same project that runs the tenant sign-in. It uses the branded finish route to select the Auth template and records the brand in administrator-only app metadata for the account-ready email. This metadata never grants access. Reviewed Person links and the existing server-side grants still determine permission.

## Preview invitation

Use the exact paired project and Deploy Preview origin pinned in `config/platform/acceptance-targets.json`. Configure the isolated project's Auth Site URL to that same origin and use the redirect and branded template candidate from this phase before sending. Use preview SMTP capture. The preview sender accepts only `example.test` and `example.invalid` addresses.

```bash
node tools/tenant-auth/invite.mjs \
  --recipient bessemer-fixture@example.invalid \
  --brand sowgo \
  --next '/staff-outreach-registration.html?campaign=96239654-69c8-44e3-8890-008fe27d0286'
```

Set `GP_TENANT_AUTH_URL` to the pinned HTTPS project URL and `GP_TENANT_LOGIN_ORIGIN` to the pinned HTTPS Deploy Preview origin. The command above validates the redirect without contacting Auth. Replace the example campaign UUID with the approved synthetic campaign UUID for a live preview check. For an authorized synthetic send, set `GP_TENANT_AUTH_ADMIN_KEY` from that project's server secret and add `--send`. Use `--brand champion-life` for church mail. Omit `--next` when the person should land on the account home.

When Auth accepts an invitation but the separate brand update fails, record the reported `gp_invite_brand` using Auth Admin on the same Auth user. Correcting that field requires no email. If the HTTP result is ambiguous, inspect the project's Auth logs before attempting a resend.

## Unified account Home

For an existing Phase B database, reapply `supabase/release/tenant-dashboard-access-forward-candidate.sql` before deploying the Home. It preserves the Phase A dashboard RPC response format and extends the Home RPC with the account's allowed workspace links, active group memberships, and serving information. For a new isolated project, apply the tenant identity, dashboard access, and account Home candidates in that order.

Use reviewed tenant-local Person bindings and module grants for ministry access. Maintain approved Groups rosters in `private.tenant_groups` and `private.tenant_group_memberships` through the tenant's database operator. Access ends when either the group or membership is deactivated. Connection Card interests remain intake data.

The Home uses the shared tenant session for dashboard switching and linked workspaces. Champion Kids and Serve Teams have in-Home summaries. Their standalone workspace pages ship in their respective release stacks. Personal GiveHub remains a separate sign-in.

## Replacing older invitations

1. Verify the intended tenant, recipient, reviewed Person binding, and current grants. Confirm the project that issued the previous link without sharing or editing the link token.
2. Use the canonical project's invitation with the intended brand and a verified internal destination. For a confirmed account on the canonical project, use its existing sign-in or the canonical site's branded recovery flow. For an outstanding invitation on the canonical project, Supabase issues a fresh token on reinvite.
3. Send any real replacement only in the authorized release and mailing window. Any revocation on the issuing project is a separate reviewed operation. Never transplant the previous project's token into the canonical finish URL.

## Account-ready proof

The forward candidate `supabase/release/global-propel-invite-confirmation-forward.sql` queues one confirmation after an invited, verified account chooses its password. The private queue holds a verified recipient and freezes the delivery payload on claim. The worker keeps the same provider idempotency key across retry and does not queue a second delivery on ordinary sign-in. Earlier Dashboard invitations derive the presentation brand from effective outreach access when the administrator set no brand.

In an isolated environment, install the forward candidate and the `invite-setup-confirmations` worker before enabling the separate proposed scheduler. The worker uses `GP_INVITE_SETUP_LOGIN_ORIGIN`, `GP_INVITE_SETUP_WORKER_SECRET`, and the existing Resend binding `MINDEN_RESEND_API_KEY`. Match the project URL and invocation secret in the scheduler Vault entries named in the scheduler candidate. Use only an approved synthetic inbox and delivery credential for a hosted proof.

Accept a synthetic invitation and set a password. Check the account-ready subject, logo, scoped access, and canonical sign-in button in the inbox. Follow the button in a fresh browser session, sign in with the chosen password, and sign in again. Verify one account-ready message in the inbox.

The disposable database and worker tests run without delivering mail to an external provider.

```bash
node --test tools/backend-tests/tenant-auth-invite.test.mjs tools/backend-tests/invite-setup-confirmation-worker.test.mjs
node tools/backend-tests/invite-setup-confirmation.test.mjs
```
