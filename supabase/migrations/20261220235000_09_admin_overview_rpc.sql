create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not public.is_admin() then
    raise exception 'ADMIN_ONLY' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'listings_by_verification', coalesce((select jsonb_object_agg(verification_status, n) from (select verification_status, count(*) n from public.properties group by 1) a), '{}'::jsonb),
    'listings_by_status', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from public.properties group by 1) b), '{}'::jsonb),
    'users_by_role', coalesce((select jsonb_object_agg(role, n) from (select role, count(*) n from public.profiles group by 1) c), '{}'::jsonb),
    'open_duplicates', (select count(*) from public.duplicate_reports where status::text = 'open'),
    'open_reports', (select count(*) from public.listing_reports where status = 'open'),
    'open_complaints', (select count(*) from public.complaints where status::text = 'open'),
    'new_inquiries', (select count(*) from public.inquiries where status::text = 'new'),
    'views_total', coalesce((select sum(view_count) from public.properties), 0),
    'signups_by_day', coalesce((select jsonb_agg(jsonb_build_object('day', g.d::date, 'n', coalesce(c.n, 0)) order by g.d)
        from generate_series(current_date - 29, current_date, interval '1 day') as g(d)
        left join (select created_at::date as dy, count(*) as n from public.profiles where created_at >= current_date - 29 group by 1) c on c.dy = g.d::date), '[]'::jsonb),
    'submissions_by_day', coalesce((select jsonb_agg(jsonb_build_object('day', g.d::date, 'n', coalesce(c.n, 0)) order by g.d)
        from generate_series(current_date - 29, current_date, interval '1 day') as g(d)
        left join (select created_at::date as dy, count(*) as n from public.properties where created_at >= current_date - 29 group by 1) c on c.dy = g.d::date), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;