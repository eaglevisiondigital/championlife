# December 7 Watch proof attempt

[Preview under test](https://deploy-preview-213--championlifechurch.netlify.app/watch.html) · [Netlify deploy](https://app.netlify.com/projects/championlifechurch/deploys/6b15672f1a740e72714f0151)

Netlify reported Deploy Preview `6b15672f1a740e72714f0151` ready for commit `70829c9c0d0e0b07c926257484478b839202f047`. The shared Chrome browser returned `net::ERR_TUNNEL_CONNECTION_FAILED` for the Watch URL. Cloud HTTPS probes for Watch, both detector functions, YouTube sign-in, Google Accounts, and the Facebook video player each returned proxy CONNECT 403 and origin HTTP 000. The Cloud access confirmation did not complete, and the network allowlist was unchanged.

| Requested proof | Verdict | Evidence |
| --- | --- | --- |
| YouTube video plays in-window | **BLOCKED** | Netlify reports HTTP 200 responses for the exact Watch route and the YouTube detector. The request records have no detector JSON, browser playback, or player state. The shared browser could not load Watch. |
| YouTube chat signs in via popup and reloads in place | **BLOCKED** | At 7:41 a.m. CST, exact-head Chromium fixture testing opened the popup and on close re-requested the same chat iframe, preserving the Watch URL and video element. A separate simulated opener-isolation test returned `Window.closed=true` while the popup was still open, causing an early refresh. The browser exposed the same cross-origin window properties for the isolated open popup and the closed regular popup. Google sign-in and authenticated chat were unreachable. |
| Facebook video plays inline | **BLOCKED** | The exact-head fixture played to 1.34 seconds in the embedded player with zero new pages. The hosted function is deployed. Netlify recorded HTTP 200 invocations and no durable cache storage. Nearby YouTube detector requests did store with equivalent cache directives. A missing or empty preview Page token is a lead, and the logs do not confirm the binding or expose a Meta response. The actual player was unreachable. |

The draft has a separate [December 6 browser fixture recording and event log](https://github.com/eaglevisiondigital/championlife/tree/8f73887ddebe6600296fa0cc0da98faa58960693/.github/watch-preview-evidence/213). Production was still on Netlify deploy `6b155ec3f41fdccd86847ff2` during the December 7 check.

**HOLD.** The hosted run requires a browser with preview and provider access, a Google sign-in handoff during an active YouTube broadcast, and an active public Facebook broadcast with working Page-token discovery in the Deploy Preview context.