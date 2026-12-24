-- Extend the service-only Connection Card transaction. Relatives are People,
-- never accounts, managers, invitations, additional visits or delivery contacts.
alter table private.guest_registrations
  add column if not exists attended_class_today boolean not null default false,
  add column if not exists family_fingerprint bytea;

-- Give the existing short-lived guest context an exact household scope. It is
-- private, tied to one backend + transaction, and never set by the browser.
alter table private.guest_intake_write_context add column if not exists household_id uuid;
alter table private.guest_intake_write_context add column registration_id uuid;

-- Preserve the existing staff audit constraints. Public-form household changes
-- are attributable to a registration, not a staff user. Keep their audit trail
-- private, with only the changed membership or marital status in the snapshots.
create table private.guest_card_household_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  registration_id uuid not null,
  household_id uuid not null,
  kind text not null check (kind in ('household_created','household_member_added','household_updated')),
  before_state jsonb,
  after_state jsonb not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key(organization_id,registration_id) references private.guest_registrations(organization_id,id),
  foreign key(organization_id,household_id) references public.households(organization_id,id)
);
alter table private.guest_card_household_events enable row level security;
revoke all on private.guest_card_household_events from public,anon,authenticated,service_role;
create index guest_card_household_history on private.guest_card_household_events(organization_id,household_id,created_at);
create index guest_card_registration_history on private.guest_card_household_events(organization_id,registration_id);

create function private.guest_household_write(p_row jsonb, p_old jsonb) returns boolean
language sql stable set search_path='' as $$
  select auth.uid() is null and exists (
    select 1 from private.guest_intake_write_context c
    where c.backend_id=pg_backend_pid() and c.transaction_id=txid_current_if_assigned()
      and c.organization_id=(p_row->>'organization_id')::uuid
      and c.household_id=coalesce(p_row->>'household_id',p_row->>'id')::uuid
      and case when p_old is null then
        not (p_row ? 'person_id') or (
          c.person_id=(p_row->>'person_id')::uuid and p_row->>'relationship' in ('adult','child')
          and not (p_row->>'is_family_manager')::boolean
        )
      else
        -- A later card can add a spouse to a kids-only household. Accept only
        -- that new spouse's link and a previously unspecified marital status.
        p_old->'marital_status'='null'::jsonb and p_row->>'marital_status'='married'
        and p_old - array['marital_status','updated_at','revision'] =
            p_row - array['marital_status','updated_at','revision']
        and exists (select 1 from private.member_intake_spouses s
          where s.organization_id=c.organization_id and s.household_id=c.household_id
            and s.spouse_person_id=c.person_id)
      end
  )
$$;

-- Preserve the household identity, archive, revision and staff/member checks.
create or replace function private.guard_household_write() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
begin
  if not private.guest_household_write(to_jsonb(new),case when tg_op='UPDATE' then to_jsonb(old) end) then
    if actor is null or not exists (
      select 1 from auth.users where id=actor and email_confirmed_at is not null and not coalesce(is_anonymous,false)
    ) then raise exception 'Verified staff required' using errcode='42501'; end if;
    if not private.member_intake_writing(new.organization_id) and (
      select count(*) from private.effective_staff_permissions
      where organization_id=new.organization_id and user_id=actor and revoked_at is null
        and permission in ('people.read','households.read','households.manage')
    )<>3 then raise exception 'Household management required' using errcode='42501'; end if;
  end if;
  if tg_op='UPDATE' and (new.organization_id<>old.organization_id or new.id<>old.id)
  then raise exception 'Identity cannot change' using errcode='42501'; end if;
  if tg_table_name='household_members' then
    if tg_op='UPDATE' and (new.person_id<>old.person_id or new.household_id<>old.household_id)
    then raise exception 'Membership identity cannot change' using errcode='42501'; end if;
    perform 1 from public.households where organization_id=new.organization_id
      and id=new.household_id and status='active' for update;
    if not found then raise exception 'Restore the household before changing members' using errcode='23514'; end if;
  else
    new.name:=btrim(new.name);
  end if;
  new.updated_at:=clock_timestamp();
  if tg_op='INSERT' then
    new.revision:=1;
    new.created_at:=new.updated_at;
  else
    new.revision:=old.revision+1;
    new.created_at:=old.created_at;
  end if;
  return new;
end $$;

create or replace function private.audit_household_write() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  kind_name text;
  previous jsonb := case when tg_op='UPDATE' then to_jsonb(old) end;
  current_row jsonb := to_jsonb(new);
  home uuid := coalesce((current_row->>'household_id')::uuid,new.id);
