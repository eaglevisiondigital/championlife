-- Legacy courses predate organizations. Bind each course to its owner and
-- preserve Basics access for independent learners on the existing public route.
alter table public.courses add column organization_id uuid references public.organizations(id);
create index courses_organization_idx on public.courses (organization_id);
update public.courses as course
  set organization_id = organization.id
  from public.organizations as organization
  where course.slug = 'getting-a-grip-on-the-basics' and organization.slug = 'champion-life';

-- Some acceptance databases include Dream Track. Its reviewed owner already
-- lives in course_settings, which is absent on the primary migration chain.
do $migration$
begin
  if to_regclass('public.course_settings') is not null then
    update public.courses as course
      set organization_id = settings.organization_id
      from public.course_settings as settings
      where course.id = settings.course_id and course.slug = 'dream-track';
  end if;
end;
$migration$;

comment on column public.courses.organization_id is
  'Owning organization. Courses without verified ownership are hidden from browser roles.';

create index tenant_owner_invites_claimed_user_idx on private.tenant_owner_invites (claimed_user_id)
  where claimed_user_id is not null;

-- A claimed invitation follows the account even after an email change. A
-- pending invitation affects only its intended address and only while valid.
create function private.tenant_identity_scope(p_user uuid)
returns table (invited_at timestamptz, managed boolean)
language sql stable security definer set search_path = '' as $$
  with actor as (
    select id, lower(btrim(email)) as email from auth.users where id = p_user
  ),
  first_invitation as (
    select min(invite.created_at) as invited_at
    from private.tenant_owner_invites as invite join actor
      on invite.claimed_user_id = actor.id
      or (invite.claimed_user_id is null and invite.expires_at > now() and invite.owner_email = actor.email)
  )
  select invitation.invited_at, invitation.invited_at is not null
    or exists (
      select 1 from public.organization_affiliations as affiliation
      join private.tenant_configurations as tenant using (organization_id)
      where affiliation.user_id = actor.id
    )
    or exists (
      select 1 from public.portal_account_links as link
      join private.tenant_configurations as tenant using (organization_id)
      where link.user_id = actor.id
    )
    or exists (
      select 1 from public.organization_staff_directory as assignment
      join private.tenant_configurations as tenant using (organization_id)
      where assignment.user_id = actor.id
    )
  from actor cross join first_invitation as invitation
$$;

create function private.tenant_user_related(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organization_affiliations as affiliation
                where affiliation.organization_id = p_org and affiliation.user_id = p_user)
    or exists (select 1 from public.portal_account_links as link
               where link.organization_id = p_org and link.user_id = p_user and link.active)
    or private.staff_assignment_active(p_org, p_user)
$$;
revoke all on function private.tenant_identity_scope(uuid), private.tenant_user_related(uuid,uuid)
  from public, anon, authenticated, service_role;

create function private.course_access(p_course_id bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.courses as course
    join public.organizations as organization on organization.id = course.organization_id
    cross join private.tenant_identity_scope(auth.uid()) as actor
    where course.id = p_course_id and (
      private.tenant_user_related(organization.id, auth.uid())
      or (course.slug = 'dream-track' and exists (
        select 1 from public.course_enrollments as enrollment
        where enrollment.course_id = course.id and enrollment.user_id = auth.uid()
      ))
      or (organization.slug = 'champion-life' and course.slug = 'getting-a-grip-on-the-basics' and (
        not actor.managed
        or exists (
          select 1 from public.course_enrollments as enrollment
          where enrollment.course_id = course.id and enrollment.user_id = auth.uid()
            and (actor.invited_at is null or enrollment.started_at < actor.invited_at)
        )
      ))
    )
  )
$$;
revoke all on function private.course_access(bigint) from public, anon, authenticated, service_role;
grant execute on function private.course_access(bigint) to authenticated;

alter policy courses_read_authenticated on public.courses using (private.course_access(id));

-- These restrictions compose with each learner's existing owner-only policies.
create policy course_enrollments_tenant_access on public.course_enrollments
  as restrictive for all to authenticated
  using (private.course_access(course_id)) with check (private.course_access(course_id));
create policy lesson_progress_tenant_access on public.lesson_progress
  as restrictive for all to authenticated
  using (private.course_access(course_id)) with check (private.course_access(course_id));
create policy lesson_answers_tenant_access on public.lesson_answers
  as restrictive for all to authenticated
  using (private.course_access(course_id)) with check (private.course_access(course_id));

