# Round 27 acceptance package

The pinned builder reproduced the Round 26 courier ZIP from current `main` at `b77be3c225f3abd687abb73a84e48e574ee6f977`. The two historical retained Git blobs independently matched a fresh rebuild from their pinned source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`. The current rebuild matched the full Round 26 hash. [Pinned builder][builder] · [Round 26 audit][prior]

| Archive | Bytes | SHA-256 |
| --- | ---: | --- |
| `gp-r26-acceptance-draft-d0881861.zip` | 1,637,959 | `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60` |
| Retained and original archived bytes | 1,637,959 | `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601` |

| ZIP entry | Retained against current-main rebuild |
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
| `source-manifest.json` | Source field changed to current main |

The CRC verified all 18 entries. The manifest verified 17 payload hashes, with 13 entries also matching the corresponding main Git blobs. All six named image entries were present. There were zero missing or added entries. The sole difference against the retained archive is the `source` value, corrected in the [current source manifest](r27-6-netlify-source-manifest.json). The static acceptance package enforces `connect-src 'none'`, `form-action 'none'`, `noindex, nofollow`, and a null Supabase client configuration.

## Transport and draft receipt

The verified ZIP was staged in the workspace. The task output directory creation returned `mkdir: cannot create directory ‘/codex’: Read-only file system`. The environment status exposed SSH and zero HTTP preview portals. The connected Google Drive accepted the exact ZIP as a private file, reporting `shared=false`, owner-only permissions and 1,637,959 bytes. A fresh authenticated download matched every byte and the full checksum. The retrieval identifier is recorded privately in the task response. Receipt by DT remains unconfirmed. The isolated Netlify provider response returned `currentDeploy={}`. Its displayed deploy alias returned `404` / `INVALID_ARGUMENT` in the site-scoped reader. DT owns the authenticated draft upload and Ready receipt after retrieving the verified file. [Isolated project][isolated]

## Production readback

The authenticated provider reports current production deploy `6b0c4de11dd24fb07cc5c9ef`, `ready`, `main`, source `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true`, published November 29 at 10:08:16 a.m. CST. The archived authenticated operator receipt states builds Active and auto publishing Locked. The project connector supplies the current deploy and lock, and omits the build setting. SowGo production remained ready at deploy `6b0c4e1365298161d49aa47d`, source `e778cf0a999be530a1648a45c8cb8217e719fdb7`. [Champion Life deploy][prod] · [SowGo deploy][sowgo]

[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[prior]: https://github.com/eaglevisiondigital/championlife/blob/c8046a7c7c218cd4bf81a0ed28b675a1ec835b2f/docs/acceptance/round-26/r26-6-netlify-package.md
[prod]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[sowgo]: https://app.netlify.com/projects/sowgosite/deploys/6b0c4e1365298161d49aa47d
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
