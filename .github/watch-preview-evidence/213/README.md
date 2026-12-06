# Watch page browser evidence for PR 213

Chromium captured this run on December 6, 2026 at 7:46 a.m. CST. The local browser loaded the Watch page from commit `70829c9` and substituted labeled provider fixtures. Netlify built the same commit as Deploy Preview `6b15672f1a740e72714f0151`. The Cloud browser could not load the hosted preview because its HTTPS tunnel was denied.

| Check | Recorded result |
| --- | --- |
| Desktop chat popup | [Popup capture](synthetic-02-chat-dismissed-popup.png) and [popup recording](synthetic-02-chat-dismissed.webm). Closing the popup caused the same iframe to request chat again. The Watch URL and video element stayed in place. [After close](synthetic-02-chat-dismissed-after-close.png) |
| Facebook inline play | The fixture advanced to 1.35 seconds with zero new pages and the same Watch URL. [Playing](synthetic-05-facebook-inline-playing.png) · [Scheduled](synthetic-06-facebook-scheduled.png) |
| Phone chat | At 390 × 844, Watch & Participate displayed the mobile limitation and the sign-in and chat link. The link opened the exact YouTube broadcast in a second page. Watch stayed open. [Phone capture](synthetic-07-mobile-participation.png) · [Phone recording](synthetic-mobile-watch.webm) |

[Desktop recording](synthetic-watch.webm) · [Timestamped browser events](synthetic-result.json)

Real Google sign-in and ChampionLifeFWB Facebook live playback remain pending. YouTube documents that embedded Live Chat is unavailable on mobile web. [YouTube Help](https://support.google.com/youtube/answer/2524549?hl=en#zippy=%2Cembed-a-live-chat)
