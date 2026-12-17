# David’s seven entries · Champion Life Giving TEST

**DT confirmed routing on 17 December 2026.** Use Eagle Vision Capital Systems, LLC partner access only. Check **Champion Life Giving TEST · 1376550 · Test** at every NMI step. Stay in the partner account. Leave processor and merchant settings unchanged. If partner permissions do not expose the required TEST keys or webhook controls, stop and report the missing permission to DT.

**Before the sitting** follow [private terminal setup and preflight](OWNER-STAGING.md). Require `PREFLIGHT_HELD` **before entry 1**. The reviewed route file already covers Online including B and C, Youth and Kids on `ccprocessora`, and SowGo Outreach on `ccprocessorb`. There is no routing data to enter. Keep the terminal private. No recording, screen sharing, screenshots, chat or command-line arguments containing values.

### Destinations

- Entries 1, 2, 4 and 5 go to [Supabase Edge Function Secrets](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/functions/secrets) in **champion-life-nmi-giving-acceptance**, `rypmibgtfdynbxcrdtvc`. Use the exact names below. Keep existing unrelated secrets intact.
- Entry 3 uses the local helper once. It writes two disabled key proofs to that same database. It cannot open checkout.
- Entries 6 and 7 are the two public build inputs in [Netlify environment variables](https://app.netlify.com/projects/championlifechurch/configuration/env) for **championlifechurch**, **Builds**, [Deploy Preview #237](https://github.com/eaglevisiondigital/championlife/pull/237). Use the specific branch override `codex/gp-giving-hosted-prep-20261216`. Preserve all other contexts. Stop if branch isolation is unavailable.

### Seven entries in order

1. ☐ **TEST Payments API private key.** In the partner-managed TEST gateway’s Security Keys controls, select a private API key authorized for payments and transaction lookup on both processors. Confirm supervised refund and void permissions. Save in Supabase as `PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1`.

2. ☐ **Webhook signing key.** In TEST Webhooks select or add this exact endpoint. Use its signing key in Supabase as `PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1`. Select transaction sale, authorization, capture, refund, void and failure/decline events where offered. Keep deliveries paused where possible. Do not send a test event during entry.

   ```text
   https://rypmibgtfdynbxcrdtvc.supabase.co/functions/v1/nmi-giving-webhook?organization=7fd20a07-1839-40fb-a852-3a99dd2cbb10&gateway=7fd20a07-1839-40fb-a852-3a99dd2cbb1f
   ```

3. ☐ **Public tokenization key.** In the same TEST gateway’s Security Keys controls, choose the hosted payment component’s **Public → Tokenization** key. If a hostname restriction is available use `deploy-preview-237--championlifechurch.netlify.app`. From the reviewed repository root run the following command. Enter the acceptance database password at the first hidden prompt and the public tokenization key at the second. Require **`STAGED_HELD`**. On any other result stop and follow the [recovery check](OWNER-STAGING.md#uncertain-outcome).

   ```sh
   node tools/gp-nmi-readiness/owner-stage.mjs --stage tools/gp-nmi-readiness/owner-routes.template.json ../gp-test-run/acceptance-ca.crt
   ```

4. ☐ **Turnstile secret.** Open [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile). Use a dedicated acceptance widget restricted to `deploy-preview-237--championlifechurch.netlify.app`. Save the widget secret in Supabase as `NMI_GIVING_TURNSTILE_SECRET`. Keep this widget open for entry 6.

5. ☐ **Network pepper.** In the owner password manager generate an independent random 64-character value. Save it in Supabase as `NMI_GIVING_NETWORK_PEPPER`.

6. ☐ **Turnstile sitekey.** From the same widget as entry 4, save its public sitekey in Netlify as `NMI_GIVING_PUBLIC_SITE_KEY` for the branch above.

7. ☐ **Supabase publishable key.** From [acceptance API Keys](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/settings/api-keys) copy the existing `sb_publishable_` key. Save it in Netlify as `CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY` for the same branch. Never put a secret or service role key in a build.

### Stop and report

Close key screens and clear the clipboard. Record only the seven completion marks, `STAGED_HELD`, gateway ID, reviewed commit and UTC time. Give DT that record without values. **Keep checkout closed.** DT must confirm the pass in this task before any hosted proof.

To check the public inputs, rebuild only [Deploy Preview #237](https://app.netlify.com/projects/championlifechurch/deploys) at the reviewed branch head. Verify [preview status](https://deploy-preview-237--championlifechurch.netlify.app/preview-status.json) shows that commit, `sandbox`, `1376550`, `rypmibgtfdynbxcrdtvc` and `publicConfiguration: ready`. This does not open the database window. Never publish a deploy or submit a payment during the pass.
