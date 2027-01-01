# Jim Hockaday Ministries on GP acceptance

Use `supabase/release/jhm-acceptance-tenant.sql` only on the independently confirmed GP acceptance project `rypmibgtfdynbxcrdtvc`. This release file is outside automatic migrations. One newly generated audit identity remains locked. It has no password, provider identity, login, session, standing permissions or usable email address. There are no invitations, membership assignments, messages or payment connections. No real person is required. Do not send anything to Jim.

## Before applying

1. Record the connected acceptance project and check the organization, People, portal, tag, tenant configuration, Partner Platform, course, member intake and giving baselines. The default local test omits the four tenant and Partner migrations absent from GP. It uses the existing portal area, tag rule, reviewed account link and resource tables. The new private settings row binds only this ministry. There is no shared tenant trigger or access to the unscoped course table.
2. Use a fresh operator transaction with no user selected. DT reviews the creation of one nonlogin synthetic setup row in `auth.users`. This newly generated UUID uses an `@example.invalid` address and a sign-in ban through 9999. The audit triggers need a verified actor. Only this new row is used for attribution, and the session setting is restored. No existing user is selected.
3. Confirm the slug `jim-hockaday-ministries` and the full name. The installer refuses to take over a matching name or a conflicting existing setup. It does not call the owner invitation flow.

## Apply and verify

In a single operator transaction set `gp.jhm_acceptance_target` locally to `rypmibgtfdynbxcrdtvc`. For the first installation set `gp.jhm_setup_fixture` locally to `approved` after DT reviews the new synthetic row. Run the reviewed file, review the counts below, then commit only on acceptance. The setting is an acknowledgement. It cannot establish project identity on its own. A retry checks the existing ministry and preserves access decisions. A changed setup requires review.

| Area | Expected state immediately after setup |
|---|---|
| Tenant | One organization with kind `ministry`, one private configuration in `private.jhm_acceptance_settings` and no owner invite. Branding is separate. |
| Partner Only | One Partner Platform area, one Partner Access department, one Partner tag and one enabled tag rule. No person is assigned. The portal requires a verified account, reviewed link and active tag. |
| CRM | No people, standing staff grants or directory assignments. Temporary setup grants exist only during insertion of the tag and rule. The existing audit records keep the synthetic actor. Contact saves use member intake matching and the existing People editor. |
| Giving | One inactive draft destination, one private Partner Giving fund and one draft form route. Both defaults point to this tenant. All six switches are off. No public handoff, gateway, processor route or gift session. USD is the platform default for this preview. The monthly and once choices cannot create a payment or a recurring instruction. |

Record the ID returned for this exact slug. In a second transaction, use the same target acknowledgement and run `tools/backend-tests/fixtures/jhm-acceptance.sql`. Keep its aggregate result and roll back. It rolls back its own fresh synthetic actor internally. A temporary contact, review link, resource and Partner tag demonstrate CRM editing, duplicate refusal, access and revocation. It checks that the giving preview remains non-payable.

The separate contact communication candidate supplies the 30-day history and simulation adapter. Use its rollback test for consent, named staff, adult video and workflow cases. Verify the reported ministry slug. No recorded simulation is delivery evidence.

## Repeat locally

With the backend test dependencies installed, run `node tools/backend-tests/jhm-acceptance.test.mjs`. With the communication SQL present, add `--communications` to exercise the same ministry contact against the history and recording functions. Use `--full-main` for the additional 84-migration compatibility run. All modes use disposable PGlite. No local test proves a hosted sign-in, publishes content, sends a message or authorizes a gift.
