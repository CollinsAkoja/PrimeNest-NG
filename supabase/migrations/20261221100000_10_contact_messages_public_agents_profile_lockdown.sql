-- 1. Anonymous visitors no longer get phone numbers, suspension flags or write access on profiles.
revoke all on public.profiles from anon;
grant select (id, full_name, company, avatar_url, role) on public.profiles to anon;

-- 2. Contact form messages: anyone can send, only admins can read. Limited per email to stop spam.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  email text not null check (email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' and char_length(email) <= 120),
  phone text check (phone is null or char_length(phone) <= 25),
  topic text not null check (topic in ('buying_or_renting','listing_a_property','verification','report_a_problem','partnership','other')),
  message text not null check (char_length(btrim(message)) between 10 and 2000),
  status text not null default 'new' check (status in ('new','read','answered','spam')),
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);
create index if not exists contact_messages_email_idx on public.contact_messages (lower(email), created_at desc);
alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant insert (name, email, phone, topic, message) on public.contact_messages to anon, authenticated;
grant select on public.contact_messages to authenticated;
grant update (status) on public.contact_messages to authenticated;
create policy contact_insert on public.contact_messages for insert to anon, authenticated with check (true);
create policy contact_select_admin on public.contact_messages for select to authenticated using ((select public.is_admin()));
create policy contact_update_admin on public.contact_messages for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create or replace function public.contact_messages_throttle()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.email := lower(btrim(new.email));
  new.name := btrim(new.name);
  new.message := btrim(new.message);
  if (select count(*) from public.contact_messages where lower(email) = new.email and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'RATE_LIMITED: too many messages from this email. Please try again later.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.contact_messages where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'RATE_LIMITED: we are receiving too many messages right now. Please try again later.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.contact_messages_throttle() from public, anon, authenticated;
create trigger contact_messages_throttle_trg before insert on public.contact_messages
  for each row execute function public.contact_messages_throttle();

-- 3. Public agents list: only name, company and photo of active agents who have at least one verified, available listing.
create or replace function public.public_agents()
returns table(id uuid, full_name text, company text, avatar_url text, listing_count bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.company, p.avatar_url, count(pr.id) as listing_count
  from public.profiles p
  join public.properties pr on pr.owner_id = p.id and pr.verification_status = 'verified' and pr.status = 'available'
  where p.role = 'agent' and not p.is_suspended
  group by p.id, p.full_name, p.company, p.avatar_url
  order by count(pr.id) desc, p.full_name
  limit 60;
$$;
revoke all on function public.public_agents() from public;
grant execute on function public.public_agents() to anon, authenticated;