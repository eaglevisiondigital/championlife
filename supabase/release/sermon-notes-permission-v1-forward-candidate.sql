-- Add the sermon notes permission to the installed People/Staff vocabulary.
-- Preserve the capabilities already present on this target.
begin;

do $registry$
declare
  keys text[];
begin
  select array_agg(distinct key order by key) into keys
    from unnest(private.staff_permission_keys() || array['sermon_notes.manage']) as existing(key);

  alter table public.organization_staff_permissions
    drop constraint organization_staff_permissions_permission_check;
  execute format(
    'alter table public.organization_staff_permissions add constraint organization_staff_permissions_permission_check check (permission = any(%L::text[]))',
    keys
  );
  execute format(
    'create or replace function private.staff_permission_keys() returns text[] language sql immutable set search_path = '''' as %L',
    format('select %L::text[]', keys)
  );
end;
$registry$;

commit;
