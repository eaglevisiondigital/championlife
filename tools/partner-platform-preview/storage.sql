-- Apply only to the qualified synthetic Supabase Storage schema.
begin;
insert into storage.buckets (id, name, public)
values ('partner-platform-preview-private', 'partner-platform-preview-private', false);

-- Keep generic listing, downloads, and Storage signing outside the participant path.
-- Restrictive policies also apply when the project has other permissive Storage policies.
create policy partner_preview_hide_bucket on storage.buckets as restrictive
  for all to anon, authenticated
  using (id <> 'partner-platform-preview-private')
  with check (id <> 'partner-platform-preview-private');

create policy partner_preview_hide_objects on storage.objects as restrictive
  for all to anon, authenticated
  using (bucket_id <> 'partner-platform-preview-private')
  with check (bucket_id <> 'partner-platform-preview-private');
commit;
