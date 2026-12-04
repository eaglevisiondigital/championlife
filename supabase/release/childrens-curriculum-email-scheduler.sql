-- Optional Resend email delivery. In-platform notices use their own job.
-- Deploy childrens-curriculum-email-worker with JWT verification disabled
-- (the worker verifies its dedicated bearer). Set its CHILDRENS_CURRICULUM_*
-- environment variables as declared in its index.ts. Place the full Supabase
-- function URL and the same 64-character secret in Vault under the names below.
begin;

do $$
declare
  installed boolean := exists (select 1 from pg_extension where extname = 'pg_net');
  endpoint text;
  token text;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron')
     or to_regprocedure('public.childrens_curriculum_claim_email()') is null then
    raise exception 'Curriculum notification migrations and pg_cron are required';
  end if;
  if current_user is distinct from (
    select pg_get_userbyid(proowner) from pg_proc
    where oid = to_regprocedure('public.childrens_curriculum_claim_email()')
  ) then
    raise exception 'Run as the owner of the curriculum migration';
  end if;
  select decrypted_secret into strict endpoint from vault.decrypted_secrets
  where name = 'childrens_curriculum_email_worker_url';
  select decrypted_secret into strict token from vault.decrypted_secrets
  where name = 'childrens_curriculum_email_worker_secret';
  if endpoint is null or endpoint !~ '^https://[a-z0-9]{20}\.supabase\.co/functions/v1/childrens-curriculum-email-worker$'
    or token is null or token !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid curriculum email worker URL or dedicated bearer';
  end if;

  if not installed then
    create extension pg_net with schema extensions;
    revoke all on net.http_request_queue, net._http_response from public, anon, authenticated, service_role;
  elsif exists (
    select 1 from unnest(array['anon', 'authenticated', 'service_role']) as role_name
    where has_table_privilege(role_name, 'net.http_request_queue', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
  ) then
    raise exception 'Existing pg_net queue permissions expose request headers';
  end if;
end;
$$;

select cron.schedule('childrens-curriculum-email', '* * * * *', $job$
  select net.http_post(
    url := endpoint.decrypted_secret,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  )
  from vault.decrypted_secrets endpoint
  cross join vault.decrypted_secrets secret
  where endpoint.name = 'childrens_curriculum_email_worker_url'
    and secret.name = 'childrens_curriculum_email_worker_secret'
$job$);
commit;
