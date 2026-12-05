-- The partner catalog has no legacy or enrollment exceptions. Keep the
-- existing public course policies and learner routes intact.
create function private.partner_course_catalog(p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', course.id::text,
      'slug', course.slug,
      'title', course.title,
      'description', course.description,
      'total_lessons', course.total_lessons,
      'player', case when course.slug = 'getting-a-grip-on-the-basics' then 'grip' end
    ) order by course.title, course.id)
    from public.courses as course
    join private.partner_organizations() as organization on organization.id = course.organization_id
    where organization.id = p_org
  ), '[]'::jsonb)
$$;

create function public.partner_course_catalog(p_org uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.partner_course_catalog(p_org)
$$;

-- Use the same learner records as the public player. The partner RPC checks
-- access before returning answers or accepting an edit on every call.
create function private.partner_grip_lesson(
  p_org uuid, p_course bigint, p_lesson integer, p_actor uuid, p_submission jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  answers jsonb;
  profile jsonb;
  completed boolean;
begin
  if actor is null or actor is distinct from p_actor or not exists (
    select 1 from public.courses as course
    join private.partner_organizations() as organization on organization.id = course.organization_id
    where organization.id = p_org and course.id = p_course
      and course.slug = 'getting-a-grip-on-the-basics'
      and p_lesson between 1 and least(course.total_lessons, 11)
  ) then
    raise exception 'Course unavailable' using errcode = '42501';
  end if;

  if p_submission is null then
    return jsonb_build_object(
      'answers', coalesce((select jsonb_agg(jsonb_build_object(
        'question_number', answer.question_number, 'answer', answer.answer
      ) order by answer.question_number)
      from public.lesson_answers as answer
      where answer.user_id = actor and answer.course_id = p_course and answer.lesson_number = p_lesson), '[]'::jsonb),
      'progress', (select jsonb_build_object('status', progress.status)
        from public.lesson_progress as progress
        where progress.user_id = actor and progress.course_id = p_course and progress.lesson_number = p_lesson),
      'profile', (select jsonb_build_object('first_name', record.first_name,
        'last_name', record.last_name, 'phone', record.phone)
        from public.profiles as record where record.user_id = actor)
    );
  end if;

  answers := p_submission->'answers';
  profile := p_submission->'profile';
  completed := coalesce(p_submission->'completed' = 'true'::jsonb, false);
  if jsonb_typeof(answers) is distinct from 'object' or jsonb_typeof(profile) is distinct from 'object' then
    raise exception 'Invalid lesson submission' using errcode = '22023';
  end if;
  if octet_length(answers::text) > 1048576 or octet_length(profile::text) > 4096 or exists (
    select 1 from jsonb_each(answers) as answer
    where answer.key !~ '^[1-9][0-9]{0,2}$' or jsonb_typeof(answer.value) <> 'string'
  ) then
    raise exception 'Invalid lesson submission' using errcode = '22023';
  end if;

  insert into public.profiles (user_id, first_name, last_name, email, phone)
  select actor, nullif(btrim(profile->>'firstName'), ''), nullif(btrim(profile->>'lastName'), ''),
    account.email, nullif(btrim(profile->>'phone'), '')
  from auth.users as account where account.id = actor
  on conflict (user_id) do update set
    first_name = coalesce(excluded.first_name, profiles.first_name),
    last_name = coalesce(excluded.last_name, profiles.last_name),
    email = coalesce(excluded.email, profiles.email),
    phone = coalesce(excluded.phone, profiles.phone),
    updated_at = now();

  insert into public.course_enrollments (user_id, course_id) values (actor, p_course)
    on conflict (user_id, course_id) do nothing;

  insert into public.lesson_answers (user_id, course_id, lesson_number, question_number, answer)
  select actor, p_course, p_lesson, answer.key::integer, answer.value
  from jsonb_each_text(answers) as answer where btrim(answer.value) <> ''
  order by answer.key::integer
  on conflict (user_id, course_id, lesson_number, question_number) do update set
    answer = excluded.answer, updated_at = now();

  insert into public.lesson_progress (user_id, course_id, lesson_number, status, started_at, completed_at)
  values (actor, p_course, p_lesson, case when completed then 'completed' else 'in_progress' end, now(),
    case when completed then now() end)
  on conflict (user_id, course_id, lesson_number) do update set
    status = case when lesson_progress.status = 'completed' then lesson_progress.status else excluded.status end,
    started_at = coalesce(lesson_progress.started_at, excluded.started_at),
    completed_at = coalesce(lesson_progress.completed_at, excluded.completed_at), updated_at = now();

  return jsonb_build_object('saved', true);
end;
$$;

create function public.partner_grip_lesson(
  p_org uuid, p_course bigint, p_lesson integer, p_actor uuid, p_submission jsonb default null
) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.partner_grip_lesson(p_org, p_course, p_lesson, p_actor, p_submission)
$$;

revoke all on function private.partner_course_catalog(uuid), public.partner_course_catalog(uuid),
  private.partner_grip_lesson(uuid, bigint, integer, uuid, jsonb),
  public.partner_grip_lesson(uuid, bigint, integer, uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function private.partner_course_catalog(uuid), public.partner_course_catalog(uuid),
  private.partner_grip_lesson(uuid, bigint, integer, uuid, jsonb),
  public.partner_grip_lesson(uuid, bigint, integer, uuid, jsonb) to authenticated;
