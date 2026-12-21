-- Public walkthrough: photo URLs and their section only, for listings the public may see (or the owner/admin). No location data leaves the database.
create or replace function public.listing_walkthrough(p_property uuid)
returns table(url text, slot text, ord integer)
language sql stable security definer set search_path = '' as $$
  select ph.url, ph.slot,
         (row_number() over (order by
            case ph.slot when 'front' then 0 when 'land_road' then 0 when 'back' then 1 when 'land_far_end' then 1
                         when 'inside' then 2 when 'land_boundary' then 2 else 3 end, ph.created_at))::integer as ord
  from public.property_photos ph
  join public.properties p on p.id = ph.property_id
  where ph.property_id = p_property
    and ((p.verification_status = 'verified' and p.status = 'available')
         or p.owner_id = (select auth.uid())
         or (select public.is_admin()))
  order by ord;
$$;
revoke all on function public.listing_walkthrough(uuid) from public;
grant execute on function public.listing_walkthrough(uuid) to anon, authenticated;