-- Apply only through the reviewed sermon notes release procedure.
begin;

create table private.sermon_notes_booklets (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 160),
  service_date date not null check (service_date between date '0001-01-01' and date '9999-12-31'),
  service_type text not null check (service_type in ('sunday', 'wednesday')),
  title text not null check (length(btrim(title)) between 1 and 200),
  speaker text not null check (length(btrim(speaker)) between 1 and 120),
  booklet bytea not null check (octet_length(booklet) between 1 and 2097152),
  publication_id bigint generated always as identity,
  published_at timestamptz not null default clock_timestamp(),
  published_by uuid,
  request_id uuid,
  check ((published_by is null) = (request_id is null)),
  unique (published_by, request_id)
);

create index sermon_notes_archive_order
  on private.sermon_notes_booklets (service_type, service_date desc, publication_id desc);

create table private.sermon_notes_current (
  singleton boolean primary key check (singleton),
  slug text references private.sermon_notes_booklets (slug)
);

insert into private.sermon_notes_current (singleton) values (true);

alter table private.sermon_notes_booklets enable row level security;
alter table private.sermon_notes_current enable row level security;
revoke all on private.sermon_notes_booklets, private.sermon_notes_current
  from public, anon, authenticated, service_role;

create function private.sermon_notes_entry(
  p_slug text, p_service_date date, p_service_type text, p_title text, p_speaker text
) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'slug', p_slug, 'serviceDate', to_char(p_service_date, 'YYYY-MM-DD'),
    'serviceType', p_service_type, 'title', p_title, 'speaker', p_speaker,
    'href', '/booklets/' || p_slug || '/'
  )
$$;

create function private.sermon_notes_decode(p_booklet_base64 text) returns bytea
language plpgsql immutable set search_path = '' as $$
declare
  booklet_bytes bytea;
begin
  if p_booklet_base64 is null or length(p_booklet_base64) not between 4 and 2796204 then
    raise exception 'Booklet must contain between 1 byte and 2 MiB' using errcode = '22023';
  end if;

  booklet_bytes := decode(p_booklet_base64, 'base64');
  if octet_length(booklet_bytes) not between 1 and 2097152 then
    raise exception 'Booklet must contain between 1 byte and 2 MiB' using errcode = '22023';
  end if;
  return booklet_bytes;
end;
$$;

create function public.sermon_notes_can_manage() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organizations as organization
    where organization.slug = 'champion-life'
      and private.has_staff_permission(organization.id, 'sermon_notes.manage')
  )
$$;

