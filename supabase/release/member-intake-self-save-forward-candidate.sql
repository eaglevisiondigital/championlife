-- Apply once after the member intake and tenant isolation releases. No backfill.
-- The public RPC, its grants and the staff matching rules stay in place.
begin;

do $preflight$
begin
  if (select md5(prosrc) from pg_proc where oid = 'private.member_household_intake(uuid,text,jsonb)'::regprocedure)
    is distinct from '5db62697bd264afa82b1cf54626def40'
  then raise exception 'Member intake has changed. Review the current function before applying this update.'; end if;
end $preflight$;

-- Keep only what the manager typed. A contact match grants no read or write
-- access to the other person and does not put them on the household roster.
create table private.member_intake_spouse_requests (
  organization_id uuid not null,
  household_id uuid not null,
  invited_by uuid not null references auth.users(id),
  contact jsonb not null,
  designate_manager boolean not null default false,
  request_id uuid not null default gen_random_uuid() unique,
  primary key (organization_id, household_id),
  foreign key (organization_id, household_id) references public.households(organization_id, id)
);
alter table private.member_intake_spouse_requests enable row level security;
revoke all on private.member_intake_spouse_requests from public, anon, authenticated;
create index member_intake_spouse_requests_recipient
  on private.member_intake_spouse_requests(organization_id, (contact->>'email'));

