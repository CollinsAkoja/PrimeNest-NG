-- Let a normal account upgrade itself to agent or owner (never to admin), only through this function.
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.id := old.id;
  new.updated_at := now();
  if (select auth.uid()) is not null and not public.is_admin() then
    if current_setting('app.lister_upgrade', true) = 'on'
       and old.role = 'user' and new.role in ('agent','owner') then
      null; -- allowed: raised only inside become_lister()
    else
      new.role := old.role;
    end if;
    new.is_suspended := old.is_suspended;
  end if;
  return new;
end $$;

create or replace function public.become_lister(p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_role not in ('agent','owner') then raise exception 'INVALID_ROLE'; end if;
  perform set_config('app.lister_upgrade', 'on', true);
  update public.profiles set role = p_role::public.user_role
   where id = uid and role = 'user' and not is_suspended;
end $$;

-- Per-listing and per-day numbers for the signed-in agent/owner's own listings only.
create or replace function public.owner_dashboard_stats()
returns jsonb language sql stable security definer set search_path = '' as $$
  with mine as (
    select id, title, view_count from public.properties where owner_id = (select auth.uid())
  ),
  inq as (select property_id, count(*) c from public.inquiries where property_id in (select id from mine) group by 1),
  insp as (select property_id, count(*) c from public.inspection_requests where property_id in (select id from mine) group by 1),
  fav as (select property_id, count(*) c from public.favourites where property_id in (select id from mine) group by 1),
  days as (
    select created_at::date d, count(*) n from public.inquiries
    where property_id in (select id from mine) and created_at >= current_date - 29 group by 1
  )
  select jsonb_build_object(
    'per_property', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'title', m.title, 'views', m.view_count,
        'inquiries', coalesce(i.c, 0), 'inspections', coalesce(s.c, 0), 'favourites', coalesce(f.c, 0)
      ) order by m.view_count desc)
      from mine m left join inq i on i.property_id = m.id left join insp s on s.property_id = m.id left join fav f on f.property_id = m.id
    ), '[]'::jsonb),
    'inquiries_by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', g::date, 'count', coalesce(x.n, 0)) order by g)
      from generate_series(current_date - 29, current_date, interval '1 day') g
      left join days x on x.d = g::date
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.become_lister(text) from public, anon;
revoke all on function public.owner_dashboard_stats() from public, anon;
grant execute on function public.become_lister(text) to authenticated;
grant execute on function public.owner_dashboard_stats() to authenticated;
