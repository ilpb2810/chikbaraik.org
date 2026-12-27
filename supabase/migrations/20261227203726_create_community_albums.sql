create table public.community_albums (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.community_album_items (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.community_albums (id) on delete cascade,
  media_type text not null check (media_type in ('photo', 'video')),
  storage_path text,
  video_url text,
  caption text not null default '' check (char_length(caption) <= 200),
  created_at timestamptz not null default now(),
  check (
    (media_type = 'photo' and storage_path is not null and video_url is null)
    or (media_type = 'video' and storage_path is null and video_url is not null)
  ),
  check (
    storage_path is null
    or (
      storage_path <> ''
      and storage_path !~ '/'
      and char_length(storage_path) <= 500
    )
  ),
  check (
    video_url is null
    or video_url ~* '^https://(www[.])?(youtube[.]com|youtu[.]be|youtube-nocookie[.]com|vimeo[.]com|player[.]vimeo[.]com|facebook[.]com|m[.]facebook[.]com|fb[.]watch|instagram[.]com|instagr[.]am)(/|$)'
  )
);

create unique index community_album_items_storage_path_key
  on public.community_album_items (storage_path)
  where storage_path is not null;

create index community_albums_owner_created_at_idx
  on public.community_albums (owner_id, created_at desc);

create index community_album_items_album_created_at_idx
  on public.community_album_items (album_id, created_at desc);

alter table public.community_albums enable row level security;
alter table public.community_album_items enable row level security;

grant select on table public.community_albums, public.community_album_items
  to anon, authenticated;
grant insert on table public.community_albums, public.community_album_items
  to authenticated;

create policy "Public can view community albums"
  on public.community_albums
  for select
  to anon, authenticated
  using (true);

create policy "Approved members can create their own community albums"
  on public.community_albums
  for insert
  to authenticated
  with check (
    owner_id = auth.uid()
    and exists (
      select 1
      from public.membership_profiles
      where membership_profiles.user_id = auth.uid()
        and membership_profiles.status = 'approved'
    )
  );

create policy "Public can view community album items"
  on public.community_album_items
  for select
  to anon, authenticated
  using (true);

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

drop policy if exists "Approved members can remove their own community photos"
  on storage.objects;

create policy "Approved members can remove their own community photos"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'community-photos'
    and name like auth.uid()::text || '-%'
    and exists (
      select 1
      from public.membership_profiles
      where membership_profiles.user_id = auth.uid()
        and membership_profiles.status = 'approved'
    )
  );

with legacy_photos as (
  select
    users.id as owner_id,
    objects.name as storage_path,
    objects.created_at
  from storage.objects as objects
  join auth.users as users
    on objects.name like users.id::text || '-%'
  where objects.bucket_id = 'community-photos'
    and coalesce(objects.metadata ->> 'mimetype', '') like 'image/%'
),
legacy_albums as (
  insert into public.community_albums (owner_id, title)
  select distinct owner_id, 'Community photos'
  from legacy_photos
  returning id, owner_id
)
insert into public.community_album_items (
  album_id,
  media_type,
  storage_path,
  created_at
)
select
  albums.id,
  'photo',
  photos.storage_path,
  photos.created_at
from legacy_photos as photos
join legacy_albums as albums using (owner_id);
