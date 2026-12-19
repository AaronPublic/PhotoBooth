"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Icon, Sprig } from "@/components/icons";
import { Button, Chip, H1, IconButton, ActionBar } from "@/components/ui";
import { BOOTH } from "@/config/booth";
import { coupleOf, EventInfo } from "@/lib/event";
import { saveImage } from "@/lib/download";
import { resolveLanding } from "@/lib/landing";
import { signPaths } from "@/lib/signedUrls";
import { ensureAnonymousSession, supabase } from "@/lib/supabase";

type Item = { id: string; strip_path: string; thumb_path: string | null; layout_id: string; guest_name: string; guest_user_id: string; shared: boolean; created_at: string; url?: string };
const RATIO: Record<string, string> = { strip4: "600 / 1800", portrait: "2 / 3", square: "1 / 1" };
const sig = (rows: Item[]) => rows.map((r) => `${r.id}:${r.shared}:${r.url ?? ""}`).join("|");

const Tile = memo(function Tile({ it, mine, onOpen, onSave }: { it: Item; mine: boolean; onOpen: (id: string) => void; onSave: (it: Item) => void }) {
  const ratio = RATIO[it.layout_id];
  return (
    <div className="relative mb-3 break-inside-avoid overflow-hidden rounded-2xl bg-paper shadow-soft [contain-intrinsic-size:auto_320px] [content-visibility:auto]">
      <button onClick={() => onOpen(it.id)} className="block w-full" aria-label={`Open photo by ${it.guest_name}`}>
        {it.url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={it.url} alt={`Photo by ${it.guest_name}`} loading="lazy" decoding="async" className="block w-full" style={ratio ? { aspectRatio: ratio } : undefined} />
          : <div className="shimmer w-full" style={{ aspectRatio: ratio ?? "2 / 3" }} />}
      </button>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-night/0 to-night/70" />
      <div className="pointer-events-none absolute bottom-3 left-3 max-w-[96px] truncate text-[15px] font-semibold text-ivory">{it.guest_name}{mine && !it.shared ? " · private" : ""}</div>
      <button onClick={() => onSave(it)} aria-label={`Download photo by ${it.guest_name}`} className="absolute bottom-1.5 right-1.5 flex size-11 items-center justify-center rounded-full bg-ivory/90 text-ink"><Icon name="download" size={20} /></button>
    </div>
  );
});

