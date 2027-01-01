# Contact history for tag workflows

This GP acceptance connector observes the existing tag automation after it creates a follow-up task. Installation leaves every tag, assignment, role and delivery setting unchanged. It creates no rules. There is no backfill.

A database operator can opt a specific tag revision into a single reviewed simulation using `private.contact_tag_simulations`. The review binds an organization, tag ID, revision, workflow key, channel, body, optional subject and review reference. The rule defaults to disabled. A change to the tag revision stops matching until reviewed again. Disabling the simulation rule does not pause the underlying workflow.

When staff assign an eligible tag, the existing engine creates the task and its own held leader notice. The connector reads the processed event, verifies the task, the current assignment and the staff executor, and passes the run ID to the shared simulation adapter from #292. History names the executing staff member, who can differ from the department leader. The run ID prevents duplicate history on replay. Public intake without an authenticated staff executor does not qualify.

The contact core must be available before using a rule. It checks the current staff permissions, destination, affirmative consent, video eligibility and content. Rejected simulations leave the native task intact and create no history entry. A successful simulation says `simulated` and `delivered: false`. The connector creates no provider requests or delivery jobs.

## Local checks

Run `node tools/backend-tests/contact-tag-workflow.test.mjs /path/to/contact-communication-forward-candidate.sql` with a local reviewed copy of #292 at `aad599e`. Add `--without-tenant-and-partner` to omit the four Dec 3 tenant and partner migrations absent from the acceptance baseline. The tests use PGlite with no remote connections.

## GP acceptance only

Independently confirm the target. Use the transaction-local settings `gp.communication_environment='gp-acceptance'` and `gp.communication_target='rypmibgtfdynbxcrdtvc'` for both steps. Do not supply a staff or member ID.

1. Review `supabase/release/contact-tag-workflow-simulation.sql` in one transaction. It can be installed independently and remains inactive without a reviewed rule.
2. With #292 and the connector installed, run `tools/backend-tests/fixtures/contact-tag-workflow-acceptance.sql` inside a separate rollback-only transaction. Keep the final aggregate result and roll back. The fixture also discards its synthetic actors, ministry, tags, permissions, contacts, tasks, notices and history in an internal rollback.

The expected result is twelve native tasks, twelve native notices held, three simulations and zero deliveries. The checks cover guest text, partner email, adult video, disabled and stale rules, no review, revoked access, a child flag, age 19, unknown age, embedded media and hidden video after an age correction. This fixture never enables an existing workflow.
