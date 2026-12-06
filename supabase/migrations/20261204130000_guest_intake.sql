-- Champion Life Connection Card. The public server calls one service-only transaction.
create table private.guest_intake_profiles (
  organization_id uuid not null,
  person_id uuid not null,
  visit_number smallint not null check (visit_number between 1 and 3),
  street_address text,
  city text,
  state text,
  postal_code text,
  gender text check (gender in ('Male','Female')),
  local_area text check (local_area in ('Yes','No','Moving Here')),
  return_token_hash text check (return_token_hash ~ '^[a-f0-9]{64}$'),
  primary key (organization_id, person_id),
  unique (organization_id, return_token_hash),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);

create table private.guest_registrations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  person_id uuid not null,
  request_id uuid not null,
  request_fingerprint bytea not null,
  requested_visit smallint not null check (requested_visit between 1 and 3),
  visit_number smallint not null check (visit_number between requested_visit and 3),
  classification text generated always as (
    case when visit_number=1 then 'first_time_guest' else 'returning_guest' end
  ) stored,
  visit_classification text generated always as (
    case visit_number when 1 then 'first_visit' when 2 then 'second_visit' else 'third_visit' end
  ) stored,
  identity_resolution text not null check (identity_resolution in ('created','matched','review')),
  issued_return_token boolean not null default false,
  first_name text,
  last_name text,
  email text,
  phone text,
  street_address text,
  city text,
  state text,
  postal_code text,
  interests text[] not null,
  gender text check (gender in ('Male','Female')),
  notes text,
  local_area text check (local_area in ('Yes','No','Moving Here')),
  submitted_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, request_id),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id)
);
create index guest_registrations_person
  on private.guest_registrations(organization_id, person_id, submitted_at desc);

create table private.guest_prayer_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  registration_id uuid not null,
  request_text text,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, registration_id),
  foreign key (organization_id, registration_id) references private.guest_registrations(organization_id, id)
);

create table private.guest_prayer_routes (
  organization_id uuid not null,
  prayer_request_id uuid not null,
  recipient_key text not null check (recipient_key in ('tania_deer','pastor_danielle','pastor_roddy')),
  recipient_name text not null,
  status text not null default 'assigned' check (status in ('assigned','acknowledged')),
  created_at timestamptz not null default now(),
  primary key (organization_id, prayer_request_id, recipient_key),
  foreign key (organization_id, prayer_request_id) references private.guest_prayer_requests(organization_id, id)
);
create index guest_prayer_routes_recipient
  on private.guest_prayer_routes(organization_id, recipient_key, status, created_at);

create table private.guest_team_notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  registration_id uuid not null,
  recipient_key text not null default 'guest_team' check (recipient_key = 'guest_team'),
  status text not null default 'pending' check (status in ('pending','acknowledged')),
  created_at timestamptz not null default now(),
  unique (organization_id, registration_id),
  foreign key (organization_id, registration_id) references private.guest_registrations(organization_id, id)
);
create index guest_team_notifications_status
  on private.guest_team_notifications(organization_id, status, created_at);

-- A private context limits the canonical trigger exception to the same backend,
-- transaction and person. A null person is used only for seeding the fixed tag vocabulary.
create table private.guest_intake_write_context (
  backend_id integer not null,
  transaction_id bigint not null,
  organization_id uuid not null,
  person_id uuid,
  allow_contact_update boolean not null default false,
  primary key (backend_id, transaction_id)
);

alter table private.guest_intake_profiles enable row level security;
alter table private.guest_registrations enable row level security;
alter table private.guest_prayer_requests enable row level security;
alter table private.guest_prayer_routes enable row level security;
alter table private.guest_team_notifications enable row level security;
alter table private.guest_intake_write_context enable row level security;
revoke all on private.guest_intake_profiles, private.guest_registrations, private.guest_prayer_requests, private.guest_prayer_routes,
  private.guest_team_notifications, private.guest_intake_write_context from public, anon, authenticated, service_role;

create function private.guest_intake_writing(p_org uuid, p_person uuid, p_contact_update boolean default false) returns boolean
language sql stable set search_path='' as $$
  select exists (
    select 1 from private.guest_intake_write_context
    where backend_id=pg_backend_pid() and transaction_id=txid_current_if_assigned()
      and organization_id=p_org and person_id is not distinct from p_person
      and (not p_contact_update or allow_contact_update)
  )
$$;

