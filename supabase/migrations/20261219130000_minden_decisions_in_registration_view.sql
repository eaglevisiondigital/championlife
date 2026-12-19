-- Minden decisions + discipleship in the campaign staff view.
--
-- Decisions are stored in public.outreach_registrations with
-- source = the campaign code (for example minden_la_2026). The campaign
-- staff view is gated by the registration.view capability, so the new
-- decisions function below reuses that exact gate
-- (private.outreach_registration_can(..., 'registration.view')).
-- No new capability is created and no existing function is changed.
--
-- Account linking follows the St. Lucia pattern exactly
-- (20260923122017 + 20260925200318): a hardened private claim function
-- plus a thin public wrapper, called after the decision sign-up
-- completes its email sign-in. It links only that person's own
-- decision rows (same verified, non-anonymous email) and enrolls them
-- in "Getting a Grip on the Basics", as the St. Lucia claim does.

-- ---------------------------------------------------------------------------
-- Claim Minden decision sign-ups for the signed-in person.
-- ---------------------------------------------------------------------------
create or replace function private.claim_minden_registration()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_email text;
  reg public.outreach_registrations%rowtype;
  grip_course_id uuid;
begin
  if current_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select lower(u.email) into current_email
  from auth.users u
  where u.id = current_user_id
    and u.email_confirmed_at is not null
    and coalesce(u.is_anonymous, false) = false;

  if current_email is null then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtext(current_email), 0);

  select * into reg
  from public.outreach_registrations
  where lower(email) = current_email
    and source = 'minden_la_2026'
    and (user_id is null or user_id = current_user_id)
  order by created_at desc, id desc
  limit 1
  for update;

  if not found then
    return false;
  end if;

  update public.outreach_registrations
  set user_id = current_user_id
  where lower(email) = current_email
    and source = 'minden_la_2026'
    and user_id is null;

  insert into public.profiles (user_id, first_name, last_name, phone)
  values (current_user_id, reg.first_name, reg.last_name, reg.phone)
  on conflict (user_id)
  do update set
    first_name = coalesce(nullif(public.profiles.first_name, ''), excluded.first_name),
    last_name = coalesce(nullif(public.profiles.last_name, ''), excluded.last_name),
    phone = coalesce(nullif(public.profiles.phone, ''), excluded.phone);

  select id into grip_course_id
  from public.courses
  where slug = 'getting-a-grip-on-the-basics'
  limit 1;

  if grip_course_id is not null then
    insert into public.course_enrollments (user_id, course_id)
    values (current_user_id, grip_course_id)
    on conflict (user_id, course_id)
    do nothing;
  end if;

  return true;
end;
$$;

revoke all on function private.claim_minden_registration() from public, anon, authenticated;
grant execute on function private.claim_minden_registration() to authenticated;

create or replace function public.claim_minden_registration()
returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.claim_minden_registration();
$$;

revoke all on function public.claim_minden_registration() from public, anon, authenticated;
grant execute on function public.claim_minden_registration() to authenticated;

-- ---------------------------------------------------------------------------
-- Decisions + discipleship for one campaign, for the campaign staff view.
-- Same gate as the registrations in that view: registration.view.
-- Each decision carries: name, decision, phone, email, prayer_request,
-- created_at, started (enrolled in course 1, Getting a Grip on the
-- Basics), completed (course 1 completed), lessons_completed and
-- lessons_started out of total_lessons, and current_lesson.
-- ---------------------------------------------------------------------------
create or replace function public.outreach_registration_decisions(p_campaign uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_total_lessons integer;
  v_result jsonb;
begin
  if p_campaign is null then
    raise exception 'campaign required';
  end if;
  if not private.outreach_registration_can(p_campaign, 'registration.view') then
    raise exception 'Registration access denied' using errcode = '42501';
  end if;

  select code into v_code
  from public.outreach_campaigns
  where id = p_campaign;

  if v_code is null then
    raise exception 'campaign not found';
  end if;

  select total_lessons into v_total_lessons
  from public.courses
  where id = 1;

  v_total_lessons := coalesce(v_total_lessons, 13);

  select jsonb_build_object(
    'campaign_id', p_campaign,
    'campaign_code', v_code,
    'total_lessons', v_total_lessons,
    'decisions', coalesce((
      select jsonb_agg(d order by d.created_at desc nulls last, d.name)
      from (
        select
          r.id,
          trim(coalesce(r.first_name, '') || ' ' || coalesce(r.last_name, '')) as name,
          r.first_name,
          r.last_name,
          r.decision,
          r.phone,
          r.email,
          r.prayer_request,
          r.created_at,
          r.user_id,
          exists(select 1 from public.course_enrollments e where e.user_id = r.user_id and e.course_id = 1) as started,
          (exists(select 1 from public.course_enrollments e where e.user_id = r.user_id and e.course_id = 1 and e.completed_at is not null)
            or coalesce((select count(*) from public.lesson_progress lp where lp.user_id = r.user_id and lp.course_id = 1 and lp.status = 'completed'), 0) >= v_total_lessons) as completed,
          coalesce((select count(*) from public.lesson_progress lp where lp.user_id = r.user_id and lp.course_id = 1 and lp.status = 'completed'), 0) as lessons_completed,
          coalesce((select count(*) from public.lesson_progress lp where lp.user_id = r.user_id and lp.course_id = 1), 0) as lessons_started,
          (select max(lp.lesson_number) from public.lesson_progress lp where lp.user_id = r.user_id and lp.course_id = 1) as current_lesson
        from public.outreach_registrations r
        where r.source = v_code
      ) d
    ), '[]'::jsonb),
    'totals', jsonb_build_object(
      'total_decisions', (select count(*) from public.outreach_registrations where source = v_code),
      'started', (select count(*) from public.outreach_registrations r where r.source = v_code and exists(select 1 from public.course_enrollments e where e.user_id = r.user_id and e.course_id = 1)),
      'completed', (select count(*) from public.outreach_registrations r where r.source = v_code and (exists(select 1 from public.course_enrollments e where e.user_id = r.user_id and e.course_id = 1 and e.completed_at is not null) or coalesce((select count(*) from public.lesson_progress lp where lp.user_id = r.user_id and lp.course_id = 1 and lp.status = 'completed'), 0) >= v_total_lessons))
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.outreach_registration_decisions(uuid) from public, anon, authenticated;
grant execute on function public.outreach_registration_decisions(uuid) to authenticated;
