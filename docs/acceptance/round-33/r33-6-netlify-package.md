# Round 33 production and acceptance package

## Production readback

The authenticated project record for `championlifechurch` returned `currentDeploy.id=6b0c4de11dd24fb07cc5c9ef` and `state=ready`. The project-scoped deploy read returned `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true` and `published_at=2026-11-29T16:08:16.452Z`. These match the Round 32 readback and the standing signed-in receipt, “Auto Publishing Locked” and “Build status: Active.” The connected read provides the lock and publication state. The Active flag comes from the standing receipt because the connector omits build settings. [Production deploy][production] · [Round 32 readback][prior]

## Package verification

The ZIP was absent at the start of the handoff. In private workspace storage, the pinned builder reconstructed `gp-r26-acceptance-draft-d0881861.zip` from exact main `b77be3c225f3abd687abb73a84e48e574ee6f977`. `stat` read **1,637,959 bytes** and independent `sha256sum` returned **`750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`**, both matching the bundle. The historical production rebuild at `c50b2ea` gave the recorded SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. Both archives passed the CRC check and had 18 identical entry names. `unzip -t` returned “No errors detected in compressed data.” [Pinned builder][builder] · [Main][main] · [Round 32 audit][prior]

| Entry | Round 33 verification |
| --- | --- |
| `_headers` | Generated payload, historical bytes and manifest agree. Outbound connections and form actions are disabled. Crawling is disabled. |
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
| `assets/js/supabase-config.js` | Generated null backend configuration, historical bytes and manifest agree. |
| `bessemer/index.html` | Exact main bytes, historical bytes and manifest agree. |
| `huntsville/es/index.html` | Exact main bytes, historical bytes and manifest agree. |
| `huntsville/index.html` | Exact main bytes, historical bytes and manifest agree. |
| `index.html` | Generated draft entry, historical bytes and manifest agree. |
| `robots.txt` | Generated crawl block, historical bytes and manifest agree. |
| `source-manifest.json` | Verified the `source` field is exact main. Comparing the two parsed manifests showed this is their only differing field. |

## Preview and transport

**Named record gap.** Round 32 records “The full ID, project, Ready or draft state, served asset and relationship to this ZIP remain unverified.” Fresh Netlify lookups of `3a7b9ec6`, globally and in the isolated acceptance project, each returned `Failed to fetch API: 404`. The isolated `champion-life-unified-outreach-acceptance` project returned `currentDeploy={}`. Its historical draft reference `6b0ea55d859039a636144ede` also returned 404 in the scoped read. The preview's full ID, project, deployed content, readiness and relationship to the ZIP and transport remain unverified. The Netlify project operator or authorized task-history holder owns recovery of the original full permalink or deploy card and its source record. [Isolated project][isolated] · [Round 32 disposition][prior]

**HELD AT DAVID APPROVAL.** The task inputs carry the outstanding item put to David at about 3:27 a.m. CST on December 1, Action Board item 13. Explicit approval of this owner-only Drive upload is absent from the task inputs. The verified ZIP has been held in private workspace storage, with uploads and alternate transport unattempted. After approved delivery, DT has the separate task of verifying the full received hash, uploading the draft in the authenticated isolated project and recording the full Ready draft ID. [Isolated project][isolated] · [Round 32 transport][prior]

[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[prior]: https://github.com/eaglevisiondigital/championlife/blob/5ec8eea41143666eca83b87f707076382ba74bb8/docs/acceptance/round-32/r32-6-netlify-package.md
[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
