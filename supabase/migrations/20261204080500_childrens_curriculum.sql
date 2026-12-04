-- Series publication is tenant-scoped and commits all weeks and attachments together.
create table private.childrens_curriculum_series (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  created_by uuid not null references auth.users(id),
  request_id uuid not null,
  request_digest bytea not null,
  title text not null check (length(btrim(title)) between 1 and 160),
  created_at timestamptz not null default statement_timestamp(),
  unique (organization_id, id),
  unique (organization_id, created_by, request_id)
);

create table private.childrens_curriculum_weeks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  series_id uuid not null,
  week_number integer not null check (week_number between 1 and 52),
  title text not null check (length(btrim(title)) between 1 and 160),
  lesson text not null check (length(btrim(lesson)) between 1 and 20000),
  instructions text not null check (length(btrim(instructions)) between 1 and 12000),
  release_mode text not null check (release_mode in ('immediate', 'scheduled')),
  release_at timestamptz not null check (isfinite(release_at)),
  service_date date not null check (isfinite(service_date)),
  media_links jsonb not null check (jsonb_typeof(media_links) = 'array'),
  foreign key (organization_id, series_id) references private.childrens_curriculum_series(organization_id, id),
  unique (organization_id, id),
  unique (series_id, week_number)
);
create index childrens_curriculum_release on private.childrens_curriculum_weeks (release_at, id);
create index childrens_curriculum_services on private.childrens_curriculum_weeks (organization_id, service_date, id);

create table private.childrens_curriculum_files (
  organization_id uuid not null,
  week_id uuid not null,
  position integer not null check (position between 1 and 10),
  title text not null check (length(btrim(title)) between 1 and 200),
  object_path text not null unique,
  primary key (week_id, position),
  foreign key (organization_id, week_id) references private.childrens_curriculum_weeks(organization_id, id)
);

