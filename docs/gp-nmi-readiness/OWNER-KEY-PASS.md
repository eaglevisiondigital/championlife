# GP Giving on NMI | David’s TEST key pass

**Owner only · Champion Life Giving TEST · Gateway 1376550 · Permanent Test**  
**Status before entry — HELD.** The key pass does not open checkout. Use a private session without recording or screen sharing. Enter values directly into the destinations below. Never put a value in chat, a ticket, a screenshot, a command line, a file in the repository or a build log.

## Before opening any key screen

- [ ] In the **Eagle Vision partner account**, select **Champion Life Giving TEST** and verify **1376550** and **Test** in the merchant’s own portal. Stay in that merchant. If any label differs, stop. Never open the live merchant.
- [ ] Open [Supabase Edge Function Secrets](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/functions/secrets), [API Keys](https://supabase.com/dashboard/project/rypmibgtfdynbxcrdtvc/settings/api-keys), [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile) and [Netlify environment variables](https://app.netlify.com/projects/championlifechurch/configuration/env). Supabase must show **champion-life-nmi-giving-acceptance** and **rypmibgtfdynbxcrdtvc**. Netlify must show **championlifechurch**, draft [PR #237](https://github.com/eaglevisiondigital/championlife/pull/237).
- [ ] Prepare [the four TEST route records and owner terminal](OWNER-STAGING.md#before-the-key-session) in advance. The private route file needs the verified processor ID, MID, settlement reference, statement descriptor and proof reference for **Online, Youth, Kids and SowGo Outreach**. Online B and C use Online. No TEST mapping has been independently verified. The older fixture is excluded. If only one processor exists or a mapping is missing, keep the four-route proof on hold and obtain the TEST routing record from NMI.
- [ ] Confirm the private terminal has Node.js 22 or 24, the locked dependencies, the acceptance CA certificate and direct TLS database access. Have the existing acceptance database password available. The [offline route check](OWNER-STAGING.md) must pass first.

**Exact preview hostname** for the dedicated Turnstile widget and any tokenization domain restriction

```text
deploy-preview-237--championlifechurch.netlify.app
```

**Exact webhook URL** for this TEST merchant only. Paste the entire line including the two UUIDs.

```text
https://rypmibgtfdynbxcrdtvc.supabase.co/functions/v1/nmi-giving-webhook?organization=7fd20a07-1839-40fb-a852-3a99dd2cbb10&gateway=7fd20a07-1839-40fb-a852-3a99dd2cbb1f
```

## Seven entries in order

David makes every entry. For steps 1, 2, 4 and 5 use **Supabase → Edge Functions → Secrets → Add secret**. Paste the exact name into **Name** and the matching value into **Value**. Save. Do not reveal existing values or rotate unrelated credentials.

| Done | David obtains | David enters |
|---|---|---|
| ☐ 1 | **1376550 → Settings → Security Keys → Add a New Private Key**. Choose the TEST Payments API credential with the approved payment and transaction query permissions. Confirm it covers the TEST processors and the intended refund operation. | **Edge Function Secrets** → `PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1` |
| ☐ 2 | **1376550 → Settings → Webhooks**. Add or select the endpoint above. Use its **webhook signing key** for gateway deliveries. Select the relevant TEST transaction events below. Leave delivery paused if that option is available until the endpoint can accept it. | **Edge Function Secrets** → `PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1` |
| ☐ 3 | **1376550 → Settings → Security Keys → Add a New Public Key → Tokenization**. Choose the public tokenization key for the hosted NMI Payment Component. Check the hostname above where origin restrictions are offered. | **Acceptance database**, using the hidden prompt below → `private.gp_stage_test_merchant` **parameter 3** → `public_tokenization_key`. Require `STAGED_HELD`. |
| ☐ 4 | **Cloudflare Dashboard → Turnstile → Add widget** or open its dedicated TEST widget → **Settings**. Restrict it to the exact hostname above. Select **Secret key**. Keep this widget open for step 6. | **Edge Function Secrets** → `NMI_GIVING_TURNSTILE_SECRET` |
| ☐ 5 | **Owner password manager → Password generator**. Create an independent, random 64-character value for this acceptance project. Minimum 32 characters. Never reuse the Turnstile or NMI values. | **Edge Function Secrets** → `NMI_GIVING_NETWORK_PEPPER` |
| ☐ 6 | **Cloudflare → Turnstile → same widget → Settings → Sitekey**. This is the public value paired with step 4. | **Netlify → Project configuration → Environment variables** → `NMI_GIVING_PUBLIC_SITE_KEY` |
| ☐ 7 | **Supabase → champion-life-nmi-giving-acceptance → Project Settings → API Keys → Publishable key**. Use the existing `sb_publishable_` key for this exact project. Never choose a secret or service-role value. | **Netlify → Project configuration → Environment variables** → `CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY` |

**Step 2 event selection.** For the one-time proof, use transaction sale success and failure/decline where offered, and refund success. The receiver explicitly recognizes `transaction.sale.success` and `transaction.refund.success`. An unknown transaction status requires review. A signed event triggers independent lookup. It does not post a gift by itself. Confirm that NMI supplies a signed TEST envelope with merchant and processor identifiers. Portal button wording and account entitlements have not been inspected. If a class or permission is unavailable, stop and record only its name.

**Step 3 command.** In the reviewed branch’s root run this once. At the first hidden prompt enter the acceptance database password. At the second enter the public tokenization key. The helper binds `1376550`, the reviewed route object and the public key in that order. It verifies four held proofs before commit.

```sh
node tools/gp-nmi-readiness/owner-stage.mjs --stage ../gp-test-run/routes.json ../gp-test-run/acceptance-ca.crt
```

**Steps 6–7 scope.** In the site’s environment variables use **Add a variable → Add a single variable**, or edit only the matching contextual value if the name exists. Choose **Builds** and **Different value for each deploy context**. Use the specific branch override for `codex/gp-giving-hosted-prep-20261216` on Deploy Preview #237. Preserve other contexts and existing values. Never use All, Production or a team-wide variable. If the UI cannot isolate the branch, pause for an isolated build configuration. Only these two public inputs belong in browser builds.

## End the key session

- [ ] Record only the seven completion marks, `STAGED_HELD`, merchant ID, branch and time in UTC. Clear the clipboard and close the key screens. Leave the database window closed.
- [ ] In [Netlify Deploys](https://app.netlify.com/projects/championlifechurch/deploys) select **Deploy Preview #237**, verify the [current draft head](https://github.com/eaglevisiondigital/championlife/pull/237/commits) and choose **Retry deploy**. Do not trigger a production build.
- [ ] Check [preview status](https://deploy-preview-237--championlifechurch.netlify.app/preview-status.json). Require the reviewed commit, sandbox, `1376550`, `rypmibgtfdynbxcrdtvc` and `publicConfiguration: ready`. This checks the public build only. The [test checkout](https://deploy-preview-237--championlifechurch.netlify.app/nmi-giving.html?organization=7fd20a07-1839-40fb-a852-3a99dd2cbb10&form=7fd20a07-1839-40fb-a852-3a99dd2cbb11) must still decline to open the form until the supervised database window.
- [ ] Follow [the supervised proof in order](HOSTED-PREP.md#after-the-key-pass). No live payment, recurring setup, donor communication, merge, publication or change to GiveHub is part of this pass.
