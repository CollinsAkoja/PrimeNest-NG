-- 1. Who is listing: the owner, or an agent on the owner's behalf.
alter table public.properties add column if not exists listed_by text not null default 'owner' check (listed_by in ('owner','agent'));

-- 2. The landlord's details are private (owner of the listing and admins only). They are NOT columns on properties,
--    because properties rows are publicly readable once verified.
create table if not exists public.listing_authorizations (
  property_id uuid primary key references public.properties(id) on delete cascade,
  landlord_name text not null check (char_length(btrim(landlord_name)) between 2 and 80),
  landlord_phone text not null check (landlord_phone ~ '^\+?[0-9][0-9 -]{8,15}$'),
  created_at timestamptz not null default now()
);
alter table public.listing_authorizations enable row level security;
revoke all on public.listing_authorizations from anon, authenticated;
grant select, insert on public.listing_authorizations to authenticated;
grant update (landlord_name, landlord_phone) on public.listing_authorizations to authenticated;
create policy auth_select on public.listing_authorizations for select to authenticated
  using ((select public.is_admin()) or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));
create policy auth_insert on public.listing_authorizations for insert to authenticated
  with check (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()) and p.listed_by = 'agent'));
create policy auth_update on public.listing_authorizations for update to authenticated
  using ((select public.is_admin()) or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())))
  with check ((select public.is_admin()) or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));

-- 3. Duplicate matching: the same title document on another listing by the SAME owner with a different unit
--    (flats in one building, hotel rooms) is fine. A different person using it is still flagged.
create or replace function public.find_duplicate_match(
  p_lat double precision, p_lng double precision, p_fingerprint text, p_category public.property_category,
  p_bedrooms integer, p_listing public.listing_type, p_unit text, p_exclude uuid default null, p_doc_key text default null)
returns table(property_id uuid, registration_id text, status public.property_status, distance_m double precision, reason text)
language sql stable security definer set search_path = '' as $$
  with me as (select extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography g)
  select p.id, p.registration_id, p.status, extensions.st_distance(p.location, me.g),
         case when p_doc_key is not null and p.title_doc_key = p_doc_key then 'same_title_document'
              when p.address_fingerprint = p_fingerprint then 'same_address'
              else 'same_gps_location' end
  from public.properties p, me
  where (p_exclude is null or p.id <> p_exclude)
    and p.status <> 'withdrawn'
    and p.verification_status <> 'rejected'
    and (
      (p_doc_key is not null and p.title_doc_key = p_doc_key
         and not (p.owner_id is not null and p.owner_id = (select auth.uid()) and p.unit_label <> p_unit))
      or p.address_fingerprint = p_fingerprint
      or (extensions.st_dwithin(p.location, me.g, 25) and p.category = p_category and p.unit_label = p_unit)
      or (extensions.st_dwithin(p.location, me.g, 8) and p.unit_label = p_unit)
    )
  order by (p_doc_key is not null and p.title_doc_key = p_doc_key) desc, (p.address_fingerprint = p_fingerprint) desc, 4 asc
  limit 1;
$$;
revoke all on function public.find_duplicate_match(double precision, double precision, text, public.property_category, integer, public.listing_type, text, uuid, text) from public, anon;
grant execute on function public.find_duplicate_match(double precision, double precision, text, public.property_category, integer, public.listing_type, text, uuid, text) to authenticated;

-- 4. Insert rules: agent mode is for agent accounts only; owners must give a title document number.
create or replace function public.properties_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := (select auth.uid());
  m record;
