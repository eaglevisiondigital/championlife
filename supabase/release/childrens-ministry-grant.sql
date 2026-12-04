-- Load into one trusted, direct database session after the Children's Ministry
-- migrations. These functions exist only in that session. Loading grants nothing.
create function pg_temp.reviewed_kids_contact(
  p_org uuid, p_user uuid, p_person uuid, p_human uuid,
  p_first text, p_last text, p_email text, p_reason text
) returns uuid language plpgsql set search_path = '' as $$
declare
  person public.organization_people;
  link public.portal_account_links;
  directory public.organization_staff_directory;
begin
  if p_person is null then
    if exists (
      select 1 from public.organization_people
      where organization_id = p_org and (
        user_id = p_user or lower(btrim(email)) = p_email
        or (lower(btrim(first_name)), lower(btrim(last_name))) = (lower(p_first), lower(p_last))
      )
    ) then
      raise exception 'Review the existing Person and pass its exact ID';
    end if;
    insert into public.organization_people
      (organization_id, user_id, human_id, first_name, last_name, email)
    values (p_org, p_user, p_human, p_first, p_last, p_email)
    returning * into person;
  else
    select * into person from public.organization_people
      where (organization_id, id, user_id) = (p_org, p_person, p_user) for update;
    if not found or (p_human is not null and person.human_id <> p_human) then
      raise exception 'Reviewed Person/account mismatch; reconcile before granting';
    end if;
  end if;

  select * into link from public.portal_account_links
    where (organization_id, person_id) = (p_org, person.id) for update;
  if not found then
    perform public.set_portal_account_link(p_org, person.id, p_email, true, p_reason, 0);
  elsif link.user_id <> p_user or not link.active then
    raise exception 'Existing portal link conflicts with the reviewed account';
  end if;

  select * into directory from public.organization_staff_directory
    where (organization_id, user_id) = (p_org, p_user) for update;
  if not found then
    perform public.people_workspace(p_org, 'assignment', jsonb_build_object(
      'person_id', person.id, 'active', true, 'revision', 0, 'reason', p_reason
    ));
  elsif directory.person_id is distinct from person.id
    or not private.staff_assignment_active(p_org, p_user) then
    raise exception 'Existing directory assignment requires review';
  end if;

  if not exists (
    select 1 from public.organization_people as p
    join public.portal_account_links as l
      on (l.organization_id, l.user_id, l.person_id) = (p.organization_id, p.user_id, p.id)
    join public.organization_staff_directory as d
      on (d.organization_id, d.user_id, d.person_id) = (p.organization_id, p.user_id, p.id)
    where (p.organization_id, p.user_id, p.id) = (p_org, p_user, person.id) and l.active
      and private.staff_assignment_active(p_org, p_user)
  ) then raise exception 'Person, account link and directory write did not agree'; end if;
  return person.id;
end;
$$;

create function pg_temp.reviewed_kids_tag(
  p_org uuid, p_person uuid, p_area_key text, p_department text, p_tag text,
  p_publisher boolean
) returns uuid language plpgsql set search_path = '' as $$
declare
  dept public.organization_departments;
  tag public.organization_tags;
  area uuid;
  rule public.portal_tag_rules;
  selected_rule_id uuid;
