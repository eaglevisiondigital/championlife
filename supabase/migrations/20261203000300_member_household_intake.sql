-- Intake revises the existing tenant person and household rows in one transaction.
-- Household invitations are claims by a separately authenticated, verified email.
create table private.member_intake_invitations (
  organization_id uuid not null,
  person_id uuid not null,
  email text not null,
  invited_by uuid not null references auth.users(id),
  household_id uuid not null,
  designate_manager boolean not null default false,
  declined_at timestamptz,
  primary key (organization_id, person_id),
  unique (organization_id, email),
  foreign key (organization_id, person_id) references public.organization_people(organization_id, id),
  foreign key (organization_id, household_id) references public.households(organization_id, id),
  foreign key (household_id, person_id) references public.household_members(household_id, person_id)
);

create table private.member_intake_spouses (
  organization_id uuid not null,
  household_id uuid not null,
  primary_person_id uuid not null,
  spouse_person_id uuid not null,
  primary key (organization_id, household_id),
  foreign key (organization_id, household_id) references public.households(organization_id, id),
  foreign key (household_id, primary_person_id) references public.household_members(household_id, person_id),
  foreign key (household_id, spouse_person_id) references public.household_members(household_id, person_id),
  check (primary_person_id <> spouse_person_id)
);

-- Private trigger authorization exists only for the duration of one checked RPC.
-- Both the backend and transaction must match, and no client can insert a scope.
create table private.member_intake_write_context (
  backend_id integer not null,
  transaction_id bigint not null,
  organization_id uuid not null,
  actor_user_id uuid not null,
  primary key (backend_id, transaction_id)
);

alter table private.member_intake_invitations enable row level security;
alter table private.member_intake_spouses enable row level security;
alter table private.member_intake_write_context enable row level security;
revoke all on private.member_intake_invitations, private.member_intake_spouses,
  private.member_intake_write_context from public, anon, authenticated;

create function private.member_intake_writing(p_org uuid) returns boolean
language sql stable set search_path='' as $$
  select exists (
    select 1 from private.member_intake_write_context
    where backend_id=pg_backend_pid() and transaction_id=txid_current_if_assigned()
      and organization_id=p_org and actor_user_id=auth.uid()
  )
$$;

