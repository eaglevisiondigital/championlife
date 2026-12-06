-- The preview config gives each tenant a distinct course record. Its player is
-- shared with Basics, while learner data and direct access remain tenant scoped.
alter table public.courses add column partner_player text
  check (partner_player is null or (partner_player = 'grip' and organization_id is not null));

create table private.partner_course_profiles (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  first_name text,
  last_name text,
  phone text,
  primary key (organization_id, user_id)
);
alter table private.partner_course_profiles enable row level security;
revoke all on private.partner_course_profiles from public, anon, authenticated, service_role;

create function private.configure_partner_preview_content(p_org uuid, p_video text, p_books jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  tenant_slug text;
  course_slug text;
begin
  select organization.slug into tenant_slug
    from public.organizations as organization
    join private.tenant_configurations as configuration on configuration.organization_id = organization.id
    where organization.id = p_org;
  if tenant_slug is null or p_video is distinct from 'getting-a-grip-on-the-basics'
    or jsonb_typeof(p_books) is distinct from 'array' or jsonb_array_length(p_books) > 20 then
    raise exception 'Invalid partner preview configuration' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_books) as item(book)
    where jsonb_typeof(book) is distinct from 'object'
      or (book->>'id' ~ '^[a-z0-9]+(-[a-z0-9]+)*$') is distinct from true
      or length(book->>'id') > 63
      or jsonb_typeof(book->'study') is distinct from 'boolean'
  ) or exists (
    select 1 from jsonb_array_elements(p_books) as item(book)
    group by book->>'id' having count(*) > 1
  ) then
    raise exception 'Invalid partner book catalog' using errcode = '22023';
  end if;

  course_slug := tenant_slug || '-' || p_video;
  insert into public.courses (organization_id, slug, title, description, total_lessons, partner_player)
    values (p_org, course_slug, 'Getting a Grip on the Basics', 'A video course on the foundations of discipleship.', 13, 'grip')
    on conflict (slug) do nothing;
  if not exists (
    select 1 from public.courses
    where organization_id = p_org and slug = course_slug and partner_player = 'grip'
  ) then
    raise exception 'Partner course registration unavailable' using errcode = '23505';
  end if;

  insert into private.partner_books (organization_id, book_id, study_enabled)
    select p_org, item.book->>'id', (item.book->>'study')::boolean
    from jsonb_array_elements(p_books) as item(book)
    on conflict (organization_id, book_id) do update set
      study_enabled = excluded.study_enabled;
end;
$$;

create function public.configure_partner_preview_content(p_org uuid, p_video text, p_books jsonb) returns void
language sql security invoker set search_path = '' as $$
  select private.configure_partner_preview_content(p_org, p_video, p_books)
$$;

revoke all on function private.configure_partner_preview_content(uuid, text, jsonb),
  public.configure_partner_preview_content(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function private.configure_partner_preview_content(uuid, text, jsonb),
  public.configure_partner_preview_content(uuid, text, jsonb) to service_role;

create or replace function private.course_access(p_course_id bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.courses as course
    join public.organizations as organization on organization.id = course.organization_id
    cross join private.tenant_identity_scope(auth.uid()) as actor
    where course.id = p_course_id and case when course.partner_player = 'grip' then
      exists (select 1 from private.partner_organizations() as partner where partner.id = organization.id)
    else (
      private.tenant_user_related(organization.id, auth.uid())
      or (course.slug = 'dream-track' and exists (
        select 1 from public.course_enrollments as enrollment
        where enrollment.course_id = course.id and enrollment.user_id = auth.uid()
      ))
      or (organization.slug = 'champion-life' and course.slug = 'getting-a-grip-on-the-basics' and (
        not actor.managed
        or exists (
          select 1 from public.course_enrollments as enrollment
          where enrollment.course_id = course.id and enrollment.user_id = auth.uid()
            and (actor.invited_at is null or enrollment.started_at < actor.invited_at)
        )
      ))
    ) end
  )
$$;

create or replace function private.partner_course_catalog(p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', course.id::text,
      'slug', course.slug,
      'title', course.title,
      'description', course.description,
      'total_lessons', course.total_lessons,
      'player', case when course.slug = 'getting-a-grip-on-the-basics' then 'grip' else course.partner_player end
    ) order by course.title, course.id)
    from public.courses as course
    join private.partner_organizations() as organization on organization.id = course.organization_id
    where organization.id = p_org
  ), '[]'::jsonb)
$$;

create or replace function private.partner_grip_lesson(
  p_org uuid, p_course bigint, p_lesson integer, p_actor uuid, p_submission jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  answers jsonb;
  profile jsonb;
  completed boolean;
  scoped_course boolean;
begin
  select course.partner_player is not null into scoped_course from public.courses as course
    join private.partner_organizations() as organization on organization.id = course.organization_id
    where organization.id = p_org and course.id = p_course
      and (course.slug = 'getting-a-grip-on-the-basics' or course.partner_player = 'grip')
      and p_lesson between 1 and least(course.total_lessons, 11);
  if actor is null or actor is distinct from p_actor or not found then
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
      'profile', case when scoped_course then (
        select jsonb_build_object('first_name', record.first_name, 'last_name', record.last_name, 'phone', record.phone)
        from private.partner_course_profiles as record where record.organization_id = p_org and record.user_id = actor
      ) else (
        select jsonb_build_object('first_name', record.first_name, 'last_name', record.last_name, 'phone', record.phone)
        from public.profiles as record where record.user_id = actor
      ) end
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

  if scoped_course then
    insert into private.partner_course_profiles (organization_id, user_id, first_name, last_name, phone)
    values (p_org, actor, nullif(btrim(profile->>'firstName'), ''),
      nullif(btrim(profile->>'lastName'), ''), nullif(btrim(profile->>'phone'), ''))
    on conflict (organization_id, user_id) do update set
      first_name = coalesce(excluded.first_name, partner_course_profiles.first_name),
      last_name = coalesce(excluded.last_name, partner_course_profiles.last_name),
      phone = coalesce(excluded.phone, partner_course_profiles.phone);
  else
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
  end if;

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
