create table public.membership_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.membership_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null check (btrim(full_name) <> ''),
  phone text not null check (btrim(phone) <> ''),
  village text not null check (btrim(village) <> ''),
  district text not null check (btrim(district) <> ''),
  state text not null check (btrim(state) <> ''),
  membership_note text not null default '' check (length(membership_note) <= 500),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create unique index membership_profiles_email_key
  on public.membership_profiles (lower(email));

alter table public.membership_admins enable row level security;
alter table public.membership_profiles enable row level security;

grant select on table public.membership_admins to authenticated;
grant select, insert on table public.membership_profiles to authenticated;
grant update (status) on table public.membership_profiles to authenticated;

create policy "Administrators can view their own admin access"
  on public.membership_admins
  for select
  to authenticated
  using (user_id = auth.uid());

create policy "Members can view their own profile and admins can view all"
  on public.membership_profiles
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1
      from public.membership_admins
      where membership_admins.user_id = auth.uid()
    )
  );

create policy "Applicants can submit their own pending profile"
  on public.membership_profiles
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and lower(email) = lower(auth.jwt() ->> 'email')
  );

create policy "Administrators can review membership profiles"
  on public.membership_profiles
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.membership_admins
      where membership_admins.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.membership_admins
      where membership_admins.user_id = auth.uid()
    )
  );

drop policy if exists "Members can upload their own community photos"
  on storage.objects;

create policy "Approved members can upload their own community photos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'community-photos'
    and name like auth.uid()::text || '-%'
    and exists (
      select 1
      from public.membership_profiles
      where membership_profiles.user_id = auth.uid()
        and membership_profiles.status = 'approved'
    )
  );
