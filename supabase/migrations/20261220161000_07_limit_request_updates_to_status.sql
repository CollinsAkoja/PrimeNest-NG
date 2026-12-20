-- Listing owners may only change the workflow status of inquiries and inspection requests,
-- never the visitor's name, email, message or booking details.
revoke update on public.inquiries from authenticated, anon;
revoke update on public.inspection_requests from authenticated, anon;
grant update (status) on public.inquiries to authenticated;
grant update (status) on public.inspection_requests to authenticated;
