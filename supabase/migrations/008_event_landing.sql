-- Each event gets its own welcome page (the screen guests see after scanning the QR).
-- Empty {} means the neutral default text with no photos. Edit it in /admin > Welcome page.
alter table events add column if not exists landing jsonb not null default '{}';

-- Keep Zob's page on Zob's event only. Matched by name; check it in /admin after running this.
update events set landing = $json${
  "eyebrow": "The Baptism of",
  "photoUrl": "/zob/hero.jpg",
  "greeting": "Hello there!",
  "message": [
    "Thank you for being here and sharing this special day with me! As you know, I haven't quite figured out the world yet, so I won't be able to remember all the wonderful moments we share today. That's why I'd love for you to help me keep these memories alive by capturing some fun snaps through this photo booth website, specially created for me by my Ninong Yaslee, Tito Aaron and Tito Aian.",
    "Don't worry, it'll only take a little of your time. Let's make some memories together! ♡"
  ],
  "stepsTitle": "Please follow these steps:",
  "steps": [
    "Tap **Start Photobooth** below.",
    "Type your name or nickname, or tap **Skip for now**.",
    "**Pick a style** for your photo, then tap **Continue**.",
    "Tap **Allow** when your phone asks to use the camera.",
    "Choose a filter, then tap the **big round button** and pose! We count to 3 before every shot.",
    "When your photo is ready, tap **Save to phone**.",
    "Want others to see it? Tap **Add to gallery**. Otherwise, only you and the family can see your photo."
  ],
  "tip": "Opened this from Messenger or Facebook? Open it in Safari or Chrome so the camera works.",
  "closing": "Ready? Let's start then!",
  "credit": "Photos of Zob by Bubbly Studio",
  "helloPhoto": "/zob/hello.jpg",
  "helloText": "Hi! I'm Zob. Who's taking photos with me?",
  "waitingPhoto": "/zob/sleep.jpg",
  "thanksPhoto": "/zob/smile.jpg",
  "galleryPhoto": "/zob/blocks.jpg"
}$json$::jsonb
where landing = '{}'::jsonb and (name || ' ' || couple_names) ~* '(yzobelle|\mzob)';

drop function if exists get_event_by_code(text);
create function get_event_by_code(p_code text)
returns table (id uuid, name text, event_date date, layout_ids text[], couple_names text, hashtag text, frame_id text, landing jsonb)
language sql security definer stable set search_path = public as $$
  select id, name, event_date, layout_ids, couple_names, hashtag, frame_id, landing from events where code = upper(p_code);
$$;
grant execute on function get_event_by_code(text) to authenticated;

notify pgrst, 'reload schema';
