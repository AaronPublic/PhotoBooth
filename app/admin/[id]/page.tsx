"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { DesignUpload } from "@/components/admin/DesignUpload";
import { LandingEditor } from "@/components/admin/LandingEditor";
import { AdminShell, Badge, Btn, Card, cx, Empty, Field, Input, Modal, SectionTitle, Stat, useAdminAuth } from "@/components/admin/kit";
import { TemplateThumb } from "@/components/admin/TemplateThumb";
import { coupleOf, formatDate, shortDate } from "@/lib/event";
import { frameFromDesign, FRAMES, getFrame } from "@/lib/frames";
import { cleanSpec, Spec, slotsOf, specFromBuiltin } from "@/lib/template";
import { LAYOUTS } from "@/lib/layouts";
import { signPaths } from "@/lib/signedUrls";
import { supabase } from "@/lib/supabase";

type Ev = { id: string; name: string; code: string; layout_ids: string[]; couple_names: string; hashtag: string; event_date: string | null; frame_id?: string; landing?: unknown };
type Strip = { id: string; strip_path: string; thumb_path: string | null; raw_paths: string[]; layout_id: string; guest_user_id: string; guest_name: string; shared: boolean; created_at: string; url?: string };
type Dsn = { id: string; name: string; background_url: string; text_color: string };
type Tpl = { id: string; name: string; spec: Spec; published: boolean };
type Tab = "photos" | "share" | "details" | "welcome" | "design";
const RATIO: Record<string, string> = { strip4: "600 / 1800", portrait: "2 / 3", square: "1 / 1" };
const TABS: { id: Tab; label: string; icon: "image" | "qr" | "sliders" | "grid" }[] = [
  { id: "photos", label: "Photos", icon: "image" }, { id: "share", label: "Share & QR", icon: "qr" },
  { id: "details", label: "Event details", icon: "sliders" }, { id: "welcome", label: "Welcome page", icon: "image" },
  { id: "design", label: "Frames & layouts", icon: "grid" },
];
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

