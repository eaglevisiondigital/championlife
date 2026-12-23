# Volunteer application decisions · rollback report and runbook

**Draft PR [#254](https://github.com/eaglevisiondigital/championlife/pull/254) · TEST passed on 23 December 2026.** Rehearsed from draft `9acb5a5` on disposable databases with synthetic records. No hosted database was queried or changed during this rehearsal. The production capture below predates this work and does not establish the current installation state.

[Recorded TEST output](staff-volunteer-application-decisions-test.txt) · [Read-only check](../../supabase/release/staff-volunteer-application-decisions-check.sql) · [Rollback SQL](../../supabase/release/staff-volunteer-application-decisions-rollback.sql) · [Original forward SQL](../../supabase/release/staff-volunteer-application-decisions.sql)

## What rolls back

Only the separate volunteer decision SQL from [#253](https://github.com/eaglevisiondigital/championlife/pull/253) is in scope. It follows `20261220175613_st_thomas_volunteer_applications.sql`. The release files run manually, outside the site build and automatic migration sequence.

- The rollback replaces `private.outreach_volunteer_workspace(text,jsonb)` in place. The application list loses its `application_decisions` flag, the `decision` action is rejected, and individual review remains available. The public wrapper, both function identities, owners and grants remain intact.
- It restores the validated status check on **all** `public.outreach_volunteer_applications` rows. The five allowed values are `pending`, `under_review`, `waitlisted`, `not_selected` and `cancelled`. A single outstanding `application_approved` anywhere blocks the rollback.

## What stays in place

The script preserves application rows, revisions, private notes and audit history, including previous approvals in history and current declines (`not_selected`). It makes no Team, Person, household, guardian, driver, seat, trip, registration, intake, delivery, policy or permission changes. It cannot undo a review, recall a message or restore an itinerary hidden by a surviving decision.

Keep the compatible staff and participant pages in place. This does not roll back the rest of #253, earlier migrations, or any site deployment. The forward file and application code are unchanged in #254.

## Future rollback procedure

Use only for a separately authorized change. Confirm the intended project and connection independently. The historical Champion Life project reference is `exdocjbmylgxssanymjk`. Matching definitions alone cannot identify a project.

1. **Pause writes.** Coordinate a pause on application submissions, reviews, list decisions and competing schema changes. Drain in-flight requests. Keep the compatible frontend available. An intake switch alone does not stop staff reviews.
2. **Check the current state.** Run the [read-only check](../../supabase/release/staff-volunteer-application-decisions-check.sql) with visibility across all campaigns. Save its single row with the change record. Compare both function definitions, owners, grants, constraint and validation against the [reference values](#production-capture) and the installation record. Record both function OIDs for comparison on this same database.
3. **Resolve any approvals separately.** Use the decision table below. Never change rows just to pass the check. Record affected statuses, revisions and travel visibility after review so that you can verify them after rollback. Keep notes and personal data in the authorized workspace.
4. **Run only the [rollback file](../../supabase/release/staff-volunteer-application-decisions-rollback.sql)** once the installed state matches and the count is zero. Use a fresh session that stops on error. The file owns its transaction. It takes a workspace advisory lock and an exclusive application table lock, checks the installed definitions and access, rechecks approvals, restores both objects and verifies their definitions before commit. Lock waits time out after five seconds. The validation scan can take longer and block reads too.
5. **Verify before resuming.** Repeat the same read-only check. Require the original pair, a validated check, zero approvals and unchanged function OIDs, wrapper, owners and grants. Refresh the authorized Minden and St Thomas lists. Confirm the flag and row-level Approve/Decline controls are gone and Review Application shows the five original choices. Compare affected records, notes, history and linked travel with their state immediately before the SQL. Use read-only checks on live data. Resume writes only after verification.

| Observed state | Action |
| --- | --- |
| Original definitions with zero approvals and expected access | Already at baseline. Leave it alone. A second rollback is deliberately refused. |
| Installed definitions with expected access and zero approvals | Eligible for step 4 while writes remain paused. |
| Installed definitions with outstanding approvals | Stop. A separately authorized reviewer must decide each case using its history and current revision in **Review Application**. Preserve the private note, save the review and check the audit and dependent travel views. If a decision must remain approved or cannot be found or resolved, defer rollback. Pause all writes again and repeat step 2. |
| Missing or mixed objects, drift, unvalidated constraint, unknown count, access error or unexpected result | Stop and investigate. Never bypass the guards, bulk reset statuses or run the forward file to force a match. |

For steps 2 and 5, run this command from the repository root with `REVIEWED_SERVICE` set to the independently verified PostgreSQL connection service.

```sh
psql -X -v ON_ERROR_STOP=1 -d "service=${REVIEWED_SERVICE:?}" -f supabase/release/staff-volunteer-application-decisions-check.sql
```

For step 4 only, after the checks above pass, use the same service.

```sh
psql -X -v ON_ERROR_STOP=1 -d "service=${REVIEWED_SERVICE:?}" -f supabase/release/staff-volunteer-application-decisions-rollback.sql
```

On an error, issue `ROLLBACK` if the transaction remains open or disconnect. Keep writes paused. Recheck in a fresh session after a timeout, disconnect or uncertain commit. If the original pair is already present, verify step 5. If the installed pair remains, resolve the cause before restarting the procedure. Investigate any other result before further changes. Previously authorized reviews persist independently of the SQL transaction.

## TEST results

The [transcript](staff-volunteer-application-decisions-test.txt) identifies the tested files and records actual catalog comparisons, refusal cases and linked travel results. Native PostgreSQL 17.6 used a new private Unix socket with TCP disabled. PGlite ran in memory. Neither target used hosted accounts or delivery services. The tests cover the relevant schema and synthetic behavior. They do not measure live lock or scan durations, verify a hosted installation, or authorize deployment.

Both targets passed an immediate rollback and a second rollback after audited decisions. They rejected a repeat attempt, changed functions, changed owner or grants, a missing, changed or unvalidated constraint, and an outstanding approval. A simulated failure between the two DDL changes left the installed definitions intact. A restricted reader received an unknown approval count. On native PostgreSQL, rollback timed out with SQLSTATE `55P03` while a reviewer held a lock. After restoration, direct approval writes and both approval RPC paths failed, ordinary individual review succeeded and unauthorized access remained denied.

### Linked Minden travel

Each engine passed 25 guardian and travel checks, including 33 participant page renders using the scoped RPC and the participant JavaScript in JSDOM. Three independently approved Team members shared one confirmed vehicle and leg. Reapproving each declined application before rollback restored the original itinerary for all three.

| Declined application | Itinerary hidden for | Still visible for |
| --- | --- | --- |
| Minor passenger | Minor | Guardian and driver |
| Guardian | Guardian and minor | Driver |
| Only qualified driver | All three | Nobody in the vehicle |

The reviewer then saved individual `under_review` decisions for the driver and minor. The remaining guardian approval blocked rollback. After the reviewer chose `not_selected` for the guardian, the rollback succeeded. **The itinerary stayed hidden for the guardian and minor. The driver retained access.** Application and audit rows matched their pre-rollback snapshots. Team records, seat confirmations and Team history stayed unchanged throughout.

For hidden trips the participant API retained leg and vehicle labels and confirmed seat state. It returned a false itinerary confirmation flag and null departure time, meeting point and destination. The page hid the itinerary including those labels. Application approval alone cannot assign a Team member or confirm a trip.

### Repeat on TEST

From the repository root with Node 22 and PostgreSQL 17 binaries available, set `TEST_POSTGRES_BIN` to the directory containing `initdb`, `pg_ctl` and `postgres`. Run as an ordinary user. Each database fixture creates and closes its own target.

```sh
cd tools/backend-tests
npm ci --ignore-scripts
npm run test:volunteer
npm run test:volunteer-native
npm run test:team-travel
npm run test:team-travel:native
```

## Production capture

The original draft recorded PostgreSQL 17.6 catalog metadata at `2026-12-21T20:06:15Z` on `exdocjbmylgxssanymjk`. That capture read no application rows. The [current check](../../supabase/release/staff-volunteer-application-decisions-check.sql) also checks the public wrapper and counts approvals across the table without returning applicant data. The wrapper reference comes from the [campaign picker release](../../supabase/release/gp-volunteer-minden-campaign-picker.sql) and the TEST baseline. The installed values were reproduced from the unchanged forward candidate in isolation.

| Catalog value | Original / restored | Installed |
| --- | --- | --- |
| Private function MD5 | `d08e144392f774e64b6d6956646b7a3b` | `a63ed6e349e5987e399126d075294d24` |
| Status constraint MD5 | `81327bd34a76fa3cd85363a46a816969` | `0594618112a8565ef9ab8f270eb29593` |
| Public wrapper MD5 | `87cbeab6ac1b92d50138c090e5d6336f` | Unchanged |
| Both function owners | `postgres` | Unchanged |
| Both function ACLs | `{postgres=X/postgres,authenticated=X/postgres}` | Unchanged |
| Constraint validated | `true` | `true` |

These values compare exact catalog text, including the final newline in the function definition. Stop on any mismatch, including differences in server formatting. For a separately authorized forward installation, verify the entire original state first. The forward file checks only three function fragments. Verify the installed values and the authorized list flag afterward.

### Captured constraint

`public.outreach_volunteer_applications.outreach_volunteer_applications_status_check`

```sql
CHECK ((status = ANY (ARRAY['pending'::text, 'under_review'::text, 'waitlisted'::text, 'not_selected'::text, 'cancelled'::text])))
```

### Captured function

Verbatim output of `pg_get_functiondef` for `private.outreach_volunteer_workspace(text,jsonb)`.

```sql
CREATE OR REPLACE FUNCTION private.outreach_volunteer_workspace(p_action text, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 c public.outreach_campaigns;
 a public.outreach_volunteer_applications;
 settings public.outreach_volunteer_settings;
 result jsonb;
 has_public_intake boolean;
begin
 if p_action is null or p_action not in ('campaigns','list','detail','settings','review','mail_authorize')
  or jsonb_typeof(p_data) is distinct from 'object' then
  raise exception 'Invalid volunteer workspace request' using errcode='22023';
 end if;

 if p_action='campaigns' then
  if p_data<>'{}'::jsonb then
   raise exception 'Unexpected campaign list parameters' using errcode='22023';
  end if;
  return coalesce((
   select jsonb_agg(jsonb_build_object('id',x.id,'name',x.name) order by x.name,x.id)
   from public.outreach_campaigns x
   join public.outreach_volunteer_settings v on v.campaign_id=x.id
   join public.organizations o on o.id=x.organization_id
   where o.slug='sowgo' and (x.code='minden_la_2026' or (x.code='st_thomas_2027' and x.public_slug='st-thomas-2027'))
     and private.outreach_volunteer_can(x.id)
  ),'[]'::jsonb);
 end if;

 if p_data ? 'campaign_id' then
  select x.* into c from public.outreach_campaigns x
  join public.outreach_volunteer_settings v on v.campaign_id=x.id
  join public.organizations o on o.id=x.organization_id
  where o.slug='sowgo' and (x.code='minden_la_2026' or (x.code='st_thomas_2027' and x.public_slug='st-thomas-2027'))
   and x.id=(p_data->>'campaign_id')::uuid;
 else
  -- Retain the existing signed-in Minden links and clients.
  select x.* into c from public.outreach_campaigns x
  join public.organizations o on o.id=x.organization_id
  where o.slug='sowgo' and x.code='minden_la_2026';
 end if;

 if c.id is null or private.outreach_volunteer_can(c.id) is not true then
  raise exception 'Volunteer review access unavailable' using errcode='42501';
 end if;
 has_public_intake := c.code='minden_la_2026' and exists(
  select 1 from public.organizations o where o.id=c.organization_id and o.slug='sowgo'
 );

 if p_action='list' then
  return jsonb_build_object(
   'campaign_id',c.id,'campaign_code',c.code,'name',c.name,'intake_control_available',has_public_intake,
   'settings',(select to_jsonb(v) from public.outreach_volunteer_settings v where v.campaign_id=c.id),
   'received',(select count(*) from public.outreach_volunteer_applications x where x.campaign_id=c.id),
   'applications',(
    select coalesce(jsonb_agg(v order by v.submitted_at desc,v.id),'[]') from (
     select x.id,x.reference,x.first_name,x.last_name,x.status,x.submitted_at,x.revision,
       coalesce(m.state,'not_requested') confirmation_state,m.provider_status,
       x.request_snapshot->>'signup_type' signup_type,
       x.request_snapshot->'deposit_acknowledged' deposit_acknowledged
     from public.outreach_volunteer_applications x
     left join private.outreach_volunteer_mail m on m.application_id=x.id
     where x.campaign_id=c.id and (m.application_id is not null or c.code='st_thomas_2027')
     order by x.submitted_at desc,x.id
     limit 100 offset greatest(0,least(coalesce((p_data->>'offset')::int,0),100000))
    ) v
   )
  );
 end if;

 if p_action in ('settings','mail_authorize') and not has_public_intake then
  raise exception 'This campaign has no public volunteer intake route' using errcode='42501';
 end if;
 if p_action='settings' then
  select * into strict settings from public.outreach_volunteer_settings where campaign_id=c.id for update;
  if private.outreach_volunteer_can(c.id) is not true then
   raise exception 'Access revoked' using errcode='42501';
  end if;
  if settings.revision is distinct from (p_data->>'revision')::int
   or jsonb_typeof(p_data->'enabled') is distinct from 'boolean' then
   raise exception 'Refresh settings';
  end if;
  update public.outreach_volunteer_settings set enabled=(p_data->>'enabled')::boolean,revision=revision+1
  where campaign_id=c.id;
  perform private.outreach_audit(c.id,c.organization_id,'volunteer.intake.settings',c.id,
   jsonb_build_object('enabled',p_data->'enabled'));
  return jsonb_build_object('saved',true);
 end if;

 select * into a from public.outreach_volunteer_applications
 where id=(p_data->>'id')::uuid and campaign_id=c.id for update;
 if a.id is null then
  raise exception 'Volunteer review access unavailable' using errcode='42501';
 end if;
 -- Recheck current access after acquiring the application lock.
 if private.outreach_volunteer_can(c.id) is not true then
  raise exception 'Access revoked' using errcode='42501';
 end if;

 if p_action='review' then
  if a.revision is distinct from (p_data->>'revision')::int or p_data->>'status' is null
   or p_data->>'status' not in ('pending','under_review','waitlisted','not_selected','cancelled')
   or length(coalesce(p_data->>'note',''))>2000 then
   raise exception 'Invalid or stale review';
  end if;
  update public.outreach_volunteer_applications
  set status=p_data->>'status',review_note=coalesce(p_data->>'note',''),revision=revision+1
  where id=a.id;
  perform private.outreach_audit(c.id,c.organization_id,'volunteer.application.review',a.id,
   jsonb_build_object('before',a.status,'after',p_data->>'status','note',p_data->>'note'));
 elsif p_action='mail_authorize' then
  return jsonb_build_object('id',a.id,'provider_id',(
   select provider_id from private.outreach_volunteer_mail where application_id=a.id
  ));
 end if;

 select to_jsonb(v) into result from public.outreach_volunteer_applications v where v.id=a.id;
 return (result-'request_snapshot'-'request_key')||jsonb_build_object(
  'campaign_code',c.code,
  'signup_type',a.request_snapshot->>'signup_type',
  'deposit_acknowledged',a.request_snapshot->'deposit_acknowledged',
  'confirmation',coalesce((
   select jsonb_build_object('state',m.state,'attempts',m.attempts,'provider_id',m.provider_id,
    'provider_status',m.provider_status,'last_error',m.last_error,'accepted_at',m.accepted_at)
   from private.outreach_volunteer_mail m where m.application_id=a.id
  ), jsonb_build_object('state','not_requested','attempts',0)),
  'history',(
   select coalesce(jsonb_agg(v order by v.created_at),'[]') from (
    select kind,actor_user_id,metadata,created_at from public.outreach_campaign_audit
    where campaign_id=c.id and subject_id=a.id
   ) v
  )
 );
end
$function$
```
