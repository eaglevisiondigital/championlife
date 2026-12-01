# Round 28 acceptance ZIP audit

The pinned builder reproduced `gp-r26-acceptance-draft-d0881861.zip` from GitHub main `b77be3c225f3abd687abb73a84e48e574ee6f977`. Its byte size is 1,637,959 and its SHA-256 is `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`. Both match the Round 27 audited courier. The retained archive rebuilt against its earlier source `c50b2eafa66a0de36b643efdb0c263828c6d60e1` has SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601` and equals the retained Git blob. [Pinned builder][builder] · [Round 27 audit][prior] · [Current manifest](r28-6-netlify-source-manifest.json)

| Archive entry | Earlier retained ZIP versus this verified ZIP |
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
| `source-manifest.json` | Changed only in the earlier comparison. Its current `source` equals main, and its bytes match the Round 27 current-main manifest. |

`unzip -t` reported all 18 entries OK and `No errors detected in compressed data`. The manifest audit verified 17 payloads and matched the 13 original payloads against exact main Git blobs. All six named image files are present. The earlier ZIP comparison has 17 matches, one changed entry, zero missing and zero additions. The draft enforces `connect-src 'none'`, `form-action 'none'`, `noindex, nofollow` and null backend configuration. The credential marker scan found zero matches.

## Private transport

| Attempt | Result |
| --- | --- |
| Locate the retained courier in mounted files | No ZIP existed in the searched task workspace and runtime storage. The pinned builder reproduced the audited file deterministically. |
| Look up the prior ZIP in connected Drive | Exact filename and title searches returned empty accessible result sets. The published Round 27 record says a prior owner-only upload was verified. Its retrieval identifier was recorded in that owner's task response. |
| Prepare designated task output | `mkdir: cannot create directory ‘/codex’: Read-only file system`. |
| Upload the verified byte stream to connected Drive My Drive | Successful. Drive metadata returned `shared=false` and a single owner permission. Fresh authenticated download materialized 1,637,959 bytes. `cmp` matched byte for byte and `sha256sum` repeated the exact digest above. The owner retrieval link and file ID are in the private task response. |

DT owns the signed-in draft upload to `champion-life-unified-outreach-acceptance`, site `d0881861-fcf6-4b7a-99ce-57802983f986`, after retrieving and checking the file. The Ready receipt and DT's personal receipt remain open. [Isolated project][isolated]

[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[prior]: https://github.com/eaglevisiondigital/championlife/blob/2ba67a2e459bccd7d74f8006abe74df3b5e3815c/docs/acceptance/round-27/r27-6-netlify-package.md
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