create or replace function private.guard_person_write() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  intake boolean := private.member_intake_writing(new.organization_id);
begin
  if tg_op='INSERT' then
    if not intake and not (
      private.has_staff_permission(new.organization_id,'people.read')
      and private.has_staff_permission(new.organization_id,'people.create')
    ) then raise exception 'Access denied' using errcode='42501'; end if;
  else
    if not intake and not (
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

create or replace function private.guard_household_write() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null or not exists (
    select 1 from auth.users where id=actor and email_confirmed_at is not null and not coalesce(is_anonymous,false)
  ) then raise exception 'Verified staff required' using errcode='42501'; end if;
  if not private.member_intake_writing(new.organization_id) and (
    select count(*) from private.effective_staff_permissions
    where organization_id=new.organization_id and user_id=actor and revoked_at is null
      and permission in ('people.read','households.read','households.manage')
  )<>3 then raise exception 'Household management required' using errcode='42501'; end if;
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

create function private.member_intake_staff(p_org uuid) returns boolean
language sql stable set search_path='' as $$
  select private.people_chain_staff_consistent(p_org,auth.uid())
    and private.has_staff_permission(p_org,'people.read')
    and private.has_staff_permission(p_org,'households.read')
    and private.has_staff_permission(p_org,'households.manage')
    and (private.has_staff_permission(p_org,'people.create') or private.has_staff_permission(p_org,'people.update'))
$$;

create function private.member_intake_phone(p_phone text) returns text
language sql immutable set search_path='' as $$
  select nullif(regexp_replace(p_phone,'[^0-9+]','','g'),'')
$$;

create index member_intake_people_email on public.organization_people (organization_id, lower(btrim(email)))
  where email is not null;
create index member_intake_people_phone on public.organization_people (organization_id, private.member_intake_phone(phone))
  where phone is not null;

create function private.member_intake_contact(p_data jsonb, p_email_required boolean) returns jsonb
language plpgsql immutable set search_path='' as $$
declare
  first_name text := nullif(btrim(p_data->>'first_name'),'');
  last_name text := nullif(btrim(p_data->>'last_name'),'');
  email text := nullif(lower(btrim(p_data->>'email')),'');
  phone text := nullif(btrim(p_data->>'phone'),'');
begin
  if jsonb_typeof(p_data) is distinct from 'object' or first_name is null or last_name is null
    or length(first_name)>100 or length(last_name)>100
    or (p_email_required and email is null)
    or length(email)>320 or email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or (phone is not null and (length(phone)>40
      or not coalesce(private.member_intake_phone(phone) ~ '^([+])?[0-9]{7,15}$',false)))
  then raise exception 'Enter valid names and contact information' using errcode='22023'; end if;
  return jsonb_build_object('first_name',first_name,'last_name',last_name,'email',email,'phone',phone);
end $$;

-- Reconcile tenant-local email/phone only. A documented shared home number
-- can be used by spouses with distinct email addresses.
create function private.member_intake_match(p_org uuid, p_data jsonb, p_exclude uuid, p_household uuid, p_known uuid) returns uuid
language plpgsql stable set search_path='' as $$
declare
  contact_ids uuid[];
  email_id uuid;
  candidate uuid;
  searched_email text := p_data->>'email';
  searched_phone text := private.member_intake_phone(p_data->>'phone');
begin
  select array_agg(p.id), (min(p.id::text) filter(where lower(btrim(p.email))=searched_email))::uuid
    into contact_ids,email_id
  from public.organization_people p
  where p.organization_id=p_org and p.id is distinct from p_exclude
    and ((p.email is not null and lower(btrim(p.email))=searched_email)
      or (p.phone is not null and private.member_intake_phone(p.phone)=searched_phone));
  if coalesce(cardinality(contact_ids),0)<=1 then
    if email_id is null and contact_ids[1] is distinct from p_known and searched_email is not null and exists (
      select 1 from public.organization_people p
      where p.organization_id=p_org and p.id=contact_ids[1] and (p.email is not null or p.user_id is not null
        or exists (select 1 from public.portal_account_links l where l.organization_id=p_org and l.person_id=p.id))
    ) then raise exception 'Contact details require staff reconciliation' using errcode='23505'; end if;
    return contact_ids[1];
  end if;
  if email_id is not null then
    foreach candidate in array contact_ids loop
      if candidate<>email_id and not exists (
        select 1 from public.organization_people p
        join public.household_members other on other.organization_id=p.organization_id
          and other.person_id=p.id and other.relationship='adult'
        join public.household_members matched on matched.organization_id=other.organization_id
          and matched.household_id=other.household_id and matched.person_id=email_id and matched.relationship='adult'
        join public.households h on h.organization_id=other.organization_id and h.id=other.household_id and h.status='active'
        where p.organization_id=p_org and p.id=candidate and p.email is not null
          and lower(btrim(p.email))<>searched_email and (p_household is null or h.id=p_household)
      ) then raise exception 'Contact details require staff reconciliation' using errcode='23505'; end if;
    end loop;
    return email_id;
  end if;
  raise exception 'Contact details require staff reconciliation' using errcode='23505';
end $$;

create function private.member_intake_person(p_org uuid, p_id uuid, p_data jsonb, p_staff boolean)
returns uuid language plpgsql set search_path='' as $$
declare
  result uuid;
begin
  if p_id is null then
    if p_staff and not private.has_staff_permission(p_org,'people.create')
    then raise exception 'People create permission required' using errcode='42501'; end if;
    insert into public.organization_people(organization_id,first_name,last_name,email,phone)
    values (p_org,p_data->>'first_name',p_data->>'last_name',p_data->>'email',p_data->>'phone')
      returning id into result;
  else
    if p_staff and not (
      private.person_permission(p_org,p_id,'people.read') and private.person_permission(p_org,p_id,'people.update')
    ) then raise exception 'People update permission required' using errcode='42501'; end if;
    update public.organization_people
    set first_name=p_data->>'first_name',last_name=p_data->>'last_name',
      email=coalesce(p_data->>'email',email),phone=coalesce(p_data->>'phone',phone)
    where organization_id=p_org and id=p_id returning id into result;
    if not found then raise exception 'Contact unavailable' using errcode='42501'; end if;
  end if;
  return result;
end $$;

create function private.member_intake_household_of(p_org uuid, p_person uuid) returns uuid
language plpgsql stable set search_path='' as $$
declare
  memberships uuid[];
begin
  select array_agg(m.household_id) into memberships
  from public.household_members m join public.households h
    on h.organization_id=m.organization_id and h.id=m.household_id and h.status='active'
  where m.organization_id=p_org and m.person_id=p_person and m.active;
  if cardinality(memberships)>1
  then raise exception 'Household membership requires staff reconciliation' using errcode='23505'; end if;
  return memberships[1];
end $$;

-- Called only by the verified user for their own person. Historical differences
-- between directory, portal and contact identities require staff reconciliation.
create function private.member_intake_link_self(p_org uuid,p_person uuid,p_actor uuid) returns void
language plpgsql set search_path='' as $$
declare
  link public.portal_account_links;
  new_link uuid;
begin
  select * into link from public.portal_account_links
  where organization_id=p_org and (user_id=p_actor or person_id=p_person);
  if exists (
    select 1 from public.portal_account_links
    where organization_id=p_org and (user_id=p_actor or person_id=p_person)
      and (user_id<>p_actor or person_id<>p_person or not active)
  ) or exists (
    select 1 from public.organization_people
    where organization_id=p_org and (
      (user_id=p_actor and id<>p_person) or (id=p_person and user_id is not null and user_id<>p_actor)
    )
  ) or exists (
    select 1 from public.organization_staff_directory
    where organization_id=p_org and (
      (person_id=p_person and user_id<>p_actor)
      or (user_id=p_actor and person_id is distinct from p_person)
    )
  ) then raise exception 'Account requires staff reconciliation' using errcode='42501'; end if;
  update public.organization_people set user_id=p_actor
  where organization_id=p_org and id=p_person and user_id is null;
  if link.id is null then
    insert into public.portal_account_links(organization_id,person_id,user_id,verification_note)
    values (p_org,p_person,p_actor,'Verified email and explicit member intake confirmation')
    returning id into new_link;
    insert into public.portal_admin_events(organization_id,actor_user_id,kind,subject_id,after_state)
    values (p_org,p_actor,'account_link',new_link,jsonb_build_object('person_id',p_person,'active',true));
  end if;
  if private.verified_member_person(p_org,p_actor) is distinct from p_person
  then raise exception 'Account requires staff reconciliation' using errcode='42501'; end if;
end $$;

create function private.member_intake_view(p_org uuid,p_person uuid,p_staff boolean)
returns jsonb language plpgsql stable set search_path='' as $$
declare
  household uuid := private.member_intake_household_of(p_org,p_person);
  spouse uuid;
  can_manage boolean;
  spouse_editable boolean;
  manager_choice text;
begin
  can_manage := p_staff or p_person is null or household is null or exists (
    select 1 from public.household_members m
    where m.organization_id=p_org and m.household_id=household and m.person_id=p_person
      and m.active and m.is_family_manager
  );
  if can_manage then
    select case when s.primary_person_id=p_person then s.spouse_person_id else s.primary_person_id end into spouse
    from private.member_intake_spouses s where s.organization_id=p_org and s.household_id=household
      and p_person in (s.primary_person_id,s.spouse_person_id);
    spouse_editable:=spouse is null or p_staff;
    if spouse is not null and not p_staff then
      spouse_editable:=exists (
        select 1 from private.member_intake_invitations i
        where i.organization_id=p_org and i.person_id=spouse and i.household_id=household and i.invited_by=auth.uid() and i.declined_at is null
      );
    end if;
    select case
      when own.is_family_manager and (coalesce(other.is_family_manager,false) or coalesce(i.designate_manager,false)) then 'both'
      when own.is_family_manager then 'primary'
      when coalesce(other.is_family_manager,false) or coalesce(i.designate_manager,false) then 'spouse'
      else null
    end into manager_choice
    from public.household_members own
    left join public.household_members other on other.organization_id=own.organization_id
      and other.household_id=own.household_id and other.person_id=spouse
    left join private.member_intake_invitations i on i.organization_id=other.organization_id
      and i.person_id=other.person_id and i.household_id=other.household_id
    where own.organization_id=p_org and own.household_id=household and own.person_id=p_person;
  end if;
  return jsonb_build_object(
    'organization_id',p_org,
    'person',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'email',p.email,'phone',p.phone)
      from public.organization_people p where p.organization_id=p_org and p.id=p_person),
    'household',(select jsonb_build_object('name',h.name,'marital_status',h.marital_status,
      'anniversary',h.anniversary,'home_address',h.home_address)
      from public.households h where h.organization_id=p_org and h.id=household and can_manage),
    'spouse',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'email',p.email,'phone',p.phone)
      from public.organization_people p where p.organization_id=p_org and p.id=spouse and can_manage),
    'spouse_editable',coalesce(spouse_editable,false),
    'spouse_active',exists (
      select 1 from public.household_members m
      join public.organization_people p on p.organization_id=m.organization_id and p.id=m.person_id
      where m.organization_id=p_org and m.household_id=household and m.person_id=spouse and m.active
        and private.verified_member_person(p_org,p.user_id)=spouse
    ),
    'can_manage',can_manage,
    'has_household',household is not null,
    'manager_choice',manager_choice,
    'children',(select coalesce(jsonb_agg(jsonb_build_object(
      'person_id',p.id,'first_name',p.first_name,'last_name',p.last_name,'email',p.email,'phone',p.phone,
      'birth_date',d.birth_date,'age',d.age,'grade',d.grade) order by p.first_name,p.last_name,p.id),'[]')
      from public.household_members m
      join public.organization_people p on p.organization_id=m.organization_id and p.id=m.person_id
      left join private.member_intake_person_details d on d.organization_id=p.organization_id and d.person_id=p.id
      where m.organization_id=p_org and m.household_id=household and m.active and m.relationship='child'
        and can_manage)
  );
