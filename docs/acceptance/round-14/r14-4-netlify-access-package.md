# R14-4 Netlify access and registration draft

## 1. Round 13 record

R14-1 established the committed R13-8 record at GitHub head `76f2361beed36d9629fabd8a5313cd0859802ad2`. The original owner task `6b0cf5aa-9a7c-83ea-a980-0f6dbee43011` returned `403 Forbidden` with `Domain forbidden` to R14-1. The quotations here come from the committed R13-8 report, which opens as follows. [R13-8 report][r13-8]

> The registration acceptance ZIP is staged for the isolated Netlify project. It is 1,637,959 bytes and has SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`.
>
> GitHub reports `eaglevisiondigital/championlife` as public.

The public one-liner was issued. R13-8 recorded `round_2_entry_path_and_order_match=18/18`, `zip_integrity=PASS manifest_payload_hashes=17/17`, `source_payloads_equal_git_34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b=13/13` and `current_tree_rebuild_payload_bytes=17/17 manifest_diff=source_only`. The full 18-entry historical inventory is reproduced in order in section 4, with this round's comparison next to each entry. [R13-8 inventory][r13-8]

## 2. Preview access confirmation

The Round 11 task obtained DT's approval at 20:21 CST on November 29 for the two preview hosts, SowGo and package-manager domains. Its finish record reported that the enforced policy did not change and the preview still returned proxy CONNECT 403. In Round 13, DT cleared the approval card at 22:41 CST under David's standing delegation, adding `championlifefwb.com` to the approved scope. The scoped confirmation returned “The confirmation did not complete. No settings changed.” [Round 13 network record][r13-1] · [Earlier approval and checkout record][r13-2]

R14-4 made one Cloud Environment request against the status-reported running instance. The request retained restricted networking and the `package_managers` preset and supplied exactly `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`, `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app`, `sowgo.org` and `championlifefwb.com`. The tool returned `INVALID_ARGUMENT` with this message.

> Could not verify the selected instance. No settings changed.

Post-attempt status returned `observations_current: true`, `mode: restricted`, `state: enforced`, `allowed_hosts: []` and `presets: ["package_managers"]`. Fresh HTTPS GETs returned:

```text
6b0c8ebaae33973bf3155440--championlifechurch.netlify.app
curl: (56) CONNECT tunnel failed, response 403
HTTP 000
curl_exit=56
6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app
curl: (56) CONNECT tunnel failed, response 403
HTTP 000
curl_exit=56
```

**Diagnosed and owned by David's Codex session.** The confirmation service could not verify the selected instance and the current proxy still enforces a policy without the four approved hosts. Netlify metadata resolves `6b0c8ebaae33973bf3155440` as ready and unpublished, in context `deploy-preview`, at `dd339fbea56daef7637d5c4930ffbf9d5ac9a3eb`. The separate Netlify read for `6b0c22ecd8ca064a7ef8ff5` returned `Failed to fetch API: 404`. After network clearance, record the second host's actual HTTP response and route any remaining Netlify deploy lookup issue to the preview owner. [First immutable deploy][checkout-preview] · [Second immutable deploy][registration-preview]

### David's preview confirmation procedure

1. Open the **Round 14 Codex task** on Codex desktop in David's session. Open its **Cloud Environment** approval card if visible. If there is no card, open the running task's **Environment settings → Network access** when offered. Verify that the screen refers to this running task and its `championlife` environment.
2. On the scope or network screen, keep **Restricted** access and the package-manager preset. Confirm the custom destinations are exactly `6b0c8ebaae33973bf3155440--championlifechurch.netlify.app`, `6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app`, `sowgo.org` and `championlifefwb.com`. Then confirm the card or save that scope on the running environment. Record the exact response shown. Expected result is a successful confirmation for this running task. If the running environment has no editable access screen, the environment owner needs to expose these four custom hosts for this instance through Cloud Environment settings.
3. In the same task, have Codex read **Cloud Environment status**. Expected result is current observations, `restricted` and `enforced`, all four custom hosts and `package_managers` retained. If the response still says that settings did not change or those hosts are absent, return that exact response to the environment owner for the task-instance confirmation failure.
4. In the same task terminal, run the exact host checks below with the configured proxy. Expected result is a real HTTP response from each named host. Record the status and final route or title if rendered. HTTP `000` with CONNECT 403 leaves the environment step open. An HTTP 404 from Netlify itself establishes egress and leaves the deploy lookup or hosted route with the preview owner.

   ```sh
   for host in \
     6b0c8ebaae33973bf3155440--championlifechurch.netlify.app \
     6b0c22ecd8ca064a7ef8ff5--championlifechurch.netlify.app
   do
     printf '%s\n' "$host"
     curl -sS --max-time 20 -o /dev/null -w 'HTTP %{http_code}\n' "https://$host/"
     printf 'curl_exit=%s\n' "$?"
   done
   ```

## 3. Production-build hold readback

The read-only Netlify project and deploy calls returned these production fields. [Production Deploys][prod-deploys] · [Current deploy][prod-deploy]

```text
project: championlifechurch
site_id: 2b2af9ba-7001-4e96-9aef-44f012cc4397
current_deploy: 6b0c4de11dd24fb07cc5c9ef
state: ready
context: production
branch: main
build_id: 6b0c4de11dd24fb07cc5c9ed
commit_ref: c50b2eafa66a0de36b643efdb0c263828c6d60e1
published_at: 2026-11-29T16:08:16.452Z
locked: null
skipped_log: null
```

The connected project read explicitly excludes build settings. HTTPS GETs to both `https://api.netlify.com/api/v1/sites/2b2af9ba-7001-4e96-9aef-44f012cc4397` and `https://app.netlify.com/projects/championlifechurch/configuration/deploys` returned `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000`, exit `56`. The tracked config declares a normal build command. The active production-only hold remains unverified. David's authenticated Netlify session owns the remaining settings and build-log readback. [Round 13 four-step source][r13-4] · [Tracked Netlify config][netlify-toml]

