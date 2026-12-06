-- Pending manuscripts are a separate channel. An operator loads them into a
-- private preview database and explicitly assigns existing tenant participants.
create table private.partner_book_reviews (
  organization_id uuid not null,
  book_id text not null,
  content jsonb not null,
  primary key (organization_id, book_id),
  foreign key (organization_id, book_id) references private.partner_books on delete cascade,
  check ((
    jsonb_typeof(content) = 'object'
    and jsonb_typeof(content->'chapters') = 'array'
    and jsonb_typeof(content->'title') = 'string'
    and content->>'approval' in ('Pending David’s approval', 'COMPILED / PENDING David’s approval')
  ) is true)
);

create table private.partner_book_reviewers (
  organization_id uuid not null,
  book_id text not null,
  user_id uuid not null,
  primary key (organization_id, book_id, user_id),
  foreign key (organization_id, book_id) references private.partner_book_reviews on delete cascade,
  foreign key (organization_id, user_id) references public.portal_account_links(organization_id, user_id) on delete cascade
);

alter table private.partner_book_reviews enable row level security;
alter table private.partner_book_reviewers enable row level security;
revoke all on private.partner_book_reviews, private.partner_book_reviewers
  from public, anon, authenticated, service_role;

-- Preserve existing state in the approved channel and isolate review activity.
alter table private.partner_study_positions
  add column review_mode boolean not null default false,
  drop constraint partner_study_positions_pkey,
  add primary key (organization_id, book_id, user_id, review_mode);
alter table private.partner_study_workbooks
  add column review_mode boolean not null default false,
  drop constraint partner_study_workbooks_pkey,
  add primary key (organization_id, book_id, user_id, chapter_id, review_mode);
alter table private.partner_study_share_counts
  add column review_mode boolean not null default false,
  drop constraint partner_study_share_counts_pkey,
  add primary key (organization_id, book_id, chapter_id, event_day, action, review_mode);

create function private.partner_book_review(p_org uuid, p_book text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', review.book_id,
    'title', review.content->>'title',
    'description', review.content->>'description',
    'approval', review.content->>'approval',
    'review', true,
    'chapters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', chapter.content->>'id',
        'title', chapter.content->>'title',
        'pages', coalesce((
          select jsonb_agg(jsonb_build_object(
            'approval', review.content->>'approval',
            'paragraphs', page.content->'paragraphs'
          ) order by page.ordinality)
          from jsonb_array_elements(chapter.content->'pages') with ordinality as page(content, ordinality)
        ), '[]'::jsonb),
        'workbook', jsonb_build_object(
          'questions', chapter.content->'workbook'->'questions',
          'blanks', chapter.content->'workbook'->'blanks',
          'declaration', chapter.content->'workbook'->>'declaration',
          'keyPoint', chapter.content->'workbook'->>'keyPoint',
          'sharePoint', chapter.content->'workbook'->>'sharePoint'
        )
      ) order by chapter.ordinality)
      from jsonb_array_elements(review.content->'chapters') with ordinality as chapter(content, ordinality)
    ), '[]'::jsonb)
  )
  from private.partner_book_reviews as review
  join private.partner_books as book using (organization_id, book_id)
  join private.partner_book_reviewers as reviewer using (organization_id, book_id)
  join private.partner_organizations() as organization on organization.id = review.organization_id
  where review.organization_id = p_org and review.book_id = p_book and book.study_enabled
    and reviewer.user_id = (select auth.uid())
$$;

