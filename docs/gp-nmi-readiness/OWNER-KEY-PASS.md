# TEST key inventory for PR #237

**December 23, 2026. DT manages the gateway keys.** Both sets of inputs were reported present. No new key creation or entry is requested. Leave existing assignments intact. Never place a key value in a log, a browser test, a commit or a support request.

## Acceptance project only

In Supabase project `rypmibgtfdynbxcrdtvc`, Edge Functions → Secrets, check names only. Keep server bindings on the server.

| Scope | Binding | Source |
|---|---|---|
| 1376550 | `PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1` | Merchant private API key identified by the owner as RVA API. Classic Query authentication still needs verification. |
| 1376550 | `PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1` | Merchant Webhooks signing key. Verify subscriptions and signed delivery independently. |
| 1376550 | `NMI_GIVING_TURNSTILE_SECRET` | Preview Turnstile widget. |
| 1376550 | `NMI_GIVING_NETWORK_PEPPER` | Existing TEST binding. A separately stored replacement does not establish Edge activation. |
| 1376550 | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` | Supabase platform. |
| 1370202 | `GP_GIVING_1370202_TEST_MODE_PRIVATE_API_KEY` | Giving Preview API, private API permission. |
| 1370202 | `GP_GIVING_1370202_TEST_MODE_PUBLIC_TOKENIZATION_KEY` | Giving Preview API, public Tokenization permission. |

The two existing 1376550 route proofs use one public tokenization key. Do not repeat staging. Netlify project `championlifechurch` uses `CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY` and `NMI_GIVING_PUBLIC_SITE_KEY` in the Deploy Preview context.

## Evidence boundary

For 1376550 the dedicated sandbox Query request used the username `api_key` with the installed private API binding. NMI's HTTP 200 contained an authentication error. Confirm the assigned TEST merchant, API access and endpoint through Eagle Vision partner support. Do not try the credential on another host or borrow the other gateway's key.

For 1370202 an empty Query or Vault report cannot establish permission to create or reuse a stored method. DT owns the partner read-back. Keep checkout closed and use the [current handoff](HOSTED-PREP.md).

[Historical initial provisioning record](https://github.com/eaglevisiondigital/championlife/blob/e447b1223769d160e77074ad8a1380bf04960147/docs/gp-nmi-readiness/OWNER-KEY-PASS.md)
