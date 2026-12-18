"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, Sprig } from "@/components/icons";
import { AdminShell, Badge, BrandPanel, Btn, Empty, Field, Input, Modal, useAdminAuth } from "@/components/admin/kit";
import { formatDate } from "@/lib/event";
import { supabase } from "@/lib/supabase";

type Ev = { id: string; name: string; code: string; event_date: string | null; couple_names: string; hashtag: string; photos: number; guests: number; thumbs: string[] };
const makeCode = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");

function SignIn() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    const sb = supabase();
    await sb.auth.signOut(); // drop any anonymous guest session on this browser
    const { data, error } = mode === "in" ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password });
    setBusy(false);
    if (error) return setMsg({ tone: "error", text: error.message });
    if (!data.session) setMsg({ tone: "info", text: "Check your email to confirm your account, then sign in." });
  }

  return (
    <div className="grid min-h-dvh bg-ivory lg:grid-cols-2">
      <BrandPanel />
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-ivory"><Icon name="camera" size={22} /></span>
            <span className="font-serif text-2xl font-semibold">Photobooth</span>
          </div>
          <h1 className="font-serif text-4xl font-semibold leading-10">{mode === "in" ? "Welcome back" : "Create your account"}</h1>
          <p className="mt-2 text-[15px] text-muted">{mode === "in" ? "Sign in to manage your christening photobooth." : "Set up your family account to create your first event."}</p>
          <form onSubmit={submit} className="mt-8 space-y-4" noValidate={false}>
            <Field label="Email"><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
            <Field label="Password" hint={mode === "up" ? "At least 6 characters." : undefined}><Input type="password" required minLength={6} autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            {msg && <div role={msg.tone === "error" ? "alert" : "status"} className={`rounded-xl px-3.5 py-3 text-sm ${msg.tone === "error" ? "bg-danger-tint text-[#6E2525]" : "bg-accent-tint text-primary-dk"}`}>{msg.text}</div>}
            <Btn type="submit" disabled={busy} className="h-12 w-full text-base">{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}</Btn>
          </form>
          <button onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }} className="mt-5 h-11 w-full rounded-xl text-sm font-medium text-muted underline underline-offset-4 hover:bg-paper">
            {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
          </button>
        </div>
      </div>
    </div>
  );
}

