# Round 31 Netlify production and acceptance package

## Production readback

The authenticated Netlify project returned current deploy `6b0c4de11dd24fb07cc5c9ef`, `state=ready`. Its deploy record returned `context=production`, `branch=main`, `commit_ref=c50b2eafa66a0de36b643efdb0c263828c6d60e1`, `locked=true`, and `published_at=2026-11-29T16:08:16.452Z`. This corroborates the published deploy and auto-publishing lock in the standing authenticated receipt. That receipt records “Build status: Active.” The current project and deploy reads expose the lock and published deploy fields. [Production deploy][production] · [Standing receipt][r30]

## Package verification

The pinned builder reconstructed the ZIP at GitHub main `b77be3c225f3abd687abb73a84e48e574ee6f977` and separately reconstructed the earlier `c50b2eafa66a0de36b643efdb0c263828c6d60e1` ZIP. The main archive was absent at run start and was rebuilt in private scratch. [Pinned builder][builder] · [Main][main]

```text
wc -c      1637959 gp-r26-acceptance-draft-d0881861.zip
sha256sum  750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60  gp-r26-acceptance-draft-d0881861.zip
unzip -t   18 entries OK. No errors detected in compressed data.
```

The observed byte size and full SHA-256 match the required values. The historical rebuild matched SHA-256 `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601`. The two inventories contain the same 18 paths. Seven source files match current main byte for byte, six images match by filename and count, and four generated files match the pinned draft policy and historical payload. The historical manifest difference is resolved. [Round 30 audit and manifest][r30package]

| ZIP entry | Verification |
| --- | --- |
| `_headers` | Draft policy, current manifest and historical bytes match. Contains `connect-src 'none'`, `form-action 'none'` and `noindex, nofollow`. |
| `assets/css/styles-base-20260915.css` | Exact main bytes, current manifest and historical payload match. |
| `assets/css/styles.css` | Exact main bytes, current manifest and historical payload match. |
| `assets/images/bessemer-qr.svg` | Filename present in main and both archives. |
| `assets/images/footer-raise-reign-reach.png` | Filename present in main and both archives. |
| `assets/images/king-kind-cover.svg` | Filename present in main and both archives. |
| `assets/images/lockliel-powered-logo.webp` | Filename present in main and both archives. |
| `assets/images/logo-gold.png` | Filename present in main and both archives. |
| `assets/images/sowgo-go-qr.svg` | Filename present in main and both archives. |
| `assets/js/champion-life-auth.js` | Exact main bytes, current manifest and historical payload match. |
| `assets/js/site.js` | Exact main bytes, current manifest and historical payload match. |
| `assets/js/supabase-config.js` | Generated null backend, exact current manifest and historical payload match. |
| `bessemer/index.html` | Exact main bytes, current manifest and historical payload match. |
| `huntsville/es/index.html` | Exact main bytes, current manifest and historical payload match. |
| `huntsville/index.html` | Exact main bytes, current manifest and historical payload match. |
| `index.html` | Generated draft entry page, exact current manifest and historical payload match. |
| `robots.txt` | Generated draft crawl block, exact current manifest and historical payload match. |
| `source-manifest.json` | Exact Round 30 manifest bytes, with `source=b77be3c225f3abd687abb73a84e48e574ee6f977`. The only difference from the historical manifest is its `source` value. |

## Preview disposition

**Named record gap.** The global and isolated-site deploy lookups for `3a7b9ec6` returned `INVALID_ARGUMENT` with HTTP `404`. The isolated project `champion-life-unified-outreach-acceptance` (`d0881861-fcf6-4b7a-99ce-57802983f986`) returned `currentDeploy={}`. Its branch URL included the different deploy ID `6b0ea55d859039a636144ede`, whose scoped deploy lookup also returned `INVALID_ARGUMENT` with HTTP `404`. Round 30 left `3a7b9ec6` unidentified. Its full identifier, state, project, served asset and relationship to the acceptance ZIP and transport remain unverified. An authorized Netlify project operator or DT task-history reader recovers the full deploy card or original exact permalink and identifies its project, source or asset, and Ready or draft state. [Isolated project][isolated] · [Round 30 preview disposition][r30package]

## Package transport

**HELD AT DAVID APPROVAL.** The present task inputs record Action Board item 13, put to David at about 3:27 a.m. CST on December 1, as awaiting his explicit approval of the single owner-only Google Drive upload. That approval is absent. The verified ZIP is retained in private scratch. Upload and alternate transport were unattempted. DT owns the receipt hash comparison and signed-in upload to the isolated Netlify project after the approved delivery. The isolated draft and Ready receipt are DT-only. [Round 30 transport record][r30package]

[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[r30]: https://github.com/eaglevisiondigital/championlife/blob/3420267bca845cb9ffce0a522e5c7934104bfe6c/docs/acceptance/round-30/r30-6-closeout-consolidation.md
[r30package]: https://github.com/eaglevisiondigital/championlife/blob/3420267bca845cb9ffce0a522e5c7934104bfe6c/docs/acceptance/round-30/r30-6-netlify-package.md
[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