begin
  select * into dept from public.organization_departments
    where organization_id = p_org and lower(btrim(name)) = lower(p_department) for update;
  if not found then
    insert into public.organization_departments (organization_id, name)
    values (p_org, p_department) returning * into dept;
  elsif not dept.active then
    raise exception 'Reviewed tag department is inactive';
  end if;

  select * into tag from public.organization_tags
    where organization_id = p_org and lower(btrim(name)) = lower(p_tag) for update;
  if not found then
    insert into public.organization_tags (organization_id, department_id, name)
    values (p_org, dept.id, p_tag) returning * into tag;
  elsif not tag.active or tag.department_id <> dept.id or tag.workflow_enabled then
    raise exception 'Reviewed tag is inactive, in another department, or has a workflow';
  end if;

  if p_area_key is not null then
    select id into strict area from public.portal_areas
      where organization_id = p_org and area_key = p_area_key;
  end if;
  if exists (
    select 1 from public.portal_tag_rules
    where organization_id = p_org and tag_id = tag.id and enabled and area_id is distinct from area
  ) then raise exception 'Reviewed tag already grants an unexpected portal area'; end if;

  if area is not null then
    select * into rule from public.portal_tag_rules
      where (organization_id, area_id, tag_id) = (p_org, area, tag.id);
    if coalesce(rule.enabled, false) then
      selected_rule_id := rule.id;
    else
      if exists (
        select 1 from public.organization_person_tags
        where organization_id = p_org and tag_id = tag.id and person_id <> p_person and active
      ) then raise exception 'Enabling this tag rule would grant access to another Person'; end if;
      selected_rule_id := (public.set_portal_tag_rule(
        p_org, area, tag.id, true, coalesce(rule.revision, 0)
      )->>'id')::uuid;
    end if;

    if p_publisher and not exists (
      select 1 from private.childrens_ministry_publisher_rules as publisher
      where publisher.rule_id = selected_rule_id
    ) then
      if exists (
        select 1 from public.organization_person_tags
        where organization_id = p_org and tag_id = tag.id and person_id <> p_person and active
      ) then raise exception 'Marking this rule as publishing would grant another Person'; end if;
      insert into private.childrens_ministry_publisher_rules values (selected_rule_id);
    elsif not p_publisher and exists (
      select 1 from private.childrens_ministry_publisher_rules as publisher
      where publisher.rule_id = selected_rule_id
    ) then
      raise exception 'Reviewed access tag unexpectedly grants publishing';
    end if;
  end if;

  insert into public.organization_person_tags (organization_id, person_id, tag_id)
  values (p_org, p_person, tag.id)
  on conflict (person_id, tag_id) do update set active = true
  where not organization_person_tags.active;
  if not exists (
    select 1 from public.organization_person_tags
    where (organization_id, person_id, tag_id) = (p_org, p_person, tag.id) and active
  ) then raise exception 'Tag assignment was not saved'; end if;
  return tag.id;
end;
$$;

create function pg_temp.grant_childrens_ministry_access(
  p_actor uuid, p_user uuid, p_email text, p_first text, p_last text,
  p_church_person uuid, p_outreach_person uuid, p_role text,
  p_staff_permissions text[], p_reason text
) returns jsonb language plpgsql set search_path = '' as $$
declare
  church uuid;
  outreach uuid;
  tenant uuid;
  church_person uuid;
  outreach_person uuid;
  human uuid;
  staff_key text;
  requested text[];
  memberships boolean := p_role in ('member_publisher', 'member_teacher');
  publisher boolean := p_role in ('full_publisher', 'member_publisher');
  staff_keys text[];
  course_badge boolean;
  original_audit_claim text := current_setting('request.jwt.claim.sub', true);
  required_operator_keys constant text[] :=
    array['people.read','people.create','people.update','staff.manage','portal.manage','tags.read','tags.manage'];
