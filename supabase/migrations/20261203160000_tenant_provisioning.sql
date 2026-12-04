-- A provisioned organization starts empty. Authority is granted only when the
-- invited owner claims using the verified Auth account for the invited address.
create table private.tenant_configurations (
  organization_id uuid primary key references public.organizations(id),
  brand_color text not null check (brand_color ~ '^#[0-9a-f]{6}$'),
  giving_label text not null check (length(giving_label) between 1 and 100),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);

create table private.tenant_owner_invites (
  organization_id uuid primary key references private.tenant_configurations(organization_id),
  owner_email text not null,
  owner_first_name text not null,
  owner_last_name text not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  claimed_at timestamptz,
  claimed_user_id uuid references auth.users(id),
  check ((claimed_at is null) = (claimed_user_id is null))
);

create index tenant_owner_invites_email_idx on private.tenant_owner_invites(owner_email);
alter table private.tenant_configurations enable row level security;
alter table private.tenant_owner_invites enable row level security;
revoke all on private.tenant_configurations, private.tenant_owner_invites
  from public, anon, authenticated, service_role;

create function private.provision_tenant(
  p_slug text, p_name text, p_kind text, p_owner_email text,
  p_owner_first_name text, p_owner_last_name text, p_token_hash text,
  p_brand_color text, p_giving_label text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  org public.organizations;
  invite private.tenant_owner_invites;
  email text := lower(btrim(p_owner_email));
  display_name text := btrim(p_owner_first_name) || ' ' || btrim(p_owner_last_name);
  expires timestamptz := clock_timestamp() + interval '48 hours';
begin
  if (p_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$') is distinct from true
     or length(p_slug) > 63
     or (length(btrim(p_name)) between 1 and 150) is distinct from true
     or (p_kind in ('church', 'ministry')) is distinct from true
     or (email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$') is distinct from true
     or length(email) > 320
     or (length(btrim(p_owner_first_name)) between 1 and 100) is distinct from true
     or (length(btrim(p_owner_last_name)) between 1 and 100) is distinct from true
     or length(display_name) > 150
     or (p_token_hash ~ '^[0-9a-f]{64}$') is distinct from true
     or (lower(p_brand_color) ~ '^#[0-9a-f]{6}$') is distinct from true
     or (length(btrim(p_giving_label)) between 1 and 100) is distinct from true then
    raise exception 'Invalid tenant or owner invitation details' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('tenant:' || p_slug, 0));
  select * into org from public.organizations where slug = p_slug;
  if found then
    select * into invite from private.tenant_owner_invites
      where organization_id = org.id for update;
    if not found or invite.claimed_at is not null or invite.owner_email <> email
       or org.name <> btrim(p_name) or org.kind <> p_kind
       or invite.owner_first_name <> btrim(p_owner_first_name)
       or invite.owner_last_name <> btrim(p_owner_last_name)
       or not exists (
         select 1 from private.tenant_configurations
         where organization_id = org.id and brand_color = lower(p_brand_color)
           and giving_label = btrim(p_giving_label)
       ) then
      raise exception 'Organization slug is unavailable' using errcode = '23505';
    end if;

    -- Retrying the same request preserves the link. A new proof for the same
    -- pending owner replaces the previous link and refreshes the expiry.
    if invite.token_hash = p_token_hash then
      expires := invite.expires_at;
    else
      update private.tenant_owner_invites
        set token_hash = p_token_hash, expires_at = expires where organization_id = org.id;
    end if;
  else
    insert into public.organizations (slug, name, kind)
      values (p_slug, btrim(p_name), p_kind) returning * into org;
    insert into private.tenant_configurations (organization_id, brand_color, giving_label)
      values (org.id, lower(p_brand_color), btrim(p_giving_label));
    insert into public.giving_organization_config (
      organization_id, giving_enabled, donor_portal_enabled, text_enabled,
      recurring_enabled, pledges_enabled, manual_enabled
    ) values (org.id, false, false, false, false, false, false);
    insert into private.tenant_owner_invites (
      organization_id, owner_email, owner_first_name, owner_last_name, token_hash, expires_at
    ) values (
      org.id, email, btrim(p_owner_first_name), btrim(p_owner_last_name), p_token_hash, expires
    );
  end if;

  return jsonb_build_object('organization_id', org.id, 'slug', org.slug, 'invite_expires_at', expires);
end;
$$;

create function private.claim_tenant_owner(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  invite private.tenant_owner_invites;
  org public.organizations;
  person uuid;
  owner_role uuid;
  department uuid;
  owner_tag uuid;
  owner_permissions constant text[] := array[
    'people.read', 'people.create', 'people.update',
    'staff.view', 'staff.manage', 'tags.read', 'tags.manage',
    'households.read', 'households.manage'
  ];
begin
  if actor is null or (p_token ~ '^[0-9a-f]{64}$') is distinct from true then
    raise exception 'Owner invitation unavailable' using errcode = '42501';
  end if;

  select * into invite from private.tenant_owner_invites
    where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found or invite.expires_at <= clock_timestamp()
     or (invite.claimed_user_id is not null and invite.claimed_user_id <> actor) then
    raise exception 'Owner invitation unavailable' using errcode = '42501';
  end if;
  perform 1 from auth.users
    where id = actor and lower(btrim(email)) = invite.owner_email
      and email_confirmed_at is not null and not coalesce(is_anonymous, false)
    for share;
  if not found then
    raise exception 'Owner invitation unavailable' using errcode = '42501';
  end if;
  select * into strict org from public.organizations where id = invite.organization_id;

  if invite.claimed_user_id is null then
    insert into public.staff_role_templates (organization_id, name, permissions)
      values (org.id, 'Owner admin', owner_permissions) returning id into owner_role;
    insert into public.organization_staff_directory (organization_id, user_id, display_name, reason)
      values (org.id, actor, concat_ws(' ', invite.owner_first_name, invite.owner_last_name),
              'Verified first-owner invitation');
    insert into public.organization_staff_permissions (organization_id, user_id, permission, template_id)
      select org.id, actor, permission, owner_role from unnest(owner_permissions) as permission;

    -- The directory and grants authorize the existing People and tag guards.
    -- Bind the directory to the canonical person after the reviewed account link exists.
    insert into public.organization_people (organization_id, user_id, first_name, last_name, email)
      values (org.id, actor, invite.owner_first_name, invite.owner_last_name, invite.owner_email)
      returning id into person;
    insert into public.portal_account_links (organization_id, person_id, user_id, verification_note)
      values (org.id, person, actor, 'Verified email and first-owner invitation');
    update public.organization_staff_directory set person_id = person
      where organization_id = org.id and user_id = actor;
    insert into public.person_organization_relationships (organization_id, person_id, relationship)
      values (org.id, person, 'staff');

    insert into public.organization_departments (organization_id, name)
      values (org.id, 'Administration') returning id into department;
    insert into public.organization_tags (organization_id, department_id, name)
      values (org.id, department, 'Owner') returning id into owner_tag;
    insert into public.organization_person_tags (organization_id, person_id, tag_id)
      values (org.id, person, owner_tag);

    insert into public.organization_admin_events (organization_id, actor_user_id, subject_id, kind, after_state)
      values (org.id, actor, person, 'staff_access',
        jsonb_build_object('operation', 'owner_invitation', 'template_id', owner_role,
                           'permissions', owner_permissions));
    update private.tenant_owner_invites set claimed_at = clock_timestamp(), claimed_user_id = actor
      where organization_id = org.id;
  elsif not (private.has_staff_permission(org.id, 'staff.manage')
             and private.staff_assignment_active(org.id, actor)) then
    raise exception 'Owner invitation unavailable' using errcode = '42501';
  end if;

  return jsonb_build_object('organization_id', org.id, 'slug', org.slug, 'name', org.name);
end;
$$;

create function private.tenant_configuration(p_org uuid, p_changes jsonb, p_revision integer)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cfg private.tenant_configurations;
  org public.organizations;
  new_name text;
  new_color text;
  new_giving_label text;
begin
  if not private.staff_assignment_active(p_org, auth.uid()) then
    raise exception 'Organization access denied' using errcode = '42501';
  end if;
  if p_changes is not null then
    if not private.has_staff_permission(p_org, 'staff.manage') then
      raise exception 'Organization administrator required' using errcode = '42501';
    end if;
    select * into cfg from private.tenant_configurations where organization_id = p_org for update;
    if not found or not private.has_staff_permission(p_org, 'staff.manage') then
      raise exception 'Organization configuration unavailable' using errcode = '42501';
    end if;
    if cfg.revision is distinct from p_revision then
      raise exception 'Organization configuration changed. Reload and try again.' using errcode = '40001';
    end if;
    if jsonb_typeof(p_changes) <> 'object' or p_changes = '{}'::jsonb then
      raise exception 'Invalid organization settings' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_each(p_changes)
               where key not in ('name', 'brand_color', 'giving_label') or jsonb_typeof(value) <> 'string') then
      raise exception 'Invalid organization settings' using errcode = '22023';
    end if;
    new_name := btrim(p_changes->>'name');
    new_color := lower(p_changes->>'brand_color');
    new_giving_label := btrim(p_changes->>'giving_label');
    if (p_changes ? 'name' and length(new_name) not between 1 and 150)
       or (p_changes ? 'brand_color' and new_color !~ '^#[0-9a-f]{6}$')
       or (p_changes ? 'giving_label' and length(new_giving_label) not between 1 and 100) then
      raise exception 'Invalid organization settings' using errcode = '22023';
    end if;
    if new_name is not null then
      update public.organizations set name = new_name where id = p_org;
    end if;
    update private.tenant_configurations
      set brand_color = coalesce(new_color, brand_color),
          giving_label = coalesce(new_giving_label, giving_label),
          revision = revision + 1,
          updated_at = clock_timestamp()
      where organization_id = p_org returning * into cfg;
  else
    select * into cfg from private.tenant_configurations where organization_id = p_org;
    if not found then return null; end if;
  end if;
  select * into strict org from public.organizations where id = p_org;
  return jsonb_build_object(
    'organization_id', org.id, 'slug', org.slug, 'name', org.name,
    'brand_color', cfg.brand_color, 'giving_label', cfg.giving_label,
    'payments_enabled', false, 'revision', cfg.revision,
    'can_manage', private.has_staff_permission(p_org, 'staff.manage')
  );
end;
$$;

create function public.provision_tenant(
  p_slug text, p_name text, p_kind text, p_owner_email text,
  p_owner_first_name text, p_owner_last_name text, p_token_hash text,
  p_brand_color text, p_giving_label text
) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.provision_tenant(
    p_slug, p_name, p_kind, p_owner_email, p_owner_first_name, p_owner_last_name,
    p_token_hash, p_brand_color, p_giving_label
  )
$$;

create function public.claim_tenant_owner(p_token text) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.claim_tenant_owner(p_token)
$$;

create function public.tenant_configuration(
  p_org uuid, p_changes jsonb default null, p_revision integer default null
) returns jsonb
language sql security invoker set search_path = '' as $$
  select private.tenant_configuration(p_org, p_changes, p_revision)
$$;

revoke all on function
  public.provision_tenant(text,text,text,text,text,text,text,text,text),
  private.provision_tenant(text,text,text,text,text,text,text,text,text),
  public.claim_tenant_owner(text), private.claim_tenant_owner(text),
  public.tenant_configuration(uuid,jsonb,integer), private.tenant_configuration(uuid,jsonb,integer)
  from public, anon, authenticated, service_role;
grant usage on schema private to service_role;
grant execute on function
  public.provision_tenant(text,text,text,text,text,text,text,text,text),
  private.provision_tenant(text,text,text,text,text,text,text,text,text)
  to service_role;
grant execute on function
  public.claim_tenant_owner(text), private.claim_tenant_owner(text),
  public.tenant_configuration(uuid,jsonb,integer), private.tenant_configuration(uuid,jsonb,integer)
  to authenticated;
