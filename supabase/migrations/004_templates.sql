-- Custom photo templates designed by the couple (background, photo slots, text, shapes, images).
create table if not exists templates (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  name text not null default 'Untitled template',
  spec jsonb not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists templates_event_idx on templates (event_id);

alter table templates enable row level security;

drop policy if exists templates_owner on templates;
create policy templates_owner on templates for all
  using (is_event_owner(event_id)) with check (is_event_owner(event_id));

-- Guests of the event can read published templates only.
drop policy if exists templates_guest_read on templates;
create policy templates_guest_read on templates for select
  using (published and is_event_guest(event_id));

grant select, insert, update, delete on templates to authenticated, service_role;
