-- A phone typed as 0803... or +234 803... is the same number: compare the last 10 digits.
create or replace function public.property_requests_throttle()
returns trigger language plpgsql security definer set search_path = '' as $$
declare tail text;
begin
  new.name := btrim(new.name);
  new.location := btrim(new.location);
  new.email := nullif(lower(btrim(coalesce(new.email, ''))), '');
  new.phone := nullif(btrim(coalesce(new.phone, '')), '');
  new.note := nullif(btrim(coalesce(new.note, '')), '');
  new.status := 'new';
  tail := right(regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g'), 10);
  if (new.email is not null and (select count(*) from public.property_requests where email = new.email and created_at > now() - interval '1 hour') >= 3)
     or (tail <> '' and (select count(*) from public.property_requests where right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10) = tail and created_at > now() - interval '1 hour') >= 3) then
    raise exception 'RATE_LIMITED: too many requests from these contact details. Please try again later.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.property_requests where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'RATE_LIMITED: we are receiving too many requests right now. Please try again later.' using errcode = 'P0001';
  end if;
  return new;
end $$;

revoke all on function public.property_requests_throttle() from public, anon, authenticated;