create function private.guest_interest_labels() returns text[]
language sql immutable set search_path='' as $$
  select array['Volunteering','Small Groups','Youth Ministry','Children''s Ministry',
    'Prayer Request','I''m New','Women''s Ministry','Men''s Ministry']
$$;

revoke all on function private.guest_intake_writing(uuid,uuid,boolean), private.guest_interest_labels()
  from public, anon, authenticated, service_role;

-- Keep canonical audit rows without assigning a public form submission to a staff account.
alter table public.organization_admin_events alter column actor_user_id drop not null;
alter table public.organization_admin_events add column source text not null default 'staff';
alter table public.organization_admin_events add constraint organization_admin_events_source_actor_check check (
  (source='staff' and actor_user_id is not null)
  or (source='guest_intake' and actor_user_id is null and kind in ('person_created','person_updated','person_relationship'))
);
alter table public.organization_tag_events alter column actor_user_id drop not null;
alter table public.organization_tag_events add column source text not null default 'staff';
alter table public.organization_tag_events add constraint organization_tag_events_source_actor_check check (
  (source='staff' and actor_user_id is not null)
  or (source='guest_intake' and actor_user_id is null and kind in ('department_created','tag_created','tag_assigned'))
);

create or replace function private.guard_person_write() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  intake boolean := private.member_intake_writing(new.organization_id);
begin
  if tg_op='INSERT' then
    if not intake and not (new.user_id is null and private.guest_intake_writing(new.organization_id,new.id)) and not (
      private.has_staff_permission(new.organization_id,'people.read')
      and private.has_staff_permission(new.organization_id,'people.create')
    ) then raise exception 'Access denied' using errcode='42501'; end if;
  else
    if not intake and not private.guest_intake_writing(old.organization_id,old.id,true) and not (
      private.person_permission(old.organization_id,old.id,'people.read')
      and private.person_permission(old.organization_id,old.id,'people.update')
    ) then raise exception 'Access denied' using errcode='42501'; end if;
    if new.organization_id<>old.organization_id or new.id<>old.id
      or (new.user_id is distinct from old.user_id and
        not (intake and old.user_id is null and new.user_id is not null and new.user_id=auth.uid()))
    then raise exception 'Identity cannot change' using errcode='42501'; end if;
  end if;
  new.first_name:=btrim(new.first_name);
  new.last_name:=btrim(new.last_name);
  new.updated_at:=clock_timestamp();
  return new;
end $$;

create or replace function private.audit_person_write() returns trigger language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 audit_source text := 'staff';
begin
 if private.guest_intake_writing(new.organization_id,new.id,tg_op='UPDATE') then
  actor := null;
  audit_source := 'guest_intake';
 elsif actor is null then
  raise exception 'Staff identity required' using errcode='42501';
 end if;
 insert into public.organization_admin_events(organization_id,actor_user_id,source,subject_id,kind,before_state,after_state) values(new.organization_id,actor,audit_source,new.id,case when tg_op='INSERT' then 'person_created' else 'person_updated' end,case when tg_op='UPDATE' then jsonb_build_object('first_name',old.first_name,'last_name',old.last_name,'email',old.email,'phone',old.phone) else null end,jsonb_build_object('first_name',new.first_name,'last_name',new.last_name,'email',new.email,'phone',new.phone));
 return new;
end $$;

create or replace function private.guard_tag_write() returns trigger language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 dept uuid;
 guest_intake boolean;
