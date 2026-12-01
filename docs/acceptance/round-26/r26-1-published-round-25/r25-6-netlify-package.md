# Round 25 Netlify acceptance package

## Source and inventory

Round 24 recorded `matched=17 changed=1 missing=0 added=0 exact_main_git_blobs=13` and the full checksums. It closed the source-record mismatch by committing the audited current-main manifest. The retained archive kept its original source and full checksum. Round 25 recovered the original and retained ZIPs directly from their GitHub commits and rebuilt each pinned source independently. The original, retained and retained-source rebuild compared byte for byte. The current-main source record is published with this handoff. [Round 24 record][r24] · [Original ZIP][original] · [Retained ZIP][archive] · [Pinned builder][builder] · [Round 25 source manifest](r25-6-netlify-source-manifest.json)

| Archive | Source | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| Original, retained and retained-source rebuild | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` | 1,637,959 | `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601` |
| Current-main rebuild | `b77be3c225f3abd687abb73a84e48e574ee6f977` | 1,637,959 | `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60` |

```text
CRC=ok entries=18 unique=true ordered=true payload_hashes=17 isolation_headers=ok source_blobs=13 image_entries=6
matched=17 changed=1 missing=0 added=0
```

| ZIP entry | Retained compared with current-main rebuild |
| --- | --- |
| `_headers` | Matched |
| `assets/css/styles-base-20260915.css` | Matched |
| `assets/css/styles.css` | Matched |
| `assets/images/bessemer-qr.svg` | Matched |
| `assets/images/footer-raise-reign-reach.png` | Matched |
| `assets/images/king-kind-cover.svg` | Matched |
| `assets/images/lockliel-powered-logo.webp` | Matched |
| `assets/images/logo-gold.png` | Matched |
| `assets/images/sowgo-go-qr.svg` | Matched |
| `assets/js/champion-life-auth.js` | Matched |
| `assets/js/site.js` | Matched |
| `assets/js/supabase-config.js` | Matched |
| `bessemer/index.html` | Matched |
| `huntsville/es/index.html` | Matched |
| `huntsville/index.html` | Matched |
| `index.html` | Matched |
| `robots.txt` | Matched |
| `source-manifest.json` | Changed |

The current manifest reads `b77be3c225f3abd687abb73a84e48e574ee6f977`. Parsed manifest equality held after replacing only the retained `source` value. The payload inventory includes six named images. The isolated output uses `connect-src 'none'`, `form-action 'none'`, `X-Robots-Tag: noindex, nofollow` and `window.CHAMPION_LIFE_SUPABASE = null`. Diagnosed-and-fixed in the source record. The retained archive remains the artifact specified by the authenticated upload procedure. [Current manifest](r25-6-netlify-source-manifest.json) · [Retained ZIP][archive]

## Hosted reads

| Site | Current deploy | Provider read |
| --- | --- | --- |
| Champion Life | `6b0c4de11dd24fb07cc5c9ef` | `ready`, `production`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=null`, `skipped=null`. [Deploy][production] |
| SowGo | `6b0c4e1365298161d49aa47d` | `ready`, `production`, source `e778cf0a999be530a1648a45c8cb8217e719fdb7`. [Deploy][sowgo] |
| Champion Life Unified Outreach Acceptance | `d0881861-fcf6-4b7a-99ce-57802983f986` | `currentDeploy={}`. The current displayed alias `6b0e5d77eaa482bf7f083a1d` and the prior `6b0e4e95d6cc5a179cf55724` each returned `INVALID_ARGUMENT` through the site-scoped deploy reader. [Project][isolated] |

The site-scoped reader returned `ready` with `published_at=null` for historical draft `6ad8c39b81aaa732917342d5`. Its provider title identifies `source 3e707984; archive 29e0178a; static verification only`, which identifies a different archive from this retained ZIP. The project connector omits effective production build settings and the available deployed record supplies no effective hold receipt. David's authenticated production readback and isolated draft Ready receipt remain open. The two procedures below restage Round 24's packages. [Round 24 owner procedures][r24]

## D(b) Production build hold readback

1. In authenticated `championlifechurch`, site `2b2af9ba-7001-4e96-9aef-44f012cc4397`, filter Deploys to Production. Record the live deployment ID, full source SHA and live state. The current provider values are `6b0c4de11dd24fb07cc5c9ef`, `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `ready`. [Production Deploys][production-deploys]
2. Open **Project configuration → Developer settings → Continuous deployment**. Record the production branch, Deploy Previews setting and effective production-only build control shown under Build settings and Branches and deploy contexts. Include unreadable fields. [Project settings][production-config]
3. If the effective control is unavailable, filter Deploys to Production and Unsuccessful. Inspect `02b228e`, `058030c`, `b2a0b40` and `9198ff9`. Record the matching deployment URL, site context, full source SHA and exact reason showing a `[skip netlify]` skip or record the absence of applicable entries. [Prior procedure][r24]
4. Return the control settings or matching skip receipts, the live deployment line and whether the list shows a new production build. Include unreadable fields. [Production Deploys][production-deploys]

## D(c) Isolated draft upload and Ready receipt

1. In David's authenticated session, download the retained ZIP via GitHub **Download raw file**. With Node.js 22.13.0 or later, use `npx --yes netlify-cli@27.20.1 status` and that CLI's `login` if needed. [Retained ZIP][archive]
2. Confirm the project `champion-life-unified-outreach-acceptance`, site ID `d0881861-fcf6-4b7a-99ce-57802983f986`. [Isolated project][isolated]
3. In the download directory, verify the checksum and unpack the ZIP into a fresh directory.

   ```sh
   printf '%s  %s\n' '4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601' \
     'global-propel-registration-draft.zip' | shasum -a 256 -c - &&
   draft_dir="$(mktemp -d)" &&
   unzip -q global-propel-registration-draft.zip -d "$draft_dir" &&
   cd "$draft_dir"
   ```

4. In the unpacked directory, upload an explicit draft with the pinned CLI. [Pinned CLI][cli]

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message 'Round 25 registration acceptance retained c50b2eaf 4abee81f'
   ```

5. Save `site_id`, `deploy_id`, `deploy_url` and the deploy log URL. In Deploys, verify Ready and draft, then open the unique URL. If the receipt is missing, capture the exact deployment error. [Isolated project][isolated]
6. Verify `/bessemer/`, `/huntsville/` and `/huntsville/es/` in both viewport widths, the two Huntsville language links, the no-index header and CSP `connect-src 'none'`. If using the optional synthetic submit, verify localized failure and zero Auth or registration requests. Retain draft status and record route evidence and the deploy ID. [Prior route checks][r24]

[r24]: https://github.com/eaglevisiondigital/championlife/blob/060e41cfabfdd8705adf39dc532d0d856340e2c4/docs/acceptance/round-24/r24-6-closeout-consolidation.md
[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[archive]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/global-propel-registration-draft.zip
[original]: https://github.com/eaglevisiondigital/championlife/blob/fd3261102dfd75b5c72e565b5765de9fc2e2185f/docs/acceptance/r4-7/global-propel-registration-draft.zip
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sowgo]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[production-deploys]: https://app.netlify.com/projects/championlifechurch/deploys
[production-config]: https://app.netlify.com/projects/championlifechurch/configuration/deploys
[cli]: https://github.com/netlify/cli/blob/v27.20.1/src/commands/deploy/index.ts
