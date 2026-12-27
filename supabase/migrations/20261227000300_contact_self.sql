-- Existing tenant identity links identify the contact. A contact address
-- can differ from the sign-in email and never establishes account ownership.
create function private.my_contact(p_slug text, p_write boolean, p_changes jsonb, p_version text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  tenant uuid;
  person uuid;
  result jsonb;
  editable constant text[] := array['first_name','last_name','email','phone','street','city','state','zip','birthday'];
begin
  select o.id into tenant from public.organizations o where o.slug = p_slug;
  if p_write then
    -- Keep the same lock order as tenant account review, then hold the
    -- existing account link through the update, including revocations.
    perform pg_advisory_xact_lock(hashtextextended(tenant::text,0)) where exists (
      select 1 from public.organization_people p where (p.organization_id,p.user_id) = (tenant,actor)
    ) or exists (
      select 1 from public.portal_account_links l where (l.organization_id,l.user_id) = (tenant,actor) and l.active
    );
    perform 1 from public.portal_account_links l
    where (l.organization_id,l.user_id) = (tenant,actor) and l.active for share;
  end if;

  -- Some early People records have a direct owner only. Older partners
  -- may have only a reviewed portal link. Honor either for self contact
  -- fields alone. A revoked link or conflicting identity always blocks.
  select p.id into person
  from auth.users u
  left join public.organization_people direct on (direct.organization_id,direct.user_id) = (tenant,u.id)
  left join public.portal_account_links l on (l.organization_id,l.user_id) = (tenant,u.id)
  join public.organization_people p on (p.organization_id,p.id) = (tenant,coalesce(direct.id,l.person_id))
  where u.id = actor and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    and (l.id is null or (l.active and l.person_id = p.id))
    and (p.user_id is null or p.user_id = actor)
    and not exists (
      select 1 from public.portal_account_links other
      where (other.organization_id,other.person_id) = (tenant,p.id) and other.user_id <> actor
    )
    and not exists (
      select 1 from public.organization_staff_directory d
      where d.organization_id = tenant and (
        (d.user_id = actor and d.person_id is distinct from p.id)
        or (d.person_id = p.id and d.user_id <> actor)
      )
    );
  if person is null then
    raise exception 'A verified account link is required' using errcode = '42501';
  end if;

  if p_write then
    if jsonb_typeof(p_changes) is distinct from 'object' or p_changes - editable <> '{}'::jsonb then
      raise exception 'Only your contact information can be changed here' using errcode = '22023';
    end if;
    result := private.contact_save(tenant, person, p_changes, p_version, true);
  else
    result := private.contact_record(tenant, person, true);
  end if;

  -- Project explicitly so future staff-only fields stay off the account page.
  return (select jsonb_object_agg(key,value) from jsonb_each(result)
    where key = any(editable) or key in ('id','version'));
end;
$$;

create function public.my_contact_record(p_slug text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.my_contact(p_slug, false, null, null);
$$;

create function public.my_contact_save(p_slug text, p_changes jsonb, p_version text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.my_contact(p_slug, true, p_changes, p_version);
$$;

revoke all on function private.my_contact(text,boolean,jsonb,text),
  public.my_contact_record(text), public.my_contact_save(text,jsonb,text)
  from public, anon, authenticated, service_role;
grant execute on function private.my_contact(text,boolean,jsonb,text),
  public.my_contact_record(text), public.my_contact_save(text,jsonb,text)
  to authenticated;

-- The household form submits a read-only sign-in email to verify the primary
-- adult. Preserve the linked person's chosen contact address during that save.
create or replace function private.member_intake_person(p_org uuid, p_id uuid, p_data jsonb, p_staff boolean)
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
      email=case when not p_staff and user_id=auth.uid() then email
        else coalesce(p_data->>'email',email) end,
      phone=coalesce(p_data->>'phone',phone)
    where organization_id=p_org and id=p_id returning id into result;
    if not found then raise exception 'Contact unavailable' using errcode='42501'; end if;
  end if;
  return result;
end $$;

notify pgrst, 'reload schema';