CREATE OR REPLACE FUNCTION private.member_household_intake(p_org uuid, p_action text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  outgoing private.member_intake_spouse_requests;
  incoming private.member_intake_spouse_requests;
  inviter_person uuid;
  request_spouse boolean := false;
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


  -- Public intake is available on its existing route. Access involving a
  -- provisioned tenant requires an established relationship or invitation.
  if not staff and person_id is null and invitation.person_id is null
    and not private.tenant_user_related(tenant, actor)
    and (exists (select 1 from private.tenant_identity_scope(actor) as scope where scope.managed)
         or exists (select 1 from private.tenant_configurations as cfg where cfg.organization_id = tenant))
  then raise exception 'Member intake unavailable' using errcode='42501'; end if;

  -- Only the verified recipient with no household can accept a pending request.
  -- Look up both identities again under the save locks. A request never
  -- substitutes for a tenant relationship, even for an exact email match.
  if not staff and invitation.person_id is null then
    household_id:=private.member_intake_household_of(tenant,person_id);
    if household_id is null and (person_id is not null or (
      not exists (select 1 from public.portal_account_links l where l.organization_id=tenant and l.user_id=actor)
      and not exists (select 1 from public.organization_people p where p.organization_id=tenant and p.user_id=actor)
      and not exists (select 1 from public.organization_staff_directory d where d.organization_id=tenant and d.user_id=actor)
    )) then
      select r.* into incoming
      from private.member_intake_spouse_requests r
      join public.households h on h.organization_id=r.organization_id and h.id=r.household_id
      join public.household_members m on m.organization_id=h.organization_id and m.household_id=h.id
        and m.person_id=private.verified_member_person(tenant,r.invited_by)
      where r.organization_id=tenant and r.contact->>'email'=actor_email and r.invited_by<>actor
        and h.status='active' and h.marital_status='married' and m.active and m.relationship='adult' and m.is_family_manager
        and not exists (select 1 from private.member_intake_spouses s
          where s.organization_id=tenant and s.household_id=h.id)
        and not exists (select 1 from public.household_members other
          where other.organization_id=tenant and other.household_id=h.id and other.person_id=person_id)
      order by r.request_id limit 1;
    else
      select r.* into outgoing from private.member_intake_spouse_requests r
      where r.organization_id=tenant and r.household_id=household_id and r.invited_by=actor;
    end if;
  end if;

  if p_action in ('staff_context','self_context') then
    view_data:=private.member_intake_view(tenant,person_id,staff);
    if incoming.request_id is not null then
      return jsonb_build_object('organization_id',tenant,'has_invitation',true,'request_id',incoming.request_id,
        'needs_profile',person_id is null,'email',actor_email,
        'inviter', (select concat_ws(' ',p.first_name,p.last_name) from public.organization_people p
          where p.organization_id=tenant and p.id=private.verified_member_person(tenant,incoming.invited_by)));
    end if;
    if outgoing.request_id is not null and view_data->'can_manage'='true'::jsonb and view_data->'spouse'='null'::jsonb then
      view_data:=view_data||jsonb_build_object('spouse',outgoing.contact,'spouse_editable',true,
        'spouse_request_id',outgoing.request_id,'manager_choice',case when outgoing.designate_manager then 'both' else 'primary' end);
    end if;
    return view_data||jsonb_build_object('email',case when not staff then actor_email end,'has_invitation',invitation.person_id is not null);
  end if;
  insert into private.member_intake_write_context values(pg_backend_pid(),txid_current(),tenant,actor);

  if not staff and (incoming.request_id is not null or p_payload ? 'request_id') then
    if incoming.request_id is null or p_payload->>'request_id' is distinct from incoming.request_id::text
    then raise exception 'Review the current invitation' using errcode='40001'; end if;
    if p_payload->'accept_invitation'='true'::jsonb and not (p_payload ? 'decline_invitation') then
      inviter_person:=private.verified_member_person(tenant,incoming.invited_by);
      if person_id is null then
        -- A first-time recipient supplies their own name. Never claim any
        -- matching directory entry or copy the inviter's guess into it.
        main_contact:=private.member_intake_contact(p_payload->'primary',true);
        if main_contact->>'email' is distinct from actor_email
        then raise exception 'Use your verified sign-in email' using errcode='42501'; end if;
        person_id:=private.member_intake_person(tenant,null,main_contact,false);
        perform private.member_intake_link_self(tenant,person_id,actor);
      end if;
      perform private.member_intake_ensure_adult(tenant,incoming.household_id,person_id,true);
      insert into private.member_intake_spouses values(tenant,incoming.household_id,inviter_person,person_id);
      if incoming.designate_manager then
        update public.household_members m set is_family_manager=true
        where m.organization_id=tenant and m.household_id=incoming.household_id and m.person_id=person_id;
      end if;
    elsif p_payload->'decline_invitation' is distinct from 'true'::jsonb or p_payload ? 'accept_invitation' then
      raise exception 'Confirm the household invitation first' using errcode='22023';
    end if;
    delete from private.member_intake_spouse_requests r where r.request_id=incoming.request_id;
    delete from private.member_intake_write_context where backend_id=pg_backend_pid() and transaction_id=txid_current();
    return jsonb_build_object('saved',true);
  end if;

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
    -- A disabled link or an inconsistent ownership record cannot be bypassed
    -- by creating a second profile. Keep the existing identity restriction.
    if person_id is null and (
      exists (select 1 from public.portal_account_links l where l.organization_id=tenant and l.user_id=actor)
      or exists (select 1 from public.organization_people p where p.organization_id=tenant and p.user_id=actor)
      or exists (select 1 from public.organization_staff_directory d where d.organization_id=tenant and d.user_id=actor)
    ) then raise exception 'Account link unavailable' using errcode='42501'; end if;
  end if;
  -- A verified link is authoritative. Neither a shared phone nor an imported
  -- duplicate should redirect or block a save to the signed-in person's ID.
  if staff or person_id is null then
    if not staff and exists (
      select 1 from public.organization_people p
      where p.organization_id=tenant and lower(btrim(p.email))=actor_email
      having count(*)>1 or bool_or(p.user_id is not null
        or exists (select 1 from public.portal_account_links l where l.organization_id=tenant and l.person_id=p.id)
        or exists (select 1 from public.organization_staff_directory d where d.organization_id=tenant and d.person_id=p.id)
        or exists (select 1 from public.household_members m where m.organization_id=tenant and m.person_id=p.id and m.active))
    ) then
      -- No trusted ID. Never choose one of these contacts by email or phone.
      if p_payload->'separate_profile' is distinct from 'true'::jsonb
      then raise exception 'Confirm a separate profile' using errcode='PM001'; end if;
    else
      matched:=private.member_intake_match(tenant,main_contact,null,null,person_id);
    end if;
  end if;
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
  if not staff and (p_payload ? 'spouse_request_id' or (spouse_supplied and outgoing.request_id is not null))
    and (p_payload->>'spouse_request_id' is distinct from outgoing.request_id::text or spouse_id is not null)
  then raise exception 'Review spouse details again' using errcode='40001'; end if;
  if spouse_supplied then
    spouse_contact:=private.member_intake_contact(p_payload->'spouse',true);
    if spouse_contact->>'email'=main_contact->>'email'
    then raise exception 'Each spouse needs a different email address' using errcode='22023'; end if;
    if not staff and spouse_id is null and exists (
      select 1 from public.organization_people p
      where p.organization_id=tenant and p.id<>person_id
        and (lower(btrim(p.email))=spouse_contact->>'email' or
          private.member_intake_phone(p.phone)=private.member_intake_phone(spouse_contact->>'phone'))
    ) then
      request_spouse:=true;
    else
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
      if outgoing.designate_manager and manager_choice is null then manager_choice:='both'; end if;
    end if;
  end if;

  if jsonb_typeof(household_data) is distinct from 'object'
    or (p_payload ? 'children' and (jsonb_typeof(p_payload->'children') is distinct from 'array'))
    or manager_choice not in ('primary','spouse','both')
    or (spouse_id is null and (manager_choice='spouse' or (manager_choice='both' and not request_spouse)))
  then raise exception 'Enter valid household details' using errcode='22023'; end if;
  if jsonb_array_length(p_payload->'children')>20
  then raise exception 'Enter up to 20 children in one submission' using errcode='22023'; end if;

  chosen_name:=coalesce(nullif(btrim(household_data->>'name'),''),current_household.name,(main_contact->>'last_name')||' Household');
  chosen_marital:=case when household_data ? 'marital_status' then household_data->>'marital_status' else current_household.marital_status end;
  chosen_anniversary:=case when household_data ? 'anniversary' then (household_data->>'anniversary')::date else current_household.anniversary end;
  chosen_address:=case when household_data ? 'home_address' then nullif(btrim(household_data->>'home_address'),'') else current_household.home_address end;
  if length(chosen_name)>150 or length(chosen_address)>500 or chosen_anniversary>current_date
    or ((spouse_id is not null or request_spouse) and chosen_marital is distinct from 'married')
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

  -- Editing the email to an unmatched one uses the usual new spouse invitation.
  if not staff and (request_spouse or p_payload ? 'spouse_request_id') then
    if request_spouse then
      insert into private.member_intake_spouse_requests as r (organization_id,household_id,invited_by,contact,designate_manager)
      values(tenant,household_id,actor,spouse_contact,coalesce(manager_choice='both',outgoing.designate_manager,false))
      on conflict on constraint member_intake_spouse_requests_pkey do update
        set contact=excluded.contact, designate_manager=excluded.designate_manager,
          request_id=case when (r.contact,r.designate_manager) is distinct from (excluded.contact,excluded.designate_manager)
            then gen_random_uuid() else r.request_id end
        where r.invited_by=actor;
      if not found then raise exception 'Review spouse details again' using errcode='40001'; end if;
    elsif outgoing.request_id is not null then
      delete from private.member_intake_spouse_requests r where r.request_id=outgoing.request_id;
    end if;
  end if;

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
    if staff then
      delete from private.member_intake_spouse_requests r where r.organization_id=tenant and r.household_id=household_id;
    end if;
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
end $function$;

commit;
