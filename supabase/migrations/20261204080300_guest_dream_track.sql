-- A guest-flow invitation belongs to the verified email on the CRM record.
-- The link itself carries no contact data or authorization token.
create table private.guest_dream_track_invites (
  event_id uuid primary key references private.guest_delivery_events(id) on delete cascade,
  organization_id uuid not null,
  person_id uuid not null,
  recipient_email text not null,
  expires_at timestamptz not null default (now() + interval '14 days'),
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz,
  foreign key (organization_id, person_id)
    references public.organization_people(organization_id, id) on delete cascade
);

create index guest_dream_track_invites_recipient_idx
  on private.guest_dream_track_invites (recipient_email, expires_at desc)
  where claimed_at is null;
alter table private.guest_dream_track_invites enable row level security;
revoke all on private.guest_dream_track_invites from public, anon, authenticated, service_role;

create function private.guest_flow_signup_path(
  p_org uuid, p_event_id uuid, p_email text, p_person uuid
) returns text language plpgsql security definer set search_path = '' as $$
declare
  address text := lower(btrim(p_email));
begin
  if not exists (
    select 1
    from private.guest_delivery_events event
    join public.organizations org on org.id = event.organization_id
    where event.id = p_event_id and org.id = p_org and org.slug = 'champion-life'
      and event.guest_person_id = p_person
      and event.kind in ('second-visit', 'third-visit', 'manual-follow-up')
  ) then
    raise exception 'Invalid guest invitation' using errcode = '22023';
  end if;

  if address is not null and address <> '' then
    insert into private.guest_dream_track_invites (event_id, organization_id, person_id, recipient_email)
    select p_event_id, p_org, p_person, address
    from public.organization_people
    where organization_id = p_org and id = p_person and lower(btrim(email)) = address
    on conflict (event_id) do nothing;
  end if;

  return '/guest-dream-track.html';
end;
$$;
revoke all on function private.guest_flow_signup_path(uuid, uuid, text, uuid)
  from public, anon, authenticated, service_role;

create function private.guest_flow_claim_dream_track() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  address text;
  course bigint;
  enrollment bigint;
  invitation private.guest_dream_track_invites%rowtype;
begin
  select lower(btrim(account.email)) into address from auth.users account
  where account.id = actor and account.email_confirmed_at is not null
    and not coalesce(account.is_anonymous, false) and account.deleted_at is null
    and (account.banned_until is null or account.banned_until <= now());
  if address is null then
    raise exception 'Verified sign-in required' using errcode = '42501';
  end if;

  -- The Dream Track forward release owns the course, enrollment and audit schema.
  if to_regclass('public.course_settings') is null then
    raise exception 'Dream Track is temporarily unavailable' using errcode = '55000';
  end if;
  select c.id into course
  from public.courses c
  join public.course_settings s on s.course_id = c.id
  join public.organizations o on o.id = s.organization_id and o.slug = 'champion-life'
  where c.slug = 'dream-track';
  if course is null then
    raise exception 'Dream Track is temporarily unavailable' using errcode = '55000';
  end if;
  if exists (select 1 from public.course_enrollments where user_id = actor and course_id = course) then
    return true;
  end if;

  select invite.* into invitation
  from private.guest_dream_track_invites invite
  join public.organization_people person
    on person.organization_id = invite.organization_id and person.id = invite.person_id
  where invite.recipient_email = address and lower(btrim(person.email)) = address
    and (person.user_id is null or person.user_id = actor)
    and not exists (
      select 1 from public.portal_account_links link
      where link.organization_id = person.organization_id and link.person_id = person.id
        and link.active and link.user_id <> actor
    )
    and invite.claimed_at is null and invite.expires_at > now()
  order by invite.expires_at desc, invite.event_id
  limit 1 for update of invite;
  if invitation.event_id is null then
    return exists (select 1 from public.course_enrollments where user_id = actor and course_id = course);
  end if;

  insert into public.course_enrollments (user_id, course_id)
  values (actor, course) on conflict do nothing returning id into enrollment;
  if enrollment is null then
    return true;
  end if;
  insert into public.course_completions (enrollment_id, person_id)
  values (enrollment, invitation.person_id);
  update private.guest_dream_track_invites
  set claimed_at = now(), claimed_by = actor where event_id = invitation.event_id;
  insert into public.course_audit (course_id, enrollment_id, actor_user_id, action, metadata)
  values (course, enrollment, actor, 'guest_verified_email_invite_accepted',
    jsonb_build_object('guest_event_id', invitation.event_id));
  return true;
end;
$$;

create function public.guest_flow_claim_dream_track() returns boolean
language sql security invoker set search_path = '' as $$
  select private.guest_flow_claim_dream_track();
$$;

revoke all on function private.guest_flow_claim_dream_track(), public.guest_flow_claim_dream_track()
  from public, anon, authenticated, service_role;
grant execute on function private.guest_flow_claim_dream_track(), public.guest_flow_claim_dream_track()
  to authenticated;