begin
 if tg_table_name='organization_person_tags' then
  guest_intake := new.active and private.guest_intake_writing(new.organization_id,new.person_id);
 else
  guest_intake := tg_op='INSERT' and private.guest_intake_writing(new.organization_id,null);
 end if;
 if not guest_intake then
  if actor is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then raise exception 'Verified staff required' using errcode='42501'; end if;
  if (select count(*) from private.effective_staff_permissions where organization_id=new.organization_id and user_id=actor and revoked_at is null and permission in ('people.read','tags.read','tags.manage'))<>3 then raise exception 'Tag management required' using errcode='42501'; end if;
 end if;
 if tg_op='UPDATE' and (new.id<>old.id or new.organization_id<>old.organization_id) then raise exception 'Identity cannot change' using errcode='42501'; end if;
 if tg_table_name='organization_departments' then
  new.name:=btrim(new.name);
  if new.leader_user_id is not null then
   if not exists(select 1 from auth.users where id=new.leader_user_id and email_confirmed_at is not null and not coalesce(is_anonymous,false)) or
    (select count(*) from private.effective_staff_permissions where organization_id=new.organization_id and user_id=new.leader_user_id and revoked_at is null and permission in ('people.read','followup.read'))<>2 then
    raise exception 'Choose an eligible verified department leader' using errcode='23514';
   end if;
  end if;
 elsif tg_table_name='organization_tags' then
  new.name:=btrim(new.name);new.task_title:=btrim(new.task_title);
  -- Active tag changes serialize with department archival.
  if new.active then
   perform 1 from public.organization_departments where organization_id=new.organization_id and id=new.department_id and active for update;
   if not found then raise exception 'Active department required' using errcode='23514'; end if;
  end if;
 else
  if tg_op='UPDATE' then
   if new.person_id<>old.person_id or new.tag_id<>old.tag_id then raise exception 'Assignment identity cannot change' using errcode='42501'; end if;
   if new.active=old.active then return null; end if; -- unchanged assignment produces no event
  end if;
  if new.active then
   select department_id into dept from public.organization_tags where organization_id=new.organization_id and id=new.tag_id and active for update;
   if not found then raise exception 'Active tag required' using errcode='23514'; end if;
   perform 1 from public.organization_departments where organization_id=new.organization_id and id=dept and active for update;
   if not found then raise exception 'Active department required' using errcode='23514'; end if;
  end if;
 end if;
 new.updated_at:=clock_timestamp();
 if tg_op='INSERT' then new.created_at:=new.updated_at;new.revision:=1;
 else new.created_at:=old.created_at;new.revision:=old.revision+1;end if;
 return new;
end $$;

create or replace function private.audit_tag_write() returns trigger language plpgsql security definer set search_path='' as $$
declare
 event_kind text;
 event_person uuid;
 guest_intake boolean;
begin
 event_kind:=case tg_table_name
 when 'organization_departments' then case when tg_op='INSERT' then 'department_created' else 'department_updated' end
 when 'organization_tags' then case when tg_op='INSERT' then 'tag_created' else 'tag_updated' end
 else case when new.active then 'tag_assigned' else 'tag_removed' end end;
 if tg_table_name='organization_person_tags' then event_person := new.person_id; end if;
 guest_intake := private.guest_intake_writing(new.organization_id,event_person);
 insert into public.organization_tag_events(organization_id,actor_user_id,source,subject_id,kind,before_state,after_state)
 values(new.organization_id,case when guest_intake then null else auth.uid() end,
   case when guest_intake then 'guest_intake' else 'staff' end,new.id,event_kind,case when tg_op='UPDATE' then to_jsonb(old) else null end,to_jsonb(new));
 return new;
end $$;

-- Existing staff rules require an eligible staff execution actor. Public
-- Connection Card assignments record only tags and the explicit intake routes.
drop trigger enqueue_tag_workflow on public.organization_tag_events;
create trigger enqueue_tag_workflow after insert on public.organization_tag_events
  for each row when (new.source='staff') execute function private.enqueue_tag_workflow();

do $$
declare
  org uuid;
  department uuid;
begin
  select id into strict org from public.organizations where slug='champion-life';
  perform pg_advisory_xact_lock(hashtextextended(org::text,0));
  insert into private.guest_intake_write_context(backend_id,transaction_id,organization_id)
    values (pg_backend_pid(),txid_current(),org);

  if exists (
    select 1 from unnest(private.guest_interest_labels()) as wanted(label)
    where not exists (
      select 1 from public.organization_tags tag
      where tag.organization_id=org and lower(btrim(tag.name))=lower(wanted.label)
    )
  ) then
    select id into department from public.organization_departments
      where organization_id=org and lower(btrim(name))='guest intake interests';
    if department is null then
      insert into public.organization_departments(organization_id,name)
        values (org,'Guest Intake Interests') returning id into department;
    end if;

    insert into public.organization_tags(organization_id,department_id,name)
      select org,department,wanted.label from unnest(private.guest_interest_labels()) as wanted(label)
      where not exists (
        select 1 from public.organization_tags tag
        where tag.organization_id=org and lower(btrim(tag.name))=lower(wanted.label)
      )
      on conflict (organization_id,lower(btrim(name))) do nothing;
  end if;

  delete from private.guest_intake_write_context
    where backend_id=pg_backend_pid() and transaction_id=txid_current();
end $$;

