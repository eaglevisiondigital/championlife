-- Partner content is scoped to the owning organization and requires current
-- portal admission for every read and write. Unreviewed bodies stay offline.
create table private.partner_books (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  book_id text not null check (length(book_id) <= 63 and book_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  study_enabled boolean not null,
  approved_content jsonb,
  approved_at timestamptz,
  primary key (organization_id, book_id),
  check ((approved_content is null) = (approved_at is null)),
  check (approved_content is null or (
    jsonb_typeof(approved_content) = 'object'
    and coalesce(jsonb_typeof(approved_content->'chapters') = 'array', false)
  ))
);

create table private.partner_study_positions (
  organization_id uuid not null,
  book_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  chapter_id text not null,
  page_index integer not null check (page_index >= 0),
  updated_at timestamptz not null default now(),
  primary key (organization_id, book_id, user_id),
  foreign key (organization_id, book_id) references private.partner_books on delete cascade
);

create table private.partner_study_workbooks (
  organization_id uuid not null,
  book_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  chapter_id text not null,
  answers jsonb not null,
  notes text not null,
  updated_at timestamptz not null default now(),
  primary key (organization_id, book_id, user_id, chapter_id),
  foreign key (organization_id, book_id) references private.partner_books on delete cascade
);

create table private.partner_study_share_counts (
  organization_id uuid not null,
  book_id text not null,
  chapter_id text not null,
  event_day date not null,
  action text not null check (action in ('shared', 'opened')),
  event_count bigint not null check (event_count > 0),
  primary key (organization_id, book_id, chapter_id, event_day, action),
  foreign key (organization_id, book_id) references private.partner_books on delete cascade
);

alter table private.partner_books enable row level security;
alter table private.partner_study_positions enable row level security;
alter table private.partner_study_workbooks enable row level security;
alter table private.partner_study_share_counts enable row level security;
revoke all on private.partner_books, private.partner_study_positions,
  private.partner_study_workbooks, private.partner_study_share_counts
  from public, anon, authenticated, service_role;

create function private.partner_book(p_org uuid, p_book text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', book.book_id,
    'title', book.approved_content->>'title',
    'description', book.approved_content->>'description',
    'chapters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', chapter.content->>'id',
        'title', chapter.content->>'title',
        'pages', coalesce((
          select jsonb_agg(case
            when coalesce(page.content->>'approval', 'approved') <> 'approved' then jsonb_build_object('approval', 'pending', 'paragraphs', '[]'::jsonb)
            else jsonb_build_object('paragraphs', page.content->'paragraphs')
          end order by page.ordinality)
          from jsonb_array_elements(chapter.content->'pages') with ordinality as page(content, ordinality)
        ), '[]'::jsonb),
        'workbook', case when book.study_enabled
          and jsonb_typeof(chapter.content->'workbook') = 'object'
          and coalesce(chapter.content->'workbook'->>'approval', 'approved') = 'approved'
          and not exists (
            select 1 from jsonb_array_elements(chapter.content->'pages') as page(content)
            where coalesce(page.content->>'approval', 'approved') <> 'approved'
          ) then jsonb_build_object(
            'questions', chapter.content->'workbook'->'questions',
            'blanks', chapter.content->'workbook'->'blanks',
            'declaration', chapter.content->'workbook'->>'declaration',
            'keyPoint', chapter.content->'workbook'->>'keyPoint',
            'sharePoint', chapter.content->'workbook'->>'sharePoint'
          )
        end
      ) order by chapter.ordinality)
      from jsonb_array_elements(book.approved_content->'chapters') with ordinality as chapter(content, ordinality)
    ), '[]'::jsonb)
  )
  from private.partner_books as book
  join private.partner_organizations() as organization on organization.id = book.organization_id
  where book.organization_id = p_org and book.book_id = p_book and book.approved_at is not null
$$;

