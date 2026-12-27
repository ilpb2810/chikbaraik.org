drop policy "Approved members can add items to their own albums"
  on public.community_album_items;

create policy "Approved members can add items to their own albums"
  on public.community_album_items
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.community_albums
      where community_albums.id = album_id
        and community_albums.owner_id = auth.uid()
    )
    and exists (
      select 1
      from public.membership_profiles
      where membership_profiles.user_id = auth.uid()
        and membership_profiles.status = 'approved'
    )
    and (
      (
        media_type = 'photo'
        and storage_path like auth.uid()::text || '-%'
        and video_url is null
      )
      or (
        media_type = 'video'
        and storage_path is null
        and video_url ~* '^https://(www[.])?(youtube[.]com|youtu[.]be|youtube-nocookie[.]com|vimeo[.]com|player[.]vimeo[.]com|facebook[.]com|m[.]facebook[.]com|fb[.]watch|instagram[.]com|instagr[.]am)(/|$)'
      )
    )
  );
