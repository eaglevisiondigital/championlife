# Soul Fuel for SowGo Outreach

Draft 268 is based on draft 237. Its TEST build is held. No live page, native app, checkout, gateway account, email, text or database is changed by this build. Only the one-time streams have sample amounts. Monthly partners enter their own amount and must confirm the schedule. The regular partner pages and recurring workflow keep their own form rules.

## Review paths

* /watch/ shows the held player layout with the gift controls immediately below it. /q/app/ is the small-screen WebView candidate. The TEST mount in watch-slot.mjs attaches to the existing watch.html slot under #player-shell and can be removed. It does not point at the live site.
* /q/?stream=soul-fuel&fund=21131 goes to SowGo Outreach One Time. /q/?stream=soul-partner&fund=21132 requires explicit monthly consent. /q/?stream=soul-thomas&fund=4144 is the St Thomas one-time stream. /q/ defaults to 21131. These are the only three stream configurations. Every one pins SowGo, TEST 1376550 CC Processor B 8548095. A mismatched stream fails closed.
* /q/staff/ demonstrates private alerts and a moderated acknowledgment using sample data only. Amounts never appear in a public acknowledgment. Recognition starts off. A donor may opt in anonymously or opt in to first-name review.

The build excludes the payment bridge, session integration, private API, storage, moderation service and database setup. The only allowed frame origin is the same site. CSP blocks connections and form submissions. The local review emits private preview intent only. A preview event can never authorize a payment or acknowledgment.

## Uninstalled integration

An authorized host must bind the direct donor gesture to bridge.js, verify eligibility, provide a valid session and supply the server dependencies in soul.mjs. A saved method is checked again inside the order transaction. First-time wallets require explicit saving consent, an eligible Apple Pay or Google Pay instrument and verified merchant scope. The candidate stages the wallet reference privately and requires it to match the independent settlement. A settled ledger gift with a verified signed event is required before recognition. Only the existing receipt path may issue a receipt. No automatic replay after uncertainty.

The TEST host must supply a unique canonical order reservation, current TEST controls, live stream identity and verified mandate. The moderated staff API additionally requires an active staff role and a stream-specific approval. Verified first names require independent consent for this particular gift. An anonymous choice cannot become a name. Published acknowledgments expire from the feed in 90 seconds. No overlay is triggered by a local tap.

The supervised proof waits for Query authentication, genuine signed delivery and Vault verification. Wallet entitlement, domain registration, approved TV/app placement and actual device behavior remain unverified. QR images encode the proposed draft preview only. Do not publish or promote them.

## Local draft checks

Use Node 24 with the repository browser dependencies. Run node review.test.mjs, node --test saved.test.mjs, node browser.test.mjs and node slot.test.mjs from this folder. UI checks intercept requests and supply local fixtures. No hosted payment proof is implied.

### Soul Fuel QR review

All codes target the held PR 268 preview. Both the Watch design and the app design use the same scan destination for a given stream. These review codes are unsuitable for a broadcast. No payment service is loaded.

| Stream | Web artwork | App artwork | Tagged destination on deploy-preview-268--championlifechurch.netlify.app |
| --- | --- | --- | --- |
| Soul Fuel | /q/qr.svg | /q/qr.svg | /q/?stream=soul-fuel&fund=21131 |
| Monthly partner | /q/partner.svg | /q/partner.svg | /q/?stream=soul-partner&fund=21132 |
| St Thomas | /q/thomas.svg | /q/thomas.svg | /q/?stream=soul-thomas&fund=4144 |

The old /q/ and /q/sowgo/ entry paths display the tagged one-time code. The old /q/sowgo/qr.svg artwork URL serves that same image. Discard the former untagged church and SowGo artwork. The old six checks counted two untagged URLs at three widths. The six current cases cover three stream and fund pairs on Watch and in the app layout.

Run `node qr-artwork.mjs` to compare the three SVGs with the deterministic generator. Use `node qr-artwork.mjs --write` only to regenerate the review artwork. The code uses the repository's QR generator at version 6, correction level M, with a four-module white border and an integer pixel grid at 784, 196, 147 and 98 pixels.

Run `node qr.test.mjs` from this directory with Chromium, the repo Playwright dependencies, Python 3, Pillow, zxing-cpp and the system libzbar library. Set QUICK_EVIDENCE to a private output directory to retain screenshots. All requests stay in local fixtures. The test uses independent URL expectations, rejects missing, duplicate and mismatched results from either reader, and checks six full screens, six display crops, three compact crops, 18 standalone artwork renders and two legacy aliases. The checks establish decoding only. A working destination requires separate hosted evidence.

## Hosted preview proof

Draft #268 keeps the ordinary Classroom local build and browser walk. The hosted stage requires Netlify's success status and immutable preview for the exact head. On this branch alone, it verifies that Classroom and family pages remain absent on both origins. A change to their source, the shared builder or the pinned parent stops the check for review.

The six public checks open Watch and app layouts for the three stream tags. They decode each displayed QR in Chromium using ZXing and ZBar, verify the exact TEST destination and open that URL read-only. Only pinned static GETs are allowed. The report records source and destination request IDs and the workflow saves screenshots. No payment controls are exercised. Run `node hosted.test.mjs` with the QR test prerequisites for offline contract checks. A local fixture result provides no evidence of a hosted deployment.
