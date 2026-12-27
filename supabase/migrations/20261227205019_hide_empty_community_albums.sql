drop policy "Public can view community albums"
  on public.community_albums;

create policy "Public can view shared albums and owners can view drafts"
  on public.community_albums
  for select
  to anon, authenticated
  using (
    owner_id = auth.uid()
    or exists (
      select 1
      from public.community_album_items
      where community_album_items.album_id = community_albums.id
    )
  );
