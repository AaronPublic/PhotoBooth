-- Run after 001_init.sql. Adds couple details, the shared "wedding gallery", and guest names on strips.

alter table events add column if not exists couple_names text not null default '';
alter table events add column if not exists hashtag text not null default '';
alter table events alter column layout_ids set default '{strip4,portrait,square}';
update events set layout_ids = '{strip4,portrait,square}' where layout_ids && '{strip2,strip3,grid4}'::text[];

alter table strips add column if not exists shared boolean not null default false;
alter table strips add column if not exists guest_name text not null default 'Guest';
alter table strips add column if not exists filter_id text not null default 'original';
alter table strips add column if not exists frame_id text;

-- Privacy: a guest sees their own strips, plus other guests' strips ONLY if those were shared to the gallery.
-- The couple sees everything in their event. Raw photos (raw_paths) stay private to the owner and the couple.
drop policy if exists strips_read on strips;
create policy strips_read on strips for select using (
  guest_user_id = auth.uid()
  or is_event_owner(event_id)
  or (shared and is_event_guest(event_id))
);

-- Let guests read the finished image of a shared strip (never raw photos).
drop policy if exists photos_read_shared on storage.objects;
create policy photos_read_shared on storage.objects for select to authenticated using (
  bucket_id = 'photos' and exists (
    select 1 from strips s where s.strip_path = storage.objects.name and s.shared and is_event_guest(s.event_id)
  )
);

-- Toggle sharing on your own strip (only this column can change).
create or replace function set_strip_shared(p_id uuid, p_shared boolean)
returns void language sql security definer set search_path = public as $$
  update strips set shared = p_shared where id = p_id and guest_user_id = auth.uid();
$$;
grant execute on function set_strip_shared(uuid, boolean) to authenticated;

drop function if exists get_event_by_code(text);
create function get_event_by_code(p_code text)
returns table (id uuid, name text, event_date date, layout_ids text[], couple_names text, hashtag text)
language sql security definer stable set search_path = public as $$
  select id, name, event_date, layout_ids, couple_names, hashtag from events where code = upper(p_code);
$$;
grant execute on function get_event_by_code(text) to authenticated;
