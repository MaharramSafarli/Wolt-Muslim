-- Newer Supabase projects no longer grant table access to the API roles automatically.
-- The server key (service_role: seed script, Edge Functions) needs it explicitly.
-- (anon / authenticated already get exactly what they need in 0001_init.)
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
