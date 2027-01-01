# Staff contact communications in acceptance

This is an opt-in simulation. It records the signed-in staff member, channel and message on the selected tenant's linked person. It cannot send mail, contact a phone, host a video or start an outbound workflow. Use synthetic people and messages.

## Dependencies

- The isolated backend needs the reviewed contact communications candidate, including `contact_communication_history` and `contact_communication_record`. The site build does not install SQL or grant permissions.
- History needs an authenticated, named staff member with `people.read` for the selected person. Sending also needs `communications.send` and an eligible channel. Guest Team or Partner review alone cannot grant those rights.
- Use the existing organization, person and staff identities. An unlinked intake requires prior identity review. A prayer with no person link cannot be used as a recipient. A changed email or phone may require renewed consent review.
- Video requires both a permitted video channel and explicit server approval for a verified adult aged 20 or older. If video approval is missing or withdrawn, use text and email without links or embedded media. The history keeps the sender and action but hides restricted content and its replay control. Never use real media during review.

## Build and verification

Run the browser test with the repository's backend test dependencies and Chromium installed. Set `TEST_CHROMIUM_BIN` if the executable is outside Playwright's usual location.

```sh
node --test tools/backend-tests/contact-communications.browser.mjs
```

The test uses synthetic staff sessions and intercepted local fixtures. It checks the real staff pages and verifies that the normal build excludes the panel.

For a local tenant preview, supply the standard local browser key and loopback backend URL. Add `CONTACT_COMMUNICATIONS_ACCEPTANCE=true` to the existing `CONTEXT=tenant-preview` build. Serve the resulting isolated artifact with the existing tenant preview server.

A hosted acceptance preview requires the existing target review, including an exact preview origin, GP project `rypmibgtfdynbxcrdtvc`, publishable browser configuration and `contactCommunicationsAcceptance: true` in that branch's `previewBuilds` entry. Only the matching Netlify deploy preview with the same build flag can load it. No new hosted target is configured here. The production, branch and ordinary preview builds omit these files.

## Staff walk

1. Open **People & Follow-Up**, select the organization and review a contact. Check the actor name and past 30 days. Confirm a different authorized reader sees the same history.
2. Open **Guest Team**, then **Messages and history** on a linked guest or decision card. Open a linked intake under **Outreach Partner Review**. In this preview the new panel replaces the older guest send buttons. Gift and visit controls remain separate.
3. Simulate text and email, then a video link for a verified eligible adult. Review the named timeline. Verify that a 19-year-old, a child and a person without verified age have no video control, including when triggering workflows and resending.
4. Resend an unchanged entry or choose an authorized open follow-up. Trigger a named workflow and verify its label in the same history. After an uncertain result, retry the same request or inspect history before starting another.
5. Switch organization and account. Confirm previous details disappear. Confirm Kids Check-In and the member-facing Partner pages have no panel.

The 30-day window is supplied by the server and covers this ledger. It does not reconstruct historical delivery or convert old email jobs to evidence. Hosted use, real delivery and any eventual provider selection require separate review.
