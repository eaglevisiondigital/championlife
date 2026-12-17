# Watch review for DT · December 16, 2026

**Preview only.** Keep production on the published release until DT grades the preview. Auto-publishing is on. Updating main can publish immediately. If a production release is approved later, check [live Minden family registration](https://championlifefwb.com/outreach-register?campaign=minden-2026) first and report the result. Confirm the correct event, open registration form and security widget without creating a family registration.

## 0 · Mobile menu

Watch had a custom header without the site menu button or a disclosure handler. At 980px and below the last header rules restored Home and wrapped nine links inside 65% of the header. Watch now uses the site's hamburger breakpoint. Opening it reveals all nine destinations. Escape returns focus, and selecting a link, tapping away or changing to desktop closes it.

| Local Chromium capture | Result |
| --- | --- |
| [390px before](ac99ebf-390-watch.png) · [390px after](preview-390-watch.png) · [menu open](preview-390-open.png) | 160px to 72px, 88px returned to Watch |
| [768px tablet](preview-768-watch.png) | 114px to 72px |
| [1440px desktop](preview-1440-watch.png) | 86px, identical header pixels. The comparison also matched at 981, 1024 and 1280px. |

The screenshots in this folder come from a local browser. The menu captures use the scheduled state. Files marked “fixture” use test media, as indicated inside the player. They demonstrate layout only.

For the matching hosted captures, open the Classroom Check-In run for the preview commit and download its `classroom-checkin-proof` artifact. The five pages of `classroom-hosted-watch.pdf` show Watch Only, the open menu, the conversation strip with Scripture, tablet and desktop. This check runs against the immutable Netlify preview with a scheduled broadcast fixture and simulated account transport.

## Published release and provider evidence

Netlify reported [production deploy 6b2320fbecc291337638d7c6](https://app.netlify.com/projects/championlifechurch/deploys/6b2320fbecc291337638d7c6) ready on [ac99ebf](https://github.com/eaglevisiondigital/championlife/commit/ac99ebfe619d19f2592571257e60993ade01edb0), with *Be It Unto Me* current. [PR 213](https://github.com/eaglevisiondigital/championlife/pull/213) remained an unmerged draft at 70829c9. Its sign-in popup was absent from the released code.

Netlify aggregate production counts for December 16, 6:42–8:00 p.m. Central included 8 successful responses for /watch (HTTP 200), 26 HTTP 200 responses for the live detector, four HTTP 200 and three HTTP 304 responses each for the Scripture index and John, and 28 HTTP 200 and ten HTTP 304 responses for the current booklet. HTTP status cannot confirm the detector payload, rendering or provider engagement. Direct browser access to the production domain was blocked by the Cloud network. The findings below separate reproduced defects from outstanding live checks.

| Area | Published behavior and evidence | Preview change and remaining checks |
| --- | --- | --- |
| Desktop YouTube | The official iframe was conditional on Participate, desktop capability, adequate player width and an eligible video. No popup or manual chat retry. Actual feed and signed-in delivery unverified. | [Chat beside video](1440-beside-fixture.png), isolated sign-in popup, chat-only refresh on return, manual reload and exact video link. A blank or signed-out iframe remains possible. |
| Facebook player | **Defect reproduced** on the published source. Chromium blocked connect.facebook.net/en_US/sdk.js under the Watch script policy on phones. [Failure](ac99ebf-390-facebook.png). Desktop already used a plugin iframe. | Public Watch uses the official plugin iframe on both, with an explicit retry. Actual motion and sound still require a Facebook playback check. |
| Facebook comments | The selected service is [video 1689594815838186](https://www.facebook.com/ChampionLifeFWB/videos/1689594815838186/). Its date and current live status are unverified. | The comment link and player target the same video. Confirm availability and posting in Facebook itself. |
| Phone participation | **Defect**. Only the video stage was sticky. The participation controls scrolled away. | The floating Chat control opens a strip inside that stage. [Draft and notes](390-personal-fixture.png) · [Bible](preview-390-strip.png). X restores Watch Only. Browser checks verified a single player mount and retained notes and chapter. Continuous sound needs a real device. |
| Notes, Bible, booklet | Temporary notes and Scripture are present. Browser checks exercised notes and a chapter change. The current booklet's original file hash and date passed. | No changes to the detector, booklet, prayer schedule or notes persistence. Confirm on a real service. |
| Member login | **Missing from Watch**. The old resource link led elsewhere. | A dialog opens the existing Champion Life account sign-in page on request and offers a new tab. It does not sign the viewer into either provider. The standard preview branch has no approved isolated account backend, so a member session cannot be completed there. |
| Safari | No physical Safari session was available. No cause established for the reported session difference. | Sign-in opens at the top level. Returning retries the desktop chat iframe. If Safari still isolates the session, use the original YouTube window. The site never infers successful sign-in from focus, closure or iframe load. |

## Posting and release checks

[YouTube mobile web does not support the embedded chat feed](https://support.google.com/youtube/answer/2524549). With a verified live video, the default strip supports drafting, copying and opening that video. The viewer must paste and send on YouTube. Without a verified broadcast the channel link remains available. A replay cannot accept a live test post.

[Configured composer layout](390-configured-bible-fixture.png) shows the optional sender with test configuration. The public Google OAuth web client ID is absent from the site. To enable it, the owner needs a YouTube Data API v3 project with approved JavaScript origins for the intended deployment and eligible consent/test users. Set the public ID as WATCH_YOUTUBE_CLIENT_ID in the appropriate Netlify build context and rebuild the preview. Never use a client secret or the discovery key. The Google consent flow requests youtube.force-ssl. Only a viewer's explicit Send can [insert a real message](https://developers.google.com/youtube/v3/live/docs/liveChatMessages/insert). The sender checks the channel, video and active chat, retains the grant in memory and never retries an ambiguous post automatically.

Before accepting provider behavior, use an authorized test account during a real broadcast. Test desktop Chrome and real Safari separately. Capture the same approved message on Watch and on the exact YouTube live chat, then check phone and tablet, inline Facebook playback and the original comments. Check member login against a permitted isolated backend. These provider checks remain open. No message was posted for this report.

## Reproduce local checks

From the repository root with the backend test dependencies and Playwright Chromium installed, run the following. For system Chromium set WATCH_CHROMIUM to its executable path.

```sh
node --test tools/watch-public-release/bridge.test.mjs tools/watch-public-release/composer.test.mjs tools/backend-tests/youtube-live.test.mjs
node tools/watch-public-release/menu-browser.test.mjs
node tools/watch-public-release/participation-browser.test.mjs
node tools/backend-tests/nmi-integration-inventory.test.mjs
npm test --prefix tools/backend-tests
```
