-- Operator activation companion, NOT included by the schema candidate.
-- First deploy the worker with verify_jwt=false (it validates a dedicated secret),
-- provision the project-URL Vault entry and verify the approved route.
-- This file generates a dedicated random token inside Vault and stores only its
-- digest in the private runtime; the worker needs no new environment secrets.
-- Never place actual secrets or recipient addresses in this source file.
begin;
-- The verified target did not previously have pg_net. If an operator reruns this
-- after a separate installation, do not silently change shared queue privileges.
do $$begin
 if exists(select 1 from pg_extension where extname='pg_net') then
 if exists(
  select 1 from unnest(array['anon','authenticated','service_role']) role_name
  cross join unnest(array['net.http_request_queue','net._http_response']) table_name
  where has_table_privilege(role_name,table_name,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 ) then raise exception 'Existing pg_net queue privileges require scoped review before alteration';end if;
 end if;
end $$;
create extension if not exists pg_net with schema extensions;
-- Dedicated invocation headers must not be readable by application roles.
revoke all on net.http_request_queue,net._http_response from public,anon,authenticated,service_role;
do $$declare token text; stored_digest text; secrets_count integer; expected_url text;begin
 if not exists(select 1 from pg_extension where extname='pg_cron') or
    not exists(select 1 from pg_extension where extname='pg_net') then
  raise exception 'Existing pg_cron and pg_net are required';
 end if;
 select project_url into expected_url from private.outreach_volunteer_coordinator_runtime where singleton for update;
 if expected_url is null or (select count(*) from vault.decrypted_secrets where name='outreach_volunteer_coordinator_project_url')<>1 or
    (select decrypted_secret from vault.decrypted_secrets where name='outreach_volunteer_coordinator_project_url') is distinct from expected_url then
  raise exception 'Vault target must match the independently verified runtime project URL';
 end if;
 if not exists(select 1 from private.outreach_volunteer_coordinator_routes r where r.enabled and
   private.outreach_volunteer_coordinator_recipient(r.recipient_user_id,r.recipient_email)) then
  raise exception 'Explicit approved verified recipient route required';
 end if;
 select invoke_digest into stored_digest from private.outreach_volunteer_coordinator_runtime where singleton for update;
 select count(*) into secrets_count from vault.decrypted_secrets where name='outreach_volunteer_coordinator_invoke_secret';
 if stored_digest is null and secrets_count=0 then
  -- Two independent cryptographically random UUIDv4 values provide 244 random
  -- bits without depending on the installation schema of pgcrypto functions.
  token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  perform vault.create_secret(token,'outreach_volunteer_coordinator_invoke_secret','Scoped volunteer coordinator worker invocation only');
  update private.outreach_volunteer_coordinator_runtime set invoke_digest=encode(sha256(convert_to(token,'UTF8')),'hex') where singleton;
 elsif secrets_count=1 and stored_digest is not null then
  select decrypted_secret into token from vault.decrypted_secrets where name='outreach_volunteer_coordinator_invoke_secret';
  if token!~'^[a-f0-9]{64}$' or stored_digest<>encode(sha256(convert_to(token,'UTF8')),'hex') then raise exception 'Existing invocation token/digest mismatch';end if;
 else raise exception 'Existing invocation configuration requires reconciliation';
 end if;
end $$;
select cron.schedule('outreach-volunteer-coordinator-v1','* * * * *',$job$
 select net.http_post(
  url:=(select decrypted_secret from vault.decrypted_secrets where name='outreach_volunteer_coordinator_project_url')||'/functions/v1/outreach-volunteer-coordinator-worker',
  headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='outreach_volunteer_coordinator_invoke_secret')),
  body:='{}'::jsonb,timeout_milliseconds:=55000
 );
$job$);
update private.outreach_volunteer_coordinator_runtime set enabled=true where singleton;
commit;
