-- Apply where the curriculum migrations are installed and pg_cron is available.
-- The migration already registers this job when the extension is installed.
begin;
do $$
begin
  if current_user is distinct from (
    select pg_get_userbyid(proowner) from pg_proc
    where oid = to_regprocedure('private.childrens_curriculum_release_due()')
  ) then
    raise exception 'Run as the owner of the curriculum migration';
  end if;
end;
$$;
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('childrens-curriculum-release', '* * * * *',
  'select private.childrens_curriculum_release_due()');
commit;
