# Round 29 Netlify draft package

The pinned builder reproduced `gp-r26-acceptance-draft-d0881861.zip` from GitHub main `b77be3c225f3abd687abb73a84e48e574ee6f977`. The file is **1,637,959 bytes** with SHA-256 **`750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`**. The filename, bytes and digest match the prior courier. The earlier retained ZIP at source `c50b2eafa66a0de36b643efdb0c263828c6d60e1` has SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. [Pinned builder][builder] · [Round 28 audit][r28] · [Current manifest](r29-6-netlify-source-manifest.json)

| Entry | Earlier retained ZIP versus verified current package |
| --- | --- |
| `_headers` | Matched |
| `assets/css/styles-base-20260915.css` | Matched |
| `assets/css/styles.css` | Matched |
| `assets/images/bessemer-qr.svg` | Matched by filename and included in the six-image count |
| `assets/images/footer-raise-reign-reach.png` | Matched by filename and included in the six-image count |
| `assets/images/king-kind-cover.svg` | Matched by filename and included in the six-image count |
| `assets/images/lockliel-powered-logo.webp` | Matched by filename and included in the six-image count |
| `assets/images/logo-gold.png` | Matched by filename and included in the six-image count |
| `assets/images/sowgo-go-qr.svg` | Matched by filename and included in the six-image count |
| `assets/js/champion-life-auth.js` | Matched |
| `assets/js/site.js` | Matched |
| `assets/js/supabase-config.js` | Matched |
| `bessemer/index.html` | Matched |
| `huntsville/es/index.html` | Matched |
| `huntsville/index.html` | Matched |
| `index.html` | Matched |
| `robots.txt` | Matched |
| `source-manifest.json` | Changed only in the historical ZIP. The extracted manifest is byte-identical to the Round 28 current manifest and names current main `b77be3c225f3abd687abb73a84e48e574ee6f977`. |

`unzip -t` returned 18 OK entries and `No errors detected in compressed data`. The complete inventory has 17 matching payloads, one historical source-only difference, 0 missing and 0 added. The audit matched 13 Git source paths, seven by bytes and six images by filename and count. The manifest payload audit passed all 17 checks. The isolated draft sets `connect-src 'none'`, `form-action 'none'`, `noindex, nofollow` and a null backend configuration. The credential marker scan found zero matches. The refreshed manifest closes the old source difference. [Current main][main]

## Preview record

**Named record gap.** DT's compressed finish names `3a7b9ec6` as a Netlify preview in a draft / Ready pending state. The literal deploy lookup and site-scoped deploy-card lookup returned `INVALID_ARGUMENT`. The acceptance project returned no published `currentDeploy`. The ready receipts available there are `6ad8c39b81aaa732917342d5` for the October 21 passive Stage 0B and `6ad6b1dfbccac2ea25475a8c` / `6ad6ad83fc1454524e287e5f` for the October 19 Gate 1C-C revisions. The site metadata contains branch URL ID `6b0e8e30a9e954a9795af5c5`, and its exact scoped lookup also returned `INVALID_ARGUMENT`. GitHub object and message lookups found no `3a7b9ec6`. The published Round 28 package record identifies an owner-only Drive courier, with its private retrieval ID in the original task response and the DT draft Ready receipt still open. DT or an authenticated Netlify and task-history operator must recover the full deploy ID/URL and detail receipt to establish project, served files, and status. [Isolated project][isolated] · [Round 28 audit][r28]

## Private transfer attempts

| Route | Observed result |
| --- | --- |
| Mounted package and old Drive object | Mounted storage lacked the ZIP. Exact filename search of connected Drive returned `{results:[]}`. The pinned builder reproduced the original hash in private workspace storage. |
| Designated task output | `mkdir: cannot create directory ‘/codex’: Read-only file system`. The ZIP is staged in a writable private workspace directory. The runtime exposes an SSH portal and no authenticated HTTP output portal. |
| Connected Google Drive My Drive, owner-default upload | The automatic review rejected the attempted upload because the external destination's ownership, privacy and exact authorization were unestablished. No file was uploaded by this attempt. |

**Diagnosed-and-owned.** Private transport requires the authorized connected Drive owner and successful owner-only metadata and download readback, or a writable private task output binding. DT verifies the full hash upon receipt and owns the subsequent signed-in draft upload to `champion-life-unified-outreach-acceptance` (`d0881861-fcf6-4b7a-99ce-57802983f986`) and the Ready receipt. [Isolated project][isolated]

[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[r28]: https://github.com/eaglevisiondigital/championlife/blob/37d6b2d5fea30cb8652f1d6071ccf53bfd0b4391/docs/acceptance/round-28/r28-6-netlify-package.md
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
