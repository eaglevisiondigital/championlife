# R12-8 Netlify acceptance draft package

The draft package is verified and staged for David’s authenticated Netlify session. The archive is 1,637,959 bytes, has 18 entries, and its full SHA-256 is `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. [Download the archive](./global-propel-registration-draft.zip)

GitHub repository `eaglevisiondigital/championlife` is public. [Repository](https://github.com/eaglevisiondigital/championlife)

## Round 11 source

GitHub read-back put `r11-7-netlify-package` at `fd3261102dfd75b5c72e565b5765de9fc2e2185f`, the Round 4 R4-7 staging commit. Its README states, “The Round 3 ZIP was unavailable. This reconstruction uses the Round 2 build specification and matches main at `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The 18 entry paths match the Round 2 ZIP.” The README prints the full archive hash in its `shasum` command and designates the upload as a David-session step. [Round 11 branch record](https://github.com/eaglevisiondigital/championlife/tree/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7)

R12-1 attempted Codex history access for task `6b0cd995` and received HTTP `403`, `Domain forbidden`. The archived transcript’s own hash and inventory statement would require an authenticated task export or history access. The hash and inventory below come from the ZIP committed at the verified Round 11 ref. [R12-1 opening evidence](https://github.com/eaglevisiondigital/championlife/blob/fe80de73b05cd24bc21dd0d4969a745fdd5fc4bb/docs/acceptance/r12-1-round11-establishment.md)

The Round 4 archive was recovered from the Round 11 ref and was byte-for-byte identical to the local copy recovered by R12-1. Round 12 carries forward the original Round 4 reconstruction. [Round 4 package](https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip)

## Byte verification

The manifest identifies the historical archive source as `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. R12-4 held PR #178, and PR #179 merged into its existing integration branch. The current `main` comparison is against `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, the PR #180 code-only squash based on historical `main`. All 13 repository-derived archive payloads matched both historical and current `main`. The four generated acceptance files and the manifest were reproduced by the pinned builder. No entry needed refreshing. [Historical source](https://github.com/eaglevisiondigital/championlife/commit/c50b2eafa66a0de36b643efdb0c263828c6d60e1) · [Current comparison](https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b)

```text
carried_archive_matches_github_bytes=PASS
carried_archive_size=1637959
carried_archive_sha256=4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601
round_2_and_round_11_entry_names=18/18; zip_integrity=PASS
manifest_payload_checks=17/17
source_payloads_equal_git_c50b2eafa66a0de36b643efdb0c263828c6d60e1=13/13
source_payloads_equal_git_34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b=13/13
isolated_backend_and_csp=PASS
pinned_builder_archive_comparison=BYTE-FOR-BYTE PASS
```

The entry-name comparison used the Round 2 archive at `3b41887e0009f65d5bdc4735e81b2fec3ed646dc` and read all 18 names directly from each ZIP. `unzip -tq` reported “No errors detected in compressed data.” `python3 docs/acceptance/r4-7/build.py` reproduced the full hash, and `cmp` exited 0 against the committed archive, the Round 11 branch’s archive, and R12-1’s recovered copy. [Round 2 archive](https://github.com/eaglevisiondigital/championlife/blob/3b41887e0009f65d5bdc4735e81b2fec3ed646dc/docs/acceptance/r2-5/global-propel-registration-draft.zip)

```text
_headers
assets/css/styles-base-20260915.css
assets/css/styles.css
assets/images/bessemer-qr.svg
assets/images/footer-raise-reign-reach.png
assets/images/king-kind-cover.svg
assets/images/lockliel-powered-logo.webp
assets/images/logo-gold.png
assets/images/sowgo-go-qr.svg
assets/js/champion-life-auth.js
assets/js/site.js
assets/js/supabase-config.js
bessemer/index.html
huntsville/es/index.html
huntsville/index.html
index.html
robots.txt
source-manifest.json
```

## Draft upload in David’s session

The pinned CLI package `netlify-cli@27.20.1` requires Node.js `>=22.13.0`. Its published command source declares `--site`, `--dir`, `--no-build`, `--draft`, `--json`, and `--message`. Its upload result prints `site_id`, `deploy_id`, `deploy_url`, and `logs`. This round verified the package and staged the upload instructions. [CLI command documentation](https://cli.netlify.com/commands/deploy/)

David-session step: Netlify draft upload for site d0881861.

1. Download [global-propel-registration-draft.zip](./global-propel-registration-draft.zip) using GitHub’s **Download raw file** control. In a terminal with Node.js 22.13 or later, run `npx --yes netlify-cli@27.20.1 status`. If needed, run `npx --yes netlify-cli@27.20.1 login` and approve access using your authenticated Netlify browser session.
2. Open the [isolated Netlify project](https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys). Confirm the project is `champion-life-unified-outreach-acceptance` with site ID `d0881861-fcf6-4b7a-99ce-57802983f986`.
3. From the directory containing the downloaded file, verify and unpack it into a fresh directory.

   ```sh
   printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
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
     --message "R4-7 Global Propel registration frontend c50b2eaf"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url` and the log link from the JSON. In the project’s Deploys list confirm **Ready** and draft status, then open the unique `deploy_url` permalink. If the CLI reports an error or gives no ID, check the Deploys list for the unique message before retrying.
6. Open `/bessemer/`, `/huntsville/` and `/huntsville/es/` on the draft permalink. Confirm the forms and both Huntsville language links at desktop and mobile widths. Inspect response headers for `X-Robots-Tag: noindex, nofollow` and `connect-src 'none'`. If you exercise submit, use clearly synthetic values, confirm the localized failure message and verify no registration or Auth request in the browser Network panel. Record the three route results and the draft ID. Leave the deploy in draft.