create function public.partner_book_review(p_org uuid, p_book text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.partner_book_review(p_org, p_book)
$$;

create function private.partner_study_state_for(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_submission jsonb, p_review boolean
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
  book := case when p_review then private.partner_book_review(p_org, p_study)
    else private.partner_book(p_org, p_study) end;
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
      where progress.organization_id = p_org and progress.book_id = p_study and progress.user_id = actor
        and progress.review_mode = p_review;

    select saved.answers, saved.notes into answers, notes
      from private.partner_study_workbooks as saved
      where saved.organization_id = p_org and saved.book_id = p_study
        and saved.user_id = actor and saved.chapter_id = p_chapter and saved.review_mode = p_review;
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

    insert into private.partner_study_positions (organization_id, book_id, user_id, chapter_id, page_index, review_mode)
      values (p_org, p_study, actor, target_chapter, page_number, p_review)
      on conflict (organization_id, book_id, user_id, review_mode) do update set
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

    insert into private.partner_study_workbooks (organization_id, book_id, user_id, chapter_id, answers, notes, review_mode)
      values (p_org, p_study, actor, p_chapter, answers, notes, p_review)
      on conflict (organization_id, book_id, user_id, chapter_id, review_mode) do update set
        answers = excluded.answers, notes = excluded.notes, updated_at = now();
  end if;
  return jsonb_build_object('saved', true);
end;
$$;

create function private.partner_study_share_for(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_action text, p_review boolean
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  book jsonb;
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor
    or (p_action in ('shared', 'opened')) is distinct from true then
    raise exception 'Study share unavailable' using errcode = '42501';
  end if;
  book := case when p_review then private.partner_book_review(p_org, p_study)
    else private.partner_book(p_org, p_study) end;
  if not exists (
    select 1 from jsonb_array_elements(book->'chapters') as chapter(content)
    where chapter.content->>'id' = p_chapter
      and chapter.content->'workbook'->>'sharePoint' in ('declaration', 'keyPoint')
  ) then
    raise exception 'Study share unavailable' using errcode = '42501';
  end if;
  insert into private.partner_study_share_counts (organization_id, book_id, chapter_id, event_day, action, event_count, review_mode)
    values (p_org, p_study, p_chapter, (now() at time zone 'UTC')::date, p_action, 1, p_review)
    on conflict (organization_id, book_id, chapter_id, event_day, action, review_mode) do update
      set event_count = partner_study_share_counts.event_count + 1;
  return true;
end;
$$;

create or replace function private.partner_study_state(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_submission jsonb
) returns jsonb
language sql security definer set search_path = '' as $$
  select private.partner_study_state_for(p_org, p_study, p_chapter, p_actor, p_submission, false)
$$;

create or replace function private.partner_study_share(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_action text
) returns boolean
language sql security definer set search_path = '' as $$
  select private.partner_study_share_for(p_org, p_study, p_chapter, p_actor, p_action, false)
$$;

create function private.partner_study_review_state(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_submission jsonb
) returns jsonb
language sql security definer set search_path = '' as $$
  select private.partner_study_state_for(p_org, p_study, p_chapter, p_actor, p_submission, true)
$$;

create function private.partner_study_review_share(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_action text
) returns boolean
language sql security definer set search_path = '' as $$
  select private.partner_study_share_for(p_org, p_study, p_chapter, p_actor, p_action, true)
$$;

create function public.partner_study_review_state(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_submission jsonb
) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.partner_study_review_state(p_org, p_study, p_chapter, p_actor, p_submission)
$$;

create function public.partner_study_review_share(
  p_org uuid, p_study text, p_chapter text, p_actor uuid, p_action text
) returns boolean
language sql security invoker set search_path = '' as $$
  select private.partner_study_review_share(p_org, p_study, p_chapter, p_actor, p_action)
$$;

revoke all on function private.partner_study_state_for(uuid, text, text, uuid, jsonb, boolean),
  private.partner_study_share_for(uuid, text, text, uuid, text, boolean),
  private.partner_book_review(uuid, text), public.partner_book_review(uuid, text),
  private.partner_study_review_state(uuid, text, text, uuid, jsonb),
  public.partner_study_review_state(uuid, text, text, uuid, jsonb),
  private.partner_study_review_share(uuid, text, text, uuid, text),
  public.partner_study_review_share(uuid, text, text, uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function private.partner_book_review(uuid, text), public.partner_book_review(uuid, text),
  private.partner_study_review_state(uuid, text, text, uuid, jsonb),
  public.partner_study_review_state(uuid, text, text, uuid, jsonb),
  private.partner_study_review_share(uuid, text, text, uuid, text),
  public.partner_study_review_share(uuid, text, text, uuid, text)
  to authenticated;
