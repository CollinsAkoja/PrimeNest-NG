
-- ============ helper functions ============
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and not p.is_suspended
  );
$$;

create or replace function public.can_list()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role in ('agent','owner','admin') and not p.is_suspended
  );
$$;

-- ============ new user -> profile ============
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'user');
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data->>'full_name', ''), 120),
    left(new.raw_user_meta_data->>'phone', 30),
    case when r in ('agent','owner') then r::public.user_role else 'user'::public.user_role end
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ profile guard: nobody promotes themselves ============
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.id := old.id;
  new.updated_at := now();
  if (select auth.uid()) is not null and not public.is_admin() then
    new.role := old.role;
    new.is_suspended := old.is_suspended;
  end if;
  return new;
end $$;

create trigger profiles_guard_trg
  before update on public.profiles
  for each row execute function public.profiles_guard();

-- ============ duplicate matching ============
create or replace function public.find_duplicate_match(
  p_lat double precision, p_lng double precision, p_fingerprint text,
  p_category public.property_category, p_bedrooms int, p_listing public.listing_type,
  p_unit text, p_exclude uuid default null
)
returns table (property_id uuid, registration_id text, status public.property_status, distance_m double precision, reason text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.registration_id, p.status,
         extensions.st_distance(p.location, extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography),
         case when p.address_fingerprint = p_fingerprint then 'same_address' else 'same_gps_location' end
  from public.properties p
  where (p_exclude is null or p.id <> p_exclude)
    and p.status <> 'withdrawn'
    and p.verification_status <> 'rejected'
    and (
      p.address_fingerprint = p_fingerprint
      or (
        extensions.st_dwithin(p.location, extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography, 15)
        and p.category = p_category and p.bedrooms = p_bedrooms
        and p.listing_type = p_listing and p.unit_label = p_unit
      )
    )
  order by (p.address_fingerprint = p_fingerprint) desc, 4 asc
  limit 1;
$$;

-- ============ properties: insert guard ============
create or replace function public.properties_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := (select auth.uid());
  m record;
begin
  new.location := extensions.st_setsrid(extensions.st_makepoint(new.longitude, new.latitude), 4326)::extensions.geography;
  new.address_fingerprint := lower(regexp_replace(
    coalesce(new.address,'') || '|' || coalesce(new.unit_label,'') || '|' || coalesce(new.city,''),
    '[^a-zA-Z0-9|]', '', 'g'));
  new.registration_id := 'PN-' || to_char(now(), 'YY') || '-' || lpad(nextval('public.property_reg_seq')::text, 6, '0');
  if new.slug is null or new.slug = '' then
    new.slug := trim(both '-' from lower(regexp_replace(new.title, '[^a-zA-Z0-9]+', '-', 'g')))
                || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  end if;

  if caller is not null then
    new.owner_id := caller;
    new.verification_status := 'pending';
    new.verified_at := null;
    new.verified_by := null;
    new.rejection_reason := null;
    new.status := 'available';
    new.view_count := 0;
  end if;

  select * into m from public.find_duplicate_match(
    new.latitude, new.longitude, new.address_fingerprint, new.category,
    new.bedrooms, new.listing_type, new.unit_label, null);

  if found then
    if m.status in ('sold','rented') and caller is not null and not public.is_admin() then
      raise exception 'DUPLICATE_BLOCKED: this property (%) is already registered as % and cannot be listed again.',
        m.registration_id, m.status using errcode = 'P0001';
    end if;
    new.verification_status := 'flagged_duplicate';
  end if;
  return new;
end $$;

create trigger properties_before_insert_trg
  before insert on public.properties
  for each row execute function public.properties_before_insert();

create or replace function public.properties_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare m record;
begin
  insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
  values ((select auth.uid()), 'property_submitted', 'property', new.id::text,
          jsonb_build_object('registration_id', new.registration_id, 'verification_status', new.verification_status));

  if new.verification_status = 'flagged_duplicate' then
    select * into m from public.find_duplicate_match(
      new.latitude, new.longitude, new.address_fingerprint, new.category,
      new.bedrooms, new.listing_type, new.unit_label, new.id);
    if found then
      insert into public.duplicate_reports (property_id, matched_property_id, reason, distance_m)
      values (new.id, m.property_id, m.reason, m.distance_m);
    end if;
  end if;
  return new;
end $$;

create trigger properties_after_insert_trg
  after insert on public.properties
  for each row execute function public.properties_after_insert();

-- ============ properties: update guard ============
create or replace function public.properties_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare caller uuid := (select auth.uid());
begin
  new.id := old.id;
  new.registration_id := old.registration_id;
  new.slug := old.slug;
  new.created_at := old.created_at;
  new.updated_at := now();

  if caller is not null and not public.is_admin() then
    new.owner_id := old.owner_id;
    new.verification_status := old.verification_status;
    new.verified_at := old.verified_at;
    new.verified_by := old.verified_by;
    new.rejection_reason := old.rejection_reason;

    if old.status in ('sold','rented') and new.status = 'available' then
      raise exception 'RELIST_BLOCKED: a property marked % cannot be made available again without administrator approval.', old.status
        using errcode = 'P0001';
    end if;

    if new.latitude <> old.latitude or new.longitude <> old.longitude
       or new.address <> old.address or new.unit_label <> old.unit_label or new.city <> old.city then
      new.verification_status := 'pending';
      new.verified_at := null;
      new.verified_by := null;
    end if;
  end if;

  new.location := extensions.st_setsrid(extensions.st_makepoint(new.longitude, new.latitude), 4326)::extensions.geography;
  new.address_fingerprint := lower(regexp_replace(
    coalesce(new.address,'') || '|' || coalesce(new.unit_label,'') || '|' || coalesce(new.city,''),
    '[^a-zA-Z0-9|]', '', 'g'));

  if new.verification_status = 'verified' and old.verification_status <> 'verified' then
    new.verified_at := now();
    new.verified_by := coalesce(caller, new.verified_by);
  end if;
  return new;
end $$;

create trigger properties_before_update_trg
  before update on public.properties
  for each row execute function public.properties_before_update();

create or replace function public.properties_after_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.verification_status is distinct from old.verification_status or new.status is distinct from old.status then
    insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
    values ((select auth.uid()), 'property_updated', 'property', new.id::text,
      jsonb_build_object('registration_id', new.registration_id,
        'verification_from', old.verification_status, 'verification_to', new.verification_status,
        'status_from', old.status, 'status_to', new.status));
  end if;
  return new;
end $$;

create trigger properties_after_update_trg
  after update on public.properties
  for each row execute function public.properties_after_update();

-- ============ view counter ============
create or replace function public.increment_property_views(p_property_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.properties set view_count = view_count + 1
  where id = p_property_id and verification_status = 'verified' and status = 'available';
$$;

-- ============ search ============
create or replace function public.search_properties(
  p_q text default null,
  p_listing public.listing_type default null,
  p_category public.property_category default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_beds int default null,
  p_baths int default null,
  p_min_size numeric default null,
  p_max_size numeric default null,
  p_city text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_m double precision default null,
  p_sort text default 'newest',
  p_limit int default 24,
  p_offset int default 0
)
returns setof public.properties
language sql stable security invoker set search_path = '' as $$
  select p.* from public.properties p
  where (p_q is null or p_q = '' or
         (p.title || ' ' || p.address || ' ' || coalesce(p.neighbourhood,'') || ' ' || p.city || ' ' || p.state) ilike '%' || p_q || '%')
    and (p_listing is null or p.listing_type = p_listing)
    and (p_category is null or p.category = p_category)
    and (p_min_price is null or p.price >= p_min_price)
    and (p_max_price is null or p.price <= p_max_price)
    and (p_beds is null or p.bedrooms >= p_beds)
    and (p_baths is null or p.bathrooms >= p_baths)
    and (p_min_size is null or p.size_sqm >= p_min_size)
    and (p_max_size is null or p.size_sqm <= p_max_size)
    and (p_city is null or p_city = '' or lower(p.city) = lower(p_city))
    and (p_lat is null or p_lng is null or p_radius_m is null or
         extensions.st_dwithin(p.location, extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography, p_radius_m))
  order by
    case when p_sort = 'price_asc' then p.price end asc,
    case when p_sort = 'price_desc' then p.price end desc,
    case when p_sort = 'popular' then p.view_count end desc,
    p.created_at desc
  limit least(greatest(p_limit, 1), 60) offset greatest(p_offset, 0);
$$;

-- ============ function privileges ============
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.profiles_guard() from public, anon, authenticated;
revoke execute on function public.properties_before_insert() from public, anon, authenticated;
revoke execute on function public.properties_after_insert() from public, anon, authenticated;
revoke execute on function public.properties_before_update() from public, anon, authenticated;
revoke execute on function public.properties_after_update() from public, anon, authenticated;
revoke execute on function public.find_duplicate_match(double precision, double precision, text, public.property_category, int, public.listing_type, text, uuid) from public, anon;
grant execute on function public.find_duplicate_match(double precision, double precision, text, public.property_category, int, public.listing_type, text, uuid) to authenticated;

-- ============ row level security ============
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.property_documents enable row level security;
alter table public.duplicate_reports enable row level security;
alter table public.favourites enable row level security;
alter table public.inquiries enable row level security;
alter table public.inspection_requests enable row level security;
alter table public.complaints enable row level security;
alter table public.subscription_payments enable row level security;
alter table public.activity_logs enable row level security;

-- profiles
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_select_agents on public.profiles for select to anon, authenticated
  using (role = 'agent' and not is_suspended);
create policy profiles_select_admin on public.profiles for select to authenticated
  using ((select public.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_update_admin on public.profiles for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- properties
create policy properties_select_public on public.properties for select to anon, authenticated
  using (verification_status = 'verified' and status = 'available');
create policy properties_select_own on public.properties for select to authenticated
  using (owner_id = (select auth.uid()));
create policy properties_select_admin on public.properties for select to authenticated
  using ((select public.is_admin()));
create policy properties_insert on public.properties for insert to authenticated
  with check ((select public.can_list()));
create policy properties_update_own on public.properties for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy properties_update_admin on public.properties for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy properties_delete_admin on public.properties for delete to authenticated
  using ((select public.is_admin()));

-- property documents (private)
create policy documents_select on public.property_documents for select to authenticated
  using (
    uploaded_by = (select auth.uid())
    or (select public.is_admin())
    or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
  );
create policy documents_insert on public.property_documents for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
  );
create policy documents_delete_admin on public.property_documents for delete to authenticated
  using ((select public.is_admin()));

-- duplicate reports (admin only)
create policy duplicates_admin_all on public.duplicate_reports for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- favourites
create policy favourites_own on public.favourites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- inquiries
create policy inquiries_insert on public.inquiries for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.properties p where p.id = property_id and p.verification_status = 'verified' and p.status = 'available')
  );
create policy inquiries_select on public.inquiries for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
  );
create policy inquiries_update on public.inquiries for update to authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
  )
  with check (
    (select public.is_admin())
    or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
  );

-- inspection requests
create policy inspections_insert on public.inspection_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.properties p where p.id = property_id and p.verification_status = 'verified' and p.status = 'available')
  );
create policy inspections_select on public.inspection_requests for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
  );
create policy inspections_update on public.inspection_requests for update to authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
  )
  with check (
    (select public.is_admin())
    or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
  );

-- complaints
create policy complaints_insert on public.complaints for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy complaints_select on public.complaints for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy complaints_update_admin on public.complaints for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- payments (read only for clients; written by the server)
create policy payments_select on public.subscription_payments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- activity log (admin read only; written by triggers)
create policy activity_select_admin on public.activity_logs for select to authenticated
  using ((select public.is_admin()));