begin
  if current_user <> 'postgres' or p_actor is null or p_user is null or p_actor = p_user
     or (auth.uid() is not null and auth.uid() <> p_actor)
     or p_role is null or p_role not in ('full_publisher', 'member_publisher', 'member_teacher')
     or p_email is null or length(btrim(p_email)) not between 3 and 320
     or p_first is null or length(btrim(p_first)) not between 1 and 100
     or p_last is null or length(btrim(p_last)) not between 1 and 100
     or p_reason is null or length(btrim(p_reason)) not between 10 and 500 then
    raise exception 'Trusted operator, reviewed subject and approval reference required';
  end if;
  p_email := lower(btrim(p_email));
  requested := coalesce(p_staff_permissions, array[]::text[]);
  if array_position(requested, null) is not null or not requested <@ private.staff_permission_keys()
     or exists (select 1 from unnest(requested) as key where key ~ '^(payments\.|finance\.(configure|merchant\.)|forms\.payment\.)')
     or (p_role = 'full_publisher' and not required_operator_keys <@ requested)
     or (memberships and cardinality(requested) <> 0)
     or (not memberships and p_outreach_person is not null) then
    raise exception 'Use the reviewed, explicit staff permission list for the requested role';
  end if;

  perform 1 from auth.users
  where id = p_user and lower(btrim(email)) = p_email and email_confirmed_at is not null
    and not coalesce(is_anonymous, false) and deleted_at is null
    and (banned_until is null or banned_until <= now()) for share;
  if not found or (select count(*) from auth.users where lower(btrim(email)) = p_email) <> 1 then
    raise exception 'Exactly one verified Auth account matching the reviewed UUID is required';
  end if;

  select id into strict church from public.organizations where slug = 'champion-life' and kind = 'church';
  if memberships then
    select id into strict outreach from public.organizations where slug = 'sowgo' and kind = 'ministry';
  end if;

  -- The explicit verified operator is the audit actor for existing People and
  -- tag guards. This transaction-local setting issues no credential or session.
  perform set_config('request.jwt.claim.sub', p_actor::text, true);
  for tenant in select id from public.organizations where id in (church, outreach) order by id loop
    perform pg_advisory_xact_lock(hashtextextended(tenant::text, 0));
    perform pg_advisory_xact_lock(hashtextextended(tenant::text || ':portal', 0));
    if exists (
      select 1 from unnest(required_operator_keys) as key
      where not private.has_staff_permission(tenant, key)
    ) then raise exception 'Operator lacks current People, Staff, Portal or Tag authority'; end if;
  end loop;

  church_person := pg_temp.reviewed_kids_contact(
    church, p_user, p_church_person, null, btrim(p_first), btrim(p_last), p_email, p_reason
  );
  perform pg_temp.reviewed_kids_tag(
    church, church_person, 'childrens_ministry', 'Children''s Ministry', 'Children''s Ministry Team', false
  );
  if publisher then
    perform pg_temp.reviewed_kids_tag(
      church, church_person, 'childrens_ministry', 'Children''s Ministry', 'Children''s Curriculum Publisher', true
    );
  end if;
  if private.childrens_ministry_person(church, p_user) is distinct from church_person
     or private.childrens_ministry_can_publish(church, p_user) is distinct from publisher then
    raise exception 'The requested Children''s Ministry grant did not read back';
  end if;

  if memberships then
    select human_id into strict human from public.organization_people
      where organization_id = church and id = church_person;
    outreach_person := pg_temp.reviewed_kids_contact(
      outreach, p_user, p_outreach_person, human, btrim(p_first), btrim(p_last), p_email, p_reason
    );
    perform pg_temp.reviewed_kids_tag(church, church_person, 'church_member', 'Church Membership', 'Church Member', false);
    perform pg_temp.reviewed_kids_tag(church, church_person, 'dream_team', 'Dream Team', 'Dream Team Member', false);
    perform pg_temp.reviewed_kids_tag(church, church_person, null, 'Dream Team', 'Dream Track Badge', false);
    perform pg_temp.reviewed_kids_tag(outreach, outreach_person, 'sowgo_partner', 'Outreach Partnerships', 'Outreach Partner', false);
    insert into public.organization_affiliations (organization_id, user_id, affiliation)
    values (church, p_user, 'church_member'), (church, p_user, 'volunteer'), (outreach, p_user, 'partner')
    on conflict do nothing;

    -- Keep contact relationships in the same model used by People Staff.
    perform public.people_workspace(relationship.organization_id, 'relationship',
      jsonb_build_object('person_id', relationship.person_id, 'relationship', relationship.kind))
    from (values (church, church_person, 'member'), (church, church_person, 'volunteer'),
      (outreach, outreach_person, 'partner')) as relationship (organization_id, person_id, kind)
    where not exists (
      select 1 from public.person_organization_relationships as existing
      where (existing.organization_id, existing.person_id, existing.relationship) =
        (relationship.organization_id, relationship.person_id, relationship.kind)
        and existing.active and existing.effective_at <= now()
        and (existing.expires_at is null or existing.expires_at > now())
    );

    if (select count(*) from public.organization_affiliations as affiliation
      join (values (church, 'church_member'), (church, 'volunteer'), (outreach, 'partner'))
        as expected (organization_id, kind)
        on (affiliation.organization_id, affiliation.affiliation) = (expected.organization_id, expected.kind)
      where affiliation.user_id = p_user) <> 3 or (
      select count(*) from public.portal_areas as area
      where (area.organization_id, area.area_key) in (
        (church, 'church_member'), (church, 'dream_team'), (outreach, 'sowgo_partner')
      ) and exists (
        select 1 from private.portal_matching_tag_rules(area.organization_id, area.id, p_user)
      )
    ) <> 3 then raise exception 'Member, Dream Team and outreach grants did not read back'; end if;

    if to_regclass('public.course_completions') is not null then
      execute $query$
        select exists (
          select 1 from public.course_completions as completion
          join public.course_enrollments as enrollment on enrollment.id = completion.enrollment_id
          join public.courses as course on course.id = enrollment.course_id
          where enrollment.user_id = $1 and course.slug = 'dream-track'
            and completion.badge_awarded_at is not null and completion.badge_revoked_at is null
        )
      $query$ into course_badge using p_user;
    end if;
  end if;

  -- A trusted operator supplies an explicit capability list from the standing
  -- ruling. Existing active conflicting scope or time limits require review.
  foreach staff_key in array requested loop
    if exists (
      select 1 from public.organization_staff_permissions as grant_row
      where (grant_row.organization_id, grant_row.user_id, grant_row.permission) = (church, p_user, staff_key)
        and (grant_row.department_ids is not null or grant_row.revoked_at is not null
          or grant_row.effective_at > now() or grant_row.expires_at is not null)
    ) then raise exception 'Existing scope, expiry or revocation requires review'; end if;

    insert into public.organization_staff_permissions (organization_id, user_id, permission)
    values (church, p_user, staff_key) on conflict do nothing;
  end loop;
  select coalesce(array_agg(g.permission order by g.permission), array[]::text[])
  into staff_keys from public.organization_staff_permissions as g
  where (g.organization_id, g.user_id) = (church, p_user)
    and g.department_ids is null and g.revoked_at is null and g.effective_at <= now()
    and (g.expires_at is null or g.expires_at > now());
  if not requested <@ staff_keys then raise exception 'Staff permission readback did not match'; end if;

  insert into public.organization_admin_events
    (organization_id, actor_user_id, subject_id, kind, after_state)
  values (church, p_actor, church_person, 'staff_access', jsonb_build_object(
    'operation', 'childrens_ministry_access', 'reason', p_reason, 'database_operator', session_user,
    'publisher', publisher, 'requested_staff_permissions', requested
  ));
  perform set_config('request.jwt.claim.sub', coalesce(original_audit_claim, ''), true);
  return jsonb_build_object(
    'organization_id', church, 'user_id', p_user, 'church_person_id', church_person,
    'outreach_organization_id', outreach, 'outreach_person_id', outreach_person,
    'verified_people_chain', true, 'can_publish', publisher, 'staff_permissions', staff_keys,
    'church_member', memberships, 'dream_team_member', memberships,
    'dream_track_badge_tag', memberships, 'dream_track_course_badge', course_badge,
    'outreach_partner', memberships
  );
