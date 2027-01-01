# Contact communication on GP acceptance

The candidate records **simulations only**. A recorded text, email, video, trigger or resend never indicates delivery. There is no outbound queue, provider account, payment, scheduled job or newly granted staff role. Existing guest and partner senders are unchanged. Prior deliveries are not imported.

## Contract

A contact is the existing pair of organization and person IDs. Staff calls use an authenticated session. The server resolves the active staff assignment and takes the name from that organization's directory. A later rename leaves earlier entries intact.

| Interface | Behavior |
|---|---|
| `contact_communication_history` | Requires effective `people.read` for this contact. Returns the latest 720 hours in descending time order, including manual and workflow simulations, plus the current staff name, channel choices and available follow-up tasks. A contact with no eligible channel can still have history. |
| `contact_communication_record` | Also requires `communications.send`. Use a fresh request UUID per action. Retry uncertain saves with the same UUID and unchanged data. A changed contact, actor or action cannot reuse it. The allowed staff actions are `manual`, `trigger` and `resend`. |
| `trigger` | Simulates one named workflow step. It does not run an existing campaign, change enrollment or enqueue a message. |
| `resend` | Supply either a recent history entry ID and the original channel, or a currently open, authorized task ID and a message. The original entry case reuses its saved content. A task resend requires follow-up read and management rights, with finance and guest restrictions preserved. No task state changes. |
| `private.contact_communication_workflow` | Trusted automation uses the initiating staff session and a stable event UUID. It applies the same gates as manual use and marks the entry as a workflow. Public callers cannot select the automated action or assign a sender. No existing worker is turned on. |
| `private.contact_simulate` | This transport adapter accepts one channel, subject and body. It cannot address a recipient. Only a response marked simulated and undelivered can commit. No application role can invoke the adapter directly. |

## Consent and video

An authorized review must supply a current, per-channel consent record in `private.contact_channel_reviews` with a dated evidence reference and matching destination. An email change, a number change or withdrawal invalidates the corresponding review. An existing guest profile without affirmative contact consent blocks communication. No onboarding flow, imported contact or staff action automatically creates a review.

Video is a separate channel. It requires a reviewed email destination, a verified birth date placing the contact at age 20 or older, no conflicting profile age or birth date, no child flag and no active child household assignment. Missing proof keeps video unavailable. A video simulation takes one HTTPS URL. Recognizable video links and embedded media are refused in ordinary texts and emails. The adapter never opens a URL. Without video approval, text and email must be plain, with no web links or media embeds. The restriction applies to the subject, body, workflow and every resend. A change in consent or age also hides previously recorded media and links on the next history read. Staff still see the date, message type, actor and simulated outcome. Plain texts and emails remain available to younger contacts when independently authorized. Kids Check-In has no send integration.

## Verification

Run `node tools/backend-tests/contact-communication.test.mjs` with the repository backend test dependencies installed. It builds an isolated PGlite database from the checked-in migrations and tests the same rollback fixture used for acceptance. It does not connect to a hosted project. Run again with `--without-tenant-and-partner` to check the dependency set without the four Dec 3 tenant and partner migrations. This second local run models the absent modules, without claiming an exact copy of the hosted schema.

For GP acceptance, first verify the connected project independently. The transaction setting below is an operator acknowledgement only. Do not use production. Do not supply or impersonate an existing user. The rollback fixture generates its own nonlogin Auth row with a random ID and a reserved invalid address inside a subtransaction. It creates no password, identity, session or invitation.

1. In a single transaction set `gp.communication_environment` locally to `gp-acceptance` and `gp.communication_target` locally to `rypmibgtfdynbxcrdtvc`. Review and apply `supabase/release/contact-communication-forward-candidate.sql`. It is additive, has no transaction control and is intended for a single installation. A second attempt should stop on the existing objects.
2. In a separate transaction with the same two transaction-local settings, run `tools/backend-tests/fixtures/contact-communication-acceptance.sql`. Retain the returned aggregate proof, then roll back. The fixture also rolls back internally. It uses a fresh TEST church and either the existing Jim Hockaday Ministries tenant or a separate TEST ministry. Record the actual target names returned.
3. Expect seven adult simulations and two teen text and email entries per tenant, no video or linked media for a teen or unknown age, hidden media and blocked resends after correcting an age, no cross-tenant read and zero delivered. Repeat the hosted staff walk separately. Database checks cannot establish a browser sign-in or inbox delivery.

David chooses the texting provider. Before connecting one, review the channel-specific permission evidence, handling of opt-outs, approved sender, media classification, trusted workflow identity, retry and delivery receipts. This change has no activation switch for real transport.
