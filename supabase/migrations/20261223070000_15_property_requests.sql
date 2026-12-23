-- "Tell us what you're looking for": visitors describe a budget and need when no listing fits.
-- Visitors can only submit. Only admins can read or update. Rate limited like contact_messages.
create table public.property_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  want text not null check (want in ('buy','rent','shortlet')),
  category text check (category is null or category in ('residential','luxury','apartment','commercial','land','shortlet')),
  location text not null check (char_length(btrim(location)) between 2 and 120),
  budget_min numeric check (budget_min is null or budget_min >= 0),
  budget_max numeric not null check (budget_max > 0 and budget_max <= 1000000000000),
  bedrooms integer check (bedrooms is null or bedrooms between 0 and 50),
  note text check (note is null or char_length(note) <= 1000),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  phone text check (phone is null or phone ~ '^\+?[0-9][0-9 -]{8,15}$'),
  email text check (email is null or (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  consent boolean not null check (consent is true),
  status text not null default 'new' check (status in ('new','contacted','closed')),
  check (budget_min is null or budget_min <= budget_max),
  check (phone is not null or email is not null)
);

alter table public.property_requests enable row level security;

revoke all on public.property_requests from anon, authenticated;
grant insert (want, category, location, budget_min, budget_max, bedrooms, note, name, phone, email, consent) on public.property_requests to anon, authenticated;
grant select on public.property_requests to authenticated;
grant update (status) on public.property_requests to authenticated;

create policy property_requests_insert on public.property_requests for insert to anon, authenticated with check (true);
create policy property_requests_select_admin on public.property_requests for select to authenticated using ((select public.is_admin()));
create policy property_requests_update_admin on public.property_requests for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create index property_requests_created_idx on public.property_requests (created_at desc);

create or replace function public.property_requests_throttle()
returns trigger language plpgsql security definer set search_path = '' as $$
declare digits text;
begin
  new.name := btrim(new.name);
  new.location := btrim(new.location);
  new.email := nullif(lower(btrim(coalesce(new.email, ''))), '');
  new.phone := nullif(btrim(coalesce(new.phone, '')), '');
  new.note := nullif(btrim(coalesce(new.note, '')), '');
  new.status := 'new';
  digits := regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g');
  if (new.email is not null and (select count(*) from public.property_requests where email = new.email and created_at > now() - interval '1 hour') >= 3)
     or (digits <> '' and (select count(*) from public.property_requests where regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') = digits and created_at > now() - interval '1 hour') >= 3) then
    raise exception 'RATE_LIMITED: too many requests from these contact details. Please try again later.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.property_requests where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'RATE_LIMITED: we are receiving too many requests right now. Please try again later.' using errcode = 'P0001';
  end if;
  return new;
end $$;

revoke all on function public.property_requests_throttle() from public, anon, authenticated;

create trigger property_requests_throttle_trg before insert on public.property_requests
  for each row execute function public.property_requests_throttle();