async function download(url: string, filename: string) {
  const blob = await (await fetch(url)).blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export default function EventAdmin() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, uid, email } = useAdminAuth();
  const [tab, setTab] = useState<Tab>("photos");
  const [ev, setEv] = useState<Ev | null>(null);
  const [qr, setQr] = useState("");
  const [link, setLink] = useState("");
  const [strips, setStrips] = useState<Strip[]>([]);
  const [guests, setGuests] = useState(0);
  const [designs, setDesigns] = useState<Dsn[]>([]);
  const [live, setLive] = useState<Date | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<"all" | "shared" | "private">("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Strip | null>(null);
  const [raws, setRaws] = useState<string[]>([]);
  const [openFull, setOpenFull] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [copied, setCopied] = useState(false);
  const lastKey = useRef("");
  const [tpls, setTpls] = useState<Tpl[]>([]);
  const [delTpl, setDelTpl] = useState<Tpl | null>(null);
  const [dName, setDName] = useState("");
  const [dColor, setDColor] = useState("#ffffff");

  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(""), 3500); };

  const loadStrips = useCallback(async () => {
    const sb = supabase();
    const { data: s } = await sb.from("strips").select("id,strip_path,thumb_path,raw_paths,layout_id,guest_user_id,guest_name,shared,created_at").eq("event_id", id).order("created_at", { ascending: false });
    const rows = (s ?? []) as Strip[];
    const urls = await signPaths(rows.map((r) => r.thumb_path ?? r.strip_path)); // cached: a poll never changes a URL, so images are not re-downloaded
    rows.forEach((r) => { r.url = urls[r.thumb_path ?? r.strip_path]; });
    const key = rows.map((r) => `${r.id}:${r.shared}:${r.url ?? ""}`).join("|");
    if (key !== lastKey.current) { lastKey.current = key; setStrips(rows); }
    setLive(new Date());
  }, [id]);

  const loadAll = useCallback(async () => {
    const sb = supabase();
    const { data: e } = await sb.from("events").select("*").eq("id", id).eq("owner_id", uid!).single(); // guests can read events they joined, so filter by owner
    if (!e) return router.replace("/admin");
    setEv(e as Ev);
    const url = `${location.origin}/e/${e.code}`;
    setLink(url);
    const QRCode = (await import("qrcode")).default;
    setQr(await QRCode.toDataURL(url, { width: 900, margin: 2, color: { dark: "#2B2B2B", light: "#FFFFFF" } }));
    const { count } = await sb.from("guests").select("id", { count: "exact", head: true }).eq("event_id", id);
    setGuests(count ?? 0);
    const { data: d } = await sb.from("designs").select("id,name,background_url,text_color").eq("event_id", id);
    setDesigns((d ?? []) as Dsn[]);
    const { data: t } = await sb.from("templates").select("id,name,spec,published").eq("event_id", id).order("updated_at", { ascending: false });
    setTpls(((t ?? []) as { id: string; name: string; spec: unknown; published: boolean }[]).flatMap((r) => { const sp = cleanSpec(r.spec); return sp ? [{ id: r.id, name: r.name, spec: sp, published: r.published }] : []; }));
    await loadStrips();
  }, [id, uid, router, loadStrips]);

  useEffect(() => {
    if (!uid) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAll();
    const t = setInterval(() => document.visibilityState === "visible" && loadStrips(), 10000);
    return () => clearInterval(t);
  }, [uid, loadAll, loadStrips]);

  useEffect(() => {
    const t = new URLSearchParams(location.search).get("tab");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (t === "design" || t === "share" || t === "details" || t === "welcome") setTab(t);
  }, []);

  useEffect(() => {
    if (ready && !uid) router.replace("/admin");
  }, [ready, uid, router]);

  const shown = useMemo(() => strips.filter((s) => (filter === "all" || (filter === "shared" ? s.shared : !s.shared)) && (!query.trim() || s.guest_name.toLowerCase().includes(query.trim().toLowerCase()))), [strips, filter, query]);
  const sharedCount = strips.filter((s) => s.shared).length;

  async function openStrip(s: Strip) {
    setOpen(s); setConfirmDel(false); setRaws([]); setOpenFull(null);
    signPaths([s.strip_path]).then((m) => setOpenFull(m[s.strip_path] ?? null));
    const { data } = await supabase().storage.from("photos").createSignedUrls(s.raw_paths, 3600);
    setRaws((data ?? []).map((d) => d.signedUrl).filter(Boolean) as string[]);
  }

  async function removeStrip(s: Strip) {
    setBusy(true);
    const sb = supabase();
    await sb.storage.from("photos").remove([s.strip_path, ...s.raw_paths]);
    const { error } = await sb.from("strips").delete().eq("id", s.id);
    setBusy(false);
    if (error) return flash(error.message);
    setStrips((x) => x.filter((y) => y.id !== s.id));
    setOpen(null);
    flash("Photo deleted.");
  }

  async function downloadAll() {
    setBusy(true);
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();
    const list = shown.length ? shown : strips;
    const full = await signPaths(list.map((x) => x.strip_path)); // full-size files, only when downloading
    for (const [i, s] of list.entries()) {
      const u = full[s.strip_path];
      if (!u) continue;
      zip.file(`${(s.guest_name || "guest").replace(/[^\w-]/g, "_")}-${i + 1}.jpg`, await (await fetch(u)).blob());
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await zip.generateAsync({ type: "blob" }));
    a.download = `${ev?.name ?? "photobooth"}.zip`;
    a.click();
    setBusy(false);
  }

  async function saveDetails(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ev) return;
    const f = new FormData(e.currentTarget);
    const patch = { name: String(f.get("name") ?? "").trim() || ev.name, couple_names: String(f.get("couple") ?? "").trim(), hashtag: String(f.get("tag") ?? "").trim(), event_date: String(f.get("date") ?? "") || null };
    const { error } = await supabase().from("events").update(patch).eq("id", id);
    if (error) return flash(error.message);
    setEv({ ...ev, ...patch });
    flash("Saved. Guests see the new details the next time they open the booth.");
  }

  async function toggleLayout(lid: string) {
    if (!ev) return;
    const next = ev.layout_ids.includes(lid) ? ev.layout_ids.filter((x) => x !== lid) : [...ev.layout_ids, lid];
    if (!next.length && !liveTpls.length) return flash("Publish a template first, or keep at least one layout on.");
    await supabase().from("events").update({ layout_ids: next }).eq("id", id);
    setEv({ ...ev, layout_ids: next });
  }

  async function chooseFrame(fid: string) {
    if (!ev || fid === chosen.id) return;
    const previous = ev.frame_id;
    setEv({ ...ev, frame_id: fid });
    const { error } = await supabase().from("events").update({ frame_id: fid }).eq("id", id);
    if (!error) return flash("Saved. Every layout now uses this design.");
    setEv({ ...ev, frame_id: previous });
    flash(error.message.includes("frame_id") ? "Run supabase/migrations/007_event_frame.sql in Supabase first." : error.message);
  }

  async function addDesign(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!dName.trim()) { e.target.value = ""; return flash("Give the background a name first."); }
    setBusy(true);
    const sb = supabase();
    const path = `${id}/${Date.now()}-${f.name.replace(/[^\w.-]/g, "_")}`;
    const up = await sb.storage.from("designs").upload(path, f);
    if (up.error) { setBusy(false); return flash(up.error.message); }
    const { data: pub } = sb.storage.from("designs").getPublicUrl(path);
    await sb.from("designs").insert({ event_id: id, name: dName.trim(), background_url: pub.publicUrl, text_color: dColor });
    setDName(""); e.target.value = ""; setBusy(false);
    const { data: d } = await sb.from("designs").select("id,name,background_url,text_color").eq("event_id", id);
    setDesigns((d ?? []) as Dsn[]);
    flash("Background added. You can now pick it under Strip design.");
  }

  async function removeDesign(d: Dsn) {
    await supabase().from("designs").delete().eq("id", d.id);
    setDesigns((x) => x.filter((y) => y.id !== d.id));
  }

  const caption = ev ? { names: coupleOf(ev), date: shortDate(ev.event_date), hashtag: ev.hashtag } : { names: "", date: "", hashtag: "" };

  const allFrames = [...FRAMES, ...designs.map(frameFromDesign)];
  const chosen = getFrame(allFrames, ev?.frame_id);
  // published templates guests can actually use; with one of these, every built-in layout may be off
  const liveTpls = tpls.filter((t) => t.published && slotsOf(t.spec).length);
  /** True when removing this template would leave guests with nothing the family turned on. */
  const isLastChoice = (t: Tpl) => !!ev && !LAYOUTS.some((l) => ev.layout_ids.includes(l.id)) && liveTpls.length === 1 && liveTpls[0].id === t.id;
  const LAST_CHOICE = "This is the only choice guests have. Turn on a layout first.";

  async function togglePublish(t: Tpl) {
    if (isLastChoice(t)) return flash(LAST_CHOICE);
    const { error } = await supabase().from("templates").update({ published: !t.published, updated_at: new Date().toISOString() }).eq("id", t.id);
    if (error) return flash(error.message);
    setTpls((x) => x.map((y) => (y.id === t.id ? { ...y, published: !t.published } : y)));
    flash(t.published ? "Hidden from guests." : "Live for guests.");
  }
  async function duplicateTpl(t: Tpl) {
    const { data, error } = await supabase().from("templates").insert({ event_id: id, name: `${t.name} copy`, spec: t.spec, published: false }).select("id,name,spec,published").single();
    if (error) return flash(error.message);
    const sp = cleanSpec(data.spec);
    if (sp) setTpls((x) => [{ id: data.id, name: data.name, spec: sp, published: false }, ...x]);
  }
  async function deleteTpl(t: Tpl) {
    if (isLastChoice(t)) { setDelTpl(null); return flash(LAST_CHOICE); }
    const { error } = await supabase().from("templates").delete().eq("id", t.id);
    setDelTpl(null);
    if (error) return flash(error.message);
    setTpls((x) => x.filter((y) => y.id !== t.id));
    flash("Template deleted.");
  }

  async function copyLink() {
    try { await navigator.clipboard.writeText(link); } catch { /* blocked */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (!ready || !uid || !ev) return <div className="min-h-dvh bg-ivory" aria-busy="true" />;

  return (
    <AdminShell email={email} back={{ href: "/admin", label: "All events" }}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-muted sm:hidden"><Icon name="back" size={16} />All events</Link>
          <h1 className="truncate font-serif text-4xl font-semibold leading-10">{ev.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <Badge tone="gold">Code {ev.code}</Badge>
            {ev.event_date && <Badge><Icon name="calendar" size={14} />{formatDate(ev.event_date)}</Badge>}
            {ev.hashtag && <Badge>{ev.hashtag}</Badge>}
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted"><span className="size-2 rounded-full bg-ok" />Live{live ? ` · updated ${live.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })}` : ""}</div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat icon="image" label="Photos taken" value={strips.length} sub="Every photo is saved here" />
        <Stat icon="grid" label="Shared to gallery" value={sharedCount} sub="Visible to all guests" />
        <Stat icon="users" label="Guests joined" value={guests} />
      </div>

      <div role="tablist" aria-label="Event sections" className="mt-8 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={cx("-mb-px flex h-12 shrink-0 items-center gap-2 border-b-2 px-4 text-[15px] font-semibold transition", tab === t.id ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink")}>
            <Icon name={t.icon} size={18} />{t.label}
          </button>
        ))}
      </div>

      {note && <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-ink px-4 py-3 text-sm text-ivory shadow-lift">{note}</div>}

      <div className="mt-6">
        {tab === "photos" && (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input aria-label="Search by guest name" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search guest name" className="h-11 w-full rounded-xl border border-field bg-surface pl-10 pr-3 text-[15px] focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15" />
              </div>
              <div className="flex rounded-xl bg-paper p-1" role="group" aria-label="Filter photos">
                {(["all", "shared", "private"] as const).map((f) => (
                  <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={cx("h-9 rounded-lg px-3.5 text-sm font-semibold capitalize", filter === f ? "bg-surface shadow-sm" : "text-muted")}>{f === "shared" ? "In gallery" : f}</button>
                ))}
              </div>
              <div className="flex-1" />
              <Btn variant="secondary" icon="download" disabled={busy || !strips.length} onClick={downloadAll}>{busy ? "Preparing…" : `Download ${shown.length === strips.length ? "all" : shown.length} (.zip)`}</Btn>
            </div>
            {!strips.length ? (
              <Empty icon="camera" title="No photos yet" text="When guests scan your QR code and take photos, they appear here within seconds." action={<Btn icon="qr" onClick={() => setTab("share")}>Get the QR code</Btn>} />
            ) : !shown.length ? (
              <Empty icon="search" title="No matches" text="Try a different name or filter." />
            ) : (
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {shown.map((s) => (
                  <li key={s.id} className="[contain-intrinsic-size:auto_300px] [content-visibility:auto]">
                    <button onClick={() => openStrip(s)} className="group block w-full overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-sm transition hover:shadow-soft">
                      <div className="flex items-center justify-center bg-paper p-2" style={{ aspectRatio: "3 / 4" }}>
                        {s.url // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={s.url} alt={`Photo by ${s.guest_name}`} loading="lazy" decoding="async" className="max-h-full max-w-full rounded-sm object-contain shadow-sm" style={{ aspectRatio: RATIO[s.layout_id] ?? "2 / 3" }} />
                          : <div className="shimmer size-full rounded" />}
                      </div>
                      <div className="p-3">
                        <div className="truncate text-sm font-semibold">{s.guest_name}</div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">{timeOf(s.created_at)}<Badge tone={s.shared ? "ok" : "neutral"}>{s.shared ? "In gallery" : "Private"}</Badge></div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {tab === "share" && (
          <Card>
            <SectionTitle title="Share with guests" hint="Print the QR code for each table, or send the link. Guests need no app or account." />
            <div className="grid items-center gap-8 md:grid-cols-[300px_1fr]">
              <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {qr && <img src={qr} alt={`QR code for ${ev.name}`} className="w-full" />}
              </div>
              <div className="min-w-0 space-y-5">
                <Field label="Guest link">
                  <div className="flex gap-2"><Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} /><Btn variant="secondary" icon={copied ? "check" : "copy"} onClick={copyLink}>{copied ? "Copied" : "Copy"}</Btn></div>
                </Field>
                <div className="flex flex-wrap gap-6 text-sm">
                  <div><div className="text-muted">Event code</div><div className="mt-0.5 font-mono text-2xl font-semibold tracking-widest">{ev.code}</div></div>
                  <div><div className="text-muted">Guests can also type it at</div><div className="mt-1 font-medium">{typeof location !== "undefined" ? location.host : ""}</div></div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {qr && <a href={qr} download={`${ev.code}-qr.png`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-[15px] font-semibold text-ivory hover:bg-primary-dk"><Icon name="download" size={18} />Download QR (PNG)</a>}
                  <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-xl border border-field px-4 text-[15px] font-semibold hover:bg-paper"><Icon name="ext" size={18} />Open guest booth</a>
                </div>
                <p className="rounded-xl bg-accent-tint px-4 py-3 text-sm text-[#2C4A68]">Tip: the camera only works over HTTPS, so share the link from your live website address, not localhost.</p>
              </div>
            </div>
          </Card>
        )}

        {tab === "details" && (
          <Card className="max-w-2xl">
            <SectionTitle title="Event details" hint="The names, date and hashtag are printed on every photo frame." />
            <form key={ev.id + ev.couple_names + ev.hashtag} onSubmit={saveDetails} className="space-y-4">
              <Field label="Event name" hint="Only you see this."><Input name="name" required defaultValue={ev.name} /></Field>
              <Field label="Child's name on the photos"><Input name="couple" defaultValue={ev.couple_names} placeholder="Sofia Grace" /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Date"><Input name="date" type="date" defaultValue={ev.event_date ?? ""} /></Field>
                <Field label="Hashtag"><Input name="tag" defaultValue={ev.hashtag} placeholder="#AnaAtMiguel" /></Field>
              </div>
              <div className="flex justify-end pt-2"><Btn type="submit">Save changes</Btn></div>
            </form>
          </Card>
        )}

        {tab === "welcome" && (
          <LandingEditor eventId={ev.id} raw={ev.landing} names={coupleOf(ev)} dateText={formatDate(ev.event_date)} flash={flash} onSaved={(landing) => setEv({ ...ev, landing })} />
        )}

        {tab === "design" && (
          <div className="space-y-6">
            <Card>
              <SectionTitle title="Your templates" hint="Design your own strip: move the photo placeholders, change the background, add text, borders and logos. Published templates appear in the guest booth."
                right={<div className="flex flex-wrap gap-2"><DesignUpload eventId={id} caption={caption} flash={flash} onAdded={(t) => setTpls((x) => [t, ...x])} onPublish={togglePublish} /><Link href={`/admin/${id}/designer`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-[15px] font-semibold text-ivory hover:bg-primary-dk"><Icon name="plus" size={18} />New template</Link></div>} />
              {tpls.length === 0 ? (
                <Empty icon="grid" title="No custom templates yet" text="Start from a blank canvas, or press Customize on any built-in style below to make it your own." action={<Link href={`/admin/${id}/designer`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-[15px] font-semibold text-ivory hover:bg-primary-dk"><Icon name="plus" size={18} />Design from scratch</Link>} />
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {tpls.map((t) => (
                    <li key={t.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
                      <Link href={`/admin/${id}/designer?t=${t.id}`} className="flex items-center justify-center bg-paper p-4" aria-label={`Edit ${t.name}`}>
                        <TemplateThumb spec={t.spec} caption={caption} label={`Preview of ${t.name}`} className="h-56 w-auto max-w-full rounded-sm shadow-soft" />
                      </Link>
                      <div className="flex flex-1 flex-col gap-3 p-4">
                        <div className="flex items-start justify-between gap-2"><h3 className="min-w-0 truncate font-semibold">{t.name}</h3><Badge tone={t.published ? "ok" : "neutral"}>{t.published ? "Live" : "Draft"}</Badge></div>
                        <div className="mt-auto space-y-2">
                          <Link href={`/admin/${id}/designer?t=${t.id}`} className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-semibold text-ivory hover:bg-primary-dk"><Icon name="sliders" size={16} />Customize</Link>
                          <div className="flex gap-2">
                            <Btn variant="secondary" className="min-w-0 flex-1 px-2 text-sm" onClick={() => togglePublish(t)}>{t.published ? "Unpublish" : "Publish"}</Btn>
                            <button onClick={() => duplicateTpl(t)} aria-label={`Duplicate ${t.name}`} title="Duplicate" className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-field hover:bg-paper"><Icon name="copy" size={18} /></button>
                            <button onClick={() => setDelTpl(t)} aria-label={`Delete ${t.name}`} title="Delete" className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-field text-danger hover:bg-danger-tint"><Icon name="trash" size={18} /></button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <SectionTitle title="Strip design" hint="Pick one. It is used on every layout, and guests don't have to choose." />
              <div role="radiogroup" aria-label="Strip design" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {allFrames.map((fr) => {
                  const sel = fr.id === chosen.id;
                  return (
                    <label key={fr.id} className={cx("relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 p-3 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-gold-ink", sel ? "border-primary bg-accent-tint" : "border-line bg-surface hover:bg-paper")}>
                      <input type="radio" name="frame" className="sr-only" checked={sel} onChange={() => chooseFrame(fr.id)} />
                      {sel && <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-primary text-ivory"><Icon name="check" size={18} sw={2.4} /></span>}
                      <TemplateThumb spec={specFromBuiltin(LAYOUTS[0], fr)} caption={caption} label={`${fr.name} design`} className="h-48 w-auto max-w-full rounded-sm shadow-soft" />
                      <span className="max-w-full truncate text-sm font-semibold">{fr.name}</span>
                    </label>
                  );
                })}
              </div>
            </Card>

            <Card>
              <SectionTitle title="Layouts" hint="Choose which layouts guests can use. Each is shown with your chosen design. If you have a published template, you can turn all of these off." />
              <ul className="grid gap-4 sm:grid-cols-3">
                {LAYOUTS.map((l) => {
                  const on = ev.layout_ids.includes(l.id);
                  return (
                    <li key={l.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
                      <div className={cx("flex items-center justify-center bg-paper p-3 transition-opacity", !on && "opacity-40")}><TemplateThumb spec={specFromBuiltin(l, chosen)} caption={caption} label={`${l.name} with ${chosen.name} design`} className="h-56 w-auto max-w-full rounded-sm shadow-soft" /></div>
                      <div className="mt-auto flex flex-col gap-2 p-3">
                        <span className="text-sm font-semibold">{l.name} <span className="font-normal text-muted">{l.sub}</span></span>
                        <button role="switch" aria-checked={on} aria-label={`Offer ${l.name} to guests`} onClick={() => toggleLayout(l.id)} className="flex h-11 items-center gap-2.5 text-sm font-medium"><span className={cx("flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition", on ? "justify-end bg-primary" : "justify-start bg-[#CBD6E0]")}><span className="size-5 rounded-full bg-white shadow" /></span>{on ? "Available to guests" : "Hidden from guests"}</button>
                        {!chosen.id.startsWith("custom:") && <Link href={`/admin/${id}/designer?from=${l.id}:${chosen.id}`} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-primary px-2.5 text-sm font-semibold text-primary hover:bg-accent-tint"><Icon name="sliders" size={14} />Customize</Link>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card>
              <SectionTitle title="Quick backgrounds" hint="Upload a background image and it becomes an extra design you can pick above. For full control over positions and text, use the designer above." />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[200px] flex-1 sm:max-w-xs"><Field label="Name"><Input value={dName} onChange={(e) => setDName(e.target.value)} placeholder="e.g. Garden party" /></Field></div>
                <Field label="Text colour"><input type="color" value={dColor} onChange={(e) => setDColor(e.target.value)} aria-label="Text colour" className="h-11 w-16 cursor-pointer rounded-xl border border-field bg-surface p-1" /></Field>
                <label className={cx("inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-[15px] font-semibold text-ivory hover:bg-primary-dk focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-gold-ink", busy && "pointer-events-none opacity-50")}>
                  <Icon name="plus" size={18} />{busy ? "Uploading…" : "Upload image"}
                  <input type="file" accept="image/*" className="sr-only" onChange={addDesign} />
                </label>
              </div>
              {designs.length === 0 ? <p className="mt-5 text-sm text-muted">No quick backgrounds yet.</p> : (
                <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                  {designs.map((d) => (
                    <li key={d.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={d.background_url} alt={d.name} className="aspect-[3/4] w-full object-cover" />
                      <div className="flex items-center justify-between gap-1 p-2.5"><span className="truncate text-sm font-semibold">{d.name}</span><button onClick={() => removeDesign(d)} aria-label={`Remove ${d.name}`} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-danger hover:bg-danger-tint"><Icon name="trash" size={18} /></button></div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}
      </div>

      {delTpl && (
        <Modal title="Delete this template?" onClose={() => setDelTpl(null)}>
          <p className="text-[15px] text-muted">“{delTpl.name}” will be removed for good. Photos guests already took with it stay in your library.</p>
          <div className="mt-5 flex justify-end gap-2"><Btn variant="secondary" onClick={() => setDelTpl(null)}>Cancel</Btn><Btn variant="danger" onClick={() => deleteTpl(delTpl)}>Delete template</Btn></div>
        </Modal>
      )}

      {open && (
        <Modal title={open.guest_name} onClose={() => setOpen(null)} wide>
          <div className="grid gap-6 md:grid-cols-[minmax(0,260px)_1fr]">
            <div className="rounded-2xl bg-paper p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {(openFull || open.url) && <img src={openFull || open.url || ""} alt={`Photo by ${open.guest_name}`} decoding="async" className="mx-auto max-h-[60dvh] w-auto rounded-sm shadow-soft" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted">{new Date(open.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}<Badge tone={open.shared ? "ok" : "neutral"}>{open.shared ? "In gallery" : "Private"}</Badge></div>
              <h3 className="mt-5 text-sm font-semibold">Original shots ({open.raw_paths.length})</h3>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {raws.length ? raws.map((u, i) => (
                  <a key={i} href={u} target="_blank" rel="noreferrer" aria-label={`Open original shot ${i + 1}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt="" className="aspect-[4/3] w-full rounded-lg border border-line object-cover" />
                  </a>
                )) : open.raw_paths.map((_, i) => <div key={i} className="shimmer aspect-[4/3] rounded-lg" />)}
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-2">
                <Btn icon="download" disabled={!openFull} onClick={() => openFull && download(openFull, `${open.guest_name}.jpg`)}>Download</Btn>
                {!confirmDel ? <Btn variant="ghost" icon="trash" className="text-danger hover:bg-danger-tint" onClick={() => setConfirmDel(true)}>Delete</Btn> : (
                  <div className="flex items-center gap-2 rounded-xl bg-danger-tint p-1.5 pl-3.5 text-sm text-[#6E2525]" role="alert">Delete for good?
                    <Btn variant="danger" disabled={busy} onClick={() => removeStrip(open)} className="h-9">{busy ? "Deleting…" : "Yes, delete"}</Btn>
                    <Btn variant="secondary" onClick={() => setConfirmDel(false)} className="h-9">Cancel</Btn>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}
