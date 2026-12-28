alter table public.community_overview_sections
  add column title_hi text,
  add column body_hi text,
  add constraint community_overview_sections_title_hi_not_blank
    check (title_hi is null or btrim(title_hi) <> ''),
  add constraint community_overview_sections_body_hi_not_blank
    check (body_hi is null or btrim(body_hi) <> '');

grant update (title_hi, body_hi)
  on table public.community_overview_sections
  to authenticated;
