insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'community-photos',
  'community-photos',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
);

create policy "Public can view community photos"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'community-photos');

create policy "Members can upload their own community photos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'community-photos'
    and name like auth.uid()::text || '-%'
  );
