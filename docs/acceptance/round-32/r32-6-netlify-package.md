# Round 32 production and acceptance package

## Production

The authenticated Netlify project read for `championlifechurch` returned `currentDeploy.id=6b0c4de11dd24fb07cc5c9ef` and `state=ready`. Its scoped deploy read returned `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true` and `published_at=2026-11-29T16:08:16.452Z`. The published production deploy and automatic publishing lock agree with the standing receipt. The connector omits build settings. The standing authenticated readback records “Build status: Active” and “Auto Publishing Locked.” [Production deploy][production] · [Standing receipt][prior]

## ZIP verification

The ZIP was absent at the start of this handoff. The pinned builder reconstructed `gp-r26-acceptance-draft-d0881861.zip` at main `b77be3c225f3abd687abb73a84e48e574ee6f977` in private workspace storage. The file measured **1,637,959 bytes** and computed SHA-256 **`750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`**. Both matched the required values. The archive's 18 CRCs passed and `unzip -t` returned “No errors detected in compressed data.” The historical `c50b2ea` rebuild matched its recorded SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`, with the same 18 entry names. [Pinned builder][builder] · [Main][main] · [Round 31 audit][prior]

| Entry | Fresh verification |
| --- | --- |
| `_headers` | Generated payload, historical bytes and manifest agree. Disables outbound connections and form actions, and sets `noindex, nofollow`. |
| `assets/css/styles-base-20260915.css` | Exact main bytes, historical bytes and manifest agree. |
| `assets/css/styles.css` | Exact main bytes, historical bytes and manifest agree. |
| `assets/images/bessemer-qr.svg` | Filename present in main and both archives. |
| `assets/images/footer-raise-reign-reach.png` | Filename present in main and both archives. |
| `assets/images/king-kind-cover.svg` | Filename present in main and both archives. |
| `assets/images/lockliel-powered-logo.webp` | Filename present in main and both archives. |
| `assets/images/logo-gold.png` | Filename present in main and both archives. |
| `assets/images/sowgo-go-qr.svg` | Filename present in main and both archives. |
| `assets/js/champion-life-auth.js` | Exact main bytes, historical bytes and manifest agree. |
| `assets/js/site.js` | Exact main bytes, historical bytes and manifest agree. |
| `assets/js/supabase-config.js` | Generated null backend config, historical bytes and manifest agree. |
| `bessemer/index.html` | Exact main bytes, historical bytes and manifest agree. |
| `huntsville/es/index.html` | Exact main bytes, historical bytes and manifest agree. |
| `huntsville/index.html` | Exact main bytes, historical bytes and manifest agree. |
| `index.html` | Generated draft entry, historical bytes and manifest agree. |
| `robots.txt` | Generated crawl block, historical bytes and manifest agree. |
| `source-manifest.json` | Exact audit manifest bytes at current main. The difference from the historical manifest is its `source` commit field. |

## Preview and transport

**Named record gap.** Netlify returned `Failed to fetch API: 404` for both the global and acceptance-project-scoped lookup of `3a7b9ec6`. The isolated acceptance project returned `currentDeploy={}`. Its historical branch deploy reference `6b0ea55d859039a636144ede` also returned `404` under the isolated project. The full ID, project, Ready or draft state, served asset and relationship to this ZIP remain unverified. The Netlify project operator or authorized task-history holder owns recovery of the original full permalink or deploy card and its source record. [Isolated project][isolated] · [Round 31 disposition][prior]

**HELD AT DAVID APPROVAL.** The task inputs record that Action Board item 13 was put to David at about 3:27 a.m. CST on December 1. His explicit approval of the owner-only Drive upload remains outstanding. The verified ZIP is held in private workspace storage. Upload and alternate transport were unattempted. The separate DT-only receipt calls for a full hash comparison on receipt, a signed-in draft upload to the isolated Netlify project and capture of the Ready draft ID, after approved delivery. [Isolated project][isolated]

[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[prior]: https://github.com/eaglevisiondigital/championlife/blob/131d39606b9ccafa408c4b5730074ccdadd6e30e/docs/acceptance/round-31/r31-6-netlify-package.md
[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
