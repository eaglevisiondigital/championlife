-- Contact access follows the verified organization assignment. The ordinary
-- Guest Team tag still controls the roster and who receives notifications.
create function private.contact_admin(p_org uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select private.has_staff_permission(p_org,'staff.manage')
    and private.people_chain_staff_consistent(p_org,auth.uid())
    and exists (select 1 from auth.users where id=auth.uid() and deleted_at is null
      and (banned_until is null or banned_until<=now()))
$$;

create or replace function private.guest_team_has_access(p_org uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.portal_areas a
    where a.organization_id=p_org and a.area_key='guest_team'
    and (private.contact_admin(p_org) or
      (private.guest_tagged_staff(p_org,auth.uid()) and private.portal_has_access(p_org,a.id)))
    and exists (select 1 from auth.users where id=auth.uid() and deleted_at is null
      and (banned_until is null or banned_until<=now()))
  )
$$;

-- Address is personal, not a household-wide change. Keep existing guest
-- prefill and the birthday used by household intake on the same person.
create table private.contact_details (
  organization_id uuid not null,
  person_id uuid not null,
  street text, city text, state text, zip text,
  notes text check (length(notes)<=4000),
  primary key (organization_id,person_id),
  foreign key (organization_id,person_id) references public.organization_people(organization_id,id)
);
alter table private.contact_details enable row level security;
revoke all on private.contact_details from public,anon,authenticated,service_role;

-- The first Connection Card for an existing non-guest inherits saved fields
-- it didn't collect. Once present the guest profile owns the current address.
create function private.contact_first_card() returns trigger
language plpgsql security definer set search_path='' as $$
declare prior private.contact_details;
begin
  select * into prior from private.contact_details
    where organization_id=new.organization_id and person_id=new.person_id;
  if found and not exists (select 1 from private.guest_intake_profiles
    where organization_id=new.organization_id and person_id=new.person_id) then
    new.street_address:=coalesce(new.street_address,prior.street);
    new.city:=coalesce(new.city,prior.city);
    new.state:=coalesce(new.state,prior.state);
    new.postal_code:=coalesce(new.postal_code,prior.zip);
    update private.contact_details set street=null,city=null,state=null,zip=null
      where organization_id=new.organization_id and person_id=new.person_id;
  end if;
  return new;
end $$;
create trigger contact_first_card before insert on private.guest_intake_profiles
  for each row execute function private.contact_first_card();

-- Access assignments, even inactive rules, never appear in the ordinary tag picker.
create function private.contact_tags(p_org uuid) returns table(id uuid,name text)
language sql stable set search_path='' as $$
  select t.id,t.name from public.organization_tags t
  join public.organization_departments d on (d.organization_id,d.id)=(t.organization_id,t.department_id)
  where t.organization_id=p_org and t.active and d.active
    and lower(btrim(d.name))<>'platform access'
    and lower(btrim(t.name)) not in ('owner','admin','guest team access')
    and not exists (select 1 from private.guest_staff_access_tags g
      where (g.organization_id,g.tag_id)=(p_org,t.id))
    and not exists (select 1 from public.portal_tag_rules r
      where (r.organization_id,r.tag_id)=(p_org,t.id))
$$;

-- Only the two checked entry points below and the verified profile RPC can
-- call this projection. Do not expose a client-selectable self flag.
create function private.contact_record(p_org uuid,p_person uuid,p_self boolean)
returns jsonb language plpgsql stable set search_path='' as $$
declare
  person public.organization_people;
  detail private.contact_details;
  profile private.guest_intake_profiles;
  result jsonb;
  admin boolean;
  guest_access boolean;
  readable boolean;
  editable boolean;
  read_notes boolean;
  edit_notes boolean;
  read_tags boolean;
  edit_tags boolean;
  assigned jsonb := '[]';
  options jsonb := '[]';
begin
  select * into person from public.organization_people where organization_id=p_org and id=p_person;
  if not found or auth.uid() is null then raise exception 'Contact unavailable' using errcode='42501'; end if;
  if not p_self then
    if not private.people_chain_staff_consistent(p_org,auth.uid()) or not exists (
      select 1 from auth.users where id=auth.uid() and deleted_at is null
        and (banned_until is null or banned_until<=now())
    ) then raise exception 'Active staff required' using errcode='42501'; end if;
    admin:=private.contact_admin(p_org);
    guest_access:=private.guest_team_has_access(p_org) and exists (
      select 1 from private.guest_flow_people where organization_id=p_org and person_id=p_person and visit_number>0
    );
    readable:=private.person_permission(p_org,p_person,'people.read');
    if not (admin or readable or guest_access) then raise exception 'Contact unavailable' using errcode='42501'; end if;
    editable:=admin or guest_access or (readable and private.person_permission(p_org,p_person,'people.update'));
    edit_notes:=admin or (editable and private.person_permission(p_org,p_person,'people.notes.manage'));
    read_notes:=edit_notes or private.person_permission(p_org,p_person,'people.notes.view');
    read_tags:=admin or (private.has_staff_permission(p_org,'people.read') and private.has_staff_permission(p_org,'tags.read'));
    edit_tags:=admin or (editable and read_tags and private.has_staff_permission(p_org,'tags.manage'));
    if read_tags then
      select coalesce(jsonb_agg(to_jsonb(t) order by t.name,t.id) filter (where a.active),'[]'),
        case when edit_tags then coalesce(jsonb_agg(to_jsonb(t) order by t.name,t.id),'[]') else '[]' end
        into assigned,options from private.contact_tags(p_org) t
        left join public.organization_person_tags a on (a.organization_id,a.person_id,a.tag_id)=(p_org,p_person,t.id);
    end if;
  end if;

  select * into detail from private.contact_details where organization_id=p_org and person_id=p_person;
  select * into profile from private.guest_intake_profiles where organization_id=p_org and person_id=p_person;
  result:=jsonb_build_object('id',p_person,'first_name',person.first_name,'last_name',person.last_name,
    'email',person.email,'phone',person.phone,
    'street',coalesce(profile.street_address,detail.street),'city',coalesce(profile.city,detail.city),
    'state',coalesce(profile.state,detail.state),'zip',coalesce(profile.postal_code,detail.zip),
    'birthday',(select birth_date from private.member_intake_person_details
      where organization_id=p_org and person_id=p_person));
  if not p_self then
    result:=result||jsonb_build_object('can_edit',editable,'can_view_notes',read_notes,
      'can_edit_notes',edit_notes,'notes',case when read_notes then detail.notes end,
      'can_edit_tags',edit_tags,'tags',assigned,'tag_options',options);
  end if;
  -- Worker receipts are independent of changes to the contact itself.
  result:=result||jsonb_build_object('version',md5(result::text||person.updated_at::text));
  if not p_self then
    result:=result||jsonb_build_object('workflow',case when guest_access then private.guest_contact_workflow(p_org,p_person) end);
  end if;
  return result;
end $$;

-- A row-specific, private scope lets the normal identity and audit triggers
-- run on authorized self and guest-team writes. No client can create a scope.
create table private.contact_write_scope (
  backend integer, tx bigint, organization_id uuid not null, person_id uuid not null,
  actor uuid not null, primary key(backend,tx)
);
alter table private.contact_write_scope enable row level security;
revoke all on private.contact_write_scope from public,anon,authenticated,service_role;
create function private.contact_writing(p_org uuid,p_person uuid) returns boolean
language sql stable set search_path='' as $$
  select exists (select 1 from private.contact_write_scope
    where backend=pg_backend_pid() and tx=txid_current_if_assigned() and actor=auth.uid()
      and organization_id=p_org and person_id=p_person)
$$;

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
    if not intake and not private.contact_writing(old.organization_id,old.id)
      and not private.guest_intake_writing(old.organization_id,old.id,true) and not (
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

create or replace function private.guard_tag_write() returns trigger language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 dept uuid;
 authorized_write boolean;
begin
 if tg_table_name='organization_person_tags' then
  authorized_write := new.active and private.guest_intake_writing(new.organization_id,new.person_id);
  if private.contact_writing(new.organization_id,new.person_id) and private.contact_admin(new.organization_id)
    and exists(select 1 from private.contact_tags(new.organization_id) t where t.id=new.tag_id)
  then authorized_write:=true; end if;
 else
  authorized_write := tg_op='INSERT' and private.guest_intake_writing(new.organization_id,null);
 end if;
 if not authorized_write then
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

create function private.contact_save(p_org uuid,p_person uuid,p_changes jsonb,p_version text,p_self boolean)
returns jsonb language plpgsql set search_path='' as $$
declare
  prior jsonb;
  data jsonb;
  field text;
  entry text;
  birth date;
  tag_ids uuid[];
  allowed constant text[]:=array['first_name','last_name','email','phone','street','city','state','zip','birthday'];
begin
  perform 1 from public.organization_people where organization_id=p_org and id=p_person for update;
  prior:=private.contact_record(p_org,p_person,p_self);
  if not p_self and not (prior->>'can_edit')::boolean then
    raise exception 'Contact editing requires access' using errcode='42501';
  end if;
  if p_version is distinct from prior->>'version' then
    raise exception 'Contact changed. Refresh before saving.' using errcode='40001';
  end if;
  if jsonb_typeof(p_changes) is distinct from 'object' or p_changes='{}'
    or p_changes - allowed - array['notes','tag_ids'] <> '{}' then
    raise exception 'Invalid contact fields' using errcode='22023';
  end if;
  if (p_changes ? 'notes' and (p_self or not (prior->>'can_edit_notes')::boolean))
    or (p_changes ? 'tag_ids' and (p_self or not (prior->>'can_edit_tags')::boolean)) then
    raise exception 'Additional access is required' using errcode='42501';
  end if;
  data:=prior;
  for field,entry in select key,nullif(btrim(value),'') from jsonb_each_text(p_changes-'tag_ids') loop
    if jsonb_typeof(p_changes->field) not in ('string','null') or
       (field<>'notes' and entry ~ '[[:cntrl:]]') or
       (field in ('first_name','last_name') and (entry is null or entry !~ '[^[:space:]]')) or
       length(entry)>(case field when 'email' then 254 when 'phone' then 40 when 'street' then 240
         when 'zip' then 20 when 'notes' then 4000 else 100 end) or
       (field='email' and entry is not null and not private.guest_contact_email_ok(entry)) or
       (field='phone' and (entry !~ '^[+]?[0-9 .()-]+$' or
         length(regexp_replace(entry,'[^0-9]','','g')) not between 7 and 15)) or
       (field='birthday' and entry !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
    then raise exception 'Check the contact details' using errcode='22023'; end if;
    if field='email' then entry:=lower(entry); end if;
    data:=data||jsonb_build_object(field,entry);
  end loop;
  if p_changes ? 'birthday' then
    birth:=(data->>'birthday')::date;
    if birth>current_date then raise exception 'Check the birthday' using errcode='22023'; end if;
  end if;
  if p_changes ? 'tag_ids' then
    if jsonb_typeof(p_changes->'tag_ids') is distinct from 'array' then
      raise exception 'Choose tags from this organization' using errcode='22023';
    end if;
    tag_ids:=array(select distinct v::uuid from jsonb_array_elements_text(p_changes->'tag_ids') as x(v));
    if exists(select 1 from unnest(tag_ids) accepted(id) where not exists (
      select 1 from private.contact_tags(p_org) t where t.id=accepted.id
    )) then raise exception 'Tag unavailable' using errcode='42501'; end if;
  end if;

  insert into private.contact_write_scope values(pg_backend_pid(),txid_current(),p_org,p_person,auth.uid());
  update public.organization_people set first_name=data->>'first_name',last_name=data->>'last_name',
    email=data->>'email',phone=data->>'phone'
    where organization_id=p_org and id=p_person;
  if p_changes ? 'birthday' then
    insert into private.member_intake_person_details(organization_id,person_id,birth_date)
      values(p_org,p_person,birth)
      on conflict(organization_id,person_id) do update set birth_date=excluded.birth_date,age=null;
  end if;
  if p_changes ?| array['street','city','state','zip'] then
    update private.guest_intake_profiles set street_address=data->>'street',city=data->>'city',
      state=data->>'state',postal_code=data->>'zip' where organization_id=p_org and person_id=p_person;
    if not found then
      insert into private.contact_details(organization_id,person_id,street,city,state,zip)
        values(p_org,p_person,data->>'street',data->>'city',data->>'state',data->>'zip')
        on conflict(organization_id,person_id) do update set
          street=excluded.street,city=excluded.city,state=excluded.state,zip=excluded.zip;
    end if;
  end if;
  if p_changes ? 'notes' then
    insert into private.contact_details(organization_id,person_id,notes) values(p_org,p_person,data->>'notes')
      on conflict(organization_id,person_id) do update set notes=excluded.notes;
  end if;
  if tag_ids is not null then
    update public.organization_person_tags a set active=false from private.contact_tags(p_org) t
      where a.organization_id=p_org and a.person_id=p_person and a.tag_id=t.id
        and a.active and not (a.tag_id=any(tag_ids));
    insert into public.organization_person_tags as a(organization_id,person_id,tag_id)
      select p_org,p_person,id from unnest(tag_ids) as requested(id)
      on conflict(person_id,tag_id) do update set active=true where not a.active;
  end if;
  delete from private.contact_write_scope where backend=pg_backend_pid() and tx=txid_current();
  return private.contact_record(p_org,p_person,p_self);
exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
  raise exception 'Check the contact details' using errcode='22023';
end $$;

create function private.staff_contact(p_org uuid,p_person uuid,p_operation text,p_changes jsonb,
  p_version text,p_action text,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare prior jsonb;
begin
  case p_operation
  when 'save' then return private.contact_save(p_org,p_person,p_changes,p_version,false);
  when 'action' then
    perform 1 from public.organization_people where organization_id=p_org and id=p_person for update;
    prior:=private.contact_record(p_org,p_person,false);
    if prior->>'workflow' is null then raise exception 'Guest access required' using errcode='42501'; end if;
    if p_version is distinct from prior->>'version' then
      raise exception 'Refresh the contact before sending' using errcode='40001';
    end if;
    perform private.guest_contact_action(p_org,p_person,p_action,p_request_id);
  when 'read' then null;
  else raise exception 'Unknown contact operation' using errcode='22023';
  end case;
  return private.contact_record(p_org,p_person,false);
end $$;

create function public.staff_contact_record(p_org uuid,p_person uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select private.staff_contact(p_org,p_person,'read',null,null,null,null)
$$;
create function public.staff_contact_save(p_org uuid,p_person uuid,p_changes jsonb,p_version text)
returns jsonb language sql security invoker set search_path='' as $$
  select private.staff_contact(p_org,p_person,'save',p_changes,p_version,null,null)
$$;
create function public.staff_guest_action(p_org uuid,p_person uuid,p_action text,p_request_id uuid,p_version text)
returns jsonb language sql security invoker set search_path='' as $$
  select private.staff_contact(p_org,p_person,'action',null,p_version,p_action,p_request_id)
$$;

revoke all on function private.contact_admin(uuid),private.contact_first_card(),private.contact_tags(uuid),
  private.contact_writing(uuid,uuid),private.contact_record(uuid,uuid,boolean),
  private.contact_save(uuid,uuid,jsonb,text,boolean),
  private.staff_contact(uuid,uuid,text,jsonb,text,text,uuid),public.staff_contact_record(uuid,uuid),
  public.staff_contact_save(uuid,uuid,jsonb,text),public.staff_guest_action(uuid,uuid,text,uuid,text)
  from public,anon,authenticated,service_role;
grant execute on function private.staff_contact(uuid,uuid,text,jsonb,text,text,uuid),
  public.staff_contact_record(uuid,uuid),public.staff_contact_save(uuid,uuid,jsonb,text),
  public.staff_guest_action(uuid,uuid,text,uuid,text) to authenticated;

-- A verified org manager can still find contacts when an independent
-- people.read grant is missing or department-limited. Keep this exception
-- confined to contact fields. Do not grant staff, finance or course data.
create function private.contact_directory(p_org uuid,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  if p_action in ('list','detail') and private.contact_admin(p_org)
    and not private.has_staff_permission(p_org,'people.read') then
    if p_action='detail' then
      return jsonb_build_object('person',private.contact_record(p_org,(p_payload->>'person_id')::uuid,false));
    end if;
    select coalesce(jsonb_agg(to_jsonb(row_data) order by last_name,id),'[]') into result from (
      select id,first_name,last_name,email,phone,updated_at from public.organization_people
      where organization_id=p_org and position(lower(coalesce(p_payload->>'search',''))
        in lower(concat_ws(' ',first_name,last_name,email,phone)))>0
      order by last_name,id limit 26 offset greatest(0,least(coalesce((p_payload->>'page')::int,0),10000))*25
    ) row_data;
    return result;
  end if;
  return private.people_workspace(p_org,p_action,p_payload);
end $$;

create or replace function public.people_workspace(p_org uuid,p_action text,p_payload jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
  select private.contact_directory(p_org,p_action,p_payload)
$$;
revoke all on function private.contact_directory(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.contact_directory(uuid,text,jsonb) to authenticated;
