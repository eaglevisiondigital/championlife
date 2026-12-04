-- Run only on the reviewed target after deploying guest-flow-delivery with
-- platform JWT verification disabled. The worker validates its dedicated secret.
-- The target's Vault must already hold guest_delivery_project_url and
-- guest_delivery_invoke_secret. Match the latter to GUEST_DELIVERY_INVOKE_SECRET.
begin;
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron')
    or not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise exception 'Guest delivery requires pg_cron and pg_net';
  end if;
  if exists (
    select 1 from unnest(array['anon', 'authenticated', 'service_role']) as role_name
    cross join unnest(array['net.http_request_queue', 'net._http_response']) as table_name
    where has_table_privilege(role_name, table_name, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  ) then
    raise exception 'Guest delivery scheduler requires restricted pg_net queues';
  end if;
  if (select count(*) from vault.decrypted_secrets
      where name = 'guest_delivery_project_url' and decrypted_secret ~ '^https://[a-z0-9]{20}\.supabase\.co$') <> 1
    or (select count(*) from vault.decrypted_secrets
        where name = 'guest_delivery_invoke_secret' and length(decrypted_secret) >= 32) <> 1 then
    raise exception 'Guest delivery Vault configuration is missing or invalid';
  end if;
end;
$$;
select cron.schedule('guest-flow-delivery-v1', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'guest_delivery_project_url')
      || '/functions/v1/guest-flow-delivery',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'guest_delivery_invoke_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$job$);
commit;
