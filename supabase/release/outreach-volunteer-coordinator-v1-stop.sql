-- Stop new sends without deleting evidence or touching applicant confirmations.
begin;
update private.outreach_volunteer_coordinator_runtime set enabled=false where singleton;
do $$declare job bigint;begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
  for job in select jobid from cron.job where jobname='outreach-volunteer-coordinator-v1' loop
   perform cron.unschedule(job);
  end loop;
 end if;
end $$;
commit;
-- A provider request already started cannot be recalled. Preserve existing outbox
-- and attempt rows; do not reset first_attempt_at, rotate keys, or replay history.
