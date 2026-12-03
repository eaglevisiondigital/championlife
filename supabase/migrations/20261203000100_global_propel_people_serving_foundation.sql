-- Extend the established household and tenant Person records.
alter table public.households
 add column marital_status text check (marital_status in ('married','not_married')),
 add column anniversary date check (isfinite(anniversary)),
 add column home_address text check (length(btrim(home_address)) between 1 and 500);

alter table public.household_members
 add column is_family_manager boolean not null default false,
 add column family_manager_slot smallint,
 add constraint household_manager_active_adult
  check (is_family_manager = (family_manager_slot is not null)
     and (not is_family_manager or (active and relationship = 'adult'))),
 add constraint household_manager_slot_valid check (family_manager_slot in (1,2)),
 add constraint household_manager_slot_unique unique (household_id,family_manager_slot);

create function private.assign_family_manager_slot() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 -- A legacy membership can still be deactivated or changed to a non-adult.
 if tg_op = 'UPDATE' and old.is_family_manager and (not new.active or new.relationship <> 'adult') then
  new.is_family_manager := false;
 end if;

 new.family_manager_slot := null;
 if not new.is_family_manager then return new; end if;
 if not new.active or new.relationship <> 'adult' then
  raise exception 'Only active adults can manage a household' using errcode='23514';
 end if;

 if tg_op = 'UPDATE' and old.is_family_manager then
  new.family_manager_slot := old.family_manager_slot;
  return new;
 end if;

 -- The household lock serializes designation changes. The unique constraint
 -- also guards snapshot transactions that do not see a concurrent new slot.
 perform 1 from public.households h
 where h.organization_id = new.organization_id and h.id = new.household_id and h.status = 'active'
 for update;
 if not found then raise exception 'Active household required' using errcode='23514'; end if;
 select slot into new.family_manager_slot
 from generate_series(1,2) as s(slot)
 where not exists (
  select 1 from public.household_members m
  where m.organization_id = new.organization_id and m.household_id = new.household_id
   and m.family_manager_slot = s.slot
 )
 order by s.slot limit 1;
 if not found then raise exception 'A household may have at most two family managers' using errcode='23514'; end if;
 return new;
end
$$;
revoke all on function private.assign_family_manager_slot() from public,anon,authenticated;
create trigger assign_family_manager_slot
before insert or update on public.household_members
for each row execute function private.assign_family_manager_slot();

-- DOB, reported age and grade stay out of the legacy people list/export paths.
create table private.member_intake_person_details (
 organization_id uuid not null,
 person_id uuid not null,
 birth_date date check (isfinite(birth_date)),
 age integer check (age between 0 and 120),
 grade text check (length(btrim(grade)) between 1 and 40),
 primary key (organization_id,person_id),
 foreign key (organization_id,person_id) references public.organization_people(organization_id,id)
);

create table private.person_serving_background_checks (
 organization_id uuid not null,
 person_id uuid not null,
 area text not null check (area in ('kids','youth')),
 passed boolean not null,
 set_by uuid not null references auth.users(id),
 set_at timestamptz not null default clock_timestamp(),
 primary key (organization_id,person_id,area),
 foreign key (organization_id,person_id) references public.organization_people(organization_id,id)
);

create table private.person_serving_entries (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 person_id uuid not null,
 area text not null check (area in ('kids','youth','other')),
 area_name text not null check (length(btrim(area_name)) between 1 and 100),
 role text not null check (length(btrim(role)) between 1 and 100),
 starts_at timestamptz not null check (isfinite(starts_at)),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 warning_acknowledged_at timestamptz check (warning_acknowledged_at is null or area in ('kids','youth')),
 foreign key (organization_id,person_id) references public.organization_people(organization_id,id),
 unique (organization_id,person_id,starts_at,area,area_name,role),
 check ((area = 'kids' and area_name = 'Champion Kids')
     or (area = 'youth' and area_name = 'Champion Youth')
     or (area = 'other' and area_name !~* '\m(kid|kids|child|children|youth)\M'))
);