create function public.sermon_notes_publish(
  p_service_date date, p_service_type text, p_title text, p_speaker text,
  p_booklet_base64 text, p_request_id uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  title_text text := btrim(p_title);
  speaker_text text := btrim(p_speaker);
  booklet_bytes bytea;
  slug_stem text;
  new_slug text;
  existing private.sermon_notes_booklets;
begin
  if not public.sermon_notes_can_manage() then
    raise exception 'Sermon notes manage permission required' using errcode = '42501';
  end if;
  if p_request_id is null or p_service_date is null
    or p_service_date not between date '0001-01-01' and date '9999-12-31'
    or p_service_type is null or p_service_type not in ('sunday', 'wednesday')
    or title_text is null or length(title_text) not between 1 and 200
    or speaker_text is null or length(speaker_text) not between 1 and 120
  then
    raise exception 'Invalid sermon notes details' using errcode = '22023';
  end if;
  booklet_bytes := private.sermon_notes_decode(p_booklet_base64);

  -- Serialize publication and migration so the catalog cannot point at a partial upload.
  perform 1 from private.sermon_notes_current where singleton for update;
  select * into existing from private.sermon_notes_booklets
    where published_by = actor and request_id = p_request_id;
  if found then
    if (existing.service_date, existing.service_type, existing.title, existing.speaker, existing.booklet)
      is distinct from (p_service_date, p_service_type, title_text, speaker_text, booklet_bytes)
    then
      raise exception 'Submission ID already used for different sermon notes' using errcode = '23505';
    end if;
    return private.sermon_notes_entry(
      existing.slug, existing.service_date, existing.service_type, existing.title, existing.speaker
    );
  end if;

  slug_stem := trim(both '-' from left(regexp_replace(lower(title_text) collate "C", '[^a-z0-9]+', '-', 'g'), 120));
  slug_stem := coalesce(nullif(slug_stem, ''), 'sermon-notes');
  -- A generated suffix also keeps a new upload separate from existing static booklet paths.
  new_slug := slug_stem || '-' || gen_random_uuid()::text;

  insert into private.sermon_notes_booklets
    (slug, service_date, service_type, title, speaker, booklet, published_by, request_id)
    values (new_slug, p_service_date, p_service_type, title_text, speaker_text, booklet_bytes, actor, p_request_id);
  update private.sermon_notes_current set slug = new_slug where singleton;
  return private.sermon_notes_entry(new_slug, p_service_date, p_service_type, title_text, speaker_text);
end;
$$;

create function public.sermon_notes_catalog() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  RETENTION_PER_TYPE constant integer := 6;
  result jsonb;
begin
  with current_entry as (
    select b.slug, b.service_date, b.service_type, b.title, b.speaker
    from private.sermon_notes_current as c
    join private.sermon_notes_booklets as b on b.slug = c.slug
    where c.singleton
  ), ranked as (
    select b.slug, b.service_date, b.service_type, b.title, b.speaker, b.publication_id,
      row_number() over (
        partition by b.service_type order by b.service_date desc, b.publication_id desc
      ) as service_rank
    from private.sermon_notes_booklets as b
    where not exists (select 1 from current_entry as c where c.slug = b.slug)
  )
  select jsonb_build_object(
    'current', (select private.sermon_notes_entry(slug, service_date, service_type, title, speaker) from current_entry),
    'archive', coalesce((
      select jsonb_agg(
        private.sermon_notes_entry(slug, service_date, service_type, title, speaker)
        order by service_date desc, publication_id desc
      )
      from ranked where service_rank <= RETENTION_PER_TYPE
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

create function public.sermon_notes_booklet(p_slug text) returns text
language sql stable security definer set search_path = '' as $$
  select encode(booklet, 'base64') from private.sermon_notes_booklets where slug = p_slug
$$;

create function public.sermon_notes_seed(p_entries jsonb, p_current_slug text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  entry jsonb;
  entry_slug text;
  entry_date date;
  entry_type text;
  entry_title text;
  entry_speaker text;
  entry_booklet bytea;
  existing private.sermon_notes_booklets;
  prior_current text;
begin
  if jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception 'Seed entries must be an array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_entries) not between 1 and 25 or p_current_slug is null
    or not exists (select 1 from jsonb_array_elements(p_entries) as e where e->>'slug' = p_current_slug)
  then
    raise exception 'Seed must include the verified current booklet' using errcode = '22023';
  end if;

  select slug into prior_current from private.sermon_notes_current where singleton for update;
  for entry in select value from jsonb_array_elements(p_entries) loop
    entry_slug := entry->>'slug';
    entry_date := (entry->>'serviceDate')::date;
    entry_type := entry->>'serviceType';
    entry_title := entry->>'title';
    entry_speaker := entry->>'speaker';
    entry_booklet := private.sermon_notes_decode(entry->>'bookletBase64');
    select * into existing from private.sermon_notes_booklets where slug = entry_slug;
    if found then
      if (existing.service_date, existing.service_type, existing.title, existing.speaker, existing.booklet)
        is distinct from (entry_date, entry_type, entry_title, entry_speaker, entry_booklet)
      then
        raise exception 'Seed conflicts with an existing booklet (%)', entry_slug using errcode = '23505';
      end if;
    else
      insert into private.sermon_notes_booklets (slug, service_date, service_type, title, speaker, booklet)
        values (entry_slug, entry_date, entry_type, entry_title, entry_speaker, entry_booklet);
    end if;
  end loop;

  if prior_current is null then
    update private.sermon_notes_current set slug = p_current_slug where singleton;
  end if;
  return public.sermon_notes_catalog();
end;
$$;

revoke all on function private.sermon_notes_entry(text, date, text, text, text),
  private.sermon_notes_decode(text) from public, anon, authenticated, service_role;
revoke all on function public.sermon_notes_can_manage(),
  public.sermon_notes_publish(date, text, text, text, text, uuid), public.sermon_notes_catalog(),
  public.sermon_notes_booklet(text), public.sermon_notes_seed(jsonb, text)
  from public, anon, authenticated, service_role;

grant execute on function public.sermon_notes_can_manage(),
  public.sermon_notes_publish(date, text, text, text, text, uuid) to authenticated;
grant execute on function public.sermon_notes_catalog(), public.sermon_notes_booklet(text) to anon, authenticated;
grant execute on function public.sermon_notes_seed(jsonb, text) to service_role;

commit;
