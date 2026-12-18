# Wedding Photobooth

Guests scan a QR, join with a name, take photos with their phone camera, pick a strip layout + design, and save to their phone. Each guest sees only their own photos; the couple sees everything.

## Setup
1. Create a Supabase project. Enable **Authentication → Providers → Anonymous sign-ins**. (Optionally disable email confirmation for easier couple signup.)
2. Run `supabase/migrations/001_init.sql`, then `002_gallery.sql`, in the SQL editor.
3. Copy `.env.local.example` to `.env.local` and fill in the URL + anon key.
4. `npm install --legacy-peer-deps && npm run dev` (camera needs HTTPS or localhost; deploy to Vercel for phones).

## Routes
- `/` enter event code · `/e/[code]` guest flow (welcome → name → layout → frame → camera → review → success) · `/e/[code]/gallery` shared gallery + My photos
- `/admin` couple login + events · `/admin/[id]` QR, names/date/hashtag, layouts, custom backgrounds (extra frames), all photos (zip)

## Privacy model
Every finished photo is uploaded privately: only that guest and the couple can see it. A guest can tap **Add to gallery** to share it with other guests. Raw shots are never shared. Enforced by RLS (see migrations).

## Windows note
If Application Control blocks the native SWC binary, copy `node_modules/@next/swc-wasm-nodejs` to `node_modules/next/wasm/@next/` and use `npm run dev` (webpack).
