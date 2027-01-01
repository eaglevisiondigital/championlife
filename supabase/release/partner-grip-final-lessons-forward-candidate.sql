-- Review separately after 20261203160300_partner_courses.sql and the 13-lesson player.
-- Retain the tenant's own course length, tag checks, learner records and grants.
begin;

do $change$
declare
  lesson_oid constant oid := 'private.partner_grip_lesson(uuid,bigint,integer,uuid,jsonb)'::regprocedure;
  original text := pg_get_functiondef(lesson_oid);
  revised text := replace(original, 'least(course.total_lessons, 11)', 'least(course.total_lessons, 13)');
begin
  -- Stop if the installed implementation differs from the reviewed course migration.
  if (select encode(sha256(convert_to(prosrc, 'UTF8')), 'hex') from pg_proc where oid = lesson_oid)
      is distinct from 'a7be5a77111abd8f94e6a64aa89940e002f610d6198df6b5b198ed17697ab7a3'
      or original = revised then
    raise exception 'Review the current Partner lesson function before updating the course length';
  end if;

  execute revised;
  if pg_get_functiondef(lesson_oid) is distinct from revised then
    raise exception 'Partner lesson update did not match the reviewed definition';
  end if;
end
$change$;

commit;
