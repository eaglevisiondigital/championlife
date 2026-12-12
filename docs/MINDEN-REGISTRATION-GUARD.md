# Minden production registration guard

The live registration check covers the direct Minden campaign URL and the published SowGo `/register` default entry. Both must open the Minden form on `championlifefwb.com`. The bare Champion Life registration endpoint still requires a campaign.

## Build and preview

- `tools/site-build/build.mjs` selects production or isolated configuration from the Netlify build context. The isolated config generator stays in `tools/site-build/preview-config.mjs`.
- `tools/site-build/production-registration-guard.mjs` validates the built registration page and configuration before a production build succeeds. `node --test tools/site-build/production-registration-guard.test.mjs` includes deliberate production contamination.
- `node --test tools/minden-registration/*.test.mjs` exercises publication, webhook, and browser assertions with fixtures. The PR workflow runs these checks with no production registration writes.

## Live check and publication signal

`.github/workflows/minden-registration-guard.yml` receives a `championlife-production-published` repository dispatch with `client_payload.deploy_id`. A release operator can also run the workflow with the published deploy ID. The job checks Netlify's current publication before and after loading both live registration entries with Chromium. A failure produces a GitHub Actions error and a run summary. The probe only reads the public registration configuration and leaves the form unsubmitted.

The preview PR leaves the live workflow inactive. To activate it after the workflow reaches `main`, configure `NETLIFY_READ_TOKEN` as a repository secret authorized to read the Champion Life Netlify project and set `MINDEN_PRODUCTION_CHECK_ENABLED=true`. Enter credentials in GitHub settings. Do not store them in the repository.

`tools/minden-registration/netlify-publish-relay.mjs` receives signed Netlify publication signals and sends the GitHub repository dispatch. Host the handler independently of the guarded website. Subscribe to `deploy_created`, `deploy_restored`, and `deploy_locked` where available and configure the hook signing secret and read/dispatch credentials on the relay host. The handler validates the signature and checks the actual `published_deploy` before dispatching. A preview that becomes current still gets a browser check and fails the build-context check. A ready build behind the lock never counts as a publication. Check the current deploy periodically as a backstop for missed signals.

The GitHub failure alert is available in the workflow run. Immediate delivery into the original Codex conversation needs an event integration that can address that conversation. Keep Netlify publication access restricted and confirm `production` context before promoting a build, since manual promotion can bypass checks on the build command.
