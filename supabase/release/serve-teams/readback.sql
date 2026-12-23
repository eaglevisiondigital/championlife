-- Run separately in a read-only transaction on the verified project. No member details.
select current_setting('transaction_read_only') as read_only,
  clock_timestamp() at time zone 'utc' as checked_utc,
  (select encode(sha256(convert_to(prosrc, 'UTF8')), 'hex')
   from pg_proc where oid = to_regprocedure('private.family_hub(text)')) as family_hub_body,
  (select encode(sha256(convert_to(prosrc, 'UTF8')), 'hex')
   from pg_proc where oid = to_regprocedure('public.family_hub(text)')) as wrapper_body,
  (select encode(sha256(convert_to(prosrc, 'UTF8')), 'hex')
   from pg_proc where oid = to_regprocedure('private.serve_upcoming(uuid,uuid)')) as helper_body,
  (select count(*) from pg_class where relnamespace in ('public'::regnamespace, 'private'::regnamespace)
     and relkind in ('r','p','v','m','f') and relname ~ '^serve_') as tables_and_views,
  (select count(*) from pg_class where relnamespace = 'private'::regnamespace
     and relkind = 'r' and relname ~ '^serve_' and relrowsecurity) as private_rls_tables,
  (select count(*) from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
     and proname ~ '^serve_') as routines,
  (select count(*) from pg_proc where pronamespace='public'::regnamespace and proname ~ '^serve_'
     and has_function_privilege('authenticated',oid,'execute')) as authenticated_endpoints,
  (select count(*) from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
     and proname ~ '^serve_' and (has_function_privilege('anon',oid,'execute')
       or has_function_privilege('service_role',oid,'execute')
       or (proname = 'serve_upcoming' and has_function_privilege('authenticated',oid,'execute')))) as unexpected_access,
  (select count(*) from pg_trigger where tgrelid = to_regclass('private.serve_assignments')
     and not tgisinternal) as assignment_triggers,
  to_regclass('private.serve_delivery_outbox')::text as delivery_outbox;