alter table private.member_intake_person_details enable row level security;
alter table private.person_serving_background_checks enable row level security;
alter table private.person_serving_entries enable row level security;
revoke all on private.member_intake_person_details,private.person_serving_background_checks,
 private.person_serving_entries from public,anon,authenticated;

-- A legacy organization-wide staff assignment can exist without a Person.
-- Where the account has a Person or portal link, all three records must agree.
create function private.people_chain_staff_consistent(p_org uuid,p_actor uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select private.staff_assignment_active(p_org,p_actor) and exists (
  select 1 from public.organization_staff_directory d
  where d.organization_id = p_org and d.user_id = p_actor and (
   (d.person_id is null
    and not exists (select 1 from public.organization_people p
                    where p.organization_id = p_org and p.user_id = p_actor)
    and not exists (select 1 from public.portal_account_links l
                    where l.organization_id = p_org and l.user_id = p_actor and l.active))
   or exists (
    select 1 from public.organization_people p
    join public.portal_account_links l on (l.organization_id,l.person_id) = (p.organization_id,p.id)
    where (p.organization_id,p.id,p.user_id) = (p_org,d.person_id,p_actor)
      and l.user_id = p_actor and l.active
   )
  )
 )
$$;
revoke all on function private.people_chain_staff_consistent(uuid,uuid) from public,anon,authenticated;

-- Callers project this only after their own tenant and Person authorization.
create function private.person_serving_schedule(p_org uuid,p_person uuid) returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',e.id,'area',e.area,'area_name',e.area_name,'role',e.role,'starts_at',e.starts_at,
  'background_check_passed',case when e.area in ('kids','youth') then coalesce(c.passed,false) end,
  'warning',case when e.area in ('kids','youth') and not coalesce(c.passed,false)
                 then 'Background check passed is not recorded for this area.' end
 ) order by e.starts_at,e.id),'[]'::jsonb)
 from private.person_serving_entries e
 left join private.person_serving_background_checks c
  on (c.organization_id,c.person_id,c.area) = (e.organization_id,e.person_id,e.area)
 where e.organization_id = p_org and e.person_id = p_person
$$;
revoke all on function private.person_serving_schedule(uuid,uuid) from public,anon,authenticated;

