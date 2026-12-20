alter table public.properties add column if not exists title_doc_number text check (title_doc_number is null or char_length(title_doc_number) <= 80);
alter table public.properties add column if not exists title_doc_key text;
create index if not exists properties_title_doc_key_idx on public.properties (title_doc_key) where title_doc_key is not null;

create or replace function public.normalize_address(p_addr text, p_unit text, p_city text)
returns text language plpgsql immutable set search_path = '' as $$
declare s text := lower(coalesce(p_addr, ''));
begin
  s := regexp_replace(s, '\m(street|str)\M', 'st', 'g');
  s := regexp_replace(s, '\mroad\M', 'rd', 'g');
  s := regexp_replace(s, '\mavenue\M', 'ave', 'g');
  s := regexp_replace(s, '\mcrescent\M', 'cres', 'g');
  s := regexp_replace(s, '\mclose\M', 'cl', 'g');
  s := regexp_replace(s, '\mdrive\M', 'dr', 'g');
  s := regexp_replace(s, '\mlane\M', 'ln', 'g');
  s := regexp_replace(s, '\mestate\M', 'est', 'g');
  s := regexp_replace(s, '\m(no|number|plot|house)\M', '', 'g');
  return lower(regexp_replace(s || '|' || coalesce(p_unit, '') || '|' || coalesce(p_city, ''), '[^a-zA-Z0-9|]', '', 'g'));
end $$;

drop function if exists public.find_duplicate_match(double precision, double precision, text, public.property_category, integer, public.listing_type, text, uuid);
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
      (p_doc_key is not null and p.title_doc_key = p_doc_key)
      or p.address_fingerprint = p_fingerprint
      or (extensions.st_dwithin(p.location, me.g, 25) and p.category = p_category and p.unit_label = p_unit)
      or (extensions.st_dwithin(p.location, me.g, 8) and p.unit_label = p_unit)
    )
  order by (p_doc_key is not null and p.title_doc_key = p_doc_key) desc, (p.address_fingerprint = p_fingerprint) desc, 4 asc
  limit 1;
$$;
revoke all on function public.find_duplicate_match(double precision, double precision, text, public.property_category, integer, public.listing_type, text, uuid, text) from public, anon;
grant execute on function public.find_duplicate_match(double precision, double precision, text, public.property_category, integer, public.listing_type, text, uuid, text) to authenticated;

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
    if not public.is_admin() and (new.title_doc_key is null or char_length(new.title_doc_key) < 4) then
      raise exception 'TITLE_DOC_REQUIRED: enter the title document number (for example the C of O number).' using errcode = 'P0001';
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
      new.bedrooms, new.listing_type, new.unit_label, new.id, new.title_doc_key);
    if found then
      insert into public.duplicate_reports (property_id, matched_property_id, reason, distance_m)
      values (new.id, m.property_id, m.reason, m.distance_m);
    end if;
  end if;
  return new;
end $$;

create or replace function public.properties_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare caller uuid := (select auth.uid()); m record; moved boolean;
begin
  new.id := old.id;
  new.registration_id := old.registration_id;
  new.slug := old.slug;
  new.created_at := old.created_at;
  new.updated_at := now();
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

    if old.owner_id is not null and (new.title_doc_key is null or char_length(new.title_doc_key) < 4) then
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
    new.verified_at := now();
    new.verified_by := coalesce(caller, new.verified_by);
  end if;
  return new;
end $$;

