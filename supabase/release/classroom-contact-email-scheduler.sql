-- Run on the reviewed target after deploying classroom-contact-email-worker with
-- platform JWT verification disabled. The function verifies its dedicated bearer.
-- Configure the worker's CLASSROOM_CONTACT_* environment variables. Vault must
-- supply classroom_contact_project_url and classroom_contact_email_invoke_secret.
-- The latter must match CLASSROOM_CONTACT_EMAIL_INVOKE_SECRET.
begin;

do $$
begin
  if to_regprocedure('public.classroom_claim_contact_email()') is null
    or not exists (select 1 from pg_extension where extname = 'pg_cron')
    or not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise exception 'Kids contact delivery requires its migration, pg_cron and pg_net';
  end if;
  if current_user is distinct from (
    select pg_get_userbyid(proowner) from pg_proc
    where oid = to_regprocedure('public.classroom_claim_contact_email()')
  ) then
    raise exception 'Run as the owner of the Kids contact migration';
  end if;
  if exists (
    select 1 from unnest(array['anon', 'authenticated', 'service_role']) as role_name
    cross join unnest(array['net.http_request_queue', 'net._http_response']) as table_name
    where has_table_privilege(role_name, table_name, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  ) then
    raise exception 'Kids contact email requires restricted pg_net queues';
  end if;
  if (select count(*) from vault.decrypted_secrets
      where name = 'classroom_contact_project_url' and decrypted_secret ~ '^https://[a-z0-9]{20}\.supabase\.co$') <> 1
    or (select count(*) from vault.decrypted_secrets
        where name = 'classroom_contact_email_invoke_secret' and decrypted_secret ~ '^[a-f0-9]{64}$') <> 1 then
    raise exception 'Kids contact email Vault configuration is missing or invalid';
  end if;
end;
$$;

select cron.schedule('classroom-contact-email', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'classroom_contact_project_url')
      || '/functions/v1/classroom-contact-email-worker',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'classroom_contact_email_invoke_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  )
  where exists (
    select 1 from private.classroom_contact_delivery
    where channel = 'email' and status = 'queued' and ready_at <= statement_timestamp()
  );
$job$);

commit;
