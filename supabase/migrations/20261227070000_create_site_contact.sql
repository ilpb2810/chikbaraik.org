create table public.site_contact (
  id integer primary key default 1 check (id = 1),
  email text,
  phone text,
  whatsapp_url text,
  address text,
  website_url text,
  facebook_url text,
  instagram_url text
);

alter table public.site_contact enable row level security;

create policy "Anyone can read published contact details"
  on public.site_contact
  for select
  to anon, authenticated
  using (true);

grant select on table public.site_contact to anon, authenticated;