create or replace function public.properties_after_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare m record;
begin
  if new.verification_status is distinct from old.verification_status or new.status is distinct from old.status then
    insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
    values ((select auth.uid()), 'property_updated', 'property', new.id::text,
      jsonb_build_object('registration_id', new.registration_id,
        'verification_from', old.verification_status, 'verification_to', new.verification_status,
        'status_from', old.status, 'status_to', new.status));
  end if;
  if new.verification_status = 'flagged_duplicate' and old.verification_status <> 'flagged_duplicate'
     and coalesce(current_setting('app.system_update', true), '') <> 'on' then
    select * into m from public.find_duplicate_match(
      new.latitude, new.longitude, new.address_fingerprint, new.category,
      new.bedrooms, new.listing_type, new.unit_label, new.id, new.title_doc_key);
    if found then
      insert into public.duplicate_reports (property_id, matched_property_id, reason, distance_m)
      values (new.id, m.property_id, m.reason, m.distance_m);
    end if;
  end if;
  return new;
end $$;

update public.properties set address_fingerprint = public.normalize_address(address, unit_label, city);

create table if not exists public.property_image_hashes (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  dhash text not null check (dhash ~ '^[0-9a-f]{16}$'),
  created_at timestamptz not null default now()
);
create index if not exists property_image_hashes_property_idx on public.property_image_hashes (property_id);
create index if not exists property_image_hashes_sha_idx on public.property_image_hashes (sha256);
alter table public.property_image_hashes enable row level security;
revoke all on public.property_image_hashes from anon;
grant select, insert on public.property_image_hashes to authenticated;
create policy image_hashes_insert on public.property_image_hashes for insert to authenticated
  with check (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));
create policy image_hashes_select on public.property_image_hashes for select to authenticated
  using ((select public.is_admin()) or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));

create or replace function public.check_image_duplicates(p_property uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.verification_status; m record;
begin
  select verification_status into v from public.properties where id = p_property;
  if v is null or v not in ('pending','under_review') then return; end if;
  select o.property_id as other_id,
         count(*) filter (where o.sha256 = h.sha256) as exact_matches,
         count(distinct h.id) filter (where bit_count(('x' || h.dhash)::bit(64) # ('x' || o.dhash)::bit(64)) <= 3) as near_matches
    into m
  from public.property_image_hashes h
  join public.property_image_hashes o on o.property_id <> h.property_id
  join public.properties op on op.id = o.property_id and op.verification_status <> 'rejected' and op.status <> 'withdrawn'
  where h.property_id = p_property
  group by o.property_id
  having count(*) filter (where o.sha256 = h.sha256) >= 1
      or count(distinct h.id) filter (where bit_count(('x' || h.dhash)::bit(64) # ('x' || o.dhash)::bit(64)) <= 3) >= 2
  order by 2 desc, 3 desc
  limit 1;
  if found then
    perform set_config('app.system_update', 'on', true);
    update public.properties set verification_status = 'flagged_duplicate' where id = p_property;
    perform set_config('app.system_update', 'off', true);
    insert into public.duplicate_reports (property_id, matched_property_id, reason)
    values (p_property, m.other_id, 'same_photos');
  end if;
end $$;
revoke all on function public.check_image_duplicates(uuid) from public, anon, authenticated;

create or replace function public.image_hash_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.check_image_duplicates(new.property_id);
  return new;
end $$;
revoke all on function public.image_hash_after_insert() from public, anon, authenticated;
create trigger image_hash_after_insert_trg after insert on public.property_image_hashes
  for each row execute function public.image_hash_after_insert();

create table if not exists public.listing_reports (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('not_a_real_property','already_sold_or_rented','wrong_details','duplicate','scam_or_suspicious','other')),
  details text check (details is null or char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open','reviewed','dismissed')),
  created_at timestamptz not null default now(),
  unique (property_id, reporter_id)
);
create index if not exists listing_reports_property_idx on public.listing_reports (property_id, status);
alter table public.listing_reports enable row level security;
revoke all on public.listing_reports from anon;
grant select, insert on public.listing_reports to authenticated;
grant update (status) on public.listing_reports to authenticated;
create policy listing_reports_insert on public.listing_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and exists (select 1 from public.properties p where p.id = property_id and p.verification_status = 'verified'));
create policy listing_reports_select on public.listing_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));
create policy listing_reports_update_admin on public.listing_reports for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));