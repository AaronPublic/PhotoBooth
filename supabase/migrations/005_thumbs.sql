-- Small thumbnails for grids (the full strip is only fetched when a photo is opened or downloaded).
alter table strips add column if not exists thumb_path text;

drop policy if exists photos_read_shared on storage.objects;
create policy photos_read_shared on storage.objects for select to authenticated using (
  bucket_id = 'photos' and exists (
    select 1 from strips s
    where (s.strip_path = storage.objects.name or s.thumb_path = storage.objects.name) and s.shared and is_event_guest(s.event_id)
  )
);
