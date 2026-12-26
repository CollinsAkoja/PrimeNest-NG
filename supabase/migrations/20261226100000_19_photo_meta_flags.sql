-- Photo authenticity flags. The browser reads the ORIGINAL photo (before it is shrunk, which removes
-- the hidden information) and reports markers of AI tools or editing apps. These are signals for
-- reviewers, supplied by the lister's browser like the EXIF fields; they never reject anything.
alter table public.property_photos
  add column if not exists meta_flags text[] not null default '{}',
  add column if not exists meta_software text;

alter table public.property_photos
  add constraint property_photos_meta_flags_check
    check (cardinality(meta_flags) <= 6
           and meta_flags <@ array['c2pa','ai_marker','ai_software','editing_software','generator_size']::text[]),
  add constraint property_photos_meta_software_check
    check (meta_software is null or char_length(meta_software) <= 80);

-- Per-listing counts for the admin queue. security_invoker makes the caller's row-level security apply,
-- so a lister only ever sees counts for their own listings and admins see all.
create or replace view public.admin_photo_flags with (security_invoker = true) as
select property_id,
       count(*) filter (where meta_flags && array['ai_marker','ai_software']::text[]) as strong_flags,
       count(*) filter (where cardinality(meta_flags) > 0) as any_flags,
       count(*) as photos
from public.property_photos
group by property_id;

revoke all on public.admin_photo_flags from anon, authenticated;
grant select on public.admin_photo_flags to authenticated;
