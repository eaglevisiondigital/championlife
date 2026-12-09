# GP Giving sandbox preview configuration

PR #188 (`gp-giving-prep`) serves the Giving sandbox checkout from the
Netlify deploy preview
`https://deploy-preview-188--championlifechurch.netlify.app`.

`assets/js/gp-giving-config.js` is generated at build time by
`tools/site-build/build.mjs` (`gpSandboxPreviewConfiguration`). The source
file in the repo is only a placeholder; editing it does not change what the
preview serves. The build writes the full sandbox configuration only when
all five Netlify environment variables below are set for the Deploy Previews
context. Otherwise it writes only `window.CHAMPION_GP_GIVING = { sandbox:
true };` and the checkout and enrollment pages stay held
("Sandbox giving is held." / "Sandbox giving setup is held.").

Required Netlify environment variables (Deploy Previews scope):

- `GP_GIVING_SANDBOX_PREVIEW_ENABLED` — `true`.
- `GP_GIVING_SANDBOX_PUBLISHABLE_KEY` — the Supabase publishable key
  (`sb_publishable_…`) for `https://rypmibgtfdynbxcrdtvc.supabase.co`.
  Read it from the Supabase dashboard, Project Settings → API Keys.
- `GP_GIVING_SANDBOX_PUBLIC_TOKENIZATION_KEY` — the NMI public
  tokenization key for the sandbox merchant (`XXXXXX-XXXXXX-XXXXXX-XXXXXX`,
  four groups of six alphanumerics). Supplied by the sandbox owner.
- `GP_GIVING_SANDBOX_MERCHANT_REFERENCE` — the sandbox merchant reference
  (`1370202`).
- `GP_GIVING_SANDBOX_APPROVED_CANDIDATE_SHA` — the full 40-character SHA
  of the deployed head commit on `gp-giving-prep`.

Netlify supplies `DEPLOY_PRIME_URL` (the preview origin) and `COMMIT_REF`
(the deployed commit) at build time. The build requires the deployed
commit to equal `GP_GIVING_SANDBOX_APPROVED_CANDIDATE_SHA`; after every
push to `gp-giving-prep`, update that variable to the new head SHA and
rebuild (retry the deploy). The Supabase edge-function secret
`GP_GIVING_SANDBOX_APPROVED_CANDIDATE_SHA` must match the same SHA: the
checkout and enrollment pages send it as the `X-GP-Candidate-Sha` header,
and the server rejects calls whose header does not match.

If any value is missing or malformed, the build fails with
"Reviewed GP Giving sandbox preview configuration is incomplete."

Do not commit any of these values to the repo. The publishable key and the
public tokenization key are public by design (they ship to the browser);
the approved candidate SHA is a deployment gate, not a secret.

The served configuration carries `sandbox: true`, `project`,
`organizationId`, `gatewayId`, `origin`, `candidateSha`, `publishableKey`,
`tokenizationKey`, and `merchantReference`.
