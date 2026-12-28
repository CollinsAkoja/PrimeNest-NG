-- Door tour on normal photos: a lister marks a door on one of the listing's photos and picks the photo it leads to.
-- Positions are percentages of the photo, so they work at any screen size.
create table public.tour_doors (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  from_photo uuid not null references public.property_photos(id) on delete cascade,
  to_photo uuid not null references public.property_photos(id) on delete cascade,
  x numeric(5,2) not null check (x between 0 and 100),
  y numeric(5,2) not null check (y between 0 and 100),
  w numeric(5,2) not null default 10 check (w between 3 and 60),
  h numeric(5,2) not null default 20 check (h between 3 and 80),
  label text check (label is null or char_length(label) between 1 and 40),
  created_at timestamptz not null default now(),
  check (from_photo <> to_photo)
);
create index tour_doors_property_idx on public.tour_doors (property_id);
create index tour_doors_from_idx on public.tour_doors (from_photo);

alter table public.tour_doors enable row level security;
revoke all on public.tour_doors from anon, authenticated;
grant select, insert, delete on public.tour_doors to authenticated;
grant update (to_photo, x, y, w, h, label) on public.tour_doors to authenticated;

create policy doors_select on public.tour_doors for select to authenticated
  using ((select public.is_admin())
         or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));
create policy doors_insert on public.tour_doors for insert to authenticated
  with check ((select public.can_list())
              and exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));
create policy doors_update on public.tour_doors for update to authenticated
  using (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));
create policy doors_delete on public.tour_doors for delete to authenticated
  using ((select public.is_admin())
         or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));

-- Both ends of a door must be photos of the same listing, and the numbers stay small.
create or replace function public.tour_doors_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare a uuid; b uuid; n int;
begin
  select property_id into a from public.property_photos where id = new.from_photo;
  select property_id into b from public.property_photos where id = new.to_photo;
  if a is distinct from new.property_id or b is distinct from new.property_id then
    raise exception 'TOUR_PHOTO_MISMATCH: both photos of a door must belong to this listing.' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' then
    select count(*) into n from public.tour_doors where from_photo = new.from_photo;
    if n >= 8 then raise exception 'TOUR_TOO_MANY_DOORS: a photo can have at most 8 doors.' using errcode = 'P0001'; end if;
    select count(*) into n from public.tour_doors where property_id = new.property_id;
    if n >= 60 then raise exception 'TOUR_TOO_MANY_DOORS: a listing can have at most 60 doors.' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
revoke all on function public.tour_doors_check() from public, anon, authenticated;
create trigger tour_doors_check_trg before insert or update on public.tour_doors
  for each row execute function public.tour_doors_check();

-- What the public tour viewer reads. Only for listings the public may see (verified and available),
-- or for the lister and admins. Only photos that are still part of the listing are included.
create or replace function public.listing_tour(p_property uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with vis as (
    select p.id, p.images from public.properties p
    where p.id = p_property
      and ((p.verification_status = 'verified' and p.status = 'available')
           or p.owner_id = (select auth.uid())
           or (select public.is_admin()))
  ), ph as (
    select ph.id, ph.url, ph.slot,
           (row_number() over (order by
              case ph.slot
                when 'front' then 0 when 'land_road' then 0 when 'hotel_exterior' then 0 when 'hall_exterior' then 0
                when 'back' then 1 when 'land_far_end' then 1 when 'hotel_corridor' then 1 when 'hall_entrance_view' then 1
                when 'inside' then 2 when 'land_boundary' then 2 when 'hotel_bed' then 2 when 'hall_stage_view' then 2
                when 'hotel_bathroom' then 3 when 'hall_stage' then 3
                when 'hotel_view' then 4 when 'hall_parking' then 4
                when 'hall_facilities' then 5
                else 6 end, ph.created_at))::int as ord
    from public.property_photos ph join vis on vis.id = ph.property_id
    where ph.url = any (vis.images)
  )
  select jsonb_build_object(
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'url', ph.url, 'slot', ph.slot, 'ord', ph.ord) order by ph.ord) from ph), '[]'::jsonb),
    'doors', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'from', d.from_photo, 'to', d.to_photo, 'x', d.x, 'y', d.y, 'w', d.w, 'h', d.h, 'label', d.label) order by d.created_at)
      from public.tour_doors d
      join ph a on a.id = d.from_photo
      join ph b on b.id = d.to_photo
      where d.property_id = p_property), '[]'::jsonb)
  );
$$;
revoke all on function public.listing_tour(uuid) from public;
grant execute on function public.listing_tour(uuid) to anon, authenticated;
