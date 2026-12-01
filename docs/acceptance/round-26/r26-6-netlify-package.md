# Round 26 Netlify package and production readback

The acceptance package was rebuilt from exact GitHub main `b77be3c225f3abd687abb73a84e48e574ee6f977`. The retained archive was recovered from both pinned Git blobs and matched a fresh rebuild of its own source byte for byte. The earlier Round 25 record already closed the source-record mismatch by publishing its corrected manifest. This handoff re-verifies and publishes the same corrected current-main manifest with the rebuilt archive. [Round 25 package][r25] · [Pinned builder][builder] · [Current manifest](r26-6-netlify-source-manifest.json)

| Artifact | Source SHA | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| Retained and original ZIP | `c50b2eafa66a0de36b643efdb0c263828c6d60e1` | 1,637,959 | `4abee81f746785042f639d9887ce30e2cc8e26749dc7bb95121a3f41a894e601` |
| `gp-r26-acceptance-draft-d0881861.zip` | `b77be3c225f3abd687abb73a84e48e574ee6f977` | 1,637,959 | `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60` |

```text
CRC ok; entries=18; payload hashes=17; source blobs=13; named images=6
matched=17 changed=1 missing=0 added=0
```

| ZIP entry | Retained vs current-main rebuild |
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
| `source-manifest.json` | Changed and corrected in the current-main rebuild and committed source record |

The per-file hashes inside both manifests match. The only differing manifest field is `source`, now `b77be3c225f3abd687abb73a84e48e574ee6f977`. The package enforces `connect-src 'none'`, `form-action 'none'`, `X-Robots-Tag: noindex, nofollow` and `window.CHAMPION_LIFE_SUPABASE = null`. The current-main rebuild is the courier file for the isolated draft. [Current manifest](r26-6-netlify-source-manifest.json)

## D(b) Production readback closed

The first signed-in readback supplied in the addendum reports `Build status: Active`, `Auto publishing is on. Deploys from main are published automatically.` and `Published main @ c50b2ea`. Its 12:12 a.m. CST update records `Auto Publishing Locked` and `Unlock to start auto publishing`, with builds active. A fresh authenticated Netlify read confirms `locked=true` for ready current production deploy `6b0c4de11dd24fb07cc5c9ef`, main `c50b2eafa66a0de36b643efdb0c263828c6d60e1`, published 10:08:16 a.m. CST on November 29. Both later main commits, `34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b` and `b77be3c225f3abd687abb73a84e48e574ee6f977`, carry `[skip netlify]`, which accounts for the source/delivery gap. [Production deploy][production] · [PR #180 merge][pr180] · [PR #181 merge][main]

The publication lock prevents automatic publishing. The Path B condition concerns preventing a triggered production build. The authenticated project tool omits build settings, and the supplied readback states builds are active. Production Netlify and merge operators own verification of a build stop or a verified equivalent exact-event skip if that gate is revisited. [Netlify locking behavior][lock-docs] · [R26-3 conditions][r26-3]

## D(c) Isolated courier package and Ready receipt

DT owns the upload after receiving the exact courier file. The authenticated isolated project lookup returned `currentDeploy={}`. The most recent visible historical Ready build, `6ad8c39b81aaa732917342d5`, is a deploy preview for a different archive, `29e0178a`. There is no Ready receipt for the current courier ZIP. [Isolated project][isolated] · [Historical preview][historical]

**Courier finding.** The file was staged in the task workspace and its bytes and CRC were verified. Creating the designated output directory returned `mkdir: cannot create directory ‘/codex’: Read-only file system`. The runner exposed no file-attachment operation for this task. The task artifact service or DT owns recovery of a permitted task download transport for these exact bytes.

1. Download `gp-r26-acceptance-draft-d0881861.zip` from the Round 26 task output. Verify that its byte count is 1,637,959 and SHA-256 is `750ecec8e4571c2f7ae2f57a8fdbe5c88bd68f7df4f96333fff964f8a5a21d60`.
2. In David's signed-in Netlify session, confirm the isolated project `champion-life-unified-outreach-acceptance`, site ID `d0881861-fcf6-4b7a-99ce-57802983f986`. Use the authenticated draft path for that site. [Isolated project][isolated]
3. Retain the hash verification. If using the pinned CLI procedure, with Node.js 22.13.0 or later check `npx --yes netlify-cli@27.20.1 status`, authenticate as needed, and unpack the verified ZIP into a fresh directory. [Round 25 procedure][r25]
4. Upload the exact verified bytes as an isolated draft. The pinned CLI equivalent from the unpacked directory is the following command. [Pinned Netlify CLI][cli]

   ```sh
   npx --yes netlify-cli@27.20.1 deploy \
     --site d0881861-fcf6-4b7a-99ce-57802983f986 \
     --dir . --no-build --draft --json \
     --message 'Round 26 registration acceptance b77be3c 750ecec8'
   ```

5. Capture `site_id`, `deploy_id`, unique `deploy_url` and deploy-log URL. Verify **Ready** and draft in Deploys. If the draft receipt is missing, retain the exact error. [Isolated project][isolated]
6. Verify `/bessemer/`, `/huntsville/` and `/huntsville/es/` at desktop and mobile widths, both Huntsville language links, no-index and CSP. For the optional synthetic submit, verify localized failure and zero Auth or registration requests. Record route evidence and draft ID. [Route checks][r25]

[r25]: https://github.com/eaglevisiondigital/championlife/blob/07828a19babee799a9bc93a0ce38a5d334720292/docs/acceptance/round-25/r25-6-netlify-package.md
[builder]: https://github.com/eaglevisiondigital/championlife/blob/76f2361beed36d9629fabd8a5313cd0859802ad2/docs/acceptance/r4-7/build.py
[production]: https://app.netlify.com/projects/championlifechurch/deploys/6b0c4de11dd24fb07cc5c9ef
[isolated]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys
[historical]: https://app.netlify.com/projects/champion-life-unified-outreach-acceptance/deploys/6ad8c39b81aaa732917342d5
[pr180]: https://github.com/eaglevisiondigital/championlife/commit/34b1bdce899be7a9f1ab8ee89d40e3d14a765a6b
[main]: https://github.com/eaglevisiondigital/championlife/commit/b77be3c225f3abd687abb73a84e48e574ee6f977
[r26-3]: https://github.com/eaglevisiondigital/championlife/tree/bf5ae028993f5a6cb2c8a9ac1535e13f361022ac/docs/acceptance/round-26
[lock-docs]: https://docs.netlify.com/deploy/manage-deploys/manage-deploys/#stop-auto-publishing
[cli]: https://github.com/netlify/cli/blob/v27.20.1/src/commands/deploy/index.ts
