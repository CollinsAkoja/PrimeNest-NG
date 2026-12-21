create table if not exists public.property_photos (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  url text not null check (char_length(url) <= 600),
  slot text not null check (slot in ('front','back','inside','land_road','land_far_end','land_boundary','other')),
  exif_lat double precision check (exif_lat is null or exif_lat between -90 and 90),
  exif_lng double precision check (exif_lng is null or exif_lng between -180 and 180),
  exif_taken_at timestamptz,
  device_lat double precision check (device_lat is null or device_lat between -90 and 90),
  device_lng double precision check (device_lng is null or device_lng between -180 and 180),
  device_accuracy_m double precision check (device_accuracy_m is null or device_accuracy_m >= 0),
  exif_distance_m double precision,
  device_distance_m double precision,
  created_at timestamptz not null default now(),
  unique (property_id, url)
);
create index if not exists property_photos_property_idx on public.property_photos (property_id);
alter table public.property_photos enable row level security;
revoke all on public.property_photos from anon, authenticated;
grant select, insert on public.property_photos to authenticated;

-- Only the listing's owner can add checks to it; the distances are measured here, never trusted from the browser.
create policy photos_insert_owner on public.property_photos for insert to authenticated
  with check (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));
create policy photos_select_owner_or_admin on public.property_photos for select to authenticated
  using ((select public.is_admin()) or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));

create or replace function public.property_photos_measure()
returns trigger language plpgsql security definer set search_path = '' as $$
declare loc extensions.geography;
begin
  select location into loc from public.properties where id = new.property_id;
  new.exif_distance_m := case when new.exif_lat is not null and new.exif_lng is not null and loc is not null
    then extensions.st_distance(loc, extensions.st_setsrid(extensions.st_makepoint(new.exif_lng, new.exif_lat), 4326)::extensions.geography) end;
  new.device_distance_m := case when new.device_lat is not null and new.device_lng is not null and loc is not null
    then extensions.st_distance(loc, extensions.st_setsrid(extensions.st_makepoint(new.device_lng, new.device_lat), 4326)::extensions.geography) end;
  return new;
end $$;
revoke all on function public.property_photos_measure() from public, anon, authenticated;
create trigger property_photos_measure_trg before insert on public.property_photos
  for each row execute function public.property_photos_measure();