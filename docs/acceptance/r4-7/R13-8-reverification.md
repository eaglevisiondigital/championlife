# Round 13 Netlify acceptance draft

The registration acceptance ZIP is staged for the isolated Netlify project. It is 1,637,959 bytes and has SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. [Registration acceptance ZIP](./global-propel-registration-draft.zip) · [Netlify project](https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys)

GitHub reports `eaglevisiondigital/championlife` as public. [Repository](https://github.com/eaglevisiondigital/championlife)

## Package provenance and byte verification

GitHub returned `2538a906f057d353f26131ab7b19c42a30de64bb` for `r12-8-netlify-package`. Its verification record says, “The Round 4 archive was recovered from the Round 11 ref and was byte-for-byte identical to the local copy recovered by R12-1. Round 12 carries forward the original Round 4 reconstruction.” It gives the same full SHA-256 and 18-entry inventory verified below. [Round 12 verification](https://github.com/eaglevisiondigital/championlife/blob/2538a906f057d353f26131ab7b19c42a30de64bb/docs/acceptance/r4-7/R12-8-reverification.md)

Round 13 recovered the retained archive from that branch. It matched the Round 4 package at `fd3261102dfd75b5c72e565b5765de9fc2e2185f` and a fresh run of its pinned builder byte for byte. The manifest records the archive’s original source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. All 13 repository-derived entries also match `main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`, the GitHub head after the #179 completion stopped. A current-source rebuild matched all 17 payloads, with the manifest changing only in its source SHA. The retained archive requires no refresh. [Round 4 package](https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip) · [Main comparison commit](https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b)

```text
source_payloads_equal_git_c50b2eafa66a0de36b643efdb0c263828c6d60e1=13/13
source_payloads_equal_git_34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b=13/13
round_2_entry_path_and_order_match=18/18
zip_integrity=PASS manifest_payload_hashes=17/17
backend_config_null_csp_headers_robots_credentials_route_links=PASS
current_tree_rebuild_payload_bytes=17/17 manifest_diff=source_only
round_4_and_pinned_rebuild_complete_archive_bytes_identical=PASS
retained_zip_size=1637959
retained_zip_sha256=4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601
```

The archive entry names and order match the Round 2 inventory. [Round 2 archive](https://github.com/eaglevisiondigital/championlife/blob/3b41887e0009f65d5bdc4735e81b2fec3ed646dc/docs/acceptance/r2-5/global-propel-registration-draft.zip)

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

## Staged upload

Netlify returned the exact project name and site ID in step 2. The published `netlify-cli@27.20.1` requires Node.js 22.13.0 or later. Its deploy command declares all the flags in step 4 and returns the fields named in step 5. [Netlify CLI command documentation](https://cli.netlify.com/commands/deploy/)

David-session step: Netlify draft upload for site d0881861.

1. Download the ZIP with GitHub’s **Download raw file** control. Run `npx --yes netlify-cli@27.20.1 status` in a terminal with Node.js 22.13.0 or later. If authentication is needed, run `npx --yes netlify-cli@27.20.1 login` and approve it in your Netlify session. [global-propel-registration-draft.zip](./global-propel-registration-draft.zip)
2. Open the isolated project and confirm `champion-life-unified-outreach-acceptance` with site ID `d0881861-fcf6-4b7a-99ce-57802983f986`. [Project Deploys](https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys)
3. From the download directory, verify the hash and unpack into a fresh directory.

   ```sh
   printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
     'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
   draft_dir="$(mktemp -d)" &&
   unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
   cd "$draft_dir"
   ```

4. Upload from that directory with the explicit draft flag.

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message "R13-8 registration acceptance 34b1bdce 4abee81f"
   ```

5. Save `site_id`, `deploy_id`, `deploy_url`, and `logs` from the JSON. Confirm **Ready** and draft status in Deploys and open the unique `deploy_url`. If the CLI reports an error or returns no ID, check Deploys for the exact message before retrying.
6. Open `/bessemer/`, `/huntsville/`, and `/huntsville/es/` on the draft permalink. At desktop and mobile widths, verify the forms and both Huntsville language links. Confirm the headers contain `X-Robots-Tag: noindex, nofollow` and `connect-src 'none'`. For an optional submit check, use synthetic values and confirm the localized failure message and zero registration or Auth requests in the browser Network panel. Record the three route outcomes and draft ID. Leave the deploy in draft.
