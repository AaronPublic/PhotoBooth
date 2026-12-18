-- Lets the family choose which strip designs guests can pick. Entries are "layout_id:frame_id".
-- Stored as the hidden ones, so new frames and backgrounds show up without any extra step.
alter table events add column if not exists hidden_frames text[] not null default '{}';

drop function if exists get_event_by_code(text);
create function get_event_by_code(p_code text)
returns table (id uuid, name text, event_date date, layout_ids text[], couple_names text, hashtag text, hidden_frames text[])
language sql security definer stable set search_path = public as $$
  select id, name, event_date, layout_ids, couple_names, hashtag, hidden_frames from events where code = upper(p_code);
$$;
grant execute on function get_event_by_code(text) to authenticated;