### David item (b) · Four-step readback

These four steps come from R13-4's authenticated-session procedure, carried forward for readback only. [R13-4 session procedure][r13-4]

1. Open the `championlifechurch` project, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, and filter **Deploys** to **Production**. Record the currently published live deploy ID and commit SHA. [Production Deploys][prod-deploys]
2. Open **Project configuration → Developer settings → Continuous deployment**. Capture the values under **Build settings** and **Branches and deploy contexts**. Record the production branch, Deploy Previews status and the current value of any production-only build suppression control for `main`. If the screen has no such control, report it as absent. [Project configuration][prod-config]
3. If the production-only control is unavailable, filter **Deploys** to **Production** and **Unsuccessful** and inspect historical `main` candidates `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. Record the deploy URL, production context, full commit SHA and exact skipped-for-`[skip netlify]` reason if a matching entry is present. If no entry shows those fields, report that outcome. [Deploy filtering reference][netlify-filtering]
4. Return the project name, production branch, Deploy Previews status and the production-only control value or matching historical skip evidence. Include the **Production** list showing the live deploy and whether a new production build appears. Include the screen values or log text for any field that could not be read. [Production Deploys][prod-deploys]

## 4. Draft package for site d0881861-fcf6-4b7a-99ce-57802983f986

The staged archive was recovered from the R13-8 Git tree and matched the original Round 4 archive at `fd3261102dfd75b5c72e565b5765de9fc2e2185f` and the original pinned builder output byte for byte. It is **1,637,959 bytes** and its full SHA-256 is **`4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`**. The Netlify project lookup returned `id: d0881861-fcf6-4b7a-99ce-57802983f986`, `name: champion-life-unified-outreach-acceptance`. The current-deploy detail was empty in that lookup. The draft action remains for David's session. [Retained ZIP][archive] · [Round 4 ZIP][original-archive] · [Isolated Netlify project][acceptance-project]

The fresh source was GitHub's `refs/heads/main` at `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b`. R14-2 did not merge the #179 completion. The comparison used the archived builder with `main` as its source, directly matched each of the 13 source blobs from Git, and verified all 17 SHA-256 entries recorded in the manifest. [Current main commit][main] · [PR #179][pr179] · [Pinned builder][builder]

```text
round4_and_pinned_archive_bytes=matched
archive_bytes=1637959 archive_sha256=4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601
current_main=34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
archive_integrity=PASS ordered_paths=18 manifest_payload_hashes=17/17 isolated_controls=PASS
main_compare: matched=17 changed=1 missing=0 manifest_diff=source_only
global-propel-registration-draft.zip: OK
unpacked_regular_files=18
```

| Round 13 ordered entry | Round 14 comparison | Compared with |
| --- | --- | --- |
| `_headers` | matched | Generated draft |
| `assets/css/styles-base-20260915.css` | matched | Main Git blob |
| `assets/css/styles.css` | matched | Main Git blob |
| `assets/images/bessemer-qr.svg` | matched | Main Git blob |
| `assets/images/footer-raise-reign-reach.png` | matched | Main Git blob |
| `assets/images/king-kind-cover.svg` | matched | Main Git blob |
| `assets/images/lockliel-powered-logo.webp` | matched | Main Git blob |
| `assets/images/logo-gold.png` | matched | Main Git blob |
| `assets/images/sowgo-go-qr.svg` | matched | Main Git blob |
| `assets/js/champion-life-auth.js` | matched | Main Git blob |
| `assets/js/site.js` | matched | Main Git blob |
| `assets/js/supabase-config.js` | matched | Generated draft with null backend config |
| `bessemer/index.html` | matched | Main Git blob |
| `huntsville/es/index.html` | matched | Main Git blob |
| `huntsville/index.html` | matched | Main Git blob |
| `index.html` | matched | Generated draft entry page |
| `robots.txt` | matched | Generated draft |
| `source-manifest.json` | changed | Rebuild sets `source` to current main while the retained archive records original source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. All other manifest values match. |

### David item (c) · Six-step draft upload

This is the staged Round 13 procedure with its original pinned CLI and deploy message. Its checksum and unpack step ran successfully here. [R13-8 staged upload][r13-8]

1. Download the ZIP with GitHub’s **Download raw file** control. Run `npx --yes netlify-cli@27.20.1 status` in a terminal with Node.js 22.13.0 or later. If authentication is needed, run `npx --yes netlify-cli@27.20.1 login` and approve it in your Netlify session. [Registration draft ZIP][archive]
2. Open the isolated project and confirm `champion-life-unified-outreach-acceptance` with site ID `d0881861-fcf6-4b7a-99ce-57802983f986`. [Project Deploys][acceptance-project]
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

## 5. GitHub repository visibility

GitHub repository metadata reports `visibility: public` for `eaglevisiondigital/championlife`, settling the earlier private-panel record. [GitHub repository][repo]

## 6. Hosted checkout

Hosted checkout acceptance remains open at the default-disabled multi-fund page because its immutable preview returned `curl: (56) CONNECT tunnel failed, response 403`, HTTP `000`, exit `56`; David's preview confirmation in section 2 clears the runner egress step so the engineer can verify the hosted fallback, the designation flow up to the disabled boundary, and a zero provider-call count. [Checkout preview][checkout-preview] · [Round 13 checkout pack][r13-2]

The hosted target is `/nmi-giving.html` on the first approved host. After egress, open that exact page with its delivered configuration and capture the rendered unavailable or existing-giving fallback and the point where designation selection stops. Keep the browser in an isolated context with explicit request accounting and no outbound provider requests. The matching PR deploy and GitHub main share Git tree `8c7ab1a91c324adeea2f9a29ac6c9fde778051f8`. The local source records `window.CHAMPION_NMI_GIVING=null`, and the exact hosted GET stopped before a response. The current run made zero provider calls. A hosted browser provider-call count remains due. GiveHub stays live. [Current checkout source][checkout-source] · [Current public config][checkout-config]

[r13-1]: https://github.com/eaglevisiondigital/championlife/blob/59d6fdef1fd6b18f0c21e1551157f58c2f664fe5/docs/acceptance/round-13/r13-1-establishment.md
[r13-2]: https://github.com/eaglevisiondigital/championlife/blob/2b9906193423e8879f24a71addf36d2d0824c8bb/docs/releases/r13-2-nmi-hosted-checkout.md
[r13-4]: https://github.com/eaglevisiondigital/championlife/blob/0262adc00d86a692aef25440003d5fd6af135c23/docs/acceptance/round-13/r13-4-registration-hold.md#outstanding-decision-and-session-procedure
[r13-8]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/R13-8-reverification.md
[archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[original-archive]: https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip
[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[acceptance-project]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[checkout-preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c8ebaae33973bf3155440
[registration-preview]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c22ecd8ca064a7ef8ff5
[prod-deploys]: https://app.netlify.com/projects/championlifechurch/deploys
[prod-deploy]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[prod-config]: https://app.netlify.com/projects/championlifechurch/configuration/deploys
[netlify-filtering]: https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/#find-a-deploy
[netlify-toml]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/netlify.toml
[main]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[pr179]: https://github.com/eaglevisiondigital/championlife/pull/179
[repo]: https://github.com/eaglevisiondigital/championlife
[checkout-source]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/assets/js/nmi-public-giving.js
[checkout-config]: https://github.com/eaglevisiondigital/championlife/blob/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b/assets/js/nmi-giving-config.js
