
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.can_list() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.can_list() to authenticated;
