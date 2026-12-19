
create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create type public.user_role as enum ('user', 'agent', 'owner', 'admin');
create type public.listing_type as enum ('buy', 'rent', 'shortlet');
create type public.property_category as enum ('residential', 'luxury', 'apartment', 'commercial', 'land', 'shortlet');
create type public.property_status as enum ('available', 'rented', 'sold', 'withdrawn');
create type public.verification_status as enum ('pending', 'under_review', 'verified', 'rejected', 'flagged_duplicate');
create type public.request_status as enum ('new', 'contacted', 'scheduled', 'completed', 'cancelled');
create type public.report_status as enum ('open', 'resolved', 'dismissed');

create sequence public.property_reg_seq start 1000;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  avatar_url text,
  role public.user_role not null default 'user',
  company text,
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  registration_id text not null unique,
  slug text not null unique,
  owner_id uuid references public.profiles(id) on delete set null,
  contact_name text,
  contact_phone text,
  title text not null check (char_length(title) between 5 and 160),
  description text not null default '',
  category public.property_category not null,
  listing_type public.listing_type not null,
  price numeric(16,2) not null check (price > 0),
  bedrooms int not null default 0 check (bedrooms between 0 and 50),
  bathrooms int not null default 0 check (bathrooms between 0 and 50),
  size_sqm numeric(10,2) not null default 0 check (size_sqm >= 0),
  address text not null,
  unit_label text not null default '',
  neighbourhood text,
  city text not null,
  state text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  location extensions.geography(Point, 4326) not null,
  address_fingerprint text not null,
  images text[] not null default '{}',
  features text[] not null default '{}',
  status public.property_status not null default 'available',
  verification_status public.verification_status not null default 'pending',
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  rejection_reason text,
  view_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index properties_location_idx on public.properties using gist (location);
create index properties_fingerprint_idx on public.properties (address_fingerprint);
create index properties_browse_idx on public.properties (verification_status, status, listing_type, category, city);
create index properties_price_idx on public.properties (price);
create index properties_owner_idx on public.properties (owner_id);
create index properties_search_idx on public.properties using gin ((title || ' ' || address || ' ' || coalesce(neighbourhood,'') || ' ' || city || ' ' || state) extensions.gin_trgm_ops);

create table public.property_documents (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  doc_type text not null check (doc_type in ('title_deed','certificate_of_occupancy','survey_plan','authorization_letter','power_of_attorney','id_document','other')),
  storage_path text not null,
  created_at timestamptz not null default now()
);
create index property_documents_property_idx on public.property_documents (property_id);

create table public.duplicate_reports (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  matched_property_id uuid not null references public.properties(id) on delete cascade,
  reason text not null,
  distance_m double precision,
  status public.report_status not null default 'open',
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now()
);
create index duplicate_reports_status_idx on public.duplicate_reports (status);

create table public.favourites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, property_id)
);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) between 5 and 200),
  phone text,
  message text not null check (char_length(message) between 5 and 2000),
  status public.request_status not null default 'new',
  created_at timestamptz not null default now()
);
create index inquiries_property_idx on public.inquiries (property_id);
create index inquiries_user_idx on public.inquiries (user_id);

create table public.inspection_requests (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  preferred_at timestamptz not null,
  note text check (note is null or char_length(note) <= 1000),
  status public.request_status not null default 'new',
  created_at timestamptz not null default now()
);
create index inspection_requests_property_idx on public.inspection_requests (property_id);
create index inspection_requests_user_idx on public.inspection_requests (user_id);

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  property_id uuid references public.properties(id) on delete set null,
  subject text not null check (char_length(subject) between 3 and 160),
  body text not null check (char_length(body) between 5 and 3000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now()
);
create index complaints_user_idx on public.complaints (user_id);

create table public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null,
  amount numeric(14,2) not null check (amount >= 0),
  currency text not null default 'NGN',
  reference text not null unique,
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded')),
  created_at timestamptz not null default now()
);
create index subscription_payments_user_idx on public.subscription_payments (user_id);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
