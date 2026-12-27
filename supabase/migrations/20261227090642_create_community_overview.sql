create table public.community_overview_sections (
  section_key text primary key check (section_key ~ '^[a-z0-9-]+$'),
  title text not null check (btrim(title) <> ''),
  body text not null check (btrim(body) <> ''),
  source_urls text[] not null default '{}'::text[],
  display_order integer not null unique check (display_order >= 0),
  updated_at timestamptz not null default now()
);

alter table public.community_overview_sections enable row level security;

grant select on table public.community_overview_sections to anon, authenticated;
grant update (title, body, source_urls)
  on table public.community_overview_sections
  to authenticated;

create policy "Anyone can read the community overview"
  on public.community_overview_sections
  for select
  to anon, authenticated
  using (true);

create policy "Administrators can edit the community overview"
  on public.community_overview_sections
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

create function public.set_community_overview_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_community_overview_updated_at
  before update on public.community_overview_sections
  for each row
  execute function public.set_community_overview_updated_at();

insert into public.community_overview_sections
  (section_key, title, body, source_urls, display_order)
values
  (
    'overview',
    'The Chik Baraik community',
    $overview$Chik Baraik, also called Chik, Baraik or Badaik, is described as a tribal weaving community native to the Chota Nagpur Plateau in present-day Jharkhand. Significant populations are also reported in Chhattisgarh and Odisha, with smaller communities in West Bengal and Bihar.$overview$,
    array['https://en.wikipedia.org/wiki/Chik_Baraik'],
    0
  ),
  (
    'population-distribution',
    'Population and distribution',
    $overview$The cited 2011 Census figures report around 1.18 lakh community members, including 54,163 in Jharkhand, 27,311 in Chhattisgarh and 21,376 in West Bengal. Other names used include Chikwa and Badaik. These are historical figures and should be read with their source and date.$overview$,
    array['https://en.wikipedia.org/wiki/Chik_Baraik'],
    1
  ),
  (
    'language-religion',
    'Language and religion',
    $overview$Sources describe Nagpuri and Sadri as mother tongues, with Hindi also used as a link language. Religious life is described as predominantly Hindu, alongside local and indigenous traditions. Practices vary across families and regions.$overview$,
    array['https://en.wikipedia.org/wiki/Chik_Baraik'],
    2
  ),
  (
    'etymology-history',
    'Etymology and history',
    $overview$One account connects “Chik” with cloth and “Baraik” with a title meaning “great.” Historical accounts also link the community to service under Nagvanshi rulers and to weaving. A story about an origin from a scarecrow of Lord Shiva is a community legend, not established history.$overview$,
    array['https://en.wikipedia.org/wiki/Chik_Baraik'],
    3
  ),
  (
    'traditional-occupations-culture',
    'Traditional occupations and culture',
    $overview$Chik Baraik people have traditionally woven dhotis, saris, gamchas and other textiles; agriculture is also an important occupation. Accounts describe clan exogamy and clans including Bhainsa (buffalo), Kachhuwa (turtle), Nag (cobra) and Raja Kauwa (crow). Traditions and practices vary among families and places.

Reported worship includes Devi Mai, Surjahi (the sun) and Bar Pahari (a hill deity), as well as reverence for the moon, earth and snake. Festivals mentioned in sources include Asari, Navakhani, Karom and Jitiya.$overview$,
    array[
      'https://www.trijharkhand.in/en/chik-baraik',
      'https://www.trijharkhand.in/hi/chik-baraik'
    ],
    4
  ),
  (
    'historical-classifications',
    'Historical classifications',
    $overview$Nineteenth-century ethnographers offered differing classifications: Edward Tuite Dalton (1872) described an Aryan/Hindu origin, while Herbert Hope Risley (1891) placed the community within the weaving caste Pans. These are colonial-era accounts and should be read in that context; they do not replace contemporary evidence or community self-identification.$overview$,
    array['https://en.wikipedia.org/wiki/Chik_Baraik'],
    5
  ),
  (
    'modern-context',
    'The community today',
    $overview$Traditional weaving continues, though industrial fabrics have reduced its economic role. Community members also work in agriculture, industry and many other occupations while carrying forward cultural identity and artisanal skills.$overview$,
    array[
      'https://www.trijharkhand.in/en/chik-baraik',
      'https://joshuaproject.net/people_groups/16552/IN'
    ],
    6
  );