end $$;

create function private.member_intake_ensure_adult(p_org uuid,p_household uuid,p_person uuid,p_active boolean)
returns void language plpgsql set search_path='' as $$
begin
  if exists (
    select 1 from public.household_members
    where organization_id=p_org and person_id=p_person and household_id=p_household
      and relationship<>'adult'
  ) or (private.member_intake_household_of(p_org,p_person) is not null
    and private.member_intake_household_of(p_org,p_person)<>p_household)
  then raise exception 'Household membership requires staff reconciliation' using errcode='23505'; end if;

  insert into public.household_members(organization_id,household_id,person_id,relationship,active)
  values(p_org,p_household,p_person,'adult',p_active)
  on conflict(household_id,person_id) do update set active=excluded.active
  where not household_members.active and excluded.active;
end $$;

create function private.member_intake_invite(p_org uuid,p_household uuid,p_person uuid,p_actor uuid)
returns void language plpgsql set search_path='' as $$
begin
  if not exists (
    select 1 from public.organization_people p
    where p.organization_id=p_org and p.id=p_person and (p.user_id is not null
      or exists(select 1 from public.portal_account_links l where l.organization_id=p_org and l.person_id=p_person)
      or exists(select 1 from public.organization_staff_directory d where d.organization_id=p_org and d.person_id=p_person))
  ) then
    insert into private.member_intake_invitations(organization_id,person_id,email,invited_by,household_id)
    select p_org,p.id,lower(btrim(p.email)),p_actor,p_household
    from public.organization_people p where p.organization_id=p_org and p.id=p_person and p.email is not null
    on conflict(organization_id,person_id) do update
    set email=excluded.email,
      declined_at=case when member_intake_invitations.email=excluded.email then member_intake_invitations.declined_at end
    where member_intake_invitations.household_id=excluded.household_id;
    if not found then raise exception 'Household invitation requires staff reconciliation' using errcode='23505'; end if;
  end if;
