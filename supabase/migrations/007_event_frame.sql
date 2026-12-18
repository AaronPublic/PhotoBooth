-- One strip design per event, used by every layout. Replaces the per-layout hiding from 006
-- (its hidden_frames column is no longer read).
alter table events add column if not exists frame_id text not null default 'gold';

drop function if exists get_event_by_code(text);
create function get_event_by_code(p_code text)
returns table (id uuid, name text, event_date date, layout_ids text[], couple_names text, hashtag text, frame_id text)
language sql security definer stable set search_path = public as $$
  select id, name, event_date, layout_ids, couple_names, hashtag, frame_id from events where code = upper(p_code);
$$;
grant execute on function get_event_by_code(text) to authenticated;

notify pgrst, 'reload schema';
