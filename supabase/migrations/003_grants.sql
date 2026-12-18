-- Table privileges for the API roles. RLS policies still decide which rows each user can touch.
-- (Anonymous guests sign in with the `authenticated` role, so `anon` gets nothing.)
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on events, guests, designs, strips to authenticated, service_role;