export default function GalleryPage() {
  const { code } = useParams<{ code: string }>();
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [me, setMe] = useState("");
  const [tab, setTab] = useState<"all" | "mine">("all");
  const [items, setItems] = useState<Item[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [full, setFull] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const touchX = useRef(0);
  const lastSig = useRef("");

  const load = useCallback(async (ev: EventInfo, uid: string, which: "all" | "mine") => {
    const sb = supabase();
    let q = sb.from("strips").select("id,strip_path,thumb_path,layout_id,guest_name,guest_user_id,shared,created_at").eq("event_id", ev.id).order("created_at", { ascending: false }).limit(120);
    q = which === "mine" ? q.eq("guest_user_id", uid) : q.eq("shared", true);
    const { data } = await q;
    const rows = (data ?? []) as Item[];
    const urls = await signPaths(rows.map((r) => r.thumb_path ?? r.strip_path));
    rows.forEach((r) => { r.url = urls[r.thumb_path ?? r.strip_path]; });
    const s = which + sig(rows);
    if (s !== lastSig.current) { lastSig.current = s; setItems(rows); } // unchanged poll = no re-render
    setLoaded(true);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const user = await ensureAnonymousSession();
        setMe(user.id);
        const sb = supabase();
        const { data, error } = await sb.rpc("get_event_by_code", { p_code: code });
        if (error || !data?.length) throw new Error("Hindi mahanap ang event.");
        const ev = data[0] as EventInfo;
        const { data: g } = await sb.from("guests").select("id").eq("event_id", ev.id).eq("user_id", user.id).maybeSingle();
        if (!g) await sb.rpc("join_event", { p_code: code, p_name: "Guest" });
        setEvent(ev);
      } catch (e) {
        setErr((e as Error).message);
      }
    })();
  }, [code]);

  useEffect(() => {
    if (!event || !me) return;
    lastSig.current = "";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoaded(false);
    load(event, me, tab);
    const t = setInterval(() => document.visibilityState === "visible" && load(event, me, tab), BOOTH.galleryPollMs);
    return () => clearInterval(t);
  }, [event, me, tab, load]);

  const idx = open ? items.findIndex((i) => i.id === open) : -1;
  const cur = idx >= 0 ? items[idx] : null;

  // The full-size image is only fetched when a photo is opened.
  useEffect(() => {
    if (!cur) return;
    let live = true;
    signPaths([cur.strip_path]).then((m) => live && setFull(m[cur.strip_path] ?? null));
    return () => { live = false; setFull(null); };
  }, [cur]);

  const go = useCallback((d: number) => setOpen((id) => { const i = items.findIndex((x) => x.id === id); const n = items[Math.min(items.length - 1, Math.max(0, i + d))]; return n ? n.id : id; }), [items]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open, go]);

  const saveFull = useCallback(async (it: Item) => { const m = await signPaths([it.strip_path]); if (m[it.strip_path]) await saveImage(m[it.strip_path]); }, []);
  const onOpen = useCallback((id: string) => setOpen(id), []);

  async function toggleShared(it: Item) {
    await supabase().rpc("set_strip_shared", { p_id: it.id, p_shared: !it.shared });
    setItems((xs) => (tab === "all" ? xs.filter((x) => x.id !== it.id) : xs.map((x) => (x.id === it.id ? { ...x, shared: !x.shared } : x))));
    lastSig.current = "";
    if (tab === "all") setOpen(null);
  }

  const emptyPhoto = event ? resolveLanding(event.landing).galleryPhoto : "";

  if (err) return <main className="mx-auto flex min-h-dvh max-w-sm items-center justify-center p-8 text-center text-lg">{err}</main>;

  return (
    <main className="mx-auto min-h-dvh max-w-md px-6 pb-32 pt-4 md:max-w-3xl lg:max-w-5xl">
      <div className="flex items-center gap-4">
        <IconButton icon="back" label="Back" size={48} href={`/e/${code}`} />
        <H1>Christening gallery</H1>
      </div>
      <div className="mt-3 flex items-center gap-2 text-[15px] text-muted"><span className="size-2.5 rounded-full bg-ok" />{items.length} {items.length === 1 ? "photo" : "photos"} · updates live</div>
      <div className="mt-3.5 flex gap-2">
        <Chip selected={tab === "all"} onClick={() => setTab("all")}>Everyone</Chip>
        <Chip selected={tab === "mine"} onClick={() => setTab("mine")}>My photos</Chip>
      </div>

      {loaded && !items.length && (
        <div className="mt-16 flex flex-col items-center text-center">
          <div className="relative h-[190px] w-60" aria-hidden="true">
            <span className="absolute left-2.5 top-[30px] h-[150px] w-[120px] -rotate-[8deg] rounded-md border-[1.5px] border-dashed border-gold bg-surface" />
            <span className="absolute left-[110px] top-6 h-[150px] w-[120px] rotate-[7deg] rounded-md border-[1.5px] border-dashed border-accent bg-surface" />
            {emptyPhoto
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={emptyPhoto} alt="" className="absolute left-[60px] top-0 h-[150px] w-[120px] rounded-md border-[5px] border-surface object-cover shadow-soft" />
              : <span className="absolute left-[60px] top-0 flex h-[150px] w-[120px] items-center justify-center rounded-md border-[1.5px] border-dashed border-gold-ink bg-surface text-gold-ink"><Icon name="camera" size={40} sw={1.4} /></span>}
          </div>
          <Sprig w={100} className="mt-2 text-accent" />
          <h2 className="mt-4 font-serif text-[34px] font-semibold leading-10">{tab === "all" ? "Be the first!" : "No photos yet"}</h2>
          <p className="mt-2 max-w-[290px] text-[17px] leading-[26px] text-muted">{tab === "all" ? "Wala pang photo dito. Take the first one and start the album." : "Take a photo and it will show up here."}</p>
        </div>
      )}

      <div className="mt-5 columns-2 gap-3 md:columns-3 lg:columns-4">
        {items.map((it) => <Tile key={it.id} it={it} mine={tab === "mine"} onOpen={onOpen} onSave={saveFull} />)}
      </div>

      <ActionBar><Button icon="camera" href={`/e/${code}`}>Take a photo</Button></ActionBar>

      {cur && (
        <div className="dark-ui fixed inset-0 z-50 mx-auto max-w-md bg-night/95 text-ivory md:max-w-3xl" role="dialog" aria-label="Photo"
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touchX.current; if (Math.abs(d) > 60) go(d < 0 ? 1 : -1); }}>
          <div className="flex items-center gap-3 px-4 pt-4">
            <IconButton icon="close" label="Close photo" dark size={48} onClick={() => setOpen(null)} />
            <div className="flex-1 text-center"><div className="text-[17px] font-semibold leading-6">{cur.guest_name}</div><div className="text-sm text-ivory/80">{new Date(cur.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {idx + 1} of {items.length}</div></div>
            <span className="w-12" />
          </div>
          <div className="flex h-[calc(100dvh-220px)] items-center justify-center px-6 pt-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={full ?? cur.url} alt={`Photo by ${cur.guest_name}`} decoding="async" className={`max-h-full max-w-full object-contain shadow-lift ${full ? "" : "blur-[2px]"}`} />
          </div>
          {idx > 0 && <div className="absolute left-1 top-1/2"><IconButton icon="back" label="Previous photo" dark size={44} onClick={() => go(-1)} /></div>}
          {idx < items.length - 1 && <div className="absolute right-1 top-1/2"><IconButton icon="next" label="Next photo" dark size={44} onClick={() => go(1)} /></div>}
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 px-6 pb-7">
            {cur.guest_user_id === me && <button onClick={() => toggleShared(cur)} className="mx-auto h-11 text-base text-[#F0E3C2] underline underline-offset-4">{cur.shared ? "Remove from gallery" : "Add to gallery"}</button>}
            <button onClick={() => saveFull(cur)} className="flex h-14 w-full items-center justify-center gap-2.5 rounded-[20px] bg-ivory text-lg font-semibold text-night"><Icon name="download" />Save to phone</button>
          </div>
        </div>
      )}
      <Link href={`/e/${code}`} className="sr-only">Back to {event ? coupleOf(event) : "the booth"}</Link>
    </main>
  );
}