end $$;

create function private.member_intake_child(p_org uuid,p_household uuid,p_data jsonb,p_staff boolean,p_adults uuid[])
returns uuid language plpgsql set search_path='' as $$
declare
  contact jsonb := private.member_intake_contact(p_data,false);
  child_id uuid := (p_data->>'person_id')::uuid;
  matched uuid;
  names uuid[];
  birth date := (p_data->>'birth_date')::date;
  reported_age integer := (p_data->>'age')::integer;
  grade_text text := nullif(btrim(p_data->>'grade'),'');
begin
  if birth>current_date or birth<current_date-interval '120 years'
    or reported_age not between 0 and 120 or length(grade_text)>40
  then raise exception 'Enter valid child details' using errcode='22023'; end if;

  matched:=private.member_intake_match(p_org,contact,null,p_household,child_id);
  if child_id is not null and not exists (
    select 1 from public.household_members where organization_id=p_org and household_id=p_household
      and person_id=child_id and relationship='child'
  ) then raise exception 'Child unavailable' using errcode='42501'; end if;
  if child_id is not null and matched is not null and child_id<>matched
  then raise exception 'Contact details require staff reconciliation' using errcode='23505'; end if;
  child_id:=coalesce(child_id,matched);

  if child_id is null then
    select array_agg(p.id) into names
    from public.household_members m
    join public.organization_people p on p.organization_id=m.organization_id and p.id=m.person_id
    left join private.member_intake_person_details d on d.organization_id=p.organization_id and d.person_id=p.id
    where m.organization_id=p_org and m.household_id=p_household and m.active and m.relationship='child'
      and lower(btrim(p.first_name))=lower(contact->>'first_name') and lower(btrim(p.last_name))=lower(contact->>'last_name')
      and (birth is null or d.birth_date is null or d.birth_date=birth);
    if cardinality(names)>1 then raise exception 'Child details require staff reconciliation' using errcode='23505'; end if;
    child_id:=names[1];
  end if;

  if child_id=any(p_adults)
    or exists (select 1 from public.organization_people where organization_id=p_org and id=child_id and user_id is not null)
    or exists (select 1 from public.portal_account_links where organization_id=p_org and person_id=child_id)
    or exists (select 1 from public.organization_staff_directory where organization_id=p_org and person_id=child_id)
    or exists (
      select 1 from public.household_members m join public.households h
        on h.organization_id=m.organization_id and h.id=m.household_id and h.status='active'
      where m.organization_id=p_org and m.person_id=child_id and (
        (m.active and m.household_id<>p_household) or (m.household_id=p_household and m.relationship<>'child')
      )
    )
    or (not p_staff and child_id is not null and not exists (
      select 1 from public.household_members
      where organization_id=p_org and household_id=p_household and person_id=child_id and relationship='child' and active
    ))
  then raise exception 'Child details require staff reconciliation' using errcode='23505'; end if;

  child_id:=private.member_intake_person(p_org,child_id,contact,p_staff);
  insert into public.household_members(organization_id,household_id,person_id,relationship)
  values(p_org,p_household,child_id,'child')
  on conflict(household_id,person_id) do update set active=true where not household_members.active;
  insert into private.member_intake_person_details(organization_id,person_id,birth_date,age,grade)
  values(p_org,child_id,birth,reported_age,grade_text)
  on conflict(organization_id,person_id) do update
  set birth_date=case when p_data ? 'birth_date' then excluded.birth_date else member_intake_person_details.birth_date end,
    age=case when p_data ? 'age' then excluded.age else member_intake_person_details.age end,
    grade=case when p_data ? 'grade' then excluded.grade else member_intake_person_details.grade end;
  return child_id;