create function private.record_guest_intake(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  org uuid;
  request_key uuid;
  fingerprint bytea;
  prior private.guest_registrations;
  prior_visit smallint;
  requested_visit smallint;
  recorded_visit smallint;
  person uuid;
  relationship_id uuid;
  registration uuid;
  prayer uuid;
  notification uuid;
  assigned_tags integer;
  matches uuid[];
  compatible_matches uuid[];
  contact_match_count bigint;
  resolution text := 'matched';
  submitted_first text := nullif(btrim(p_payload->>'firstName'),'');
  submitted_last text := nullif(btrim(p_payload->>'lastName'),'');
  submitted_email text := nullif(lower(btrim(p_payload->>'email')),'');
  submitted_phone text := nullif(btrim(p_payload->>'phone'),'');
  submitted_street text := nullif(btrim(p_payload->>'street'),'');
  submitted_city text := nullif(btrim(p_payload->>'city'),'');
  submitted_state text := nullif(btrim(p_payload->>'state'),'');
  submitted_zip text := nullif(btrim(p_payload->>'zip'),'');
  submitted_gender text := nullif(btrim(p_payload->>'gender'),'');
  submitted_notes text := nullif(btrim(p_payload->>'notes'),'');
  submitted_local text := nullif(btrim(p_payload->>'localArea'),'');
  phone_key text := private.member_intake_phone(submitted_phone);
  selected_interests text[];
  wants_prayer boolean;
  new_token_hash text := nullif(p_payload->>'newReturnTokenHash','');
  submitted_token_hash text := nullif(p_payload->>'returnTokenHash','');
  returning_with_token boolean := false;
  issue_token boolean;
begin
  if jsonb_typeof(p_payload) is distinct from 'object'
    or coalesce(p_payload->>'requestId','') !~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
    or jsonb_typeof(p_payload->'visitNumber') is distinct from 'number'
    or coalesce(p_payload->>'visitNumber','') not in ('1','2','3')
    or jsonb_typeof(p_payload->'interests') is distinct from 'array'
    or jsonb_typeof(p_payload->'wantsPrayer') is distinct from 'boolean'
    or (p_payload->>'visitNumber'='1' and (submitted_first is null or submitted_last is null))
    or length(submitted_first)>100 or length(submitted_last)>100
    or length(submitted_email)>320 or (submitted_email is not null and submitted_email !~ '^[^@[:space:]]+@[^@[:space:]]+$')
    or length(submitted_phone)>40 or length(submitted_street)>240 or length(submitted_city)>100
    or length(submitted_state)>100 or length(submitted_zip)>24 or length(submitted_notes)>5000
    or submitted_gender not in ('Male','Female') or submitted_local not in ('Yes','No','Moving Here')
    or new_token_hash !~ '^[a-f0-9]{64}$' or submitted_token_hash !~ '^[a-f0-9]{64}$'
  then
    raise exception 'Invalid guest intake' using errcode='22023';
  end if;

  if jsonb_array_length(p_payload->'interests') > 8 or exists (
    select 1 from jsonb_array_elements_text(p_payload->'interests') as submitted(label)
    where submitted.label is null or not (submitted.label=any(private.guest_interest_labels()))
  ) then
    raise exception 'Invalid guest interests' using errcode='22023';
  end if;

  select coalesce(array_agg(label order by position),'{}') into selected_interests
  from unnest(private.guest_interest_labels()) with ordinality as allowed(label,position)
  where (p_payload->'interests') ? allowed.label;

  request_key := (p_payload->>'requestId')::uuid;
  requested_visit := (p_payload->>'visitNumber')::smallint;
  wants_prayer := 'Prayer Request'=any(selected_interests) or (p_payload->>'wantsPrayer')::boolean;
  fingerprint := sha256(convert_to(jsonb_build_array(
    submitted_first,submitted_last,submitted_email,submitted_phone,submitted_street,submitted_city,submitted_state,
    submitted_zip,selected_interests,submitted_gender,submitted_notes,submitted_local,wants_prayer,requested_visit
  )::text,'UTF8'));
  if phone_key !~ '^[+]?[0-9]{7,15}$' then phone_key := null; end if;

  select id into strict org from public.organizations where slug='champion-life';
  -- Shared with the People workspace, Member Intake and Dream Team application.
  perform pg_advisory_xact_lock(hashtextextended(org::text,0));

  select * into prior from private.guest_registrations r
    where r.organization_id=org and r.request_id=request_key;
  if found then
    if prior.request_fingerprint <> fingerprint then
      raise exception 'Guest request already used' using errcode='23505';
    end if;
    select id into notification from private.guest_team_notifications
      where organization_id=org and registration_id=prior.id;
    select id into prayer from private.guest_prayer_requests
      where organization_id=org and registration_id=prior.id;
    return jsonb_build_object(
      'personId',prior.person_id,'registrationId',prior.id,'prayerRequestId',prayer,
      'guestTeamNotificationId',notification,'visitNumber',prior.visit_number,
      'issueReturnToken',prior.issued_return_token,'replayed',true
    );
  end if;

  if requested_visit>1 and submitted_token_hash is not null then
    select profile.person_id into person from private.guest_intake_profiles profile
    where profile.organization_id=org and profile.return_token_hash=submitted_token_hash;
    returning_with_token := found;
  end if;

  if not returning_with_token then
    -- Corroborate the name with a known contact channel. A new contact channel
    -- can fill a gap only when no other person matched either submitted channel.
    with candidates as (
      select p.id,
        lower(btrim(p.first_name))=lower(submitted_first) and lower(btrim(p.last_name))=lower(submitted_last) as same_name,
        coalesce(lower(btrim(p.email))=submitted_email,false) as same_email,
        coalesce(private.member_intake_phone(p.phone)=phone_key,false) as same_phone,
        nullif(btrim(p.email),'') is null as missing_email,
        private.member_intake_phone(p.phone) is null as missing_phone
      from public.organization_people p
      where p.organization_id=org and (
        (p.email is not null and lower(btrim(p.email))=submitted_email)
        or (p.phone is not null and private.member_intake_phone(p.phone)=phone_key)
      )
    )
    select
      array_agg(id) filter (where same_name and (submitted_email is null or same_email)
        and (phone_key is null or same_phone)),
      array_agg(id) filter (where same_name and (submitted_email is null or same_email or missing_email)
        and (phone_key is null or same_phone or missing_phone)),
      count(*)
    into matches, compatible_matches, contact_match_count from candidates;

    if cardinality(matches)=1 then
      person := matches[1];
    elsif contact_match_count=1 and cardinality(compatible_matches)=1 then
      person := compatible_matches[1];
    elsif requested_visit>1 then
      raise exception 'Guest match required' using errcode='42501';
    else
      person := gen_random_uuid();
      resolution := case when contact_match_count=0 then 'created' else 'review' end;
    end if;
  end if;

  select profile.visit_number into prior_visit from private.guest_intake_profiles profile
    where profile.organization_id=org and profile.person_id=person;
  recorded_visit := greatest(requested_visit,prior_visit);
  issue_token := resolution='created' and new_token_hash is not null;

  insert into private.guest_intake_write_context(backend_id,transaction_id,organization_id,person_id,allow_contact_update)
    values (pg_backend_pid(),txid_current(),org,person,resolution='matched' and requested_visit>1);

  if resolution<>'matched' then
    insert into public.organization_people(id,organization_id,first_name,last_name,email,phone)
      values (person,org,submitted_first,submitted_last,submitted_email,submitted_phone);
  elsif returning_with_token and requested_visit>1 then
    update public.organization_people p set
      first_name=coalesce(submitted_first,p.first_name), last_name=coalesce(submitted_last,p.last_name),
      email=coalesce(submitted_email,p.email), phone=coalesce(submitted_phone,p.phone)
    where p.organization_id=org and p.id=person and (
      (submitted_first is not null and submitted_first is distinct from p.first_name)
      or (submitted_last is not null and submitted_last is distinct from p.last_name)
      or (submitted_email is not null and submitted_email is distinct from p.email)
      or (submitted_phone is not null and submitted_phone is distinct from p.phone)
    );
  elsif requested_visit>1 then
    update public.organization_people p set
      email=coalesce(nullif(btrim(p.email),''),submitted_email),
      phone=case when private.member_intake_phone(p.phone) is null and phone_key is not null
        then submitted_phone else p.phone end
    where p.organization_id=org and p.id=person and (
      (nullif(btrim(p.email),'') is null and submitted_email is not null)
      or (private.member_intake_phone(p.phone) is null and phone_key is not null)
    );
  end if;

  insert into private.guest_intake_profiles as profile (
    organization_id,person_id,visit_number,street_address,city,state,postal_code,gender,local_area,return_token_hash
  ) values (
    org,person,recorded_visit,submitted_street,submitted_city,submitted_state,submitted_zip,submitted_gender,
    submitted_local,case when issue_token then new_token_hash end
  ) on conflict (organization_id,person_id) do update set
    visit_number=excluded.visit_number,
    street_address=coalesce(excluded.street_address,profile.street_address), city=coalesce(excluded.city,profile.city),
    state=coalesce(excluded.state,profile.state), postal_code=coalesce(excluded.postal_code,profile.postal_code),
    gender=coalesce(excluded.gender,profile.gender), local_area=coalesce(excluded.local_area,profile.local_area)
  where requested_visit>1;

  insert into public.person_organization_relationships(organization_id,person_id,relationship)
    select org,person,'guest' where not exists (
      select 1 from public.person_organization_relationships r
      where r.organization_id=org and r.person_id=person and r.relationship='guest'
        and r.active and r.effective_at<=now() and (r.expires_at is null or r.expires_at>now())
    ) returning id into relationship_id;
  if relationship_id is not null then
    insert into public.organization_admin_events(organization_id,source,subject_id,kind,after_state)
      values (org,'guest_intake',person,'person_relationship',
        jsonb_build_object('id',relationship_id,'relationship','guest','active',true));
  end if;

  select count(*) into assigned_tags from public.organization_tags tag
    join public.organization_departments department
      on department.organization_id=tag.organization_id and department.id=tag.department_id
    where tag.organization_id=org and tag.active and department.active
      and lower(btrim(tag.name))=any(array(select lower(label) from unnest(selected_interests) as selected(label)));
  if assigned_tags <> cardinality(selected_interests) then
    raise exception 'Guest interest tags are unavailable' using errcode='55000';
  end if;

  insert into public.organization_person_tags(organization_id,person_id,tag_id)
    select org,person,tag.id from public.organization_tags tag
    where tag.organization_id=org
      and lower(btrim(tag.name))=any(array(select lower(label) from unnest(selected_interests) as selected(label)))
    on conflict (person_id,tag_id) do update set active=true where not organization_person_tags.active;

  insert into private.guest_registrations(
    organization_id,person_id,request_id,request_fingerprint,requested_visit,visit_number,identity_resolution,
    issued_return_token,first_name,last_name,email,phone,
    street_address,city,state,postal_code,interests,gender,notes,local_area
  ) values (
    org,person,request_key,fingerprint,requested_visit,recorded_visit,resolution,issue_token,
    submitted_first,submitted_last,submitted_email,submitted_phone,
    submitted_street,submitted_city,submitted_state,submitted_zip,selected_interests,submitted_gender,
    case when not wants_prayer then submitted_notes end,submitted_local
  ) returning id into registration;

  if wants_prayer then
    insert into private.guest_prayer_requests(organization_id,registration_id,request_text)
      values (org,registration,submitted_notes) returning id into prayer;
    insert into private.guest_prayer_routes(organization_id,prayer_request_id,recipient_key,recipient_name)
      values (org,prayer,'tania_deer','Tania Deer'), (org,prayer,'pastor_danielle','Pastor Danielle'),
        (org,prayer,'pastor_roddy','Pastor Roddy');
  end if;

  if requested_visit=1 and prior_visit is null then
    insert into private.guest_team_notifications(organization_id,registration_id)
      values (org,registration) returning id into notification;
  end if;

  delete from private.guest_intake_write_context
    where backend_id=pg_backend_pid() and transaction_id=txid_current();

  return jsonb_build_object(
    'personId',person,'registrationId',registration,'prayerRequestId',prayer,
    'guestTeamNotificationId',notification,'visitNumber',recorded_visit,
    'issueReturnToken',issue_token,'replayed',false
  );
end $$;

create function public.record_guest_intake(p_payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  select private.record_guest_intake(p_payload)
$$;
revoke all on function private.record_guest_intake(jsonb), public.record_guest_intake(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function private.record_guest_intake(jsonb), public.record_guest_intake(jsonb) to service_role;

create function private.guest_intake_prefill(p_token_hash text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'firstName',person.first_name,'lastName',person.last_name,'email',person.email,'phone',person.phone,
    'street',profile.street_address,'city',profile.city,'state',profile.state,'zip',profile.postal_code,
    'gender',profile.gender,'localArea',profile.local_area
  )
  from private.guest_intake_profiles profile
  join public.organizations org on org.id=profile.organization_id and org.slug='champion-life'
  join public.organization_people person on person.organization_id=profile.organization_id and person.id=profile.person_id
  where p_token_hash ~ '^[a-f0-9]{64}$' and profile.return_token_hash=p_token_hash
$$;

create function public.guest_intake_prefill(p_token_hash text) returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.guest_intake_prefill(p_token_hash)
$$;
revoke all on function private.guest_intake_prefill(text), public.guest_intake_prefill(text)
  from public, anon, authenticated, service_role;
grant execute on function private.guest_intake_prefill(text), public.guest_intake_prefill(text) to service_role;
