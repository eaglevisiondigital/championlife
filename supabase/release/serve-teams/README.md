# Serve Teams after Family Hub #258

This is an offline release candidate. Merging the files does not apply SQL. Each stage has its own transaction and needs its own release decision. Both use the reviewed scheduling definitions from [#219](https://github.com/eaglevisiondigital/championlife/pull/219) and [#236](https://github.com/eaglevisiondigital/championlife/pull/236). The builder checks each source file's SHA-256. It excludes both historical replacements for Family Hub. Never replay those migrations over [#258](https://github.com/eaglevisiondigital/championlife/pull/258).

## Two decisions

1. **Calendar** installs seven private scheduling tables and `private.serve_upcoming(uuid,uuid)`. The Family Hub function already checks for that signature. It will include `upcoming_serving` for visible household members, including upcoming individual Team Serving entries. It creates no browser endpoint, assignments or user grants. A household with no scheduled shifts will still see an empty month.
2. **Planner** is optional and requires the calendar stage first. It adds six private tables and 19 functions, including six authenticated endpoints for the existing Serve Teams and My Serving pages. It opens the planner to existing eligible users across every organization in the project. Review this access before choosing the second stage. No stored grants or account links are edited.

The planner uses the reviewed checks. An active, consistent staff identity with organization-wide `staff.manage` can administer the planner and see that organization's people. Leaders schedule their own teams. Verified linked members can read and respond to their own assignments. Scoped `people.read` can read a person's schedule within its existing scope. Legacy Team Serving grants are separate. Neither stage imports those grants or creates sample data.

The member endpoints need the private notices table and its read functions. This release omits the assignment trigger, email queue, reminder jobs and delivery RPC. No new in-app or email notices are generated. Do not use the historical delivery migration over these tables. Future delivery work must account for the existing notice objects.

## Build and verify offline

From the repository root, use Node 22 or later. The build prints SQL to standard output and has no connection to Supabase.

```sh
node supabase/release/serve-teams/build.mjs calendar > calendar.sql
node supabase/release/serve-teams/build.mjs planner > planner.sql
sha256sum calendar.sql planner.sql
node --test tools/backend-tests/serve-teams-release.test.mjs
```

| File | SHA-256 |
| --- | --- |
| calendar.sql | `04e01c1356d52bb1f295432a7d14e697a3a8918d09326a29ccf2e2aed7c0063e` |
| planner.sql | `aacf9bb9c5be3569bed5e2d35a43ca7ac878559dbc68ef6ec2e0e7e4a7be76b7` |

## Check the target and read back

Confirm the approved project ref and name with Supabase before any change. Run [readback.sql](readback.sql) in a read-only transaction before and after each approved stage. Compare the two Family Hub body hashes with [baseline.sql](baseline.sql). Stop on any unexpected value, owner mismatch or partial installation. Use the existing Family Hub owner. The builder emits a complete transaction per stage. Keep the stages separate. A failed guard aborts that transaction. Roll it back before investigating. After a commit, use a separately reviewed recovery plan to preserve any schedules already entered.

| State | Private tables with RLS | Serve functions | Public endpoints for signed-in users |
| --- | ---: | ---: | ---: |
| Before calendar | 0 | 0 | 0 |
| Calendar only | 7 | 1 | 0 |
| Calendar and planner | 13 | 20 | 6 |

Expect zero unexpected access grants, zero assignment triggers and no delivery outbox. The helper body hash changes from absent to `9044018ddd104535b06da6e268e7dcc858e0e4f6bf2afc037f915b7444940f84`. Both Family Hub body hashes must stay unchanged.

## Signed-in acceptance on championlifefwb.com

Use an existing verified member with an eligible household, and a staff member with the appropriate schedule access. Use ordinary scheduled work for proof. Do not create a test account or insert a production shift.

1. From [Home](https://championlifefwb.com/account/champion-life/home?view=family-hub) open Family Hub. Verify the expected people and the [Family calendar](https://championlifefwb.com/family-hub.html#calendar) against a known registration. Confirm the [Dream Team month](https://championlifefwb.com/family-hub.html#dream-team) excludes that registration.
2. After the calendar stage, the household page should show “Upcoming household serving” for a manager or “Your upcoming serving” for a non-manager. An empty result checks only the empty state.
3. After the planner stage, open the [monthly planner](https://championlifefwb.com/serve-teams.html?organization=champion-life&view=month) and verify the Month and Week controls. Staff Home can still open the older Team Serving workspace. A page title alone cannot distinguish the two.
4. Match one future pending or confirmed assignment with a named service, team, role and time across the planner, the assigned member's [My Serving](https://championlifefwb.com/my-serving.html?organization=champion-life) and the eligible manager's Dream Team month. A legacy entry has no named service. Return to Family Hub from My Serving and check the member's own visibility. Record the date, role and redacted screenshots. Keep missing evidence open.