begin
  new.location := extensions.st_setsrid(extensions.st_makepoint(new.longitude, new.latitude), 4326)::extensions.geography;
  new.address_fingerprint := public.normalize_address(new.address, new.unit_label, new.city);
  new.title_doc_key := nullif(lower(regexp_replace(coalesce(new.title_doc_number, ''), '[^a-zA-Z0-9]', '', 'g')), '');
  new.registration_id := 'PN-' || to_char(now(), 'YY') || '-' || lpad(nextval('public.property_reg_seq')::text, 6, '0');
  if new.slug is null or new.slug = '' then
    new.slug := trim(both '-' from lower(regexp_replace(new.title, '[^a-zA-Z0-9]+', '-', 'g')))
                || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  end if;

  if caller is not null then
    if not public.is_admin() then
      if new.listed_by = 'agent' then
        if not exists (select 1 from public.profiles where id = caller and role = 'agent') then
          raise exception 'AGENT_ONLY: only agent accounts can list on behalf of an owner.' using errcode = 'P0001';
        end if;
      elsif new.title_doc_key is null or char_length(new.title_doc_key) < 4 then
        raise exception 'TITLE_DOC_REQUIRED: enter the title document number (for example the C of O number).' using errcode = 'P0001';
      end if;
    end if;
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
    new.bedrooms, new.listing_type, new.unit_label, null, new.title_doc_key);

  if found then
    if m.status in ('sold','rented') and caller is not null and not public.is_admin() then
      raise exception 'DUPLICATE_BLOCKED: this property (%) is already registered as % and cannot be listed again.',
        m.registration_id, m.status using errcode = 'P0001';
    end if;
    new.verification_status := 'flagged_duplicate';
  end if;
  return new;
end $$;

-- 5. Update rules: the listing mode is fixed once created, and an agent listing cannot be verified without the owner's authorization letter.
create or replace function public.properties_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare caller uuid := (select auth.uid()); m record; moved boolean;
begin
  new.id := old.id;
  new.registration_id := old.registration_id;
  new.slug := old.slug;
  new.created_at := old.created_at;
  new.updated_at := now();
  new.listed_by := old.listed_by;
  new.location := extensions.st_setsrid(extensions.st_makepoint(new.longitude, new.latitude), 4326)::extensions.geography;
  new.address_fingerprint := public.normalize_address(new.address, new.unit_label, new.city);
  new.title_doc_key := nullif(lower(regexp_replace(coalesce(new.title_doc_number, ''), '[^a-zA-Z0-9]', '', 'g')), '');

  if caller is not null and not public.is_admin() and coalesce(current_setting('app.system_update', true), '') <> 'on' then
    new.owner_id := old.owner_id;
    new.verification_status := old.verification_status;
    new.verified_at := old.verified_at;
    new.verified_by := old.verified_by;
    new.rejection_reason := old.rejection_reason;

    if old.status in ('sold','rented') and new.status = 'available' then
      raise exception 'RELIST_BLOCKED: a property marked % cannot be made available again without administrator approval.', old.status
        using errcode = 'P0001';
    end if;

    if old.owner_id is not null and old.listed_by = 'owner' and (new.title_doc_key is null or char_length(new.title_doc_key) < 4) then
      raise exception 'TITLE_DOC_REQUIRED: enter the title document number (for example the C of O number).' using errcode = 'P0001';
    end if;

    moved := new.latitude <> old.latitude or new.longitude <> old.longitude or new.address <> old.address
             or new.unit_label <> old.unit_label or new.city <> old.city
             or new.title_doc_key is distinct from old.title_doc_key;
    if moved then
      new.verification_status := 'pending';
      new.verified_at := null;
      new.verified_by := null;
      select * into m from public.find_duplicate_match(
        new.latitude, new.longitude, new.address_fingerprint, new.category,
        new.bedrooms, new.listing_type, new.unit_label, new.id, new.title_doc_key);
      if found then
        if m.status in ('sold','rented') then
          raise exception 'DUPLICATE_BLOCKED: this property (%) is already registered as % and cannot be listed again.',
            m.registration_id, m.status using errcode = 'P0001';
        end if;
        new.verification_status := 'flagged_duplicate';
      end if;
    end if;
  end if;

  if new.verification_status = 'verified' and old.verification_status <> 'verified' then
    if new.listed_by = 'agent' and not exists (
      select 1 from public.property_documents d where d.property_id = new.id and d.doc_type = 'Letter of authorization from the owner') then
      raise exception 'AUTH_LETTER_REQUIRED: this agent listing has no letter of authorization from the owner, so it cannot be verified.' using errcode = 'P0001';
    end if;
    new.verified_at := now();
    new.verified_by := coalesce(caller, new.verified_by);
  end if;
  return new;
end $$;
