-- Hotel rooms and event halls: business details, licence documents, photo sections, price type rules.

-- 1. Capacity (guests for a hall, sleeping capacity for a room).
alter table public.properties add column if not exists capacity integer check (capacity is null or capacity between 1 and 100000);

-- 2. A hotel room is priced per night (shortlet) and an event hall per event; "event" is only for halls.
alter table public.properties add constraint properties_category_listing_check check (
  (category = 'hotel_room' and listing_type = 'shortlet')
  or (category = 'event_hall' and listing_type = 'event')
  or (category not in ('hotel_room','event_hall') and listing_type <> 'event')
);

-- 3. Photo sections and document types.
alter table public.property_photos drop constraint property_photos_slot_check;
alter table public.property_photos add constraint property_photos_slot_check check (slot = any (array[
  'front','back','inside','land_road','land_far_end','land_boundary','other',
  'hotel_exterior','hotel_corridor','hotel_bed','hotel_bathroom','hotel_view',
  'hall_exterior','hall_entrance_view','hall_stage_view','hall_stage','hall_parking','hall_facilities'
]));
alter table public.property_documents drop constraint property_documents_doc_type_check;
alter table public.property_documents add constraint property_documents_doc_type_check check (doc_type = any (array[
  'title_deed','certificate_of_occupancy','survey_plan','authorization_letter','power_of_attorney','id_document','other',
  'cac_certificate','business_licence'
]));

-- 4. Private business details for hotels and halls (never on the public properties row).
create table public.listing_business_details (
  property_id uuid primary key references public.properties(id) on delete cascade,
  business_name text not null check (char_length(btrim(business_name)) between 2 and 120),
  cac_number text not null check (char_length(btrim(cac_number)) between 3 and 30 and cac_number ~ '^[A-Za-z0-9 /.-]+$'),
  created_at timestamptz not null default now()
);
alter table public.listing_business_details enable row level security;
revoke all on public.listing_business_details from anon, authenticated;
grant select on public.listing_business_details to authenticated;
grant insert (property_id, business_name, cac_number) on public.listing_business_details to authenticated;
grant update (business_name, cac_number) on public.listing_business_details to authenticated;

create policy lbd_select on public.listing_business_details for select to authenticated using (
  (select public.is_admin()) or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));
create policy lbd_insert on public.listing_business_details for insert to authenticated with check (
  exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())
          and p.category in ('hotel_room','event_hall')) and (select public.can_list()));
create policy lbd_update on public.listing_business_details for update to authenticated
  using ((select public.is_admin()) or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())))
  with check ((select public.is_admin()) or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));

-- 5. Insert rules.
create or replace function public.properties_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $function$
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
      if new.listed_by = 'agent' and not exists (select 1 from public.profiles where id = caller and role = 'agent') then
        raise exception 'AGENT_ONLY: only agent accounts can list on behalf of an owner.' using errcode = 'P0001';
      end if;
      if new.category in ('hotel_room','event_hall') then
        if new.category = 'hotel_room' and char_length(btrim(coalesce(new.unit_label, ''))) < 1 then
          raise exception 'ROOM_LABEL_REQUIRED: give the room a name or number, for example Room 204.' using errcode = 'P0001';
        end if;
      elsif new.listed_by <> 'agent' and (new.title_doc_key is null or char_length(new.title_doc_key) < 4) then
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
end $function$;

-- 6. Update rules: a category change by a non-admin goes back to review; hotels and halls need business documents to be verified.
create or replace function public.properties_before_update()
returns trigger language plpgsql security definer set search_path = '' as $function$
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

    if old.owner_id is not null and old.listed_by = 'owner' and new.category not in ('hotel_room','event_hall')
       and (new.title_doc_key is null or char_length(new.title_doc_key) < 4) then
      raise exception 'TITLE_DOC_REQUIRED: enter the title document number (for example the C of O number).' using errcode = 'P0001';
    end if;

    moved := new.latitude <> old.latitude or new.longitude <> old.longitude or new.address <> old.address
             or new.unit_label <> old.unit_label or new.city <> old.city
             or new.title_doc_key is distinct from old.title_doc_key
             or new.category <> old.category;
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
      select 1 from public.property_documents d where d.property_id = new.id and d.doc_type = 'authorization_letter') then
      raise exception 'AUTH_LETTER_REQUIRED: this agent listing has no letter of authorization from the owner, so it cannot be verified.' using errcode = 'P0001';
    end if;
    if new.category in ('hotel_room','event_hall') and not (
      exists (select 1 from public.listing_business_details b where b.property_id = new.id)
      and exists (select 1 from public.property_documents d where d.property_id = new.id and d.doc_type = 'business_licence')) then
      raise exception 'BUSINESS_DOCS_REQUIRED: a hotel or event hall needs its business name, CAC number and an uploaded business licence before it can be verified.' using errcode = 'P0001';
    end if;
    new.verified_at := now();
    new.verified_by := coalesce(caller, new.verified_by);
  end if;
  return new;
end $function$;

-- 7. Walkthrough order for the new photo sections.
create or replace function public.listing_walkthrough(p_property uuid)
returns table(url text, slot text, ord integer)
language sql stable security definer set search_path = '' as $function$
  select ph.url, ph.slot,
         (row_number() over (order by
            case ph.slot
              when 'front' then 0 when 'land_road' then 0 when 'hotel_exterior' then 0 when 'hall_exterior' then 0
              when 'back' then 1 when 'land_far_end' then 1 when 'hotel_corridor' then 1 when 'hall_entrance_view' then 1
              when 'inside' then 2 when 'land_boundary' then 2 when 'hotel_bed' then 2 when 'hall_stage_view' then 2
              when 'hotel_bathroom' then 3 when 'hall_stage' then 3
              when 'hotel_view' then 4 when 'hall_parking' then 4
              when 'hall_facilities' then 5
              else 6 end, ph.created_at))::integer as ord
  from public.property_photos ph
  join public.properties p on p.id = ph.property_id
  where ph.property_id = p_property
    and ((p.verification_status = 'verified' and p.status = 'available')
         or p.owner_id = (select auth.uid())
         or (select public.is_admin()))
  order by ord;
$function$;

-- 8. Requests can also ask for hotel rooms and event halls.
alter table public.property_requests drop constraint property_requests_want_check;
alter table public.property_requests add constraint property_requests_want_check check (want in ('buy','rent','shortlet','event'));
alter table public.property_requests drop constraint property_requests_category_check;
alter table public.property_requests add constraint property_requests_category_check check (category is null or category in ('residential','luxury','apartment','commercial','land','shortlet','hotel_room','event_hall'));