begin
  kind_name:=case when tg_table_name='households'
    then case when tg_op='INSERT' then 'household_created' else 'household_updated' end
    else case when tg_op='INSERT' then 'household_member_added' else 'household_member_updated' end end;
  if private.guest_household_write(current_row,previous) then
    insert into private.guest_card_household_events(
      organization_id,registration_id,household_id,kind,before_state,after_state)
    select new.organization_id,c.registration_id,home,kind_name,
      case when previous is not null then jsonb_build_object('marital_status',previous->'marital_status') end,
      case when tg_table_name='households' then jsonb_build_object('marital_status',current_row->'marital_status')
           else jsonb_build_object('person_id',current_row->'person_id','relationship',current_row->'relationship') end
    from private.guest_intake_write_context c where c.backend_id=pg_backend_pid() and c.transaction_id=txid_current()
      and c.organization_id=new.organization_id and c.household_id=home;
    if not found then raise exception 'Missing registration audit context' using errcode='42501'; end if;
  else
    if actor is null then raise exception 'Staff identity required' using errcode='42501'; end if;
    insert into public.organization_admin_events(organization_id,actor_user_id,subject_id,kind,before_state,after_state)
      values(new.organization_id,actor,home,kind_name,previous,current_row);
  end if;
  return new;
end $$;

create function private.guest_card_add_relative(p_org uuid, p_home uuid, p_first text, p_last text, p_age integer)
returns uuid language plpgsql set search_path='' as $$
declare
  relative uuid := gen_random_uuid();
begin
  update private.guest_intake_write_context set person_id=relative
    where backend_id=pg_backend_pid() and transaction_id=txid_current()
      and organization_id=p_org and household_id=p_home;
  -- On installations with Kids, its membership trigger deliberately skips
  -- service writes. On guest-only previews the child flag does not exist.
  if p_age is not null and exists (
    select 1 from pg_catalog.pg_attribute where attrelid='public.organization_people'::regclass
      and attname='is_child' and not attisdropped
  ) then
    insert into public.organization_people(organization_id,id,first_name,last_name,is_child)
      values(p_org,relative,p_first,p_last,true);
  else
    insert into public.organization_people(organization_id,id,first_name,last_name)
      values(p_org,relative,p_first,p_last);
  end if;
  insert into public.household_members(organization_id,household_id,person_id,relationship)
    values(p_org,p_home,relative,case when p_age is null then 'adult' else 'child' end);
  if p_age is not null then
    insert into private.member_intake_person_details(organization_id,person_id,age) values(p_org,relative,p_age);
  end if;
  return relative;
end $$;

create function private.guest_card_household(
  card private.guest_registrations, spouse text, kids jsonb, token_hash text
) returns void language plpgsql set search_path='' as $$
declare
  org uuid := card.organization_id;
  submitter uuid := card.person_id;
  owner_row public.organization_people;
  homes uuid[];
  home uuid;
  partner uuid;
  kid jsonb;
  child_name text;
  child_age integer;
  names_count integer;
  exact_count integer;
begin
  -- The base writer holds the People organization lock and has resolved the
  -- submitter. Never accept household IDs or person IDs from a public form.
  select * into strict owner_row from public.organization_people
    where organization_id=org and id=submitter for update;
  if (to_jsonb(owner_row)->>'is_child')::boolean or card.identity_resolution='review' then
    raise exception 'Guest family verification required' using errcode='42501';
  end if;
  select array_agg(m.household_id) into homes
    from public.household_members m where m.organization_id=org and m.person_id=submitter;
  home:=homes[1];

  -- A name/contact match alone cannot add relatives to any existing person,
  -- even when they have no linked account or current household.
  if card.identity_resolution<>'created' and not (
    card.requested_visit>1 and exists (
      select 1 from private.guest_intake_profiles g
      where g.organization_id=org and g.person_id=submitter and g.return_token_hash=token_hash
    )
  ) then raise exception 'Guest family verification required' using errcode='42501'; end if;
  if home is not null then
    perform 1 from public.households h join public.household_members m
      on m.organization_id=h.organization_id and m.household_id=h.id
      where h.organization_id=org and h.id=home and h.status='active'
        and m.person_id=submitter and m.active and m.relationship='adult'
        and (spouse is null or h.marital_status is distinct from 'not_married')
      for update;
    if not found or cardinality(homes)<>1 then
      raise exception 'Guest family verification required' using errcode='42501';
    end if;
  else
    home:=gen_random_uuid();
  end if;

  insert into private.guest_intake_write_context(backend_id,transaction_id,organization_id,person_id,household_id,registration_id)
    values(pg_backend_pid(),txid_current(),org,submitter,home,card.id);
  if homes is null then
    insert into public.households(organization_id,id,name,marital_status)
      values(org,home,owner_row.last_name||' Household',case when spouse is not null then 'married' end);
    insert into public.household_members(organization_id,household_id,person_id,relationship)
      values(org,home,submitter,'adult');
  end if;

  if spouse is not null then
    -- Only reuse an explicit spouse link in this household. Never search or
    -- attach a person elsewhere based on name alone.
    select p.id into partner from private.member_intake_spouses s
      join public.household_members m on m.organization_id=s.organization_id and m.household_id=s.household_id
      join public.organization_people p on p.organization_id=m.organization_id and p.id=m.person_id
      where s.organization_id=org and s.household_id=home
        and submitter in (s.primary_person_id,s.spouse_person_id)
        and p.id in (s.primary_person_id,s.spouse_person_id) and p.id<>submitter
        and m.active and m.relationship='adult' and lower(p.first_name||' '||p.last_name)=lower(spouse);
    if partner is null then
      if exists (select 1 from public.household_members m where m.organization_id=org
        and m.household_id=home and m.person_id<>submitter and m.relationship='adult')
      then raise exception 'Guest family verification required' using errcode='42501'; end if;
      partner:=private.guest_card_add_relative(org,home,split_part(spouse,' ',1),
        substr(spouse,strpos(spouse,' ')+1),null);
      insert into private.member_intake_spouses(organization_id,household_id,primary_person_id,spouse_person_id)
        values(org,home,submitter,partner);
      update public.households set marital_status='married'
        where organization_id=org and id=home and marital_status is null;
    end if;
  end if;

  for kid in select value from jsonb_array_elements(kids) loop
    child_name:=btrim(kid->>'firstName');
    child_age:=(kid->>'age')::integer;
    select count(*),count(*) filter (where m.active and d.age=child_age)
      into names_count,exact_count
      from public.household_members m
      join public.organization_people p on p.organization_id=m.organization_id and p.id=m.person_id
      left join private.member_intake_person_details d on d.organization_id=p.organization_id and d.person_id=p.id
      where m.organization_id=org and m.household_id=home and m.relationship='child'
        and lower(p.first_name)=lower(child_name);
    if names_count=0 or (homes is null and exact_count=0) then
      -- People requires a surname. The card collects only a child's first name.
      perform private.guest_card_add_relative(org,home,child_name,owner_row.last_name,child_age);
    elsif exact_count<>1 then
      raise exception 'Guest family verification required' using errcode='42501';
    end if;
  end loop;
  delete from private.guest_intake_write_context
    where backend_id=pg_backend_pid() and transaction_id=txid_current();
