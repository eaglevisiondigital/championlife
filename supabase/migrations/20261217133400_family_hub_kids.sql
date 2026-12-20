-- Family Hub curriculum only. The two tables have no direct API access.
-- Each church owns its branding, plan, content selection and weekly schedule.
create table private.family_kids_settings (
  organization_id uuid primary key references public.organizations(id),
  brand_name text not null default 'Kids' check (brand_name ~ '[^[:space:]]' and length(brand_name) <= 80),
  logo text not null default 'none' check (logo in ('none','lion','crown')),
  color text not null default '#215f61' check (color ~ '^#[a-fA-F0-9]{6}$'),
  timezone text not null default 'UTC',
  tier text not null default 'own' check (tier in ('home','own','dustin','custom')),
  pack text not null default 'own' check (pack in ('own','dustin','custom')),
  check (tier = 'home' or (logo = 'none' and tier = pack))
);

create table private.family_kids_weeks (
  organization_id uuid not null references private.family_kids_settings(organization_id),
  starts_on date not null check (isfinite(starts_on)),
  published boolean not null default false,
  version integer not null default 1 check (version > 0),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  edited_by uuid references auth.users(id) on delete set null,
  edited_at timestamptz not null default statement_timestamp(),
  primary key (organization_id, starts_on)
);

alter table private.family_kids_settings enable row level security;
alter table private.family_kids_weeks enable row level security;
revoke all on private.family_kids_settings, private.family_kids_weeks from public, anon, authenticated, service_role;

-- The first tenant gets its own settings only. No sample lesson or instructor data.
insert into private.family_kids_settings (organization_id, brand_name, logo, color, timezone, tier, pack)
select id, 'Champion Kids', 'lion', '#1265a8', 'America/Chicago', 'home', 'custom'
from public.organizations where slug = 'champion-life' and kind = 'church';

