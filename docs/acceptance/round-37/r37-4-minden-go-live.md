# Round 37 — Minden go-live, Mac-first

## Refusing hosts first; direct Mac result

Round 36 named `sowgo.org`, `championlifefwb.com`, `challenges.cloudflare.com`, and `exdocjbmylgxssanymjk.supabase.co`. Each of its seven production probes returned `origin=000 proxy_connect=403 redirects=0 curl_exit=22` before reaching an origin. Source: [exact R36 close](https://github.com/eaglevisiondigital/championlife/blob/a33d376229f6c333357190378909613df7c0861d/docs/acceptance/round-36/r36-4-minden-go-live.md). The owner Round 36 task was also recovered and its final Minden outcome agrees: FAILED AT STEP (3), production pre-registration.

This round runs on the owner's Mac. The restricted shell initially returned DNS failure (curl exit6) for these hosts. Normal local network permission was then approved on the same Mac; no proxy, alternate origin, cloud workaround or TLS bypass was used.

| Exact probe URL | Direct Mac result |
| --- | --- |
| https://sowgo.org/register | HTTP200, CONNECT000, one redirect to the Champion Life Minden registration URL below |
| https://sowgo.org/go | HTTP200, CONNECT000, one redirect to https://sowgo.org/minden/ |
| https://sowgo.org/minden/ | HTTP200, CONNECT000, zero redirects |
| https://championlifefwb.com/outreach-register.html?campaign=minden-2026 | HTTP200, CONNECT000, zero redirects |
| https://championlifefwb.com/minden-serve | HTTP200, CONNECT000, zero redirects |
| https://challenges.cloudflare.com/turnstile/v0/api.js | HTTP200, CONNECT000, one redirect to the provider's versioned script |
| https://exdocjbmylgxssanymjk.supabase.co/rest/v1/ | HTTP401, CONNECT000, zero redirects; unauthenticated API reached, not a permission PASS |

The prior cloud CONNECT refusal does not block the approved Mac path. If cloud execution is requested later, David owns adding these four exact origins to that environment's allowlist; no allowlist modification was performed here. An early nonsecret host handoff was delivered to the owner's DT Courier folder.

## Verdict — FAILED AT A NAMED STEP (3): fresh controlled registration prerequisite

The live form loads successfully, but this handoff has not completed a fresh registration: no approved engineer-controlled test inbox with a permitted receipt-reading path is identified. Round 36 already recorded this missing input. The owner has been asked for the test address or approved local configuration path only, never a password. No substitute outside recipient, fabricated mailbox or new church-member registration was used. **Owner: David / designated test-mailbox operator. Closing action: identify the controlled inbox and receipt-access method.** This is a named prerequisite block, not evidence that the live submission endpoint rejected a request.

The confirmation backend is independently also uninstalled, so a fresh submission cannot presently establish the required automatic receipt proof. Do not submit a test merely to produce another receipt-less row. Step (4)'s missing production components and release responsibilities are recorded below; no queue-only or local-only result is represented as received email.

## Step (1): preserved historical proof and current campaign

The exact supplied bundle hash is `803bbb17ba517004d8490cbede0a6a02a93f9ea3465a98dca8a9b6dfea262c23`, matching its courier START file. The approved project is `exdocjbmylgxssanymjk`, Champion Life Platform, ACTIVE_HEALTHY.

A narrowly scoped production read at 11:56:35 Central on December 1 confirmed the owner's already-approved historical reference: one public submitted household, two active attending attendees, one acknowledged Parent waiver v1 covering two people, zero dispatch audits and zero dispatch events. Names, contact details and internal row identifiers are not copied into this public report. This re-establishes the historical Parent case; it does not substitute for this round's fresh test.

Campaign `d26b8337-d215-42d3-ac3b-c771f7f07db7` remains `registration_open`, revision4, attendee intake enabled, waiver required, and approved waiver v1 `2402b492-ba03-48b2-ac34-ca45e6a9530e` present/effective. Assignment count is0. Four optional receipt-contact fields remain unconfigured. A nonempty host-organization/venue-host reference exists; this presence-only predicate differs from prior host-name validation and is **not** proof of correct receipt host text.

## Step (2): fix-line disposition and worker

R26 `8b34ce47` was superseded by the refined R31/R34/R35 implementation described in the exact R36 record. This handoff branch starts at R36 `a33d376229f6c333357190378909613df7c0861d`, retaining its adopted source commit `6262a93693b54d884185acd179c1a14a5b468d2a`. No implementation is rewritten. Local Git comparison against that adopted source finds no change in the confirmation/gateway/UI/release files.

The four previously reviewed protected-path blobs are preserved exactly:

| Path | Git blob |
| --- | --- |
| assets/css/outreach-registration.css | e78bd68e7053855b3aa180b96cf8b282a6cb25ca |
| assets/js/outreach-registration-form.js | fac3e5b11b5d2f1b83db1816029c5c48b238a096 |
| supabase/functions/outreach-registration-submit/gateway.mjs | f521aa3292c591dbc8280c401b94f518b48756ee |
| supabase/functions/outreach-registration-submit/index.ts | 3dacbbb0572b749d4865e3fbbf6168f15ac5be9f |

Fresh authenticated provider inventory: registration submit ACTIVE v4, volunteer submit ACTIVE v3, confirmation worker **absent**. At 11:55:06 Central, read-only schema inspection returned outbox=false, enqueue_function=false, claim_rpc=false, result_rpc=false, enqueue_trigger=false. The current Champion Life Netlify deploy remains READY `6b0c4de11dd24fb07cc5c9ef`; no release was performed by this round.

Reused accepted R36 tests: seven confirmation tests, 107 registration DOM checks and its documented gateway/volunteer/routing checks. They were not rerun or relabeled hosted acceptance. The 445/449 protected inventory from R36 remains a release gate; this round did not weaken its pins or ship the whole branch.

## Steps (3)–(6): bounded proof and outstanding dependencies

On the actual production page in Mac Chrome, event details resolved to December19, registration11AM, event noon–2PM Central, Victory Park, Minden, hosted by Champion Life Church and Living Word Minden. The complete eight-section form rendered, including waiver Version1, child/guardian fields and Section7 Signer Relationship with Self/Parent/Legal Guardian choices. No values, waiver acknowledgement, CAPTCHA solution or submission were entered. A successful page render is not successful registration.

The adopted send chain is: successful Minden registration transaction → immutable confirmation outbox → gateway first delivery attempt / authenticated worker → provider acceptance → same-reference received inbox message. Production currently lacks the first queue/trigger and the confirmation worker/RPCs. Sender-domain verification retained in R36 does not prove a configured worker or delivered message.

Required operator preparation is concrete: deploy the scoped reviewed SQL and gateway/worker only after exact protected-file release review; privately provision/verify `MINDEN_REGISTRATION_RESEND_API_KEY`, `MINDEN_REGISTRATION_CONFIRMATION_WORKER_SECRET`, `MINDEN_REGISTRATION_CONFIRMATION_MODE` and the authenticated schedule using the supported owner-controlled channel; verify receipt host text and approved contacts; bind the controlled test inbox. Secret presence, validity and schedule configuration are **not** claimed verified by this round. No secret was requested in chat or printed. No manual provider send may replace the registration-flow proof.

The reviewed SQL only queues future submissions and does not backfill the owner's historical row. That row remains without dispatch evidence; this round does not send an unsolicited historical receipt.

Live Self-with-child error-path proof remains unexecuted while the fresh test flow is blocked. Existing accepted local Section7 highlighting evidence is retained, not called a live pass. No invalid household was submitted.

Assignments remain empty at the scoped current read. R36 recorded zero assignment audits and assigned the host-account/host-pastor action to the production Auth administrator and authorized SowGo operator. This round has not created that account, sent an invitation or granted access. The separate named-access backlog remains untouched. Empty count/read availability alone does not establish assignment creation/readback acceptance.

## Per-item close

| Item | Status |
| --- | --- |
| Named host discovery and direct Mac reachability | PROVEN; exact results above |
| Historical Parent/v1 household proof | PROVEN by scoped current aggregate read; no dispatch evidence |
| Fix source adoption | PROVEN on handoff branch, unchanged from reviewed R36 source; unreleased |
| Production campaign open and waiver v1 | PROVEN by provider read and actual form render |
| Fresh Parent registration | FAILED STEP3 prerequisite: controlled inbox/receipt access not designated; no submission attempted |
| Received confirmation | NOT PROVEN; backend absent and mailbox prerequisite unresolved; Supabase/mail operators own preparation |
| Live Section7 error feedback | NOT PROVEN; accepted local evidence retained; live exercise not run |
| Assignments write/read | NOT PROVEN; zero current rows, named operator action retained from R36 |
| Volunteer submission/delivery | Carried, unexecuted; controlled inbox and genuine challenge needed |
| Historical intermittent closure | Named record gap retained; not reproduced by this successful form load |

No merge, production deployment, SQL mutation, mail send, account/grant change, payment operation or unrelated backlog work occurred. GiveHub remains active. This record is not a go-live or received-email PASS. The same bounded track can resume when its named prerequisites are supplied; do not repeat host discovery, accepted source tests or historical Parent proof unnecessarily.
