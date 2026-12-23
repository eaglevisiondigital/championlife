-- Read-only before and after either release file. Confirm the project separately.
-- Expect exactly one row. A NULL count means RLS prevents a complete check.
select statement_timestamp() as captured_at, current_setting('server_version') as server_version,
       p.oid as workspace_oid, pg_get_functiondef(p.oid) as workspace,
       md5(pg_get_functiondef(p.oid)) as function_md5,
       pg_get_userbyid(p.proowner) as function_owner, p.proacl::text as function_acl,
       w.oid as wrapper_oid, pg_get_functiondef(w.oid) as wrapper,
       md5(pg_get_functiondef(w.oid)) as wrapper_md5,
       pg_get_userbyid(w.proowner) as wrapper_owner, w.proacl::text as wrapper_acl,
       pg_get_constraintdef(c.oid) as status_check, c.convalidated,
       md5(pg_get_constraintdef(c.oid)) as constraint_md5,
       case when not row_security_active(c.conrelid) then
         (select count(*) from public.outreach_volunteer_applications where status='application_approved')
       end as outstanding_approvals
from pg_catalog.pg_proc p
cross join pg_catalog.pg_proc w
cross join pg_catalog.pg_constraint c
where p.oid = 'private.outreach_volunteer_workspace(text,jsonb)'::regprocedure
  and w.oid = 'public.outreach_volunteer_workspace(text,jsonb)'::regprocedure
  and c.conrelid = 'public.outreach_volunteer_applications'::regclass
  and c.conname = 'outreach_volunteer_applications_status_check' and c.contype = 'c';
