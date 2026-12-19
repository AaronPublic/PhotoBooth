# Christening Photobooth

Guests scan a QR, join with a name, take photos with their phone camera, pick a strip layout, and save to their phone. Each guest sees only their own photos; the family sees everything.

## Setup
1. Create a Supabase project. Enable **Authentication → Providers → Anonymous sign-ins**. (Optionally disable email confirmation for easier family signup.)
2. Run every file in `supabase/migrations/` in the SQL editor, in number order.
3. Copy `.env.local.example` to `.env.local` and fill in the URL + anon key.
4. `npm install --legacy-peer-deps && npm run dev` (camera needs HTTPS or localhost; deploy to Vercel for phones).

## Routes
- `/` enter event code · `/e/[code]` guest flow (welcome → name → layout → camera → review → success) · `/e/[code]/gallery` shared gallery + My photos
- `/admin` family login + events · `/admin/[id]` QR, names/date/hashtag, welcome page (text and photos guests see after scanning), layouts, the strip design used on every layout, custom backgrounds (extra frames), all photos (zip). **Upload a finished design** places the photo boxes automatically: a PNG with see-through holes works best (any shape), flat designs with rectangular placeholder boxes also work

## Privacy model
Every finished photo is uploaded privately: only that guest and the family can see it. A guest can tap **Add to gallery** to share it with other guests. Raw shots are never shared. Enforced by RLS (see migrations).

## Windows note
If Application Control blocks the native SWC binary, copy `node_modules/@next/swc-wasm-nodejs` to `node_modules/next/wasm/@next/` and use `npm run dev` (webpack).