end $$;

-- Keep the established visit, matching, tags, prayer and delivery logic in
-- the same transaction. No service caller may bypass the family replay check.
alter function private.record_guest_intake(jsonb) rename to record_guest_intake_base;
create function private.record_guest_intake(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  spouse text := nullif(btrim(regexp_replace(p_payload->>'spouseName','[[:space:]]+',' ','g')),'');
  kids jsonb := coalesce(p_payload->'kids','[]'::jsonb);
  attended boolean;
  fingerprint bytea;
  receipt jsonb;
  card private.guest_registrations;
begin
  if (p_payload ? 'spouseName' and jsonb_typeof(p_payload->'spouseName')<>'string')
    or length(spouse)>100 or strpos(spouse,' ')=0 or jsonb_typeof(kids)<>'array'
    or (p_payload ? 'attendedClassToday' and jsonb_typeof(p_payload->'attendedClassToday')<>'boolean')
  then raise exception 'Invalid guest family' using errcode='22023'; end if;
  if jsonb_array_length(kids)>20 or exists (
    select 1 from jsonb_array_elements(kids) kid
    where jsonb_typeof(kid->'firstName') is distinct from 'string'
      or length(btrim(kid->>'firstName')) not between 1 and 100
      or jsonb_typeof(kid->'age') is distinct from 'number'
      or (kid->>'age') !~ '^(0|[1-9][0-9]?|1[01][0-9]|120)$'
  ) or exists (
    select 1 from jsonb_array_elements(kids) kid
      group by lower(btrim(kid->>'firstName')),kid->>'age' having count(*)>1
  ) then raise exception 'Invalid guest children' using errcode='22023'; end if;
  attended:=coalesce((p_payload->>'attendedClassToday')::boolean,false);
  if spouse is not null or kids<>'[]'::jsonb or attended then
    fingerprint:=sha256(convert_to(jsonb_build_array(spouse,kids,attended)::text,'UTF8'));
  end if;

  receipt:=private.record_guest_intake_base(p_payload);
  select * into strict card from private.guest_registrations where id=(receipt->>'registrationId')::uuid;
  if (receipt->>'replayed')::boolean then
    if card.family_fingerprint is distinct from fingerprint then
      raise exception 'Guest request already used' using errcode='23505';
    end if;
    return receipt;
  end if;
  if fingerprint is not null then
    update private.guest_registrations set family_fingerprint=fingerprint,attended_class_today=attended
      where id=card.id;
    if spouse is not null or kids<>'[]'::jsonb then
      perform private.guest_card_household(card,spouse,kids,p_payload->>'returnTokenHash');
    end if;
  end if;
  return receipt;
end $$;

-- The new RPC name makes a family submission fail closed against an old DB.
create or replace function public.record_guest_intake(p_payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select private.record_guest_intake(p_payload) $$;
create function public.record_guest_card_family(p_payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select private.record_guest_intake(p_payload) $$;
revoke all on function private.guest_household_write(jsonb,jsonb),
  private.guest_card_add_relative(uuid,uuid,text,text,integer),
  private.guest_card_household(private.guest_registrations,text,jsonb,text),
  private.record_guest_intake_base(jsonb),private.record_guest_intake(jsonb),public.record_guest_card_family(jsonb)
  from public,anon,authenticated,service_role;
grant execute on function private.record_guest_intake(jsonb),public.record_guest_card_family(jsonb) to service_role;
