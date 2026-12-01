# Round 35 production and acceptance package

## Production readback

Netlify's authenticated project response for `championlifechurch` returned `currentDeploy.state=current`, ID `6b0c4de11dd24fb07cc5c9ef`, and `state=ready` for its current deploy. The authenticated deploy returned `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true`, and `published_at=2026-11-29T16:08:16.452Z` (November 29, 10:08:16 a.m. CST). This matches Round 34. Its authenticated dashboard receipt preserved “Auto Publishing Locked” and “Build status: Active.” The current connector omits build settings. A fresh Cloud Chrome request to deploy settings returned `net::ERR_TUNNEL_CONNECTION_FAILED`. Netlify publishing and build settings were left as read. [Production deploy][production] · [R34 authenticated receipt][prior]

## Package verification

The public source at the pinned builder revision `76f2361beed36d9629fabd8a5313cd0859802ad2` was recovered by Git and inspected. The rebuild used the GitHub readback of exact main `b77be3c225f3abd687abb73a84e48e574ee6f977` and ran with workspace-private storage. The rebuilt `gp-r26-acceptance-draft-d0881861.zip` measured **1,637,959 bytes**. Independent `sha256sum` returned **`750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`**. Both match the earlier verified artifact. `unzip -tq` returned “No errors detected in compressed data.” An independent audit found the 18 expected entry names and CRCs and matched all 17 manifest-listed payloads. It confirmed the public Git provenance of the 13 source paths, five generated package entries, the disabled client configuration and the form and connection restrictions. The text audit found none of the credential patterns tested. The package uses static public Git source and generated files. [Pinned builder][builder] · [Exact main][main] · [R34 audit][prior]

| Entry | Round 35 verification |
| --- | --- |
| `_headers` | Generated manifest payload matches. CSP sets `connect-src 'none'` and `form-action 'none'`. |
| `assets/css/styles-base-20260915.css` | Exact main, historical payload and manifest match. |
| `assets/css/styles.css` | Exact main, historical payload and manifest match. |
| `assets/images/bessemer-qr.svg` | Filename present at both source revisions and in the archive. |
| `assets/images/footer-raise-reign-reach.png` | Filename present at both source revisions and in the archive. |
| `assets/images/king-kind-cover.svg` | Filename present at both source revisions and in the archive. |
| `assets/images/lockliel-powered-logo.webp` | Filename present at both source revisions and in the archive. |
| `assets/images/logo-gold.png` | Filename present at both source revisions and in the archive. |
| `assets/images/sowgo-go-qr.svg` | Filename present at both source revisions and in the archive. |
| `assets/js/champion-life-auth.js` | Exact main, historical payload and manifest match. |
| `assets/js/site.js` | Exact main, historical payload and manifest match. |
| `assets/js/supabase-config.js` | Generated payload matches, `window.CHAMPION_LIFE_SUPABASE = null;`. |
| `bessemer/index.html` | Exact main, historical payload and manifest match. |
| `huntsville/es/index.html` | Exact main, historical payload and manifest match. |
| `huntsville/index.html` | Exact main, historical payload and manifest match. |
| `index.html` | Generated draft entry and manifest match. |
| `robots.txt` | Generated crawl block and manifest match. |
| `source-manifest.json` | The `source` field alone changes between the historical `c50b2eafa66a0de36b643efdb0c263828c6d60e1` rebuild and the exact-main `b77be3c225f3abd687abb73a84e48e574ee6f977` rebuild. The manifest ledger and all other fields match. |

## Preview and transport

**`3a7b9ec6` remains a named record gap.** Round 34 could establish neither the full deploy ID nor the project, source, ready state or relationship to the acceptance archive. This round's global and project-scoped reads both returned `Failed to fetch API: 404`. The authenticated project `champion-life-unified-outreach-acceptance` (`d0881861-fcf6-4b7a-99ce-57802983f986`) returned `currentDeploy={}`. Scoped lookups for historical candidates `6b0ea55d859039a636144ede` and `6b0ec5d74fa16ae2a58173b1` returned the same 404. Its current branch alias contains `6b0ed27b908d33f40ce98b23`; the scoped lookup for that ID also returned 404. GitHub commit hash search returned no matching commit and the Netlify recent-deploy interactive list returned `INVALID_ARGUMENT`. The project operator or scope-authorized task-history holder owns finding the original full deploy card or permalink that identifies preview, project, contents, readiness and its relation to the archived package. [Isolated project][isolated] · [R34 preview record][prior]

**Approved transport executed and verified.** The supplied Round 35 approval record replaces Round 34's approval hold. The connected Google Drive account and My Drive root were verified before upload. The ZIP was uploaded once to that root and the file metadata was read back. The readback showed the expected file name, `application/zip`, `size=1637959`, `shared=false`, `drive_id=null`, the My Drive root as its only parent, and exactly one permission, `type=user` and `role=owner`. The full file ID and receipt are in the owner-facing round response. The native metadata response did not expose the remote SHA-256 field, and the raw read did not yield a materializable file reference. The artifact's SHA-256 above comes from the independently verified original upload bytes. DT's separate draft upload to the isolated Netlify project retains its own receipt and verification requirement. [R34 transport record][prior] · [Isolated project][isolated]

[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[prior]: https://github.com/eaglevisiondigital/championlife/blob/b1a82ec3f104270bff1abdd2cde64a77e5c50050/docs/acceptance/round-34/r34-6-netlify-package.md
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