-- Preserve exact text (especially Bible quotations). Never synthesize, merge or
-- substitute a translation. Missing fields are permitted in unpublished drafts.
create function private.family_kids_string(p_value jsonb, p_limit integer, p_required boolean)
returns boolean language sql immutable set search_path = '' as $$
  select case when p_value is null then not p_required
    else jsonb_typeof(p_value) = 'string' and length(p_value #>> '{}') <= p_limit
      and (not p_required or (p_value #>> '{}') ~ '[^[:space:]]') end
$$;

create function private.family_kids_content(p_input jsonb, p_publish boolean)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  doc jsonb := '{"series":"","unit":"","title":"","summary":"","recap":"","activity":"","questions":[],"verses":[],"playlists":[],"games":[]}'::jsonb
               || (p_input - array['starts_on','version','published']);
  item jsonb;
begin
  if doc - array['series','unit','title','summary','recap','activity','questions','verses','playlists','games'] <> '{}'
     or not private.family_kids_string(doc->'series',120,p_publish)
     or not private.family_kids_string(doc->'unit',80,p_publish)
     or not private.family_kids_string(doc->'title',160,p_publish)
     or not private.family_kids_string(doc->'summary',2000,p_publish)
     or not private.family_kids_string(doc->'recap',6000,p_publish)
     or not private.family_kids_string(doc->'activity',2000,p_publish) then
    raise exception 'Check the series, unit, lesson, recap and activity.' using errcode = '22023';
  end if;

  if jsonb_typeof(doc->'questions') <> 'array' or jsonb_typeof(doc->'verses') <> 'array'
     or jsonb_typeof(doc->'playlists') <> 'array' or jsonb_typeof(doc->'games') <> 'array' then
    raise exception 'Check your question, verse, playlist and game lists.' using errcode = '22023';
  end if;
  if jsonb_array_length(doc->'questions') > 3 or (p_publish and jsonb_array_length(doc->'questions') < 2)
     or exists (select 1 from jsonb_array_elements(doc->'questions') q where not private.family_kids_string(q,400,p_publish)) then
    raise exception 'Add two or three discussion questions of up to 400 characters each.' using errcode = '22023';
  end if;

  if jsonb_array_length(doc->'verses') > 7 or (p_publish and (jsonb_array_length(doc->'verses') < 2 or
      (select count(distinct lower(btrim(v->>'text'))) from jsonb_array_elements(doc->'verses') v) <> jsonb_array_length(doc->'verses'))) then
    raise exception 'Add two to seven different verses for the daily rotation.' using errcode = '22023';
  end if;
  for item in select value from jsonb_array_elements(doc->'verses') loop
    if jsonb_typeof(item) <> 'object' or item - array['reference','translation','text'] <> '{}'
       or not private.family_kids_string(item->'reference',100,p_publish)
       or not private.family_kids_string(item->'translation',80,p_publish)
       or not private.family_kids_string(item->'text',2000,p_publish) then
      raise exception 'Each verse needs its reference, translation and exact text.' using errcode = '22023';
    end if;
  end loop;

  if jsonb_array_length(doc->'playlists') > 8 or (p_publish and jsonb_array_length(doc->'playlists') = 0) then
    raise exception 'Add one to eight class playlists.' using errcode = '22023';
  end if;
  for item in select value from jsonb_array_elements(doc->'playlists') loop
    if jsonb_typeof(item) <> 'object' or item - array['name','url'] <> '{}'
       or not private.family_kids_string(item->'name',100,p_publish)
       or not private.family_kids_string(item->'url',500,p_publish)
       or (coalesce(item->>'url','') <> '' and item->>'url' !~ '^https://open[.]spotify[.]com/playlist/[a-zA-Z0-9]{22}([?][^#[:space:]]+)?$') then
      raise exception 'Enter a class name and an open.spotify.com playlist link.' using errcode = '22023';
    end if;
  end loop;

  if (p_publish and jsonb_array_length(doc->'games') = 0)
     or exists (select 1 from jsonb_array_elements(doc->'games') g
                where jsonb_typeof(g) <> 'string' or (g #>> '{}') not in ('scramble','puzzle'))
     or (select count(distinct g) from jsonb_array_elements(doc->'games') g) <> jsonb_array_length(doc->'games') then
    raise exception 'Choose a game for this week. Select each game once.' using errcode = '22023';
  end if;
  return doc;
end
$$;

-- Only the content and schedule metadata can leave the database.
create function private.family_kids_week(w private.family_kids_weeks)
returns jsonb language sql immutable strict set search_path = '' as $$
  select w.content || jsonb_build_object('starts_on',w.starts_on,'published',w.published,'version',w.version)
$$;

create function private.family_kids(p_organization text, p_action text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  tenant public.organizations;
  settings private.family_kids_settings;
  member_id uuid;
  admin boolean;
  today date;
  start_day date;
  publish_week boolean;
  expected_version integer;
  lesson jsonb;
  result jsonb;
begin
  -- Never infer the church from an email, an earlier visit, or a payload field.
  select o.* into tenant from public.organizations o
    where o.kind = 'church' and (o.slug = p_organization or o.id::text = lower(p_organization))
    order by (o.slug = p_organization) desc limit 1;
  if actor is null or tenant.id is null or not exists (
      select 1 from auth.users u where u.id = actor and u.email_confirmed_at is not null
      and not u.is_anonymous and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    ) then
    raise exception 'Family Hub access required.' using errcode = '42501';
  end if;
  admin := (private.people_chain_staff_consistent(tenant.id, actor)
            and private.has_staff_permission(tenant.id, 'staff.manage'))
           or private.classroom_staff_role(tenant.id, actor) is not distinct from 'admin';
  if admin is not true then
    member_id := private.verified_member_person(tenant.id, actor);
    if p_action is distinct from 'current' or member_id is null or not exists (
      select 1 from public.household_members m
      join public.households h on (h.organization_id,h.id) = (m.organization_id,m.household_id)
      where m.organization_id = tenant.id and m.person_id = member_id and m.active and h.status = 'active'
    ) then
      raise exception 'Family Hub access required.' using errcode = '42501';
    end if;
  end if;
  if p_action is null or p_action not in ('current','manage','settings','save')
     or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text) > 160000
     or (p_action in ('current','manage') and p_payload <> '{}') then
    raise exception 'Invalid Kids request.' using errcode = '22023';
  end if;

  if p_action in ('save','settings') then
    -- Serialize publication decisions per organization, including first setup.
    insert into private.family_kids_settings (organization_id) values (tenant.id)
      on conflict (organization_id) do nothing;
    select * into settings from private.family_kids_settings where organization_id = tenant.id for update;
  else
    select * into settings from private.family_kids_settings where organization_id = tenant.id;
    if not found then
      -- Reading an unconfigured church never writes data or borrows a tenant's branding.
      settings := row(tenant.id,'Kids','none','#215f61','UTC','own','own')::private.family_kids_settings;
    end if;
  end if;

  if p_action = 'settings' then
    if p_payload - array['brand_name','logo','color','timezone','tier','pack'] <> '{}'
       or not private.family_kids_string(p_payload->'brand_name',80,true)
       or (p_payload->>'color' ~ '^#[a-fA-F0-9]{6}$') is not true
       or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_payload->>'timezone')
       or (p_payload->>'logo' in ('none','lion','crown')) is not true
       or (p_payload->>'pack' in ('dustin','own','custom')) is not true
       or (p_payload->>'tier' in ('home','dustin','own','custom')) is not true
       or ((p_payload->>'tier' = 'home') <> (settings.tier = 'home'))
       or (settings.tier <> 'home' and (p_payload->>'logo' <> 'none' or p_payload->>'tier' <> p_payload->>'pack')) then
      raise exception 'Check the name, logo, color, time zone and plan for this church.' using errcode = '22023';
    end if;
    update private.family_kids_settings set brand_name = p_payload->>'brand_name', logo = p_payload->>'logo',
      color = p_payload->>'color', timezone = p_payload->>'timezone', tier = p_payload->>'tier', pack = p_payload->>'pack'
      where organization_id = tenant.id returning * into settings;
  elsif p_action = 'save' then
    if (p_payload->>'starts_on' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') is not true
       or (p_payload ? 'published' and jsonb_typeof(p_payload->'published') <> 'boolean')
       or (p_payload ? 'version' and (jsonb_typeof(p_payload->'version') <> 'number'
          or p_payload->>'version' !~ '^[0-9]{1,9}$')) then
      raise exception 'Choose a week start date and publication status.' using errcode = '22023';
    end if;
    start_day := (p_payload->>'starts_on')::date;
    expected_version := coalesce((p_payload->>'version')::integer,0);
    publish_week := coalesce((p_payload->>'published')::boolean,false);
    lesson := private.family_kids_content(p_payload, publish_week);
    if publish_week and exists (
      select 1 from private.family_kids_weeks w where w.organization_id = tenant.id and w.published
        and w.starts_on between start_day - 6 and start_day + 6 and w.starts_on <> start_day
    ) then
      raise exception 'Another published week overlaps these dates. Choose a different start date.' using errcode = '22023';
    end if;
    if expected_version = 0 then
      insert into private.family_kids_weeks (organization_id,starts_on,published,content,edited_by)
      values (tenant.id,start_day,publish_week,lesson,actor) on conflict do nothing;
    else
      update private.family_kids_weeks set content = lesson, published = publish_week,
        version = version + 1, edited_by = actor, edited_at = statement_timestamp()
      where organization_id = tenant.id and starts_on = start_day and version = expected_version;
    end if;
    if not found then
      raise exception 'This week changed. Refresh and reopen it before saving.' using errcode = '40001';
    end if;
  end if;

  -- No date override. Local calendar days keep weeks intact across DST changes.
  today := (statement_timestamp() at time zone settings.timezone)::date;
  result := jsonb_build_object('organization_id',tenant.id,'slug',tenant.slug,'name',tenant.name,
    'settings',to_jsonb(settings) - 'organization_id','can_manage',admin,'today',today,
    'week',(select private.family_kids_week(w) from private.family_kids_weeks w
            where w.organization_id = tenant.id and w.published and w.starts_on between today - 6 and today));
  if admin and p_action <> 'current' then
    result := result || jsonb_build_object('weeks',(
      select coalesce(jsonb_agg(private.family_kids_week(w) order by w.starts_on desc),'[]'::jsonb)
      from private.family_kids_weeks w where w.organization_id = tenant.id
    ));
  end if;
  return result;
end
$$;

create function public.family_kids(p_organization text, p_action text default 'current', p_payload jsonb default '{}')
returns jsonb language sql security invoker set search_path = '' as $$
  select private.family_kids(p_organization, p_action, p_payload)
$$;

revoke all on function private.family_kids_string(jsonb,integer,boolean), private.family_kids_content(jsonb,boolean),
  private.family_kids_week(private.family_kids_weeks), private.family_kids(text,text,jsonb), public.family_kids(text,text,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function private.family_kids(text,text,jsonb), public.family_kids(text,text,jsonb) to authenticated;
notify pgrst, 'reload schema';
