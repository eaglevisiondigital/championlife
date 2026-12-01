# Round 34 production and acceptance package

## Production readback

Authenticated Netlify project `championlifechurch` returned `currentDeploy.state=current`, `currentDeploy.id=6b0c4de11dd24fb07cc5c9ef` and `state=ready`. The project-scoped deploy read returned `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true` and `published_at=2026-11-29T16:08:16.452Z` (November 29 at 10:08:16 a.m. CST). The current deployment agrees with R33-6. The deploy read does not expose build settings. The standing authenticated dashboard read records “Auto Publishing Locked” and “Build status: Active.” [Production deploy][production] · [Round 33 readback][prior]

## Package verification

The ZIP was absent at the start. The pinned builder was recovered by exact Git commit and run with the private workspace root and fresh remote `main` as its source. The rebuilt `gp-r26-acceptance-draft-d0881861.zip` measured **1,637,959 bytes**. Independent `sha256sum` returned **`750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`**. Both equal the required values. `unzip -t` returned “No errors detected in compressed data.” An independent audit found 18 exact entry names and verified all 18 CRCs. The payload policy and non-image source entries were checked against the builder, manifest and pinned source as applicable. [Pinned builder][builder] · [Main][main] · [Round 33 verification][prior]

| Entry | Round 34 verification |
| --- | --- |
| `_headers` | Generated payload and manifest match. Outbound connections, form actions and crawling are disabled. |
| `assets/css/styles-base-20260915.css` | Exact main bytes, production source and manifest match. |
| `assets/css/styles.css` | Exact main bytes, production source and manifest match. |
| `assets/images/bessemer-qr.svg` | Filename present in archive, main and production source. |
| `assets/images/footer-raise-reign-reach.png` | Filename present in archive, main and production source. |
| `assets/images/king-kind-cover.svg` | Filename present in archive, main and production source. |
| `assets/images/lockliel-powered-logo.webp` | Filename present in archive, main and production source. |
| `assets/images/logo-gold.png` | Filename present in archive, main and production source. |
| `assets/images/sowgo-go-qr.svg` | Filename present in archive, main and production source. |
| `assets/js/champion-life-auth.js` | Exact main bytes, production source and manifest match. |
| `assets/js/site.js` | Exact main bytes, production source and manifest match. |
| `assets/js/supabase-config.js` | Generated disabled backend configuration and manifest match. |
| `bessemer/index.html` | Exact main bytes, production source and manifest match. |
| `huntsville/es/index.html` | Exact main bytes, production source and manifest match. |
| `huntsville/index.html` | Exact main bytes, production source and manifest match. |
| `index.html` | Generated draft entry and manifest match. |
| `robots.txt` | Generated crawl block and manifest match. |
| `source-manifest.json` | The only difference from the archived manifest is `source`, updated from `c50b2eafa66a0de36b643efdb0c263828c6d60e1` to exact main `b77be3c225f3abd687abb73a84e48e574ee6f977`. |

## Preview and transport

**Named record gap.** R33-6 recorded that the full preview ID, project, deployed content, readiness and relationship to the ZIP and transport remained unverified. Round 34 Netlify lookups for `3a7b9ec6`, globally and under `champion-life-unified-outreach-acceptance`, each returned “Failed to fetch API: 404.” The isolated project still returned `currentDeploy={}`. Scoped reads for the historical draft reference `6b0ea55d859039a636144ede` and the project branch-URL identifier `6b0ec5d74fa16ae2a58173b1` also returned HTTP 404. The Netlify project operator or authorized task-history holder owns recovery of the original full deploy card or permalink and source receipt. [Isolated project][isolated] · [Round 33 disposition][prior]

**HELD AT DAVID APPROVAL.** The task inputs contain no explicit approval for the owner-only Google Drive upload. Action Board item 13 was put to David at about 3:27 a.m. CST on December 1 and is awaiting his word. The verified file is held in private workspace storage. Upload and alternate transport were unattempted. On approved delivery, DT verifies the full received hash, performs the separate draft upload to the authenticated isolated project, and records the full Ready draft ID. [Isolated project][isolated] · [Round 33 transport][prior]

[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[prior]: https://github.com/eaglevisiondigital/championlife/blob/dcc31ca07c8b1764c91f13ea0538996deb9374dd/docs/acceptance/round-33/r33-6-netlify-package.md
[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
