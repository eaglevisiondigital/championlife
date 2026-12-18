-- Draft #239, for the reviewed 2026-12-18 Champion Life baseline only.
-- Production already enforces the roster gate and assignment policies.
begin;
set local search_path = pg_catalog;

-- Check the invoker and the implementation separately. The public wrapper
-- did not change when the private roster gained staff.manage and actor checks.
do $$
declare
  assignment_check constant text :=
    'private.guest_team_assignment_allowed(organization_id, person_id, tag_id)';
begin
  if (select md5(prosrc) from pg_proc
      where oid = to_regprocedure('public.guest_team_access_roster()') and not prosecdef)
       is distinct from '3a64d848f6c5d555453c785560a116e7'
     or (select md5(prosrc) from pg_proc
         where oid = to_regprocedure('private.guest_team_access_roster()') and prosecdef)
       is distinct from '222df01c866216701bdad25cf3c9b799'
     or (select md5(prosrc) from pg_proc
         where oid = to_regprocedure('private.guest_team_assignment_allowed(uuid,uuid,uuid)') and prosecdef)
       is distinct from 'aece7dfef90c65a8b8db5b2aa4717d8b' then
    raise exception 'Review the Guest Team Access roster and assignment functions before installing';
  end if;

  -- Both restrictive policies must call the canonical-tag filter directly.
  -- Keep existing permissive policies, row checks and audit triggers intact.
  if (select relrowsecurity from pg_class where oid = 'public.organization_person_tags'::regclass) is not true
     or (select count(*) from pg_policy
         where polrelid = 'public.organization_person_tags'::regclass
           and not polpermissive and polroles = array['authenticated'::regrole::oid]
           and pg_get_expr(polwithcheck, polrelid) = assignment_check
           and ((polname = 'guest_team_assignment_insert' and polcmd = 'a' and polqual is null)
             or (polname = 'guest_team_assignment_update' and polcmd = 'w'
                 and pg_get_expr(polqual, polrelid) = assignment_check))) <> 2 then
    raise exception 'Review the Guest Team Access assignment RLS and policies before installing';
  end if;
end
$$;

-- Expose the same filter without additional privileges. A true result for an
-- ordinary tag leaves authorization to the existing table policies.
create function public.guest_team_assignment_allowed(p_org uuid, p_person uuid, p_tag uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select private.guest_team_assignment_allowed(p_org, p_person, p_tag)
$$;
revoke all on function public.guest_team_assignment_allowed(uuid, uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.guest_team_assignment_allowed(uuid, uuid, uuid) to authenticated;

commit;
