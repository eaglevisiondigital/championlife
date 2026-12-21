# Volunteer application decisions

This release adds the Approved application status and list decisions for authorized SowGo reviewers. The frontend in [PR #253](https://github.com/eaglevisiondigital/championlife/pull/253) can run against either version. The SQL is separate from the site build. Neither file belongs in an automatic migration sequence.

- [Forward SQL](../../supabase/release/staff-volunteer-application-decisions.sql)
- [Rollback SQL](../../supabase/release/staff-volunteer-application-decisions-rollback.sql)

## Scope and order

The target is Champion Life production, Supabase project `exdocjbmylgxssanymjk`, after migration `20261220175613_st_thomas_volunteer_applications.sql`. The SQL changes the check on `public.outreach_volunteer_applications.status` and replaces the private workspace function in place. It adds no grants, policies, scheduled work or delivery calls.

1. Keep the compatible staff and participant pages available. Older clients do not recognize `application_approved`.
2. Before an authorized installation, rerun the [catalog query](#production-capture) in the intended project. Save the result with the change record. Compare the entire function, constraint, validation state, owner and grants against the capture below. Stop on any difference. The forward file checks only three fragments of the function.
3. Pause application writes and avoid simultaneous schema changes. Both files run in transactions with a five-second lock timeout. Replacing the constraint requires an exclusive table lock and checks existing rows. The scan can take longer than five seconds. Run only the chosen file in a fresh session that stops on errors.
4. After installation, check the definitions against the installed column below. Confirm an authorized campaign list advertises `application_decisions: true`. Run write tests only in a disposable database.

## Rollback and decision history

The rollback restores the database definitions. It never changes an application, a note, an audit record, a Team decision or a seat to make the old check pass. A decline uses the pre-existing status `not_selected` and survives rollback.

1. Pause decisions and individual reviews. Check for unresolved approvals with the read-only count below. Keep the compatible frontend active.
2. If any remain, stop. Use application history, current revisions and the reviewer’s decision to reconcile each affected record individually through the existing review screen under separate authorization. Preserve the private note and audit history. Do not bulk reset applications to Pending. Recheck the affected itineraries and the count.
3. With zero approvals, the rollback locks the table, checks that both installed definitions match this release, repeats the approval check under lock, restores the original function and five-value constraint, then verifies the captured definitions before committing. A missing object, unexpected definition, outstanding approval or lock failure aborts the transaction. End a failed transaction with `ROLLBACK` or disconnect before investigating.
4. Compare the fresh catalog output to the original capture. Confirm the list flag and row actions are gone, the previous individual review workflow remains available and existing records still have their notes and history. Resume writes after verification.

```sql
select count(*) as outstanding_approvals
from public.outreach_volunteer_applications
where status = 'application_approved';
```

## Disposable validation

Both tests passed with PGlite and native PostgreSQL 17.6 using synthetic accounts. Each creates and closes a disposable database. To repeat the tests from the repository root with the installed backend test dependencies, run

```sh
node tools/backend-tests/st-thomas-volunteer.test.mjs
node tools/backend-tests/outreach-team-travel.guardian.mjs
```

For native PostgreSQL set `TEST_NATIVE_PG=1` and `TEST_POSTGRES_BIN` to the directory containing `initdb` and `pg_ctl`. The harness starts a new local cluster with a private Unix socket and TCP disabled.

The St Thomas test compared the full function and constraint text with the capture, installed the candidate and immediately rolled it back. A second rehearsal exercised decisions, revision conflicts, unexpected function and constraint changes, and a blocked rollback with an outstanding approval. After an audited decision resolved that approval, rollback restored the original definitions, function identities, owners and grants. It preserved the review note and history. The old workspace then rejected the new action and accepted an ordinary review.

### Linked travel results

Three synthetic Minden participants shared one confirmed vehicle and leg. Each had a linked application, verified account and approved Team record. A reviewer used the volunteer workspace to decline and then approve each person separately. After every decision, the test read each participant’s own data and refreshed the participant page.

| Declined application | Confirmed itinerary hidden for | Still visible for | After reapproval |
| --- | --- | --- | --- |
| Minor passenger | Minor | Guardian and driver | All three |
| Guardian | Guardian and minor | Driver | All three |
| Only qualified driver | All three | Nobody in this vehicle | All three |

All 22 guardian and travel checks passed, including 21 participant page renders per database. For affected riders the API returned a false confirmation flag and null departure time, meeting point and destination. The leg and vehicle labels and confirmed seat state remained in the API response. The participant page hid the entire itinerary, including those labels. Reapproval restored the same trip details. The application revisions and review history changed. Team records, seat assignments and Team history stayed intact. Approval alone cannot create a Team assignment or confirm a new trip.

## Production capture

Read-only PostgreSQL 17.6 catalog capture at `2026-12-21T20:06:15Z` on `exdocjbmylgxssanymjk`. No application rows were queried. This records the pre-installation state. The installed column is derived from the candidate in isolation.

| Catalog value | Captured | Installed |
| --- | --- | --- |
| Function definition MD5 | `d08e144392f774e64b6d6956646b7a3b` | `a63ed6e349e5987e399126d075294d24` |
| Constraint definition MD5 | `81327bd34a76fa3cd85363a46a816969` | `0594618112a8565ef9ab8f270eb29593` |
| Function owner | `postgres` | Unchanged |
| Function ACL | `{postgres=X/postgres,authenticated=X/postgres}` | Unchanged |
| Constraint validated | `true` | `true` |

These checksums compare the exact catalog text, including the final newline in the function definition. Review the full definitions if the server version or formatting changes.

### Read-only catalog query

```sql
select to_char(statement_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') as captured_utc,
       current_setting('server_version') as server_version,
       pg_get_functiondef(p.oid) as function_ddl,
       md5(pg_get_functiondef(p.oid)) as function_md5,
       pg_get_userbyid(p.proowner) as function_owner,
       p.proacl::text as function_acl,
       c.conname, pg_get_constraintdef(c.oid) as constraint_ddl,
       md5(pg_get_constraintdef(c.oid)) as constraint_md5, c.convalidated
from pg_catalog.pg_proc p
cross join pg_catalog.pg_constraint c
where p.oid = 'private.outreach_volunteer_workspace(text,jsonb)'::regprocedure
  and c.conrelid = 'public.outreach_volunteer_applications'::regclass
  and c.conname = 'outreach_volunteer_applications_status_check' and c.contype = 'c';
```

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
