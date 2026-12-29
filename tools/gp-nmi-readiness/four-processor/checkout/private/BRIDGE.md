# Supervised Online checkout for draft PR #237

This is server-side TEST code. The static preview has no session store, issuer exchange, listener, default transport or authority to take payments. It contains neither the operator bridge nor its private client. The public status document always reports `payable:false`.

## What the browser can do

- The public Online page and its alias allow a gift review. The browser blocks native form submission. Their connection policy admits only the exact same-origin checkout URL. The static script sends no requests there. The three other public forms keep connections blocked.
- The private host entry is `createSupervisedPreview` in `online.mjs`. Its environment must identify deploy-preview 237, the exact branch, preview origin and commit. A null result delegates to the static page. An invalid request for a private asset fails closed.
- An eligible operator and ticket can receive a separate, uncached Online document at the same path. The private page sends only an availability request on load. It has a separate policy for its own assets, the same-origin checkout and the existing secure field provider. It cannot loosen the static page's policy. The host must keep private responses out of shared caches.
- Review-only availability never enables a reservation. The supervised view requires fresh private authorization and a matching runner response for 1370202 in Test Mode. Its single option is General Offering 1211, Online 8494014, US$5.00 once. Consent starts unchecked. No Vault operation is allowed.

## Authority stays on the server

The host owns two secure, HttpOnly, SameSite=Strict, host-only cookies. The operator record comes from a revocation-aware store. The issuer response is handled only inside the host by `acceptIssuedTicket`. The existing `bindOnce` contract enforces uniqueness of exchange, checkout and ticket. A successful ticket binding alone gives review access only.

A separately supervised record can contain `online` after binding. The host must match the operator, ticket hash, checkout, exchange, expiry, preview commit and Online processor. This requires supervised, dispatch, single-use and stop readiness all true, the private release pin, the correct TEST scope, more than 30 seconds remaining in a 60-second maximum window, closed public checkout revision 1 and four disabled payment flags. No browser parameter supplies these facts. A stale release, missing permission, inactive session, mismatch or revocation holds the checkout.

For non-read operations, the host's `sessions.claimOnce` must atomically verify the current binding and consume one slot per checkout and action across replicas. Its argument contains session and ticket hashes, checkout, exchange, action, order (null for reserve) and ticket expiry. The store must bind the runner’s returned order once via `bindOrder` and require that exact order on the submit claim. It never receives a payment token or a card. A lost acknowledgment consumes the slot. No automatic retry or replacement order is permitted. Reading the result requires a still-current grant without a second dispatch margin. Unknown outcomes stay on hold for independent reconciliation. Runner authorization, ticket ownership, single-order and dispatch checks are still mandatory. No provider secret or operator bearer is returned to the browser.

The private host, live store, issuer exchange and operator are not installed by this draft. This code cannot itself produce signed role packets or publish a positive control.

## Verification boundary

`bridge.test.mjs` exercises the private checks with in-process fixtures. `bridge.browser.test.mjs` uses offline Chromium and mocked availability, ending before consent, reservation or card entry. Its intercepted requests model Fetch Metadata only after origin and frame checks. `handoff-diagnostics.test.mjs` checks the source and formatter without executing a handoff. The public hosted check uses separate anonymous browser contexts and rejects private traffic.
