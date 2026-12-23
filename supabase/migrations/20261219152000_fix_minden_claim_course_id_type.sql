-- Fix claim_minden_registration: courses.id is an integer, not a uuid.
-- The uuid declaration made the Grip course lookup fail and rolled back
-- the whole claim, so Minden decision rows were never linked to the
-- signed-in account. The function body is otherwise unchanged.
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
  grip_course_id public.courses.id%type;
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