-- Apply only the course joins and legacy auto-enrollment guard. Preserve the
-- rest of each existing body and stop if the reviewed statements have drifted.
do $migration$
declare
  definition text;
  list_join constant text :=
    'join public.course_enrollments e on e.user_id=l.user_id where l.organization_id=p_org';
  detail_join constant text :=
    'join public.courses c on c.id=e.course_id where e.user_id=target';
  course_lookup constant text :=
    'from public.courses where slug=''getting-a-grip-on-the-basics'' limit 1';
  portal_account_lookup constant text :=
    'from auth.users where lower(btrim(email))=lower(btrim(p_email)) and email_confirmed_at is not null and not coalesce(is_anonymous,false)';
  intake_view constant text := '  if p_action in (''staff_context'',''self_context'') then';
  dream_snapshot constant text :=
    'if p_action in(''dashboard'',''claim_code'',''claim_invite'',''claim_pending'') then return private.course_snapshot(cid,uid);end if;';
begin
  definition := pg_get_functiondef('private.people_workspace(uuid,text,jsonb)'::regprocedure);
  if length(definition) - length(replace(definition, list_join, '')) <> length(list_join)
     or length(definition) - length(replace(definition, detail_join, '')) <> length(detail_join) then
    raise exception 'People course projection changed. Reconcile tenant scope before migrating.';
  end if;
  definition := replace(definition, list_join,
    'join public.course_enrollments e on e.user_id=l.user_id '
    'join public.courses c on c.id=e.course_id and c.organization_id=p_org where l.organization_id=p_org');
  execute replace(definition, detail_join,
    'join public.courses c on c.id=e.course_id and c.organization_id=p_org where e.user_id=target');

  definition := pg_get_functiondef('private.claim_st_lucia_registration()'::regprocedure);
  if length(definition) - length(replace(definition, course_lookup, '')) <> length(course_lookup) then
    raise exception 'Legacy course enrollment changed. Reconcile tenant scope before migrating.';
  end if;
  execute replace(definition, course_lookup,
    'from public.courses where slug=''getting-a-grip-on-the-basics'' and private.course_access(id) limit 1');

  definition := pg_get_functiondef('private.set_portal_account_link(uuid,uuid,text,boolean,text,integer)'::regprocedure);
  if length(definition) - length(replace(definition, portal_account_lookup, '')) <> length(portal_account_lookup) then
    raise exception 'Portal account resolution changed. Reconcile tenant scope before migrating.';
  end if;
  -- Return the same unavailable result for a missing account and an account
  -- owned by a different tenant. Existing verified dual relationships qualify.
  execute replace(definition, portal_account_lookup, $portal$
 from auth.users
 where lower(btrim(email))=lower(btrim(p_email)) and email_confirmed_at is not null and not coalesce(is_anonymous,false)
   and (private.tenant_user_related(p_org, auth.users.id)
     or (not exists (
       select 1 from private.tenant_identity_scope(auth.users.id) as scope where scope.managed
     ) and (not exists (
       select 1 from private.tenant_configurations as cfg where cfg.organization_id = p_org
     ) or not exists (
       select 1 from public.organizations as organization
       where private.tenant_user_related(organization.id, auth.users.id)
     ))))$portal$);

  if to_regprocedure('private.member_household_intake(uuid,text,jsonb)') is not null then
    definition := pg_get_functiondef('private.member_household_intake(uuid,text,jsonb)'::regprocedure);
    if length(definition) - length(replace(definition, intake_view, '')) <> length(intake_view) then
      raise exception 'Member intake authorization changed. Reconcile tenant scope before migrating.';
    end if;
    execute replace(definition, intake_view, format($intake$
  -- Public intake is available on its existing route. Access involving a
  -- provisioned tenant requires an established relationship or invitation.
  if not staff and person_id is null and invitation.person_id is null
    and not private.tenant_user_related(tenant, actor)
    and (exists (select 1 from private.tenant_identity_scope(actor) as scope where scope.managed)
         or exists (select 1 from private.tenant_configurations as cfg where cfg.organization_id = tenant))
  then raise exception 'Member intake unavailable' using errcode='42501'; end if;

%s$intake$, intake_view));
  end if;

  if to_regprocedure('private.dream_track(text,jsonb)') is not null then
    definition := pg_get_functiondef('private.dream_track(text,jsonb)'::regprocedure);
    if length(definition) - length(replace(definition, dream_snapshot, '')) <> length(dream_snapshot) then
      raise exception 'Dream Track dashboard changed. Reconcile tenant scope before migrating.';
    end if;
    execute replace(definition, dream_snapshot, $dream$
 if p_action in('dashboard','claim_code','claim_invite','claim_pending') then
  if not private.course_access(cid)
    and exists (select 1 from private.tenant_identity_scope(uid) as scope where scope.managed)
  then raise exception 'Dream Track access unavailable' using errcode = '42501'; end if;
  return private.course_snapshot(cid,uid);
 end if;$dream$);
  end if;
end;
$migration$;
