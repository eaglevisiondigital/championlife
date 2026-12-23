# All Things Outreach and SowGo acceptance

December 23, 2026. [Draft preview](https://deploy-preview-267--championlifechurch.netlify.app/staff-outreach-registration.html) · [Signed-in campaign picker](acceptance/sowgo-267/00-signed-in.png)

## Staff walkthrough

Chrome used password sign-in on the hosted draft. Supabase authenticated the staff user. The test reloaded after each write and checked the saved result. The [final browser run](https://github.com/eaglevisiondigital/championlife/actions/runs/51430375001) used commit `3177eb1` and campaign `TEST Outreach 51430375001_1`.

| Step | Verdict | What the staff user saved |
| --- | --- | --- |
| 1. [Start a church](acceptance/sowgo-267/01-church.png) | PASS | Created TEST River Church and linked it to the campaign. Saved 101 Cedar Lane, Test City and Sunday, December 27 at 10 AM Central. |
| 2. [Volunteer signup](acceptance/sowgo-267/02-volunteer.png) | PASS | Signed up Jordan Test as a volunteer. The team signup reference was AAFA33C8. |
| 3. [Discipleship](acceptance/sowgo-267/03-discipleship.png) | PASS | Recorded Avery Test's decision and consent, enrolled Avery in Getting a Grip on the Basics and recorded lessons 1 and 2 of 13. |
| 4. [Follow-up](acceptance/sowgo-267/04-follow-up.png) | PASS | Closed the follow-up with an outcome. Repeating the registration left the completed task and both lessons intact. |

These are staff-entered decision registrations. Household check-in totals count event households separately. Staff recorded course progress. The walkthrough did not test a learner playing lessons or the public volunteer intake form.

## Delivery check

The [delivery run](https://github.com/eaglevisiondigital/championlife/actions/runs/51428674646) used `5aeca7f` and campaign `TEST Outreach 51428674646_1`. The [provider receipt on the staff page](acceptance/sowgo-267/06-invitation.png) is from this first run. Outbound mail was off during the later visual retest, so its screenshots show a pending invitation. That row was held after the test.

| Check | Verdict | Evidence |
| --- | --- | --- |
| Registration trigger | PASS | Saving a consented decision in a completed test campaign queued an invitation automatically. The test worker claimed that row. |
| Email deduplication | PASS | Two registrations with different letter case produced one email key, one enrollment, one task and one invitation. A second claim returned no row. The database regression also checks surrounding spaces. |
| Host service | PASS | The delivered message used the church, address and next service time saved by staff. |
| Prayer | PASS | The invitation names 6 AM Central, Tuesday through Friday, and links to [Watch](https://championlifefwb.com/watch). |
| Branded HTML | PASS | The message used the existing SowGo email layout and logo. Gmail reported only `text/html`. Its decoded HTML matched the generated invitation after trimming the terminal line ending. |
| Inbox delivery | PASS after retry | The designated test inbox received one copy at 20:19:39 UTC. The subject was **[TEST] Join us for the next service at TEST River Church**. |

The connector rejected a direct HTML request before sending because it required text. The test worker held the row. After checking the inbox, the operator retried the same row and delivery key with the matching HTML-only Resend template. No plain text fallback was used. The hosted run proves delivery after that intervention. The automated regression checks the template path without another live send. No permanent sender or schedule was enabled.

## Scope and repeatability

Only the draft preview for PR 267 loads this panel. The SQL in `supabase/release/sowgo-staff-acceptance.sql` targets the unified Outreach acceptance schema. It needs the campaign source bridge, team signup tables, course tables and campaign follow-ups in that project. Keep it out of production migrations. Each run binds one test coordinator, one synthetic adult volunteer and one synthetic student. Only an assigned, verified coordinator may use these actions. The staff forms accept the two assigned test identities. The inbox stays in private configuration.

The original preview could not reach the isolated schema. The operator temporarily allowed schema usage for authenticated users on that test project. Campaign permissions still applied. The operator restored the original schema permission, disabled the temporary account setup endpoint and closed the test assignments. The sign-in check follows the staff portal redirect. A later retest caught a heading that inherited the navy background color. The final browser check requires a white title on navy.

Run the local regressions from the repository root with the backend test dependencies installed.

```sh
node --test tools/backend-tests/sowgo-invitations.test.mjs tools/backend-tests/sowgo-staff.test.mjs
```

The database test uses PGlite with the registration migrations and a local subset of the unified Outreach schema. The separate hosted browser script needs a fresh active isolated assignment, a matching numbered test campaign, and the staff password in the environment. It has no delivery credentials. Use `SOWGO_TEST_RUN`, `SOWGO_TEST_ATTEMPT` and `SOWGO_TEST_PASSWORD` with `node tools/backend-tests/sowgo-acceptance.browser.mjs`. The test worker checks the approved inbox and the exact HTML before it submits a template. The public campaign composer and all production data remain unchanged.