create function private.partner_study_state(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_submission jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  book jsonb;
  chapter jsonb;
  position jsonb;
  target_chapter text;
  page_number integer;
  answers jsonb;
  notes text;
begin
  if actor is null or actor is distinct from p_actor then
    raise exception 'Study unavailable' using errcode = '42501';
  end if;
  book := private.partner_book(p_org, p_study);
  if book is null then
    raise exception 'Study unavailable' using errcode = '42501';
  end if;

  if p_chapter is not null then
    select content into chapter from jsonb_array_elements(book->'chapters') as candidate(content)
      where content->>'id' = p_chapter;
    if jsonb_typeof(chapter->'workbook') is distinct from 'object' then
      raise exception 'Workbook unavailable' using errcode = '42501';
    end if;
  end if;

  if p_submission is null then
    select jsonb_build_object('chapterId', progress.chapter_id, 'page', progress.page_index)
      into position
      from private.partner_study_positions as progress
      join lateral jsonb_array_elements(book->'chapters') as saved_chapter(content)
        on saved_chapter.content->>'id' = progress.chapter_id
        and progress.page_index < jsonb_array_length(saved_chapter.content->'pages')
      where progress.organization_id = p_org and progress.book_id = p_study and progress.user_id = actor;

    select saved.answers, saved.notes into answers, notes
      from private.partner_study_workbooks as saved
      where saved.organization_id = p_org and saved.book_id = p_study
        and saved.user_id = actor and saved.chapter_id = p_chapter;
    return jsonb_build_object('position', position, 'answers', coalesce(answers, '{}'::jsonb), 'notes', coalesce(notes, ''));
  end if;

  if jsonb_typeof(p_submission) is distinct from 'object' or octet_length(p_submission::text) > 262144 then
    raise exception 'Invalid study submission' using errcode = '22023';
  end if;

  if p_chapter is null then
    target_chapter := p_submission->>'chapterId';
    if p_submission - array['chapterId', 'page'] <> '{}'::jsonb
      or jsonb_typeof(p_submission->'chapterId') is distinct from 'string'
      or jsonb_typeof(p_submission->'page') is distinct from 'number'
      or (p_submission->>'page') !~ '^(0|[1-9][0-9]{0,5})$' then
      raise exception 'Invalid reading position' using errcode = '22023';
    end if;
    page_number := (p_submission->>'page')::integer;
    if not exists (
      select 1 from jsonb_array_elements(book->'chapters') as candidate(content)
      where candidate.content->>'id' = target_chapter
        and page_number < jsonb_array_length(candidate.content->'pages')
    ) then
      raise exception 'Invalid reading position' using errcode = '22023';
    end if;

    insert into private.partner_study_positions (organization_id, book_id, user_id, chapter_id, page_index)
      values (p_org, p_study, actor, target_chapter, page_number)
      on conflict (organization_id, book_id, user_id) do update set
        chapter_id = excluded.chapter_id, page_index = excluded.page_index, updated_at = now();
  else
    answers := p_submission->'answers';
    notes := p_submission->>'notes';
    if p_submission - array['answers', 'notes'] <> '{}'::jsonb
      or jsonb_typeof(answers) is distinct from 'object'
      or jsonb_typeof(p_submission->'notes') is distinct from 'string'
      or length(notes) > 10000 then
      raise exception 'Invalid workbook submission' using errcode = '22023';
    end if;
    if exists (
      select 1 from jsonb_each(answers) as answer
      where jsonb_typeof(answer.value) <> 'string' or length(answer.value #>> '{}') > 2000
        or case
          when answer.key ~ '^question-[1-9][0-9]{0,2}$' then
            substring(answer.key from 10)::integer > coalesce(jsonb_array_length(chapter->'workbook'->'questions'), 0)
          when answer.key ~ '^blank-[1-9][0-9]{0,2}$' then
            substring(answer.key from 7)::integer > coalesce(jsonb_array_length(chapter->'workbook'->'blanks'), 0)
          else true
        end
    ) then
      raise exception 'Invalid workbook submission' using errcode = '22023';
    end if;

    insert into private.partner_study_workbooks (organization_id, book_id, user_id, chapter_id, answers, notes)
      values (p_org, p_study, actor, p_chapter, answers, notes)
      on conflict (organization_id, book_id, user_id, chapter_id) do update set
        answers = excluded.answers, notes = excluded.notes, updated_at = now();
  end if;
  return jsonb_build_object('saved', true);
end;
$$;

create function private.partner_study_share(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_action text
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  book jsonb;
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor
    or (p_action in ('shared', 'opened')) is distinct from true then
    raise exception 'Study share unavailable' using errcode = '42501';
  end if;
  book := private.partner_book(p_org, p_study);
  if not exists (
    select 1 from jsonb_array_elements(book->'chapters') as chapter(content)
    where chapter.content->>'id' = p_chapter
      and chapter.content->'workbook'->>'sharePoint' in ('declaration', 'keyPoint')
  ) then
    raise exception 'Study share unavailable' using errcode = '42501';
  end if;
  insert into private.partner_study_share_counts (organization_id, book_id, chapter_id, event_day, action, event_count)
    values (p_org, p_study, p_chapter, (now() at time zone 'UTC')::date, p_action, 1)
    on conflict (organization_id, book_id, chapter_id, event_day, action) do update
      set event_count = partner_study_share_counts.event_count + 1;
  return true;
end;
$$;

create function public.partner_book(p_org uuid, p_book text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.partner_book(p_org, p_book)
$$;

create function public.partner_study_state(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_submission jsonb
) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.partner_study_state(p_org, p_study, p_chapter, p_actor, p_submission)
$$;

create function public.partner_study_share(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_action text
) returns boolean
language sql security invoker set search_path = '' as $$
  select private.partner_study_share(p_org, p_study, p_chapter, p_actor, p_action)
$$;

revoke all on function private.partner_book(uuid, text), public.partner_book(uuid, text),
  private.partner_study_state(uuid, text, text, uuid, jsonb), public.partner_study_state(uuid, text, text, uuid, jsonb),
  private.partner_study_share(uuid, text, text, uuid, text), public.partner_study_share(uuid, text, text, uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function private.partner_book(uuid, text), public.partner_book(uuid, text),
  private.partner_study_state(uuid, text, text, uuid, jsonb), public.partner_study_state(uuid, text, text, uuid, jsonb),
  private.partner_study_share(uuid, text, text, uuid, text), public.partner_study_share(uuid, text, text, uuid, text)
  to authenticated;
