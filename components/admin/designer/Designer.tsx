"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Btn, cx, Modal } from "@/components/admin/kit";
import { Icon, IconName } from "@/components/icons";
import type { Caption } from "@/lib/canvas";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { EVENT_PRESETS } from "@/lib/presets";
import { supabase } from "@/lib/supabase";
import { ImageItem, Item, renderSpec, resizeSpec, ShapeItem, SIZES, SlotItem, slotsOf, Spec, specFromBuiltin, TextItem, uid } from "@/lib/template";
import { Color, Num, Panel, Select, Seg } from "./controls";

type Handle = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
type Drag = { id: string; mode: "move" | "resize" | "rotate"; handle?: Handle; sx: number; sy: number; orig: Item };
const HANDLES: { h: Handle; style: React.CSSProperties; cursor: string }[] = [
  { h: "nw", style: { left: -6, top: -6 }, cursor: "nwse-resize" }, { h: "n", style: { left: "50%", top: -6, marginLeft: -6 }, cursor: "ns-resize" },
  { h: "ne", style: { right: -6, top: -6 }, cursor: "nesw-resize" }, { h: "e", style: { right: -6, top: "50%", marginTop: -6 }, cursor: "ew-resize" },
  { h: "se", style: { right: -6, bottom: -6 }, cursor: "nwse-resize" }, { h: "s", style: { left: "50%", bottom: -6, marginLeft: -6 }, cursor: "ns-resize" },
  { h: "sw", style: { left: -6, bottom: -6 }, cursor: "nesw-resize" }, { h: "w", style: { left: -6, top: "50%", marginTop: -6 }, cursor: "ew-resize" },
];
const SHAPE_NAMES = { rect: "Shape", sprig: "Sprig", dove: "Dove", cross: "Cross" };
const TEXT_NAMES = { names: "Child's name", date: "Date", hashtag: "Hashtag", datehash: "Date & hashtag", custom: "Text" };
function itemName(i: Item, n: number) {
  if (i.kind === "slot") return `Photo ${n}`;
  if (i.kind === "text") return i.source === "custom" ? `Text “${i.text.slice(0, 14)}”` : TEXT_NAMES[i.source];
  if (i.kind === "shape") return SHAPE_NAMES[i.shape];
  return "Image";
}
function AddBtn({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return <button onClick={onClick} className="flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-1 py-2 text-center text-xs font-medium leading-4 hover:border-primary hover:bg-accent-tint"><Icon name={icon} size={20} className="shrink-0 text-primary" />{label}</button>;
}
function AddGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return <div role="group" aria-label={title}><div className="mb-1.5 text-xs font-medium text-muted">{title}</div><div className="grid grid-cols-3 gap-2">{children}</div></div>;
}
const itemIcon = (i: Item): IconName => (i.kind === "slot" ? "camera" : i.kind === "image" ? "image" : i.kind === "text" ? "text" : "frame");

export type DesignerProps = {
  eventId: string;
  templateId: string | null;
  initialName: string;
  initialSpec: Spec;
  initialPublished: boolean;
  caption: Caption;
  onSaved: (id: string) => void;
};

