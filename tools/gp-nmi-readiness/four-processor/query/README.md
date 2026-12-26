# Read-only processor check for acceptance

`gp-test-processor-query` is separate from the public four-route planner, enrollment, donor checkout and webhook. It only runs in Supabase acceptance for the 1370202 rehearsal. There is no payment, tokenization, Vault mutation, database or receipt method in the handler. No browser call is required.

## Operator procedure

1. Use the approved private four-route JSON file. Verify both merchant-specific Edge secret names and obtain current Test Mode evidence through the Eagle Vision partner view. Record the evidence source. When DT explicitly requests a read based on a DT observation, the response still leaves independent mode unknown. The request permit never grants permission to transact.
2. Run `node read.test.mjs /absolute/private/routes.json` from this directory. The tests use synthetic credentials and an in-memory transport.
3. In a private directory create a fresh random 32-byte nonce in lowercase hex, a UTC millisecond start and an expiry within ten minutes of the start. Use `digest(nonce, from, to)` from `read.mjs`. Call `bundle(privateRoutePath, {authority: 'DT_TEST_READ_ONLY', from, to, digest: result})` from `assemble.mjs`. The deployment includes the public verification digest and private route inventory. Keep both the deployment bundle and the request authorization out of Git and the preview. Do not provision a second NMI key.
4. Deploy the bundle to the acceptance project only. Verify all four files by read-back. Send one empty POST to this function using the locally held authorization in `x-gp-read-once`. Do not use a browser, automatic retry or request body. Remove the local nonce. The replay guard is per isolate. The expiry applies across instances. Later runs need a fresh permit and deployment.
5. Check the returned project, timestamps, HTTP statuses and redacted classifications. The adapter makes one Classic Query lookup per configured processor using a new random order reference. An empty report allows a bounded Customer Vault report lookup for a new random identifier. Both use `processor_id`, result limit one and no redirects. There is no card data, known order or customer input. Keep the generated references private for correlation with the request audit.

## Interpreting the evidence

The expected empty XML after a credentialed request shows no application-level rejection. It does not establish that NMI enforced the processor filter. Only a provider audit or other independent merchant evidence can establish the account, mode and processor coverage. A readable Vault report gives no authority to store a customer or reuse a payment method across routes. Never test write entitlements by creating a record.

The adapter checks only its dedicated API binding. It requires the public tokenization binding to be present and never reads its value. Keep both separate from 1376550 and the older rehearsal credential. Stop on drift, a rejected response or an ambiguous read. No other endpoint or credential is a fallback.
