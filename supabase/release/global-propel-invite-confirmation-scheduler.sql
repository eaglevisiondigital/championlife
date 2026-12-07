-- Apply on the reviewed target after deploying the worker with gateway JWT
-- verification disabled. The worker authenticates its own dedicated secret.
-- Configure gp_invite_setup_project_url and gp_invite_setup_worker_secret in
-- target Vault. Match GP_INVITE_SETUP_WORKER_SECRET in the worker, and set
-- GP_INVITE_SETUP_LOGIN_ORIGIN to the frontend origin for this target.
begin;

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron')
    or not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise exception 'Invite confirmation scheduling requires pg_cron and pg_net';
  end if;
  if exists (
    select 1 from unnest(array['anon', 'authenticated', 'service_role']) as role_name
    cross join unnest(array['net.http_request_queue', 'net._http_response']) as table_name
    where has_table_privilege(role_name, table_name, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  ) then
    raise exception 'Invite confirmation scheduling requires restricted pg_net queues';
  end if;
  if (select count(*) from vault.decrypted_secrets where name = 'gp_invite_setup_project_url') <> 1
    or not exists (select 1 from vault.decrypted_secrets where name = 'gp_invite_setup_project_url'
      and decrypted_secret ~ '^https://[a-z0-9]{20}\.supabase\.co$')
    or (select count(*) from vault.decrypted_secrets where name = 'gp_invite_setup_worker_secret') <> 1
    or not exists (select 1 from vault.decrypted_secrets where name = 'gp_invite_setup_worker_secret'
      and decrypted_secret ~ '^[^[:space:]]{32,512}$') then
    raise exception 'Invite confirmation Vault configuration is missing or invalid';
  end if;
end;
$$;

select cron.schedule('global-propel-invite-confirmation-v1', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'gp_invite_setup_project_url')
      || '/functions/v1/invite-setup-confirmations',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'gp_invite_setup_worker_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$job$);

commit;
