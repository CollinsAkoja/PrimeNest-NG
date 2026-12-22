-- Migration 13 looked for a label; the document table stores the code "authorization_letter".
do $$
declare d text;
begin
  select pg_get_functiondef('public.properties_before_update'::regproc) into d;
  d := replace(d, 'Letter of authorization from the owner', 'authorization_letter');
  execute d;
end $$;