export function Designer({ eventId, templateId, initialName, initialSpec, initialPublished, caption, onSaved }: DesignerProps) {
  const [spec, setSpec] = useState<Spec>(initialSpec);
  const [name, setName] = useState(initialName);
  const [published, setPublished] = useState(initialPublished);
  const [sel, setSel] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [zoom, setZoom] = useState<number | null>(null);
  const [fit, setFit] = useState(0.4);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [confirm, setConfirm] = useState<null | { title: string; text: string; run: () => void }>(null);
  const [upBusy, setUpBusy] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const history = useRef<Spec[]>([]);
  const drag = useRef<Drag | null>(null);
  const specRef = useRef(spec);
  const scaleRef = useRef(0.4);
  const [sheet, setSheet] = useState<"tools" | "props" | null>(null);
  const pending = useRef<{ x: number; y: number; shift: boolean } | null>(null);
  const raf = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const bgFile = useRef<HTMLInputElement>(null);
  const imgFile = useRef<HTMLInputElement>(null);
  useEffect(() => { specRef.current = spec; }, [spec]);

  const scale = zoom ?? fit;
  useEffect(() => { scaleRef.current = scale; }, [scale]);
  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(""), 3000); };

  // ---- history ----
  const begin = useCallback(() => {
    history.current.push(specRef.current);
    if (history.current.length > 60) history.current.shift();
    setCanUndo(true);
  }, []);
  const apply = useCallback((fn: (s: Spec) => Spec) => { setSpec((s) => fn(s)); setDirty(true); }, []);
  const patch = useCallback((id: string, p: Partial<Item>) => apply((s) => ({ ...s, items: s.items.map((i) => (i.id === id ? ({ ...i, ...p } as Item) : i)) })), [apply]);
  const undo = useCallback(() => {
    const prev = history.current.pop();
    setCanUndo(history.current.length > 0);
    if (prev) { setSpec(prev); setDirty(true); setSel(null); }
  }, []);

  // ---- render canvas (serialised so only the latest spec is painted) ----
  const busy = useRef(false);
  const again = useRef(false);
  const paint = useCallback(async () => {
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    do {
      again.current = false;
      if (canvasRef.current) {
        // Paint at the size it is shown (not the full 1200×1800 export size): a fraction of the pixels, so dragging stays smooth.
        const ratio = Math.min(1, Math.max(0.15, scaleRef.current * Math.min(window.devicePixelRatio || 1, 2)));
        await renderSpec(canvasRef.current, specRef.current, { caption, placeholder: "silhouette", pixelRatio: ratio }).catch(() => undefined);
      }
    } while (again.current);
    busy.current = false;
  }, [caption]);
  useEffect(() => { void paint(); }, [spec, scale, paint]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // ---- fit to stage ----
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFit(Math.max(0.1, Math.min((el.clientWidth - 64) / spec.width, (el.clientHeight - 64) / spec.height, 1))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [spec.width, spec.height]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const selected = spec.items.find((i) => i.id === sel) ?? null;
  const slotCount = slotsOf(spec).length;
  const slotNumbers = (() => { let n = 0; return spec.items.map((i) => (i.kind === "slot" ? ++n : 0)); })();

  // ---- element actions ----
  const add = (it: Item) => { begin(); apply((s) => ({ ...s, items: [...s.items, it] })); setSel(it.id); };
  const center = (axis: "x" | "y") => {
    if (!selected) return;
    begin();
    patch(selected.id, axis === "x" ? { x: (spec.width - selected.w) / 2 } : { y: (spec.height - selected.h) / 2 });
  };
  const remove = useCallback((id: string) => { begin(); apply((s) => ({ ...s, items: s.items.filter((i) => i.id !== id) })); setSel(null); }, [begin, apply]);
  const duplicate = useCallback((id: string) => {
    const it = specRef.current.items.find((i) => i.id === id);
    if (!it) return;
    const copy = { ...it, id: uid(), x: it.x + 24, y: it.y + 24 } as Item;
    begin();
    apply((s) => ({ ...s, items: [...s.items, copy] }));
    setSel(copy.id);
  }, [begin, apply]);
  const reorder = (id: string, dir: -1 | 1) => {
    begin();
    apply((s) => {
      const a = [...s.items];
      const i = a.findIndex((x) => x.id === id), j = i + dir;
      if (j < 0 || j >= a.length) return s;
      [a[i], a[j]] = [a[j], a[i]];
      return { ...s, items: a };
    });
  };

  const addSlot = () => { const w = spec.width * 0.7; add({ id: uid(), kind: "slot", x: (spec.width - w) / 2, y: spec.height * 0.1, w, h: w * 0.75, rotate: 0, radius: 0, borderWidth: 0, borderColor: "#FFFFFF" } satisfies SlotItem); };
  const addText = (source: TextItem["source"]) => add({ id: uid(), kind: "text", source, text: "Your text", font: source === "names" ? "script" : source === "custom" ? "serif" : "sans", size: Math.round(spec.width * (source === "names" ? 0.12 : 0.06)), weight: source === "names" ? 400 : 600, color: "#2B2B2B", align: "center", spacing: 0, x: spec.width * 0.08, y: spec.height * 0.82, w: spec.width * 0.84, h: spec.width * 0.14, rotate: 0 } satisfies TextItem);
  const addShape = (shape: ShapeItem["shape"]) => add(shape === "sprig"
    ? { id: uid(), kind: "shape", shape, x: spec.width * 0.1, y: spec.height * 0.7, w: spec.width * 0.4, h: spec.width * 0.16, rotate: 0, fill: "", stroke: "#9DB9D3", strokeWidth: 2, radius: 0, opacity: 1 }
    : { id: uid(), kind: "shape", shape, x: spec.width * 0.04, y: spec.width * 0.04, w: spec.width * 0.92, h: spec.height - spec.width * 0.08, rotate: 0, fill: "", stroke: "#C9A96E", strokeWidth: Math.max(2, spec.width * 0.004), radius: 0, opacity: 1 });

  function pickImage() { imgFile.current?.click(); }

  async function upload(file: File): Promise<string | null> {
    setUpBusy(true);
    const sb = supabase();
    const path = `${eventId}/tpl-${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
    const { error } = await sb.storage.from("designs").upload(path, file);
    setUpBusy(false);
    if (error) { flash(error.message); return null; }
    return sb.storage.from("designs").getPublicUrl(path).data.publicUrl;
  }
  async function onBgFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const url = await upload(f);
    if (url) { begin(); apply((s) => ({ ...s, bg: { type: "image", url } })); }
  }
  async function onImgFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const url = await upload(f);
    if (!url) return;
    if (selected?.kind === "image") { begin(); patch(selected.id, { url } as Partial<Item>); }
    else add({ id: uid(), kind: "image", url, x: spec.width * 0.25, y: spec.height * 0.05, w: spec.width * 0.5, h: spec.width * 0.5, rotate: 0, opacity: 1, fit: "contain", radius: 0 } satisfies ImageItem);
  }

  // ---- pointer interactions ----
  const stagePoint = (e: { clientX: number; clientY: number }) => {
    const r = boxRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };
  function down(e: React.PointerEvent, it: Item, mode: Drag["mode"], handle?: Handle) {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSel(it.id);
    begin();
    const p = stagePoint(e);
    drag.current = { id: it.id, mode, handle, sx: p.x, sy: p.y, orig: it };
  }
  function doMove(cx0: number, cy0: number, shift: boolean) {
    const d = drag.current;
    if (!d) return;
    const p = stagePoint({ clientX: cx0, clientY: cy0 }), o = d.orig, dx = p.x - d.sx, dy = p.y - d.sy;
    const W = specRef.current.width, H = specRef.current.height, tol = 8 / scale;
    if (d.mode === "move") {
      let x = o.x + dx, y = o.y + dy;
      const g: { x?: number; y?: number } = {};
      for (const tx of [0, W / 2, W]) for (const off of [0, o.w / 2, o.w]) if (Math.abs(x + off - tx) < tol) { x = tx - off; g.x = tx; }
      for (const ty of [0, H / 2, H]) for (const off of [0, o.h / 2, o.h]) if (Math.abs(y + off - ty) < tol) { y = ty - off; g.y = ty; }
      setGuides(g);
      patch(d.id, { x, y });
    } else if (d.mode === "resize" && d.handle) {
      const a = (o.rotate * Math.PI) / 180;
      const lx = dx * Math.cos(-a) - dy * Math.sin(-a), ly = dx * Math.sin(-a) + dy * Math.cos(-a);
      const h = d.handle;
      const dw = h.includes("e") ? lx : h.includes("w") ? -lx : 0;
      const dh = h.includes("s") ? ly : h.includes("n") ? -ly : 0;
      const w = Math.max(24, o.w + dw);
      let hh = Math.max(24, o.h + dh);
      if (o.kind === "shape" && o.shape === "sprig") hh = w * 0.4;
      const cxl = h.includes("e") ? (w - o.w) / 2 : h.includes("w") ? -(w - o.w) / 2 : 0;
      const cyl = h.includes("s") ? (hh - o.h) / 2 : h.includes("n") ? -(hh - o.h) / 2 : 0;
      const ncx = o.x + o.w / 2 + cxl * Math.cos(a) - cyl * Math.sin(a);
      const ncy = o.y + o.h / 2 + cxl * Math.sin(a) + cyl * Math.cos(a);
      patch(d.id, { x: ncx - w / 2, y: ncy - hh / 2, w, h: hh });
    } else if (d.mode === "rotate") {
      const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
      let deg = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
      const snapped = Math.round(deg / 15) * 15;
      if (shift || Math.abs(deg - snapped) < 3) deg = snapped;
      patch(d.id, { rotate: Math.round(deg) });
    }
  }
  /** Pointer events can fire faster than the screen refreshes; apply only the latest one per frame. */
  function move(e: React.PointerEvent) {
    if (!drag.current) return;
    pending.current = { x: e.clientX, y: e.clientY, shift: e.shiftKey };
    if (!raf.current) {
      raf.current = requestAnimationFrame(() => {
        raf.current = 0;
        const p = pending.current;
        pending.current = null;
        if (p) doMove(p.x, p.y, p.shift);
      });
    }
  }
  const up = () => {
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    const p = pending.current;
    pending.current = null;
    if (p) doMove(p.x, p.y, p.shift);
    drag.current = null;
    setGuides({});
  };

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); return; }
      const id = sel;
      if (!id) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") { e.preventDefault(); duplicate(id); }
      else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(id); }
      else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const n = e.shiftKey ? 10 : 1, it = specRef.current.items.find((i) => i.id === id);
        if (!it) return;
        begin();
        patch(id, { x: it.x + (e.key === "ArrowRight" ? n : e.key === "ArrowLeft" ? -n : 0), y: it.y + (e.key === "ArrowDown" ? n : e.key === "ArrowUp" ? -n : 0) });
      } else if (e.key === "Escape") setSel(null);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [sel, undo, remove, duplicate, begin, patch]);

  async function save(pub: boolean) {
    if (pub && slotCount === 0) return flash("Add at least one photo slot before publishing.");
    setSaving(true);
    const sb = supabase();
    const row = { event_id: eventId, name: name.trim() || "Untitled template", spec, published: pub, updated_at: new Date().toISOString() };
    const res = templateId ? await sb.from("templates").update(row).eq("id", templateId).select("id").single() : await sb.from("templates").insert(row).select("id").single();
    setSaving(false);
    if (res.error) return flash(res.error.message);
    setPublished(pub);
    setDirty(false);
    flash(pub ? "Saved. Guests can use this template now." : "Saved as a draft.");
    if (!templateId) onSaved(res.data.id);
  }

  const loadPreset = (key: string) => {
    const [lid, fid] = key.split(":");
    const ev = lid === "event" ? EVENT_PRESETS.find((p) => p.id === fid) : undefined;
    const layout = LAYOUTS.find((l) => l.id === lid), frame = FRAMES.find((f) => f.id === fid);
    if (!ev && (!layout || !frame)) return;
    const next = ev ? ev.make() : specFromBuiltin(layout!, frame!);
    setConfirm({ title: "Replace the whole design?", text: "This swaps everything for the preset. You can undo it with Ctrl+Z.", run: () => { begin(); setSpec(next); setDirty(true); setSel(null); setConfirm(null); } });
  };
  const sizeKey = SIZES.find((s) => s.width === spec.width && s.height === spec.height)?.id ?? "custom";
  const bg = spec.bg;

  return (
    <div className="flex h-dvh flex-col bg-ivory">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface px-3 sm:px-4">
        <Link href={`/admin/${eventId}?tab=design`} className="flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-muted hover:bg-paper" aria-label="Back to event"><Icon name="back" size={18} /><span className="hidden sm:inline">Back</span></Link>
        <input aria-label="Template name" value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} className="h-10 min-w-0 max-w-xs flex-1 rounded-xl border border-transparent bg-transparent px-2.5 font-serif text-xl font-semibold hover:border-line focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
        <Badge tone={published ? "ok" : "neutral"}>{published ? "Live" : "Draft"}</Badge>
        {dirty && <span className="hidden text-xs text-muted sm:inline">Unsaved changes</span>}
        <div className="flex-1" />
        <div className="hidden items-center gap-1 md:flex">
          <button onClick={() => setZoom(Math.max(0.1, scale - 0.05))} aria-label="Zoom out" className="flex size-9 items-center justify-center rounded-lg text-lg hover:bg-paper">−</button>
          <button onClick={() => setZoom(null)} className="h-9 min-w-14 rounded-lg px-2 text-sm font-medium hover:bg-paper" aria-label="Fit to screen">{Math.round(scale * 100)}%</button>
          <button onClick={() => setZoom(Math.min(2, scale + 0.05))} aria-label="Zoom in" className="flex size-9 items-center justify-center rounded-lg text-lg hover:bg-paper">+</button>
        </div>
        <Btn variant="secondary" onClick={undo} disabled={!canUndo} aria-label="Undo" icon="retake" className="px-3"><span className="hidden sm:inline">Undo</span></Btn>
        <Btn variant="secondary" disabled={saving} onClick={() => save(published)}>{saving ? "Saving…" : "Save"}</Btn>
        <Btn disabled={saving} onClick={() => save(!published)}>{published ? "Unpublish" : "Publish"}</Btn>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className={cx(sheet === "tools" ? "fixed inset-x-0 bottom-0 z-40 block max-h-[62dvh] rounded-t-3xl border-t border-line shadow-lift" : "hidden", "w-full shrink-0 overflow-y-auto bg-surface lg:static lg:block lg:max-h-none lg:w-72 lg:rounded-none lg:border-0 lg:border-r lg:border-line lg:shadow-none")} aria-label="Design tools">
          <Panel title="Canvas">
            <Select label="Size" value={sizeKey} onChange={(v) => { const s = SIZES.find((z) => z.id === v); if (s) { begin(); apply((cur) => resizeSpec(cur, s.width, s.height)); } }}
              options={[...SIZES.map((s) => ({ value: s.id as string, label: s.name })), ...(sizeKey === "custom" ? [{ value: "custom", label: `Custom ${Math.round(spec.width)}×${Math.round(spec.height)}` }] : [])]} />
            <Select label="Start from" value="" onChange={loadPreset} options={[{ value: "", label: "Choose a preset…" }, ...EVENT_PRESETS.map((p) => ({ value: `event:${p.id}`, label: p.name })), ...LAYOUTS.flatMap((l) => FRAMES.map((f) => ({ value: `${l.id}:${f.id}`, label: `${l.name} · ${f.name}` })))]} />
          </Panel>

          <Panel title="Background">
            <Seg label="Background type" value={bg.type}
              onChange={(t) => {
                begin();
                apply((s) => ({ ...s, bg: t === "color" ? { type: "color", color: s.bg.type === "color" ? s.bg.color : "#FFFDF9" } : t === "gradient" ? { type: "gradient", from: "#E6EDDF", to: "#F3E9D2", angle: 160 } : s.bg.type === "image" ? s.bg : { type: "color", color: "#FFFDF9" } }));
                if (t === "image" && bg.type !== "image") bgFile.current?.click();
              }}
              options={[{ value: "color", label: "Colour", aria: "Solid colour" }, { value: "gradient", label: "Gradient", aria: "Gradient" }, { value: "image", label: "Image", aria: "Image" }]} />
            {bg.type === "color" && <Color label="Colour" value={bg.color} onFocus={begin} onChange={(v) => apply((s) => ({ ...s, bg: { type: "color", color: v } }))} />}
            {bg.type === "gradient" && (<>
              <Color label="From" value={bg.from} onFocus={begin} onChange={(v) => apply((s) => ({ ...s, bg: { ...bg, from: v } }))} />
              <Color label="To" value={bg.to} onFocus={begin} onChange={(v) => apply((s) => ({ ...s, bg: { ...bg, to: v } }))} />
              <Num label="Angle" unit="°" value={bg.angle} step={5} onFocus={begin} onChange={(v) => apply((s) => ({ ...s, bg: { ...bg, angle: v } }))} />
            </>)}
            {bg.type === "image" && (
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={bg.url} alt="Background" className="size-12 rounded-lg border border-line object-cover" />
                <Btn variant="secondary" className="h-9 text-sm" disabled={upBusy} onClick={() => bgFile.current?.click()}>{upBusy ? "Uploading…" : "Replace image"}</Btn>
              </div>
            )}
            <input ref={bgFile} type="file" accept="image/*" className="sr-only" onChange={onBgFile} tabIndex={-1} aria-hidden="true" />
          </Panel>

          <Panel title="Add to design">
            <AddGroup title="Basics">
              <AddBtn icon="camera" label="Photo" onClick={addSlot} />
              <AddBtn icon="text" label="Text" onClick={() => addText("custom")} />
              <AddBtn icon="image" label="Image / logo" onClick={pickImage} />
            </AddGroup>
            <AddGroup title="From event details">
              <AddBtn icon="user" label="Name" onClick={() => addText("names")} />
              <AddBtn icon="calendar" label="Date" onClick={() => addText("date")} />
              <AddBtn icon="hash" label="Hashtag" onClick={() => addText("hashtag")} />
            </AddGroup>
            <AddGroup title="Decorations">
              <AddBtn icon="frame" label="Border" onClick={() => addShape("rect")} />
              <AddBtn icon="leaf" label="Sprig" onClick={() => addShape("sprig")} />
              <AddBtn icon="dove" label="Dove" onClick={() => addShape("dove")} />
              <AddBtn icon="cross" label="Cross" onClick={() => addShape("cross")} />
            </AddGroup>
            <input ref={imgFile} type="file" accept="image/*" className="sr-only" onChange={onImgFile} tabIndex={-1} aria-hidden="true" />
          </Panel>

          <Panel title={`Layers (${spec.items.length})`}>
            {spec.items.length === 0 && <p className="text-sm text-muted">Nothing here yet. Add a photo slot to begin.</p>}
            <ul className="space-y-1">
              {[...spec.items].reverse().map((it, ri) => {
                const idx = spec.items.length - 1 - ri;
                return (
                  <li key={it.id} className={cx("flex items-center gap-1 rounded-lg pr-1", sel === it.id ? "bg-accent-tint" : "hover:bg-paper")}>
                    <button onClick={() => setSel(it.id)} className="flex h-9 min-w-0 flex-1 items-center gap-2 px-2 text-left text-sm"><Icon name={itemIcon(it)} size={15} className="shrink-0 text-muted" /><span className="truncate">{itemName(it, slotNumbers[idx])}</span></button>
                    {sel === it.id && (<>
                      <button onClick={() => reorder(it.id, 1)} aria-label="Bring forward" title="Bring forward" className="flex size-8 shrink-0 items-center justify-center rounded text-muted hover:bg-surface"><Icon name="up" size={16} /></button>
                      <button onClick={() => reorder(it.id, -1)} aria-label="Send backward" title="Send backward" className="flex size-8 shrink-0 items-center justify-center rounded text-muted hover:bg-surface"><Icon name="down" size={16} /></button>
                    </>)}
                  </li>
                );
              })}
            </ul>
          </Panel>
        </aside>

        <div ref={stageRef} className="relative min-w-0 flex-1 overflow-auto bg-[#E3E9EF] bg-[radial-gradient(#CBD6E0_1px,transparent_1px)] [background-size:20px_20px]" onPointerDown={() => { setSel(null); setSheet(null); }}>
          <div className="flex min-h-full min-w-full items-center justify-center p-8">
            <div ref={boxRef} className="relative shrink-0 shadow-lift" style={{ width: spec.width * scale, height: spec.height * scale }}>
              <canvas ref={canvasRef} className="absolute inset-0 size-full" role="img" aria-label="Template preview" />
              {guides.x !== undefined && <div className="pointer-events-none absolute top-0 h-full w-px bg-[#E5484D]" style={{ left: guides.x * scale }} />}
              {guides.y !== undefined && <div className="pointer-events-none absolute left-0 h-px w-full bg-[#E5484D]" style={{ top: guides.y * scale }} />}
              {spec.items.map((it, idx) => {
                const on = it.id === sel;
                // a full-canvas frame on top would swallow every click; it is still selectable in Layers
                const through = !on && it.kind === "image" && it.w >= spec.width && it.h >= spec.height;
                return (
                  <div key={it.id} role="button" tabIndex={0} aria-label={itemName(it, slotNumbers[idx])} aria-pressed={on}
                    onPointerDown={(e) => down(e, it, "move")} onPointerMove={move} onPointerUp={up} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setSel(it.id); }}
                    className={cx("absolute touch-none", through && "pointer-events-none", on ? "z-10 cursor-move outline outline-2 outline-primary" : "cursor-pointer hover:outline hover:outline-1 hover:outline-primary/60")}
                    style={{ left: it.x * scale, top: it.y * scale, width: it.w * scale, height: it.h * scale, transform: it.rotate ? `rotate(${it.rotate}deg)` : undefined }}>
                    {on && (<>
                      {HANDLES.map(({ h, style, cursor }) => (
                        <span key={h} onPointerDown={(e) => down(e, it, "resize", h)} onPointerMove={move} onPointerUp={up} className="absolute size-3 rounded-sm border-2 border-primary bg-white" style={{ ...style, cursor, touchAction: "none" }} />
                      ))}
                      <span onPointerDown={(e) => down(e, it, "rotate")} onPointerMove={move} onPointerUp={up} aria-label="Rotate" className="absolute -top-8 left-1/2 -ml-2.5 flex size-5 cursor-grab items-center justify-center rounded-full border-2 border-primary bg-white" style={{ touchAction: "none" }}><Icon name="retake" size={10} sw={2.4} /></span>
                    </>)}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center gap-2 lg:hidden">
            <button onClick={() => setSheet(sheet === "tools" ? null : "tools")} aria-expanded={sheet === "tools"} className="h-12 rounded-full bg-primary px-5 text-[15px] font-semibold text-ivory shadow-lift">{sheet === "tools" ? "Close tools" : "Tools"}</button>
            <button onClick={() => setSheet(sheet === "props" ? null : "props")} aria-expanded={sheet === "props"} className="h-12 rounded-full bg-surface px-5 text-[15px] font-semibold shadow-lift md:hidden">{sheet === "props" ? "Close" : selected ? "Edit selected" : "Properties"}</button>
          </div>
          {note && <div role="status" className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-ink px-4 py-3 text-sm text-ivory shadow-lift lg:bottom-6">{note}</div>}
        </div>

        <aside className={cx(sheet === "props" ? "fixed inset-x-0 bottom-0 z-40 block max-h-[62dvh] rounded-t-3xl border-t border-line shadow-lift" : "hidden", "w-full shrink-0 overflow-y-auto bg-surface md:static md:block md:max-h-none md:w-80 md:rounded-none md:border-0 md:border-l md:border-line md:shadow-none")} aria-label="Properties">
          {!selected ? (
            <div className="p-6 text-sm text-muted">
              <h3 className="font-serif text-xl font-semibold text-ink">Nothing selected</h3>
              <p className="mt-2">Click anything on the canvas to move, resize or restyle it.</p>
              <ul className="mt-4 space-y-1.5 text-xs">
                <li><b>Drag</b> to move · <b>handles</b> to resize · top circle to <b>rotate</b></li>
                <li><b>Arrow keys</b> nudge (Shift = 10px)</li>
                <li><b>Ctrl+D</b> duplicate · <b>Delete</b> remove · <b>Ctrl+Z</b> undo</li>
              </ul>
              <p className="mt-5 rounded-xl bg-accent-tint p-3 text-[#2C4A68]">{slotCount} photo {slotCount === 1 ? "slot" : "slots"}. Guests take that many photos with this template.</p>
            </div>
          ) : (<>
            <h2 className="truncate px-4 pt-4 font-serif text-xl font-semibold">{itemName(selected, slotNumbers[spec.items.indexOf(selected)])}</h2>
            {selected.kind === "slot" && (
              <Panel title="Style">
                <Num label="Corner radius" unit="px" value={selected.radius} min={0} onFocus={begin} onChange={(v) => patch(selected.id, { radius: Math.max(0, v) })} />
                <Num label="Border width" unit="px" value={selected.borderWidth} min={0} onFocus={begin} onChange={(v) => patch(selected.id, { borderWidth: Math.max(0, v) })} />
                <Color label="Border" value={selected.borderColor} onFocus={begin} onChange={(v) => patch(selected.id, { borderColor: v })} />
              </Panel>
            )}
            {selected.kind === "text" && (
              <Panel title="Style">
                {selected.source === "custom"
                  ? <label className="block text-sm"><span className="mb-1 block text-xs font-medium text-muted">Content</span><textarea rows={2} value={selected.text} onFocus={begin} onChange={(e) => patch(selected.id, { text: e.target.value })} className="w-full rounded-lg border border-field bg-surface px-2.5 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" /></label>
                  : <p className="rounded-lg bg-paper px-3 py-2 text-xs text-muted">Filled in automatically from your event details. Change it in Event details.</p>}
                <Select label="Font" value={selected.font} onFocus={begin} onChange={(v) => patch(selected.id, { font: v })} options={[{ value: "script", label: "Script (Great Vibes)" }, { value: "serif", label: "Serif (Cormorant)" }, { value: "sans", label: "Sans (Inter)" }]} />
                <div className="grid grid-cols-2 gap-2">
                  <Num label="Size" unit="px" value={selected.size} min={6} onFocus={begin} onChange={(v) => patch(selected.id, { size: Math.max(6, v) })} />
                  <Num label="Letter spacing" unit="px" value={selected.spacing} step={0.5} onFocus={begin} onChange={(v) => patch(selected.id, { spacing: v })} />
                </div>
                <Seg label="Weight" value={String(selected.weight)} onChange={(v) => { begin(); patch(selected.id, { weight: Number(v) }); }} options={[{ value: "400", label: "Regular", aria: "Regular weight" }, { value: "500", label: "Medium", aria: "Medium weight" }, { value: "700", label: "Bold", aria: "Bold weight" }]} />
                <Seg label="Alignment" value={selected.align} onChange={(v) => { begin(); patch(selected.id, { align: v }); }} options={[{ value: "left", label: "Left", aria: "Align left" }, { value: "center", label: "Center", aria: "Align center" }, { value: "right", label: "Right", aria: "Align right" }]} />
                <Color label="Colour" value={selected.color} onFocus={begin} onChange={(v) => patch(selected.id, { color: v })} />
              </Panel>
            )}
            {selected.kind === "shape" && (
              <Panel title="Style">
                {selected.shape === "rect" && <Color label="Fill" value={selected.fill} allowNone onFocus={begin} onChange={(v) => patch(selected.id, { fill: v })} />}
                <Color label="Line" value={selected.stroke} allowNone={selected.shape === "rect"} onFocus={begin} onChange={(v) => patch(selected.id, { stroke: v })} />
                <div className="grid grid-cols-2 gap-2">
                  <Num label="Line width" unit="px" value={selected.strokeWidth} min={0} step={0.5} onFocus={begin} onChange={(v) => patch(selected.id, { strokeWidth: Math.max(0, v) })} />
                  {selected.shape === "rect" && <Num label="Radius" unit="px" value={selected.radius} min={0} onFocus={begin} onChange={(v) => patch(selected.id, { radius: Math.max(0, v) })} />}
                </div>
                <Num label="Opacity" value={selected.opacity} step={0.1} min={0} max={1} onFocus={begin} onChange={(v) => patch(selected.id, { opacity: Math.min(1, Math.max(0, v)) })} />
              </Panel>
            )}
            {selected.kind === "image" && (
              <Panel title="Style">
                <Select label="Fit" value={selected.fit} onFocus={begin} onChange={(v) => patch(selected.id, { fit: v })} options={[{ value: "contain", label: "Fit inside" }, { value: "cover", label: "Fill & crop" }]} />
                <div className="grid grid-cols-2 gap-2">
                  <Num label="Opacity" value={selected.opacity} step={0.1} min={0} max={1} onFocus={begin} onChange={(v) => patch(selected.id, { opacity: Math.min(1, Math.max(0, v)) })} />
                  <Num label="Radius" unit="px" value={selected.radius} min={0} onFocus={begin} onChange={(v) => patch(selected.id, { radius: Math.max(0, v) })} />
                </div>
                <Btn variant="secondary" className="h-9 w-full text-sm" disabled={upBusy} onClick={() => imgFile.current?.click()}>{upBusy ? "Uploading…" : "Replace image"}</Btn>
              </Panel>
            )}
            <Panel title="Arrange">
              <div className="grid grid-cols-2 gap-2">
                <Btn variant="secondary" className="h-10 text-sm" onClick={() => center("x")}>Center across</Btn>
                <Btn variant="secondary" className="h-10 text-sm" onClick={() => center("y")}>Center down</Btn>
                <Btn variant="secondary" icon="up" className="h-10 text-sm" onClick={() => reorder(selected.id, 1)}>Forward</Btn>
                <Btn variant="secondary" icon="down" className="h-10 text-sm" onClick={() => reorder(selected.id, -1)}>Backward</Btn>
              </div>
            </Panel>
            <details className="border-b border-line">
              <summary className="cursor-pointer p-4 text-xs font-semibold uppercase tracking-[.14em] text-gold-ink">Exact position &amp; size</summary>
              <div className="grid grid-cols-2 gap-2 px-4 pb-4">
                <Num label="X" unit="px" value={selected.x} onFocus={begin} onChange={(v) => patch(selected.id, { x: v })} />
                <Num label="Y" unit="px" value={selected.y} onFocus={begin} onChange={(v) => patch(selected.id, { y: v })} />
                <Num label="Width" unit="px" value={selected.w} min={1} onFocus={begin} onChange={(v) => patch(selected.id, selected.kind === "shape" && selected.shape === "sprig" ? { w: Math.max(1, v), h: Math.max(1, v) * 0.4 } : { w: Math.max(1, v) })} />
                <Num label="Height" unit="px" value={selected.h} min={1} onFocus={begin} onChange={(v) => patch(selected.id, { h: Math.max(1, v) })} />
                <Num label="Rotate" unit="°" value={selected.rotate} onFocus={begin} onChange={(v) => patch(selected.id, { rotate: v })} />
              </div>
            </details>
            <div className="grid grid-cols-2 gap-2 p-4">
              <Btn variant="secondary" icon="copy" className="h-10 text-sm" onClick={() => duplicate(selected.id)}>Duplicate</Btn>
              <Btn variant="ghost" icon="trash" className="h-10 text-sm text-danger hover:bg-danger-tint" onClick={() => remove(selected.id)}>Delete</Btn>
            </div>
          </>)}
        </aside>
      </div>

      {confirm && (
        <Modal title={confirm.title} onClose={() => setConfirm(null)}>
          <p className="text-[15px] text-muted">{confirm.text}</p>
          <div className="mt-5 flex justify-end gap-2"><Btn variant="secondary" onClick={() => setConfirm(null)}>Cancel</Btn><Btn onClick={confirm.run}>Replace</Btn></div>
        </Modal>
      )}
    </div>
  );
}