create table private.childrens_curriculum_receipts (
  organization_id uuid not null,
  week_id uuid not null,
  person_id uuid not null,
  prepared_at timestamptz not null default statement_timestamp(),
  primary key (week_id, person_id),
  foreign key (organization_id, week_id) references private.childrens_curriculum_weeks(organization_id, id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

create table private.childrens_curriculum_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  week_id uuid not null,
  person_id uuid not null,
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default statement_timestamp(),
  foreign key (organization_id, week_id) references private.childrens_curriculum_weeks(organization_id, id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);
create index childrens_curriculum_week_comments on private.childrens_curriculum_comments (week_id, created_at, id);

alter table private.childrens_curriculum_series enable row level security;
alter table private.childrens_curriculum_weeks enable row level security;
alter table private.childrens_curriculum_files enable row level security;
alter table private.childrens_curriculum_receipts enable row level security;
alter table private.childrens_curriculum_comments enable row level security;
revoke all on private.childrens_curriculum_series, private.childrens_curriculum_weeks,
  private.childrens_curriculum_files, private.childrens_curriculum_receipts,
  private.childrens_curriculum_comments from public, anon, authenticated, service_role;

-- Publishers may read their own staging objects. Teachers only see attached,
-- released objects. Storage evaluates the same access rules on every request.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('childrens-curriculum', 'childrens-curriculum', false, 20971520, array[
  'application/pdf', 'text/plain', 'text/csv', 'image/png', 'image/jpeg', 'image/webp',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip', 'application/x-zip-compressed', 'application/octet-stream'
]);

create function private.childrens_curriculum_file_path_valid(p_path text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_path ~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}){3}$', false);
$$;

create function private.childrens_curriculum_can_upload(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when private.childrens_curriculum_file_path_valid(p_path) then
    split_part(p_path, '/', 2)::uuid = auth.uid()
    and private.childrens_ministry_can_publish(split_part(p_path, '/', 1)::uuid, auth.uid())
    and not exists (
      select 1 from private.childrens_curriculum_series s
      where (s.organization_id, s.created_by, s.request_id) =
        (split_part(p_path, '/', 1)::uuid, auth.uid(), split_part(p_path, '/', 3)::uuid)
    )
  else false end;
$$;

create function private.childrens_curriculum_can_download(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.childrens_curriculum_can_upload(p_path) or exists (
    select 1 from private.childrens_curriculum_files f
    join private.childrens_curriculum_weeks w on (w.organization_id, w.id) = (f.organization_id, f.week_id)
    where f.object_path = p_path
      and private.childrens_ministry_person(f.organization_id, auth.uid()) is not null
      and (w.release_at <= statement_timestamp() or private.childrens_ministry_can_publish(f.organization_id, auth.uid()))
  );
$$;
revoke all on function private.childrens_curriculum_file_path_valid(text),
  private.childrens_curriculum_can_upload(text), private.childrens_curriculum_can_download(text)
  from public, anon, authenticated, service_role;
grant execute on function private.childrens_curriculum_can_upload(text),
  private.childrens_curriculum_can_download(text) to authenticated;

create policy childrens_curriculum_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'childrens-curriculum' and private.childrens_curriculum_can_upload(name));
create policy childrens_curriculum_download on storage.objects for select to authenticated
  using (bucket_id = 'childrens-curriculum' and private.childrens_curriculum_can_download(name));

create function private.childrens_publish_series(p_org uuid, p_request_id uuid, p_title text, p_weeks jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  payload_digest bytea;
  saved_series private.childrens_curriculum_series;
  new_week uuid;
  part record;
  attachment record;
  link jsonb;
  links jsonb;
  files jsonb;
  mode text;
  release_time timestamptz;
  series_time timestamptz := statement_timestamp();
  expected_prefix text;
begin
  if not coalesce(private.childrens_ministry_can_publish(p_org, actor), false) then
    raise exception 'Curriculum publishing access required' using errcode = '42501';
  end if;
  if p_request_id is null or p_title is null or length(btrim(p_title)) not between 1 and 160
    or jsonb_typeof(p_weeks) is distinct from 'array' then
    raise exception 'Enter a series title and weeks' using errcode = '22023';
  end if;
  if jsonb_array_length(p_weeks) not between 1 and 52 then
    raise exception 'A series requires 1 to 52 weeks' using errcode = '22023';
  end if;

  -- The request ID belongs to the publisher and a single payload. Retries after
  -- a dropped response return the saved series with no duplicate release events.
  expected_prefix := p_org::text || '/' || actor::text || '/' || p_request_id::text || '/';
  payload_digest := sha256(convert_to(jsonb_build_array(btrim(p_title), p_weeks)::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('childrens-curriculum:' || expected_prefix, 0));
  if not coalesce(private.childrens_ministry_can_publish(p_org, actor), false) then
    raise exception 'Curriculum publishing access required' using errcode = '42501';
  end if;
  select * into saved_series from private.childrens_curriculum_series
    where (organization_id, created_by, request_id) = (p_org, actor, p_request_id);
  if found then
    if saved_series.request_digest <> payload_digest then
      raise exception 'This request already published a different series' using errcode = '22023';
    end if;
    return jsonb_build_object('id', saved_series.id);
  end if;

  insert into private.childrens_curriculum_series
    (organization_id, created_by, request_id, request_digest, title)
    values (p_org, actor, p_request_id, payload_digest, btrim(p_title))
    returning * into saved_series;
  for part in select * from jsonb_array_elements(p_weeks) with ordinality as w(data, number)
  loop
    if jsonb_typeof(part.data) is distinct from 'object'
      or jsonb_typeof(part.data->'title') is distinct from 'string'
      or length(btrim(part.data->>'title')) not between 1 and 160
      or jsonb_typeof(part.data->'lesson') is distinct from 'string'
      or length(btrim(part.data->>'lesson')) not between 1 and 20000
      or jsonb_typeof(part.data->'instructions') is distinct from 'string'
      or length(btrim(part.data->>'instructions')) not between 1 and 12000
      or coalesce(part.data->>'service_date', '') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'Week % requires a title, lesson, instructions and service date', part.number using errcode = '22023';
    end if;

    mode := part.data->>'release_mode';
    if mode = 'immediate' then
      release_time := series_time;
    elsif mode = 'scheduled' and coalesce(part.data->>'release_at', '')
      ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$' then
      release_time := (part.data->>'release_at')::timestamptz;
      if release_time <= series_time then
        raise exception 'Week % needs a future release time', part.number using errcode = '22023';
      end if;
    else
      raise exception 'Week % requires a release mode and, for scheduled weeks, a time with its time zone', part.number using errcode = '22023';
    end if;

    links := coalesce(part.data->'media_links', '[]'::jsonb);
    files := coalesce(part.data->'files', '[]'::jsonb);
    if jsonb_typeof(links) is distinct from 'array' or jsonb_typeof(files) is distinct from 'array' then
      raise exception 'Media links and files must be lists' using errcode = '22023';
    end if;
    if jsonb_array_length(links) > 10 or jsonb_array_length(files) > 10 then
      raise exception 'Week % can have up to 10 media links and 10 files', part.number using errcode = '22023';
    end if;
    for link in select item from jsonb_array_elements(links) as l(item)
    loop
      if jsonb_typeof(link->'title') is distinct from 'string'
        or length(btrim(link->>'title')) not between 1 and 200
        or jsonb_typeof(link->'url') is distinct from 'string'
        or length(link->>'url') > 2048
        or (link->>'url') !~* '^https?://[^/?#@[:space:][:cntrl:]]+([/?#][^[:space:][:cntrl:]]*)?$'
        or position(chr(92) in (link->>'url')) > 0 then
        raise exception 'Week % has an invalid media link', part.number using errcode = '22023';
      end if;
    end loop;

    insert into private.childrens_curriculum_weeks
      (organization_id, series_id, week_number, title, lesson, instructions, release_mode, release_at, service_date, media_links)
      values (p_org, saved_series.id, part.number, btrim(part.data->>'title'), btrim(part.data->>'lesson'),
        btrim(part.data->>'instructions'), mode, release_time, (part.data->>'service_date')::date,
        (select coalesce(jsonb_agg(jsonb_build_object('title', btrim(item->>'title'), 'url', item->>'url')
          order by position), '[]'::jsonb) from jsonb_array_elements(links) with ordinality as l(item, position)))
      returning id into new_week;
    for attachment in select * from jsonb_array_elements(files) with ordinality as f(data, position)
    loop
      if jsonb_typeof(attachment.data->'title') is distinct from 'string'
        or length(btrim(attachment.data->>'title')) not between 1 and 200
        or not private.childrens_curriculum_file_path_valid(attachment.data->>'path')
        or not starts_with(attachment.data->>'path', expected_prefix)
        or not exists (
          select 1 from storage.objects o
          where o.bucket_id = 'childrens-curriculum' and o.name = attachment.data->>'path'
        ) then
        raise exception 'Week % has a file that was not uploaded for this series', part.number using errcode = '22023';
      end if;
      insert into private.childrens_curriculum_files (organization_id, week_id, position, title, object_path)
        values (p_org, new_week, attachment.position, btrim(attachment.data->>'title'), attachment.data->>'path');
    end loop;
  end loop;

  return jsonb_build_object('id', saved_series.id);
end;
$$;

create function private.childrens_curriculum(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  person uuid := private.childrens_ministry_person(p_org, auth.uid());
  publisher boolean := private.childrens_ministry_can_publish(p_org, auth.uid());
  local_today date := (statement_timestamp() at time zone 'America/Chicago')::date;
  local_week date := date_trunc('week', local_today::timestamp)::date;
  own_schedule jsonb;
  series jsonb;
  current_week uuid;
begin
  if person is null then
    raise exception 'Children''s Ministry access required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'area_name', e.area_name,
    'role', e.role, 'starts_at', e.starts_at) order by e.starts_at, e.id), '[]'::jsonb)
    into own_schedule
  from private.person_serving_entries e
  where (e.organization_id, e.person_id, e.area) = (p_org, person, 'kids')
    and e.starts_at >= local_week::timestamp at time zone 'America/Chicago';

  select w.id into current_week from private.childrens_curriculum_weeks w
  where w.organization_id = p_org and w.release_at <= statement_timestamp()
    and w.service_date >= local_week and w.service_date < local_week + 7
  order by exists (
    select 1 from private.person_serving_entries e
    where (e.organization_id, e.person_id, e.area) = (p_org, person, 'kids')
      and e.starts_at >= w.service_date::timestamp at time zone 'America/Chicago'
      and e.starts_at < (w.service_date + 1)::timestamp at time zone 'America/Chicago'
  ) desc, (w.service_date >= local_today) desc, abs(w.service_date - local_today), w.release_at desc, w.id
  limit 1;

  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'weeks', visible.weeks)
    order by s.created_at desc, s.id), '[]'::jsonb) into series
  from private.childrens_curriculum_series s
  cross join lateral (
    select jsonb_agg(jsonb_build_object(
      'id', w.id, 'week_number', w.week_number, 'title', w.title, 'lesson', w.lesson, 'instructions', w.instructions,
      'release_mode', w.release_mode, 'release_at', w.release_at, 'released', w.release_at <= statement_timestamp(),
      'service_date', w.service_date,
      'media_links', w.media_links, 'prepared_at', r.prepared_at,
      'files', (select coalesce(jsonb_agg(jsonb_build_object('title', f.title, 'path', f.object_path)
        order by f.position), '[]'::jsonb) from private.childrens_curriculum_files f where f.week_id = w.id)
    ) order by w.week_number) as weeks
    from private.childrens_curriculum_weeks w
    left join private.childrens_curriculum_receipts r on r.week_id = w.id and r.person_id = person
    where w.series_id = s.id and (publisher or w.release_at <= statement_timestamp())
  ) visible
  where s.organization_id = p_org and visible.weeks is not null;

  return jsonb_build_object('series', series, 'serving_schedule', own_schedule, 'current_week_id', current_week);