function NewEvent({ uid, onCreated, onClose }: { uid: string; onCreated: (e: Ev) => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const [couple, setCouple] = useState("");
  const [date, setDate] = useState("");
  const [tag, setTag] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const { data, error } = await supabase().from("events").insert({ owner_id: uid, name: name.trim(), code: makeCode(), event_date: date || null, couple_names: couple.trim() || name.trim(), hashtag: tag.trim() }).select("id,name,code,event_date,couple_names,hashtag").single();
    setBusy(false);
    if (error) return setErr(error.message);
    onCreated({ ...(data as Omit<Ev, "photos" | "guests" | "thumbs">), photos: 0, guests: 0, thumbs: [] });
  }
  return (
    <Modal title="New event" onClose={onClose}>
      <form onSubmit={create} className="space-y-4">
        <Field label="Event name" hint="Only you see this."><Input required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Sofia's Christening" /></Field>
        <Field label="Child's name on the photos" hint="Printed on every strip. Leave blank to use the event name."><Input value={couple} onChange={(e) => setCouple(e.target.value)} placeholder="Sofia Grace" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Hashtag"><Input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="#AnaAtMiguel" /></Field>
        </div>
        {err && <div role="alert" className="rounded-xl bg-danger-tint px-3.5 py-3 text-sm text-[#6E2525]">{err}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <Btn type="button" variant="secondary" onClick={onClose}>Cancel</Btn>
          <Btn type="submit" disabled={busy || !name.trim()}>{busy ? "Creating…" : "Create event"}</Btn>
        </div>
      </form>
    </Modal>
  );
}

const COVERS = ["from-[#E5EFF7] via-[#F1F5F8] to-[#F8EFDC]", "from-[#F8EFDC] via-[#FAF0EC] to-[#F8E6E8]", "from-[#E3F0EC] via-[#ECF3F4] to-[#E9EEF6]"];

function when(date: string | null): { label: string; tone: "ok" | "gold" | "neutral" } | null {
  if (!date) return null;
  const days = Math.round((new Date(date + "T00:00:00").getTime() - new Date(new Date().toDateString()).getTime()) / 86400000);
  if (days === 0) return { label: "Today!", tone: "ok" };
  if (days > 0) return { label: days === 1 ? "Tomorrow" : `In ${days} days`, tone: "gold" };
  return { label: "Past event", tone: "neutral" };
}

function EventCard({ ev, i, onCopy, copied }: { ev: Ev; i: number; onCopy: () => void; copied: boolean }) {
  const w = when(ev.event_date);
  const tilt = ["-rotate-6 -translate-x-6", "rotate-1 z-10", "rotate-6 translate-x-6"];
  return (
    <li className="group relative overflow-hidden rounded-3xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-lift focus-within:shadow-lift">
      <div className={`relative h-44 overflow-hidden bg-gradient-to-br ${COVERS[i % COVERS.length]}`}>
        <Sprig w={120} className="absolute -left-4 -top-1 rotate-[-8deg] text-accent/70" />
        <div className="absolute left-5 top-5 flex gap-2">{w && <Badge tone={w.tone}>{w.label}</Badge>}</div>
        <div className="absolute bottom-4 left-5 right-32">
          <div className="truncate font-script text-[34px] leading-9 text-ink">{ev.couple_names || ev.name}</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-sm text-[#424D5B]"><Icon name="calendar" size={14} />{ev.event_date ? formatDate(ev.event_date) : "No date yet"}</div>
        </div>
        <div className="absolute bottom-3 right-6 flex h-28 w-24 items-center justify-center" aria-hidden="true">
          {ev.thumbs.length ? ev.thumbs.slice(0, 3).map((u, n) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={n} src={u} alt="" className={`absolute h-24 w-16 rounded-sm border-[3px] border-white object-cover shadow-soft ${tilt[n]}`} />
          )) : (
            <span className="flex h-24 w-16 rotate-3 items-center justify-center rounded-sm border-2 border-dashed border-gold bg-white/60 text-gold-ink"><Icon name="camera" size={22} sw={1.5} /></span>
          )}
        </div>
      </div>
      <div className="p-5">
        <h3 className="truncate font-serif text-2xl font-semibold leading-8">
          <Link href={`/admin/${ev.id}`} className="rounded after:absolute after:inset-0 after:content-['']">{ev.name}</Link>
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-paper px-3.5 py-2.5"><div className="font-serif text-2xl font-semibold leading-7">{ev.photos}</div><div className="text-xs text-muted">{ev.photos === 1 ? "photo" : "photos"}</div></div>
          <div className="rounded-xl bg-paper px-3.5 py-2.5"><div className="font-serif text-2xl font-semibold leading-7">{ev.guests}</div><div className="text-xs text-muted">{ev.guests === 1 ? "guest" : "guests"}</div></div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2"><span className="rounded-lg bg-paper px-2.5 py-1 font-mono text-sm font-semibold tracking-wider">{ev.code}</span>{ev.hashtag && <span className="truncate text-sm text-gold-ink">{ev.hashtag}</span>}</div>
          <div className="relative z-10 flex items-center gap-1">
            <button onClick={onCopy} aria-label={`Copy guest link for ${ev.name}`} className="flex size-10 items-center justify-center rounded-xl text-muted hover:bg-paper"><Icon name={copied ? "check" : "copy"} size={18} /></button>
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-ivory transition group-hover:translate-x-0.5" aria-hidden="true"><Icon name="next" size={18} /></span>
          </div>
        </div>
      </div>
    </li>
  );
}

export default function Admin() {
  const { ready, uid, email } = useAdminAuth();
  const [events, setEvents] = useState<Ev[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState("");

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      const { data } = await sb.from("events").select("id,name,code,event_date,couple_names,hashtag").eq("owner_id", uid).order("created_at", { ascending: false });
      const rows = await Promise.all((data ?? []).map(async (e) => {
        const [{ count: photos }, { count: guests }, { data: latest }] = await Promise.all([
          sb.from("strips").select("id", { count: "exact", head: true }).eq("event_id", e.id),
          sb.from("guests").select("id", { count: "exact", head: true }).eq("event_id", e.id),
          sb.from("strips").select("strip_path").eq("event_id", e.id).order("created_at", { ascending: false }).limit(3),
        ]);
        let thumbs: string[] = [];
        if (latest?.length) {
          const { data: signed } = await sb.storage.from("photos").createSignedUrls(latest.map((l) => l.strip_path), 3600);
          thumbs = (signed ?? []).map((x) => x.signedUrl).filter(Boolean) as string[];
        }
        return { ...e, photos: photos ?? 0, guests: guests ?? 0, thumbs } as Ev;
      }));
      setEvents(rows);
    })();
  }, [uid]);

  async function copy(ev: Ev) {
    try { await navigator.clipboard.writeText(`${location.origin}/e/${ev.code}`); } catch { /* blocked */ }
    setCopied(ev.id);
    setTimeout(() => setCopied(""), 1800);
  }

  if (!ready) return <div className="min-h-dvh bg-ivory" />;
  if (!uid) return <SignIn />;

  const totalPhotos = (events ?? []).reduce((n, e) => n + e.photos, 0);
  const upcoming = (events ?? []).filter((e) => e.event_date && new Date(e.event_date + "T00:00:00") >= new Date(new Date().toDateString())).length;

  return (
    <AdminShell email={email}>
      <section className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-[#E5EFF7] via-[#F1F5F8] to-[#F8EFDC] px-6 py-8 sm:px-10 sm:py-10">
        <Sprig w={220} className="pointer-events-none absolute -right-6 -top-2 hidden rotate-[8deg] text-accent/60 sm:block" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <div className="text-sm font-medium uppercase tracking-[.2em] text-gold-ink">Family admin</div>
            <h1 className="mt-2 font-serif text-4xl font-semibold leading-[1.1] sm:text-5xl">Your events</h1>
            <p className="mt-3 text-[17px] leading-7 text-[#424D5B]">Each event has its own QR code, frames and private photo library.</p>
          </div>
          <Btn icon="plus" onClick={() => setCreating(true)} className="h-12 px-5 text-base">New event</Btn>
        </div>
        {events && events.length > 0 && (
          <dl className="relative mt-8 grid grid-cols-3 gap-3 sm:max-w-xl">
            {[["Events", events.length], ["Upcoming", upcoming], ["Photos", totalPhotos]].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-surface/80 px-4 py-3 shadow-sm ring-1 ring-line/70 backdrop-blur"><dt className="text-xs font-medium uppercase tracking-wider text-muted">{k}</dt><dd className="font-serif text-3xl font-semibold leading-9">{v}</dd></div>
            ))}
          </dl>
        )}
      </section>

      <div className="mt-8">
        {events === null ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="shimmer h-80 rounded-3xl" />)}</div>
        ) : events.length === 0 ? (
          <Empty icon="calendar" title="Create your first event" text="Add your names, date and hashtag. We'll generate a QR code your guests can scan to start taking photos." action={<Btn icon="plus" onClick={() => setCreating(true)}>New event</Btn>} />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev, i) => <EventCard key={ev.id} ev={ev} i={i} copied={copied === ev.id} onCopy={() => copy(ev)} />)}
            <li>
              <button onClick={() => setCreating(true)} className="flex h-full min-h-[320px] w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-[#CBD6E0] bg-surface/50 text-muted transition hover:border-primary hover:bg-accent-tint hover:text-primary">
                <span className="flex size-12 items-center justify-center rounded-full bg-paper"><Icon name="plus" size={24} /></span>
                <span className="font-serif text-xl font-semibold">New event</span>
              </button>
            </li>
          </ul>
        )}
      </div>
      {creating && <NewEvent uid={uid} onClose={() => setCreating(false)} onCreated={(e) => { setEvents((x) => [e, ...(x ?? [])]); setCreating(false); }} />}
    </AdminShell>
  );
}