end;
$$;

-- Use verified account identifiers from the private ruling. This grant only
-- assigns Kids tags to a Person whose account chain is already active.
create temporary table childrens_ministry_reviewed_accounts (
  profile text primary key,
  user_id uuid not null unique,
  email text not null unique check (email = lower(btrim(email)) and length(email) between 3 and 320),
  person_id uuid not null unique
);
revoke all on pg_temp.childrens_ministry_reviewed_accounts from public;

create function pg_temp.grant_ruled_childrens_ministry_access(
  p_actor uuid, p_profile text, p_reason text
) returns jsonb language plpgsql set search_path = '' as $$
declare
  church uuid;
  binding pg_temp.childrens_ministry_reviewed_accounts;
  team_tag constant text := 'Children''s Ministry Team';
  publisher_tag constant text := 'Children''s Curriculum Publisher';
  tags text[] := case p_profile
    when 'katie-fowler' then array[publisher_tag] -- Katie Fowler
    when 'danielle-shaffer' then array[team_tag] -- Danielle Shaffer
    when 'jackson-shared' then array[team_tag, publisher_tag] -- Joshua and Shara Jackson, respectively
  end;
  tag text;
  original_audit_claim text := current_setting('request.jwt.claim.sub', true);
  required_operator_keys constant text[] :=
    array['people.read', 'staff.manage', 'portal.manage', 'tags.read', 'tags.manage'];
  can_publish boolean;
