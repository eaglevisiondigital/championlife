# Outreach Pre-Checklist and Agreement

The public form resolves the published campaign instance by its existing outreach slug. Minden uses `/outreach-prechecklist.html?campaign=minden-2026` and the canonical SowGo campaign `minden_la_2026`. The instance keeps the host church and campaign coordinator together. The campaign supplies the city, state, and public slug. The same form template provides the wording and field labels for public and staff views.

Staff open **Pre-Checklist Submissions** from **Registration & Check-In**. Coordinator access follows the active campaign assignment with registration view access. Staff with existing organization-wide registration authority or reviewed Outreach coordinator access can view that organization's campaign checklists. Guests can read the public form configuration and send an answer through the guest gateway. Submissions and notification records are stored together in a private transaction.

## Isolated preview setup

1. Use a dedicated Supabase preview target with the existing outreach schema, reviewed Outreach coordinator access, Minden campaign, and a verified synthetic staff user with `view` and `registration.view` on Minden. Apply `supabase/release/outreach-prechecklist-v1-forward-candidate.sql` there after the Minden campaign exists. This SQL supplies the Minden reference instance.
2. Pin the branch to the isolated Supabase project in `config/platform/acceptance-targets.json`. Provide its matching `CHAMPION_PREVIEW_SUPABASE_URL` and `CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY` to the Netlify preview build. Set the preview's exact origin in the function configuration.
3. Deploy `outreach-prechecklist-submit` to that project with `verify_jwt=false`. The public path requires the exact allowed origin, Turnstile and a network rate limit. The Edge deployment needs the following settings alongside the Supabase-provided URL and service role key.

| Setting | Isolated preview value |
| --- | --- |
| `OUTREACH_PRECHECKLIST_MODE` | `preview` |
| `OUTREACH_PRECHECKLIST_PROJECT_URL` | Exact canonical Supabase URL for this target |
| `OUTREACH_PRECHECKLIST_ORIGINS` | Exact HTTPS preview origin |
| `OUTREACH_PRECHECKLIST_TEST_RECIPIENT` | An inbox controlled by the preview reviewers |
| `OUTREACH_NETWORK_PEPPER` | At least 32 characters, held server-side |
| `OUTREACH_TURNSTILE_SECRET` | Secret matching the preview site's Turnstile configuration |
| `MINDEN_RESEND_API_KEY` | Server-side send key for the existing SOWGO Outreach sender |
| `OUTREACH_PRECHECKLIST_RETRY_TOKEN` | A random 64-character lowercase hex token for scheduled retries |

4. To retry due notifications automatically, schedule a POST once per minute to `/functions/v1/outreach-prechecklist-submit` on the configured Supabase URL. Send JSON `{}` and `Authorization: Bearer <retry token>` with no `Origin` header. Store the token in the scheduler's secret store. The worker claims one due item per run. It uses the same provider idempotency key on every attempt and stops after five attempts or 23 hours from the first attempt. A successful submit saves the form even if the mail provider is temporarily unavailable.
5. In the hosted preview, open Minden's public link in a signed-out session and submit a fictional response. Open the list and detail with the Minden-only staff account. Verify the message arrived in the test inbox. In preview mode, the address shown in the form still comes from the campaign instance. The server sends the notification to the configured test inbox.

## Set up another outreach

From the campaign in **Registration & Check-In**, choose **Configure Pre-Checklist**.
A verified staff member needs current organization-wide `staff.manage` and
registration access for that campaign. Enter the reviewed host church,
coordinator name, and coordinator email, then save the instance disabled.
Enable it once the campaign has a public slug and the link and recipient
are ready. The public form address uses the campaign slug. Coordinators can
review submissions through their own scoped access.

Each campaign has one independently versioned instance. Changing its setup
preserves earlier answers and their submission-time details. The setup action
checks the current revision and records the signed-in administrator in the
campaign audit.

## Regression checks

```sh
node tools/backend-tests/outreach-prechecklist-gateway.test.mjs
node tools/backend-tests/outreach-prechecklist.test.mjs
```

The local Chromium rehearsal used a disposable PostgreSQL 17 database, a campaign-scoped staff identity, and simulated GoTrue, Turnstile, and Resend responses. A fictional response saved successfully, appeared in the coordinator's list and detail view, and was blocked from another tenant's coordinator. The local inbox adapter received one matching notification request. [Desktop form at 1440px](outreach-prechecklist-proof/minden-prechecklist-local-desktop.png) · [Mobile form at 390px](outreach-prechecklist-proof/minden-prechecklist-local-390px.png)
