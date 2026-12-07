-- A course can use approved text even while its shelf copy awaits separate approval.
alter table private.partner_books add column study_only boolean not null default false;

create or replace function private.partner_book(p_org uuid, p_book text) returns jsonb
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
  ) || case when book.approved_content->>'format' = 'manuscript'
    then jsonb_build_object('format', 'manuscript') else '{}'::jsonb end
  from private.partner_books as book
  join private.partner_organizations() as organization on organization.id = book.organization_id
  where book.organization_id = p_org and book.book_id = p_book and book.approved_at is not null
$$;

create function private.partner_shelf_book(p_org uuid, p_book text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.partner_book(p_org, p_book)
  from private.partner_books as book
  where book.organization_id = p_org and book.book_id = p_book and not book.study_only
$$;

create function public.partner_shelf_book(p_org uuid, p_book text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.partner_shelf_book(p_org, p_book)
$$;

revoke all on function private.partner_shelf_book(uuid, text), public.partner_shelf_book(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function private.partner_shelf_book(uuid, text), public.partner_shelf_book(uuid, text)
  to authenticated;