create function private.staff_person_serving(p_org uuid,p_person uuid,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 can_assign boolean;
 can_record_check boolean;
 serving_area text;
 area_label text;
 role_label text;
 start_value text;
 starts timestamptz;
 passed_value boolean;
 warning_acknowledged timestamptz;
 response jsonb;
begin
 if actor is null or not private.people_chain_staff_consistent(p_org,actor)
   or not private.person_permission(p_org,p_person,'people.read') then
  raise exception 'Person serving schedule unavailable' using errcode='42501';
 end if;

 if p_action in ('assign','record_check') then
  -- Both write paths serialize against the same Person. A clearance change
  -- cannot slip between the acknowledgement check and assignment insert.
  perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':serving:' || p_person::text,0));
  if not private.people_chain_staff_consistent(p_org,actor)
    or not private.person_permission(p_org,p_person,'people.read') then
   raise exception 'Person serving schedule unavailable' using errcode='42501';
  end if;
 end if;

 can_assign := private.person_permission(p_org,p_person,'people.update');
 can_record_check := can_assign and private.person_permission(p_org,p_person,'care.read');

 if p_action = 'record_check' then
  if not can_record_check then raise exception 'Care and People update permissions required' using errcode='42501'; end if;
  serving_area := p_payload->>'area';
  if serving_area is null or serving_area not in ('kids','youth')
    or jsonb_typeof(p_payload->'passed') is distinct from 'boolean' then
   raise exception 'Choose Kids or Youth and record the background check status' using errcode='22023';
  end if;
  passed_value := (p_payload->>'passed')::boolean;
  insert into private.person_serving_background_checks (organization_id,person_id,area,passed,set_by,set_at)
  values (p_org,p_person,serving_area,passed_value,actor,clock_timestamp())
  on conflict (organization_id,person_id,area) do update
   set passed = excluded.passed,set_by = excluded.set_by,set_at = excluded.set_at;

 elsif p_action = 'assign' then
  if not can_assign then raise exception 'People update permission required' using errcode='42501'; end if;
  serving_area := p_payload->>'area';
  role_label := btrim(p_payload->>'role');
  area_label := case serving_area
   when 'kids' then 'Champion Kids' when 'youth' then 'Champion Youth' else btrim(p_payload->>'area_name') end;
  start_value := p_payload->>'starts_at';
  if serving_area is null or serving_area not in ('kids','youth','other')
    or role_label is null or length(role_label) not between 1 and 100
    or area_label is null or length(area_label) not between 1 and 100
    or start_value is null or start_value !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$' then
   raise exception 'Enter a serving area, role, and date and time' using errcode='22023';
  end if;
  if serving_area = 'other' and area_label ~* '\m(kid|kids|child|children|youth)\M' then
   raise exception 'Choose the Kids or Youth serving area to apply its background check' using errcode='22023';
  end if;
  starts := start_value::timestamptz;

  if serving_area in ('kids','youth') and not exists (
   select 1 from private.person_serving_background_checks c
   where c.organization_id = p_org and c.person_id = p_person and c.area = serving_area and c.passed
   for share of c
  ) then
   if p_payload->'acknowledge_warning' is distinct from 'true'::jsonb then
    raise exception 'Background check passed is not recorded for this area. Confirm the assignment warning to continue.'
     using errcode='23514';
   end if;
   warning_acknowledged := clock_timestamp();
  end if;
  insert into private.person_serving_entries
   (organization_id,person_id,area,area_name,role,starts_at,created_by,warning_acknowledged_at)
  values (p_org,p_person,serving_area,area_label,role_label,starts,actor,warning_acknowledged)
  on conflict (organization_id,person_id,starts_at,area,area_name,role) do nothing;

 elsif p_action is distinct from 'read' then
  raise exception 'Unknown serving operation' using errcode='22023';
 end if;

 select jsonb_build_object(
  'person',jsonb_build_object('first_name',p.first_name,'last_name',p.last_name),
  'can_assign',can_assign,'can_record_check',can_record_check,
  'entries',private.person_serving_schedule(p_org,p_person)
 ) into response
 from public.organization_people p
 where p.organization_id = p_org and p.id = p_person;

 if can_assign then
  response := response || jsonb_build_object('assignment_clearance',(
   select jsonb_object_agg(c.area,c.passed)
   from private.person_serving_background_checks c where c.organization_id = p_org and c.person_id = p_person
  ));
 end if;
 if can_record_check then
  response := response || jsonb_build_object('background_checks',(
   select coalesce(jsonb_agg(jsonb_build_object('area',c.area,'passed',c.passed,
                 'set_at',c.set_at,'set_by',c.set_by,'set_by_name',d.display_name) order by c.area),'[]'::jsonb)
   from private.person_serving_background_checks c
   left join public.organization_staff_directory d
    on d.organization_id = c.organization_id and d.user_id = c.set_by
   where c.organization_id = p_org and c.person_id = p_person
  ));
 end if;
 return response;
end
$$;

create function public.staff_person_serving(p_org uuid,p_person uuid,p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select private.staff_person_serving(p_org,p_person,p_action,p_payload)
$$;
revoke all on function private.staff_person_serving(uuid,uuid,text,jsonb),
 public.staff_person_serving(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function private.staff_person_serving(uuid,uuid,text,jsonb),
 public.staff_person_serving(uuid,uuid,text,jsonb) to authenticated;

notify pgrst,'reload schema';
