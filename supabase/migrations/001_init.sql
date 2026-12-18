-- Wedding photobooth schema. Run in Supabase SQL editor.
-- Prereq: Authentication > Providers > enable "Anonymous sign-ins".

create table events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  code text not null unique,
  event_date date,
  layout_ids text[] not null default '{strip3,strip4,strip2,grid4}',
  created_at timestamptz not null default now()
);

create table guests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

-- Couple-uploaded backgrounds. Built-in designs live in code (lib/designs.ts).
create table designs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  name text not null,
  background_url text not null,
  text_color text not null default '#ffffff',
  created_at timestamptz not null default now()
);

create table strips (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  guest_user_id uuid not null references auth.users(id) on delete cascade,
  layout_id text not null,
  design_id text not null,
  raw_paths text[] not null,
  strip_path text not null,
  created_at timestamptz not null default now()
);

create index on strips (event_id, guest_user_id);

create or replace function is_event_owner(eid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from events where id = eid and owner_id = auth.uid());
$$;

create or replace function is_event_guest(eid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from guests where event_id = eid and user_id = auth.uid());
$$;

alter table events enable row level security;
alter table guests enable row level security;
alter table designs enable row level security;
alter table strips enable row level security;

-- events: only the couple reads/writes directly; guests use RPCs below.
create policy events_owner on events for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy events_guest_read on events for select using (is_event_guest(id));

-- guests: see only yourself (couple sees all in their event).
create policy guests_self on guests for select
  using (user_id = auth.uid() or is_event_owner(event_id));

-- designs
create policy designs_read on designs for select
  using (is_event_owner(event_id) or is_event_guest(event_id));
create policy designs_owner_write on designs for all
  using (is_event_owner(event_id)) with check (is_event_owner(event_id));

-- strips: PRIVACY CORE. A guest sees only their own; the couple sees all.
create policy strips_read on strips for select
  using (guest_user_id = auth.uid() or is_event_owner(event_id));
create policy strips_insert on strips for insert
  with check (guest_user_id = auth.uid() and is_event_guest(event_id));
create policy strips_delete on strips for delete
  using (guest_user_id = auth.uid() or is_event_owner(event_id));

-- RPC: look up an event by its code (no listing possible).
create or replace function get_event_by_code(p_code text)
returns table (id uuid, name text, event_date date, layout_ids text[])
language sql security definer stable set search_path = public as $$
  select id, name, event_date, layout_ids from events where code = upper(p_code);
$$;

-- RPC: join as a guest (idempotent).
create or replace function join_event(p_code text, p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare eid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into eid from events where code = upper(p_code);
  if eid is null then raise exception 'event not found'; end if;
  insert into guests (event_id, user_id, display_name)
    values (eid, auth.uid(), left(trim(p_name), 60))
    on conflict (event_id, user_id) do update set display_name = excluded.display_name;
  return eid;
end $$;

grant execute on function get_event_by_code(text), join_event(text, text) to authenticated;

-- Storage ------------------------------------------------------------
-- photos (private): path = {event_id}/{user_id}/{filename}
insert into storage.buckets (id, name, public) values ('photos', 'photos', false)
  on conflict do nothing;
-- designs (public, backgrounds only): path = {event_id}/{filename}
insert into storage.buckets (id, name, public) values ('designs', 'designs', true)
  on conflict do nothing;

create policy photos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and is_event_guest(((storage.foldername(name))[1])::uuid)
  );
create policy photos_read on storage.objects for select to authenticated
  using (
    bucket_id = 'photos'
    and ((storage.foldername(name))[2] = auth.uid()::text
         or is_event_owner(((storage.foldername(name))[1])::uuid))
  );
create policy photos_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'photos'
    and ((storage.foldername(name))[2] = auth.uid()::text
         or is_event_owner(((storage.foldername(name))[1])::uuid))
  );

create policy designs_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'designs' and is_event_owner(((storage.foldername(name))[1])::uuid));
create policy designs_remove on storage.objects for delete to authenticated
  using (bucket_id = 'designs' and is_event_owner(((storage.foldername(name))[1])::uuid));
