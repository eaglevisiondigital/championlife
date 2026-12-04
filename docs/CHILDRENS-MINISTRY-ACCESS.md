# Children’s Ministry access setup

Use the existing Champion Life login. Children’s Ministry access requires the same organization and user on the canonical Person, active portal link and active directory assignment. An active portal tag rule admits the team. The publisher tag adds permission to upload a series and view preparation receipts.

## December 4 Kids-only ruling

The release script defines four tag grants across three reviewed accounts. The Publisher tag also admits its holder to the Kids area. The Team tag grants full team access. Publishing is a separately assigned permission.

| Reviewed account profile | Ruling |
| --- | --- |
| `katie-fowler` | Katie Fowler receives the Children’s Curriculum Publisher tag. |
| `danielle-shaffer` | Danielle Shaffer receives the Children’s Ministry Team tag. |
| `jackson-shared` | Joshua Jackson receives the Team tag and Shara Jackson receives the Publisher tag on their one shared login. |

Loading the release script sets up the session-local `pg_temp.childrens_ministry_reviewed_accounts` table with no bindings. The reviewed operator supplies `profile`, `user_id`, `email`, and `person_id` from the private record. Use the verified Auth UUID, normalized login email and canonical Person UUID for each profile, with one binding for `jackson-shared`. The helper reads the target only from this table. `pg_temp.grant_ruled_childrens_ministry_access` takes the operator UUID, profile and approval reference, in that order.

The helper requires the existing active Champion Life account chain. It uses the existing Kids tag and portal rules, creates those definitions when needed and records the scoped assignment in the audit log. The automated check applies the profiles to synthetic accounts in an isolated database.

The broader roles below cover separate approved access workflows.

## Review the account

In Supabase Auth, record the exact UUID and verified email for each requested account. Use one approved account identity and one set of grants for a shared login. Use `member_publisher` to assign the combined kids publishing, church membership, Dream Team and outreach partner access in that case. Review an existing matching Person by exact ID. If an existing Person, directory assignment or portal link has a different Auth identity or the chain is incomplete, reconcile it through the verified People workflow before running the grant.

Account creation uses the supported [Supabase Admin createUser API](https://supabase.com/docs/reference/javascript/auth-admin-createuser), which can create an account without sending confirmation mail. Verification and any invitation, password setup or sign-in handoff belong to the authorized account owner and administrator. Apply the grant only after Auth shows the exact account is verified.

## Apply and verify the grant

Run first on an isolated database with the Children’s Ministry schema and current People and portal migrations. The temporary SQL helpers are loaded into a trusted direct `postgres` session and disappear when it closes. The verified operator UUID must have current organization-wide People, Staff, Portal and Tag authority in each organization the grant touches. Keep account identifiers and approval references in a private operational record.

The role determines the changes.

| Role | Access |
| --- | --- |
| `full_publisher` | Children’s team and publishing, with the exact Champion Life staff capability list approved for the account |
| `member_publisher` | Children’s team and publishing, Champion Life church member, Dream Team member, Dream Track Badge classification and SowGo outreach partner |
| `member_teacher` | Children’s team, Champion Life church member, Dream Team member, Dream Track Badge classification and SowGo outreach partner |

Supply an explicit staff capability array from the standing approval for `full_publisher`. The array comes from the reviewed Champion Life role. It includes the required organization-wide People, Staff, Portal and Tag capabilities. The helper preserves current grants and refuses to change revoked, scoped or expiring grants. Payment and merchant configuration permissions are excluded. Pass an empty array for the member roles.

Here is a `psql` transaction using variables supplied from the reviewed private record. For an account without a Person in a relevant organization, leave that Person variable empty. Record the resulting IDs and pass those IDs on any retry.

```sql
\set ON_ERROR_STOP on
\i supabase/release/childrens-ministry-grant.sql

begin;
select pg_temp.grant_childrens_ministry_access(
  :'operator_id'::uuid,
  :'verified_auth_id'::uuid,
  :'verified_email',
  :'first_name',
  :'last_name',
  nullif(:'champion_life_person_id', '')::uuid,
  nullif(:'sowgo_person_id', '')::uuid,
  :'approved_role',
  :'approved_staff_permissions'::text[],
  :'approval_reference'
);
commit;
```

The function checks the complete Person, account link and directory chain after each write. It verifies effective ministry access, publishing permission, member and outreach portal grants, and the requested current staff capabilities before returning. Record the returned IDs and role in the private finish record. The same verified account must have the expected area in `public.childrens_ministry_context()` when it signs in through the existing platform. Repeat the access check with an untagged account and with a teacher to verify that the area and publishing controls are gated.

`dream_track_badge_tag` records the authorized People classification. `dream_track_course_badge` reports whether the account already holds the Dream Track course completion badge where that course module is installed. The course module awards its badge through its coursework and final-meeting process. See [Dream Track completion](DREAM-TRACK-V1.md).

The local check runs against synthetic accounts and the migration schema.

```sh
node tools/backend-tests/childrens-ministry-grant.test.mjs
```