end;
$$;

-- This lookup doubles as authorization for teacher actions. Publishers may
-- inspect upcoming weeks, but participation begins when the material releases.
create function private.childrens_curriculum_week_person(p_org uuid, p_week uuid, p_preview boolean) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  person uuid := private.childrens_ministry_person(p_org, auth.uid());
begin
  if person is null or not exists (
    select 1 from private.childrens_curriculum_weeks w
    where (w.organization_id, w.id) = (p_org, p_week)
      and (w.release_at <= statement_timestamp()
        or (p_preview and private.childrens_ministry_can_publish(p_org, auth.uid())))
  ) then
    raise exception 'Curriculum week unavailable' using errcode = '42501';
  end if;
  return person;
end;
$$;

create function private.childrens_mark_prepared(p_org uuid, p_week uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  person uuid := private.childrens_curriculum_week_person(p_org, p_week, false);
  prepared timestamptz;
begin
  insert into private.childrens_curriculum_receipts (organization_id, week_id, person_id)
    values (p_org, p_week, person) on conflict (week_id, person_id) do nothing;
  select r.prepared_at into strict prepared from private.childrens_curriculum_receipts r
    where (r.organization_id, r.week_id, r.person_id) = (p_org, p_week, person);
  return prepared;
end;
$$;

create function private.childrens_add_comment(p_org uuid, p_week uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  person uuid := private.childrens_curriculum_week_person(p_org, p_week, false);
  saved private.childrens_curriculum_comments;
  author_name text;
begin
  if p_body is null or length(btrim(p_body)) not between 1 and 2000 then
    raise exception 'Enter a reply of 1 to 2000 characters' using errcode = '22023';
  end if;
  insert into private.childrens_curriculum_comments (organization_id, week_id, person_id, body)
    values (p_org, p_week, person, btrim(p_body)) returning * into saved;
  select concat_ws(' ', p.first_name, p.last_name) into author_name
    from public.organization_people p where (p.organization_id, p.id) = (p_org, person);
  return jsonb_build_object('id', saved.id, 'author', author_name, 'body', saved.body, 'created_at', saved.created_at);
end;
$$;

create function private.childrens_week_details(p_org uuid, p_week uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  comments jsonb;
  preparation jsonb;
  service_day date;
begin
  perform private.childrens_curriculum_week_person(p_org, p_week, true);

  select coalesce(jsonb_agg(jsonb_build_object('id', c.id,
    'author', concat_ws(' ', p.first_name, p.last_name), 'body', c.body, 'created_at', c.created_at)
    order by c.created_at, c.id), '[]'::jsonb)
    into comments
  from private.childrens_curriculum_comments c
  join public.organization_people p on (p.organization_id, p.id) = (c.organization_id, c.person_id)
  where (c.organization_id, c.week_id) = (p_org, p_week);

  if private.childrens_ministry_can_publish(p_org, auth.uid()) then
    select w.service_date into service_day from private.childrens_curriculum_weeks w
      where (w.organization_id, w.id) = (p_org, p_week);
    select coalesce(jsonb_agg(jsonb_build_object('person_id', member.person_id,
      'name', member.display_name, 'prepared_at', r.prepared_at, 'serving', exists (
        select 1 from private.person_serving_entries e
        where (e.organization_id, e.person_id, e.area) = (p_org, member.person_id, 'kids')
          and e.starts_at >= service_day::timestamp at time zone 'America/Chicago'
          and e.starts_at < (service_day + 1)::timestamp at time zone 'America/Chicago'
      )) order by member.display_name, member.person_id), '[]'::jsonb) into preparation
    from private.childrens_ministry_roster(p_org) member
    left join private.childrens_curriculum_receipts r
      on (r.organization_id, r.week_id, r.person_id) = (p_org, p_week, member.person_id);
  end if;

  return jsonb_build_object('comments', comments, 'preparation', preparation);
end;
$$;

create function public.childrens_curriculum(p_org uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.childrens_curriculum(p_org);
$$;
create function public.childrens_publish_series(p_org uuid, p_request_id uuid, p_title text, p_weeks jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.childrens_publish_series(p_org, p_request_id, p_title, p_weeks);
$$;
create function public.childrens_week_details(p_org uuid, p_week uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.childrens_week_details(p_org, p_week);
$$;
create function public.childrens_mark_prepared(p_org uuid, p_week uuid) returns timestamptz
language sql security invoker set search_path = '' as $$
  select private.childrens_mark_prepared(p_org, p_week);
$$;
create function public.childrens_add_comment(p_org uuid, p_week uuid, p_body text) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.childrens_add_comment(p_org, p_week, p_body);
$$;
revoke all on function private.childrens_curriculum_week_person(uuid, uuid, boolean),
  private.childrens_curriculum(uuid), private.childrens_publish_series(uuid, uuid, text, jsonb),
  private.childrens_week_details(uuid, uuid), private.childrens_mark_prepared(uuid, uuid),
  private.childrens_add_comment(uuid, uuid, text), public.childrens_curriculum(uuid),
  public.childrens_publish_series(uuid, uuid, text, jsonb), public.childrens_week_details(uuid, uuid),
  public.childrens_mark_prepared(uuid, uuid), public.childrens_add_comment(uuid, uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function private.childrens_curriculum(uuid), private.childrens_publish_series(uuid, uuid, text, jsonb),
  private.childrens_week_details(uuid, uuid), private.childrens_mark_prepared(uuid, uuid),
  private.childrens_add_comment(uuid, uuid, text), public.childrens_curriculum(uuid),
  public.childrens_publish_series(uuid, uuid, text, jsonb), public.childrens_week_details(uuid, uuid),
  public.childrens_mark_prepared(uuid, uuid), public.childrens_add_comment(uuid, uuid, text) to authenticated;

notify pgrst, 'reload schema';
