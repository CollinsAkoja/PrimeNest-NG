
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('property-images', 'property-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('property-documents', 'property-documents', false, 10485760, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

-- Public images: anyone can view, only listers can upload into their own folder
create policy "property images upload own folder" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.can_list())
  );
create policy "property images update own folder" on storage.objects for update to authenticated
  using (bucket_id = 'property-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "property images delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'property-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Private ownership documents: only the uploader and admins can read
create policy "property documents upload own folder" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'property-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.can_list())
  );
create policy "property documents read own or admin" on storage.objects for select to authenticated
  using (
    bucket_id = 'property-documents'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );
create policy "property documents delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'property-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
