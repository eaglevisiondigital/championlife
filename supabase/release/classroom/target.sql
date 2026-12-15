-- psql supplies its actual connection host. run.mjs requires verify-full and the
-- direct project endpoint. No project identity is inferred from a user-set GUC.
select :'HOST' = 'db.exdocjbmylgxssanymjk.supabase.co'
   and :'PORT' = '5432' and current_database() = 'postgres'
   and current_user = 'postgres' and session_user = 'postgres'
   and current_setting('transaction_read_only') = 'on'
   and not pg_is_in_recovery()
   and exists (select 1 from pg_catalog.pg_stat_ssl where pid = pg_backend_pid() and ssl)
   as verified_target
\gset
\if :verified_target
  select split_part(:'HOST','.',2) as project_ref, :'HOST' as verified_tls_host,
    current_database() as database, current_user, current_setting('transaction_read_only') as read_only;
\else
  do $$ begin raise exception 'Classroom target check failed. Refusing to continue.'; end $$;
\endif