begin
  if current_user <> 'postgres' or p_actor is null or (auth.uid() is not null and auth.uid() <> p_actor)
     or tags is null
     or (length(btrim(p_reason)) between 10 and 500) is not true then
    raise exception 'Trusted operator, reviewed Kids profile and approval reference required';
  end if;
  select * into binding from pg_temp.childrens_ministry_reviewed_accounts where profile = p_profile;
  if not found or binding.user_id = p_actor then
    raise exception 'A private reviewed account binding for this Kids profile is required';
  end if;
  select id into strict church from public.organizations where slug = 'champion-life' and kind = 'church';
  perform pg_advisory_xact_lock(hashtextextended(church::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(church::text || ':portal', 0));
  perform set_config('request.jwt.claim.sub', p_actor::text, true);
  if exists (select 1 from unnest(required_operator_keys) as key where not private.has_staff_permission(church, key)) then
    raise exception 'Operator lacks current People, Staff, Portal or Tag authority';
  end if;

  perform 1 from auth.users
  where id = binding.user_id and lower(btrim(email)) = binding.email and email_confirmed_at is not null
    and not coalesce(is_anonymous, false) and deleted_at is null
    and (banned_until is null or banned_until <= now()) for share;
  if not found or (select count(*) from auth.users where lower(btrim(email)) = binding.email) <> 1 then
    raise exception 'Exactly one verified Auth account matching the reviewed UUID is required';
  end if;
  if not private.people_chain_staff_consistent(church, binding.user_id) or not exists (
    select 1 from public.organization_staff_directory
    where (organization_id, user_id, person_id) = (church, binding.user_id, binding.person_id)
  ) then raise exception 'The reviewed Person, active portal link and directory assignment must already agree'; end if;

  foreach tag in array tags loop
    perform pg_temp.reviewed_kids_tag(
      church, binding.person_id, 'childrens_ministry', 'Children''s Ministry', tag, tag = publisher_tag
    );
  end loop;
  can_publish := private.childrens_ministry_can_publish(church, binding.user_id);
  if private.childrens_ministry_person(church, binding.user_id) is distinct from binding.person_id
     or (publisher_tag = any(tags) and not can_publish) then
    raise exception 'The requested Children''s Ministry grant did not read back';
  end if;

  insert into public.organization_admin_events (organization_id, actor_user_id, subject_id, kind, after_state)
  values (church, p_actor, binding.person_id, 'staff_access', jsonb_build_object(
    'operation', 'childrens_ministry_ruled_grant', 'profile', p_profile, 'tags', tags,
    'reason', p_reason, 'database_operator', session_user
  ));
  perform set_config('request.jwt.claim.sub', coalesce(original_audit_claim, ''), true);
  return jsonb_build_object('profile', p_profile, 'person_id', binding.person_id, 'tags', tags, 'can_publish', can_publish);
end;
$$;

revoke execute on function pg_temp.reviewed_kids_contact(uuid, uuid, uuid, uuid, text, text, text, text),
  pg_temp.reviewed_kids_tag(uuid, uuid, text, text, text, boolean),
  pg_temp.grant_ruled_childrens_ministry_access(uuid, text, text),
  pg_temp.grant_childrens_ministry_access(uuid, uuid, text, text, text, uuid, uuid, text, text[], text)
from public;
