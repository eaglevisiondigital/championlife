# Global Propel registration draft upload

This package reconstructs the registration frontend from PR #178 at `aa33729e6f7b4895449e0f0f8fa1eeca76d6a632`. The three city files and their shared public assets are byte-for-byte identical to the R2-1 fix at `5f541c35041fa896cbc055d61ee5a635e25c54b9`. Round 1 left no deploy ID, retained archive or checksum in the supplied handoff.

The archive contains the Bessemer form and Huntsville forms in English and Spanish, shared display assets, and a small entry page. The draft blocks browser connections, disables Supabase configuration and excludes operational pages. Use it to inspect rendered frontend routes, language and field behavior. The visitor can verify safe failure on submit. Successful persisted registration is outside this draft's scope.

1. Download [global-propel-registration-draft.zip](./global-propel-registration-draft.zip) using GitHub’s **Download raw file** control. In a terminal with Node.js 22.13 or later, run `npx --yes netlify-cli@27.20.1 status`. If needed, run `npx --yes netlify-cli@27.20.1 login` and approve access using your authenticated Netlify browser session.
2. Open the [isolated Netlify project](https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys). Confirm the project is `champion-life-unified-outreach-acceptance` with site ID `d0881861-fcf6-4b7a-99ce-57802983f986`.
3. From the directory containing the downloaded file, verify and unpack it into a fresh directory.

   ```sh
   printf '%s  %s\n' 'edf25ba269f6caed0514e622baf28ccb36b37dbcf447a01579ededb61f8cedcf' \
     'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
   draft_dir="$(mktemp -d)" &&
   unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
   cd "$draft_dir"
   ```

4. From that directory, run this single upload command. The explicit draft flag is supported by the pinned CLI version.

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message "R2-5 Global Propel registration frontend aa33729"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url` and the log link from the JSON. In the project’s Deploys list confirm **Ready** and draft status, then open the unique `deploy_url` permalink. If the CLI reports an error or gives no ID, check the Deploys list for the unique message before retrying.
6. Open `/bessemer/`, `/huntsville/` and `/huntsville/es/` on the draft permalink. Confirm the forms and both Huntsville language links at desktop and mobile widths. Inspect response headers for `X-Robots-Tag: noindex, nofollow` and `connect-src 'none'`. If you exercise submit, use clearly synthetic values, confirm the localized failure message and verify no registration or Auth request in the browser Network panel. Record the three route results and the draft ID. Leave the deploy in draft.

To rebuild the identical ZIP, run `python3 docs/acceptance/r2-5/build.py` from a checkout of this branch. The archive's `source-manifest.json` lists the source commit and SHA-256 of each payload file.

- [PR #178 source](https://github.com/eaglevisiondigital/championlife/commit/aa33729e6f7b4895449e0f0f8fa1eeca76d6a632)
- [Netlify CLI deploy documentation](https://cli.netlify.com/commands/deploy/)