end $$;

create function private.member_household_intake(p_org uuid,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare
  actor uuid := auth.uid();
  actor_email text;
  tenant uuid := p_org;
  staff boolean := p_action in ('staff_context','staff_save');
  person_id uuid;
  matched uuid;
  household_id uuid;
  spouse_id uuid;
  spouse_supplied boolean := p_payload ? 'spouse';
  spouse_pending boolean;
  child_id uuid;
  child_ids uuid[] := '{}';
  child jsonb;
  main_contact jsonb;
  spouse_contact jsonb;
  household_data jsonb := coalesce(p_payload->'household','{}');
  current_household public.households;
  manager_choice text := p_payload->>'manager_choice';
  chosen_name text;
  chosen_marital text;
  chosen_anniversary date;
  chosen_address text;
  invitation private.member_intake_invitations;
  view_data jsonb;
begin
  if p_action is null or p_action not in ('staff_context','staff_save','self_context','self_save')
    or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>30000
  then raise exception 'Invalid member intake request' using errcode='22023'; end if;
  select lower(btrim(u.email)) into actor_email from auth.users u
    where u.id=actor and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false);
  if actor_email is null then raise exception 'Verified sign-in required' using errcode='42501'; end if;

  if staff and p_action='staff_context' and tenant is null then
    return jsonb_build_object('organizations',(
      select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'name',o.name) order by o.name),'[]')
      from public.organizations o where private.member_intake_staff(o.id)
    ));
  end if;
  if not staff then
    if tenant is null then select id into tenant from public.organizations where slug='champion-life'; end if;
    if not exists (
      select 1 from public.portal_areas a join public.organizations o on o.id=a.organization_id
      where a.organization_id=tenant and a.area_key='church_member' and o.kind='church'
    ) then raise exception 'Member intake unavailable' using errcode='42501'; end if;
  end if;

  if p_action in ('staff_save','self_save') then
    perform pg_advisory_xact_lock(hashtextextended(tenant::text,0));
    perform pg_advisory_xact_lock(hashtextextended(tenant::text||':portal',0));
  end if;
  if staff then
    if not private.member_intake_staff(tenant)
    then raise exception 'Household intake permission required' using errcode='42501'; end if;
    person_id:=(p_payload->>'person_id')::uuid;
    if person_id is not null and not private.person_permission(tenant,person_id,'people.read')
    then raise exception 'Contact unavailable' using errcode='42501'; end if;
  else
    person_id:=private.verified_member_person(tenant,actor);
    select i.* into invitation from private.member_intake_invitations i
    join public.households h on h.organization_id=i.organization_id and h.id=i.household_id and h.status='active'
    where i.organization_id=tenant and i.email=actor_email and i.declined_at is null;
  end if;

  if p_action in ('staff_context','self_context') then
    view_data:=private.member_intake_view(tenant,person_id,staff);
    return view_data||jsonb_build_object('email',case when not staff then actor_email end,'has_invitation',invitation.person_id is not null);
  end if;
  insert into private.member_intake_write_context values(pg_backend_pid(),txid_current(),tenant,actor);

  if invitation.person_id is not null then
    if p_payload->'decline_invitation'='true'::jsonb and p_payload->'accept_invitation' is distinct from 'true'::jsonb then
      update private.member_intake_invitations i set declined_at=clock_timestamp(),designate_manager=false
      where i.organization_id=tenant and i.person_id=invitation.person_id;
      delete from private.member_intake_write_context where backend_id=pg_backend_pid() and transaction_id=txid_current();
      return jsonb_build_object('saved',true);
    end if;
    if p_payload->'accept_invitation' is distinct from 'true'::jsonb
    then raise exception 'Confirm the household invitation first' using errcode='22023'; end if;
    if exists (
      select 1 from public.organization_people p where p.organization_id=tenant and p.id=invitation.person_id
        and lower(btrim(p.email)) is distinct from actor_email
    ) then raise exception 'Invitation requires staff reconciliation' using errcode='42501'; end if;
    perform private.member_intake_link_self(tenant,invitation.person_id,actor);
    perform private.member_intake_ensure_adult(tenant,invitation.household_id,invitation.person_id,true);
    if invitation.designate_manager then
      update public.household_members m set is_family_manager=true
      where m.organization_id=tenant and m.household_id=invitation.household_id and m.person_id=invitation.person_id;
    end if;
    delete from private.member_intake_invitations i where i.organization_id=tenant and i.person_id=invitation.person_id;
    delete from private.member_intake_write_context where backend_id=pg_backend_pid() and transaction_id=txid_current();
    return jsonb_build_object('saved',true);
  end if;

  main_contact:=private.member_intake_contact(p_payload->'primary',true);
  if not staff and main_contact->>'email' is distinct from actor_email
  then raise exception 'Use your verified sign-in email' using errcode='42501'; end if;
  if not staff and person_id is null then
    -- Portal links enrolled before intake can be completed by the same
    -- verified account when no existing directory or contact conflicts.
    select l.person_id into person_id from public.portal_account_links l
    where l.organization_id=tenant and l.user_id=actor and l.active;
    if person_id is not null then perform private.member_intake_link_self(tenant,person_id,actor); end if;
  end if;
  matched:=private.member_intake_match(tenant,main_contact,null,null,person_id);
  if person_id is not null and matched is not null and person_id<>matched
  then raise exception 'Contact details require staff reconciliation' using errcode='23505'; end if;
  if not staff and person_id is null and matched is not null and (
    private.member_intake_household_of(tenant,matched) is not null or not exists (
      select 1 from public.organization_people p where p.organization_id=tenant and p.id=matched
        and lower(btrim(p.email))=actor_email and p.user_id is null
    )
  ) then raise exception 'Contact details require staff reconciliation' using errcode='23505'; end if;
  person_id:=private.member_intake_person(tenant,coalesce(person_id,matched),main_contact,staff);
  if not staff then perform private.member_intake_link_self(tenant,person_id,actor); end if;

  household_id:=private.member_intake_household_of(tenant,person_id);
  if not staff and household_id is not null and not exists (
    select 1 from public.household_members m
    where m.organization_id=tenant and m.household_id=household_id and m.person_id=person_id
      and m.active and m.is_family_manager
  ) then
    if p_payload ?| array['household','spouse','children','manager_choice']
    then raise exception 'Only a family manager can update household details' using errcode='42501'; end if;
    delete from private.member_intake_write_context where backend_id=pg_backend_pid() and transaction_id=txid_current();
    return jsonb_build_object('saved',true);
  end if;

  select h.* into current_household from public.households h where h.organization_id=tenant and h.id=household_id for update;
  select case when s.primary_person_id=person_id then s.spouse_person_id else s.primary_person_id end
    into spouse_id from private.member_intake_spouses s
  where s.organization_id=tenant and s.household_id=household_id and person_id in (s.primary_person_id,s.spouse_person_id);
  if spouse_supplied then
    spouse_contact:=private.member_intake_contact(p_payload->'spouse',true);
    if spouse_contact->>'email'=main_contact->>'email'
    then raise exception 'Each spouse needs a different email address' using errcode='22023'; end if;
    matched:=private.member_intake_match(tenant,spouse_contact,person_id,household_id,spouse_id);
    if spouse_id is not null and matched is not null and spouse_id<>matched
    then raise exception 'Spouse details require staff reconciliation' using errcode='23505'; end if;
    if not staff and ((spouse_id is null and matched is not null)
      or (spouse_id is not null and not exists (
        select 1 from private.member_intake_invitations i
        where i.organization_id=tenant and i.person_id=spouse_id and i.household_id=household_id and i.invited_by=actor and i.declined_at is null
      )))
    then raise exception 'Spouse details require staff reconciliation' using errcode='23505'; end if;
    spouse_id:=private.member_intake_person(tenant,coalesce(spouse_id,matched),spouse_contact,staff);
  end if;

  if jsonb_typeof(household_data) is distinct from 'object'
    or (p_payload ? 'children' and (jsonb_typeof(p_payload->'children') is distinct from 'array'))
    or manager_choice not in ('primary','spouse','both')
    or (spouse_id is null and manager_choice in ('spouse','both'))
  then raise exception 'Enter valid household details' using errcode='22023'; end if;
  if jsonb_array_length(p_payload->'children')>20
  then raise exception 'Enter up to 20 children in one submission' using errcode='22023'; end if;

  chosen_name:=coalesce(nullif(btrim(household_data->>'name'),''),current_household.name,(main_contact->>'last_name')||' Household');
  chosen_marital:=case when household_data ? 'marital_status' then household_data->>'marital_status' else current_household.marital_status end;
  chosen_anniversary:=case when household_data ? 'anniversary' then (household_data->>'anniversary')::date else current_household.anniversary end;
  chosen_address:=case when household_data ? 'home_address' then nullif(btrim(household_data->>'home_address'),'') else current_household.home_address end;
  if length(chosen_name)>150 or length(chosen_address)>500 or chosen_anniversary>current_date
    or (spouse_id is not null and chosen_marital is distinct from 'married')
    or (chosen_anniversary is not null and chosen_marital is distinct from 'married')
  then raise exception 'Enter valid household details' using errcode='22023'; end if;

  if household_id is null then
    insert into public.households(organization_id,name,marital_status,anniversary,home_address)
    values(tenant,chosen_name,chosen_marital,chosen_anniversary,chosen_address) returning id into household_id;
    manager_choice:=coalesce(manager_choice,'primary');
  else
    update public.households h set name=chosen_name,marital_status=chosen_marital,anniversary=chosen_anniversary,home_address=chosen_address
    where h.organization_id=tenant and h.id=household_id
      and (h.name,h.marital_status,h.anniversary,h.home_address) is distinct from
        (chosen_name,chosen_marital,chosen_anniversary,chosen_address);
  end if;
  perform private.member_intake_ensure_adult(tenant,household_id,person_id,true);
  if staff then perform private.member_intake_invite(tenant,household_id,person_id,actor); end if;

  if spouse_id is not null then
    spouse_pending:=not staff and not exists (
      select 1 from public.household_members m
      where m.organization_id=tenant and m.household_id=household_id and m.person_id=spouse_id and m.active
    );
    if not staff and manager_choice='spouse' and (spouse_pending or not exists (
      select 1 from public.organization_people p where p.organization_id=tenant and p.id=spouse_id
        and private.verified_member_person(tenant,p.user_id)=spouse_id
    )) then raise exception 'The sole family manager must have a verified account' using errcode='22023'; end if;
    perform private.member_intake_ensure_adult(tenant,household_id,spouse_id,not spouse_pending);
    insert into private.member_intake_spouses values(tenant,household_id,person_id,spouse_id)
    on conflict on constraint member_intake_spouses_pkey do nothing;
    if not exists (
      select 1 from private.member_intake_spouses s where s.organization_id=tenant and s.household_id=household_id
        and person_id in (s.primary_person_id,s.spouse_person_id) and spouse_id in (s.primary_person_id,s.spouse_person_id)
    ) then raise exception 'Spouse details require staff reconciliation' using errcode='23505'; end if;
    if staff or spouse_pending then perform private.member_intake_invite(tenant,household_id,spouse_id,actor); end if;
  end if;

  if manager_choice is not null then
    update public.household_members m set is_family_manager=false
    where m.organization_id=tenant and m.household_id=household_id and m.is_family_manager
      and (m.person_id<>person_id or manager_choice='spouse')
      and (m.person_id is distinct from spouse_id or manager_choice='primary');
    update public.household_members m set is_family_manager=true
    where m.organization_id=tenant and m.household_id=household_id and m.active and not m.is_family_manager
      and ((m.person_id=person_id and manager_choice in ('primary','both'))
        or (m.person_id=spouse_id and manager_choice in ('spouse','both')));
    update private.member_intake_invitations i set designate_manager=manager_choice in ('spouse','both')
    where i.organization_id=tenant and i.household_id=household_id and i.person_id=spouse_id and i.declined_at is null;
  end if;

  for child in select value from jsonb_array_elements(coalesce(p_payload->'children','[]')) loop
    child_id:=private.member_intake_child(tenant,household_id,child,staff,array[person_id,spouse_id]);
    if child_id=any(child_ids) then raise exception 'Enter each child once' using errcode='22023'; end if;
    child_ids:=array_append(child_ids,child_id);
  end loop;
  delete from private.member_intake_write_context where backend_id=pg_backend_pid() and transaction_id=txid_current();
  return jsonb_build_object('saved',true);
end $$;

create function public.member_household_intake(p_org uuid,p_action text,p_payload jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
  select private.member_household_intake(p_org,p_action,p_payload)
$$;

revoke all on function private.member_intake_writing(uuid),private.member_intake_staff(uuid),
  private.member_intake_phone(text),private.member_intake_contact(jsonb,boolean),
  private.member_intake_match(uuid,jsonb,uuid,uuid,uuid),private.member_intake_person(uuid,uuid,jsonb,boolean),
  private.member_intake_household_of(uuid,uuid),private.member_intake_link_self(uuid,uuid,uuid),
  private.member_intake_view(uuid,uuid,boolean),
  private.member_intake_ensure_adult(uuid,uuid,uuid,boolean),private.member_intake_invite(uuid,uuid,uuid,uuid),
  private.member_intake_child(uuid,uuid,jsonb,boolean,uuid[]),
  private.member_household_intake(uuid,text,jsonb),public.member_household_intake(uuid,text,jsonb)
  from public, anon, authenticated;
grant execute on function private.member_household_intake(uuid,text,jsonb),public.member_household_intake(uuid,text,jsonb)
  to authenticated;
