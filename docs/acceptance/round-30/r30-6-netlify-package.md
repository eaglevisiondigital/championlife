# Round 30 Netlify acceptance package

The pinned builder independently reproduced `gp-r26-acceptance-draft-d0881861.zip` from `b77be3c225f3abd687abb73a84e48e574ee6f977`. It contains **1,637,959 bytes** and SHA-256 **`750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`**. This matches the Round 29 package record. The same builder reproduced the earlier retained `c50b2ea` package byte for byte, with SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. [Pinned builder][builder] · [Round 29 package audit][prior]

| Entry | Earlier retained package | Current verification |
| --- | --- | --- |
| `_headers` | Matched | Manifest and draft policy |
| `assets/css/styles-base-20260915.css` | Matched | Main bytes and manifest |
| `assets/css/styles.css` | Matched | Main bytes and manifest |
| `assets/images/bessemer-qr.svg` | Matched | Filename and image count |
| `assets/images/footer-raise-reign-reach.png` | Matched | Filename and image count |
| `assets/images/king-kind-cover.svg` | Matched | Filename and image count |
| `assets/images/lockliel-powered-logo.webp` | Matched | Filename and image count |
| `assets/images/logo-gold.png` | Matched | Filename and image count |
| `assets/images/sowgo-go-qr.svg` | Matched | Filename and image count |
| `assets/js/champion-life-auth.js` | Matched | Main bytes and manifest |
| `assets/js/site.js` | Matched | Main bytes and manifest |
| `assets/js/supabase-config.js` | Matched | Manifest and null backend |
| `bessemer/index.html` | Matched | Main bytes and manifest |
| `huntsville/es/index.html` | Matched | Main bytes and manifest |
| `huntsville/index.html` | Matched | Main bytes and manifest |
| `index.html` | Matched | Manifest and builder output |
| `robots.txt` | Matched | Manifest and builder output |
| `source-manifest.json` | Changed | Source `b77be3c225f3abd687abb73a84e48e574ee6f977` and exact Round 29 manifest bytes |

`unzip -t` returned 18 OK entries and `No errors detected in compressed data`. The historical comparison has 17 matches, one manifest source change, zero missing entries and zero added entries. The audit verified all 17 manifest payload entries and 13 main inputs, with seven byte comparisons and six image filenames counted. The credential marker check in the builder passed. The draft includes `connect-src 'none'`, `form-action 'none'`, `noindex, nofollow` and a null backend binding. The historical source discrepancy closes with the [verified main manifest](r30-6-netlify-source-manifest.json). [Current main][main]

## Preview disposition

**Named record gap.** The short `3a7b9ec6` reference returned HTTP `404` with connector error `INVALID_ARGUMENT` on both the literal deploy read and the acceptance-site-scoped read. The intended acceptance project returned an empty `currentDeploy` receipt. Its branch URL referenced a different full deploy ID and that exact deploy read also returned HTTP `404` with `INVALID_ARGUMENT`. The short reference therefore has no attributable project, served package or Ready receipt in the accessible record. The Netlify project operator or authorized DT task-history owner recovers the full identifier, exact source or asset, and project/Ready receipt. [Acceptance project][acceptance] · [Prior preview disposition][prior]

## Transport

Round 29 recorded a read-only task output path and an automatic review rejection of its Drive upload attempt because destination ownership, privacy and exact authorization were unestablished. The current round transport is governed by the separate explicit approval below. [Prior private transfer record][prior]

**HELD AT DAVID APPROVAL.** The Round 30 input records the standing request for the owner-only Drive delivery at about 3:27 a.m. CST on December 1, Action Board item 13. Separate explicit approval has yet to arrive in the task inputs. The exact package identity is stated above and the matching rebuilt ZIP is retained in the engineering workspace. The authorized owner-only Drive route becomes applicable in the round or follow-up where that approval stands. DT owns the subsequent download hash verification and signed-in Netlify draft upload to the isolated acceptance project and captures the Ready receipt. The historical unsent composer is a record only. [Prior private transfer record][prior] · [Acceptance project][acceptance]

[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[prior]: https://github.com/eaglevisiondigital/championlife/blob/d59c651e239c221b8269692793c5030b3522172b/docs/acceptance/round-29/r29-6-netlify-package.md
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[acceptance]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
