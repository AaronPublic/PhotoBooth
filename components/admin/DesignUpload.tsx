"use client";
import Link from "next/link";
import { useState } from "react";
import { Btn, Modal } from "@/components/admin/kit";
import { TemplateThumb } from "@/components/admin/TemplateThumb";
import { Icon } from "@/components/icons";
import type { Caption } from "@/lib/canvas";
import { findBoxes, findHoles, findOverlaps, Rect } from "@/lib/detectSlots";
import { supabase } from "@/lib/supabase";
import { blankSpec, ImageItem, Item, SlotItem, Spec, uid } from "@/lib/template";

export type Uploaded = { id: string; name: string; spec: Spec; published: boolean };

const image = (url: string, r: Rect): ImageItem => ({ id: uid(), kind: "image", url, ...r, rotate: 0, opacity: 1, fit: "contain", radius: 0 });
const slot = (r: Rect): SlotItem => ({ id: uid(), kind: "slot", ...r, rotate: 0, radius: 0, borderWidth: 0, borderColor: "#FFFFFF" });
const canvasOf = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const blobOf = (c: HTMLCanvasElement, type: string) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not read that image."))), type, 0.92));

async function store(eventId: string, c: HTMLCanvasElement, type: "image/png" | "image/jpeg") {
  const bucket = supabase().storage.from("designs");
  const path = `${eventId}/tpl-${Date.now()}-${uid()}.${type === "image/png" ? "png" : "jpg"}`;
  const { error } = await bucket.upload(path, await blobOf(c, type), { contentType: type });
  if (error) throw error;
  return bucket.getPublicUrl(path).data.publicUrl;
}

/** Turns a finished design into a draft template with the photo slots already placed. */
async function build(eventId: string, file: File): Promise<{ spec: Spec; found: number }> {
  const img = await createImageBitmap(file);
  const k = 1800 / Math.max(img.width, img.height);
  const c = canvasOf(Math.round(img.width * k), Math.round(img.height * k));
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const pixels = ctx.getImageData(0, 0, c.width, c.height);
  const full = { x: 0, y: 0, w: c.width, h: c.height };

  // See-through holes: the design goes on top of the photos, so hearts, circles and overlapping art just work.
  const holes = findHoles(pixels);
  if (holes.length) {
    const url = await store(eventId, c, "image/png");
    const slots = holes.map((h) => slot({ x: h.x - 2, y: h.y - 2, w: h.w + 4, h: h.h + 4 }));
    return { spec: { width: c.width, height: c.height, bg: { type: "color", color: "#FFFFFF" }, items: [...slots, image(url, full)] }, found: slots.length };
  }

  const boxes = findBoxes(pixels);
  const overlays: Item[] = [];
  for (const o of findOverlaps(pixels, boxes)) {
    const part = canvasOf(o.rect.w, o.rect.h);
    part.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(o.rgba), o.rect.w, o.rect.h), 0, 0);
    overlays.push(image(await store(eventId, part, "image/png"), o.rect));
  }
  const url = await store(eventId, c, "image/jpeg");
  const slots: Item[] = boxes.length ? boxes.map(slot) : blankSpec(c.width, c.height, 4).items.filter((i) => i.kind === "slot");
  return { spec: { width: c.width, height: c.height, bg: { type: "image", url }, items: [...slots, ...overlays] }, found: boxes.length };
}

export function DesignUpload(p: { eventId: string; caption: Caption; onAdded: (t: Uploaded) => void; onPublish: (t: Uploaded) => void; flash: (t: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ t: Uploaded; found: number } | null>(null);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const { spec, found } = await build(p.eventId, file);
      const name = file.name.replace(/\.\w+$/, "").slice(0, 40) || "Uploaded design";
      const { data, error } = await supabase().from("templates").insert({ event_id: p.eventId, name, spec, published: false }).select("id").single();
      if (error) throw error;
      const t = { id: data.id, name, spec, published: false };
      p.onAdded(t);
      setDone({ t, found });
    } catch (err) {
      p.flash((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <>
      <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-field bg-surface px-4 text-[15px] font-semibold hover:bg-paper focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-gold-ink">
        <Icon name="image" size={18} />{busy ? "Analyzing…" : "Upload a finished design"}
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={pick} />
      </label>
      {done && (
        <Modal title={done.found ? `Found ${done.found} photo ${done.found === 1 ? "box" : "boxes"}` : "No photo boxes found"} onClose={() => setDone(null)}>
          <p className="text-[15px] text-muted">{done.found ? "Check that each sample photo sits in the right place." : "We added 4 boxes to start with. Open the designer and drag them into place."}</p>
          <div className="mt-4 flex justify-center rounded-2xl bg-paper p-4"><TemplateThumb spec={done.t.spec} caption={p.caption} label="Uploaded design with sample photos" className="max-h-[45dvh] w-auto max-w-full rounded-sm shadow-soft" /></div>
          <div className="mt-5 flex justify-end gap-2">
            <Link href={`/admin/${p.eventId}/designer?t=${done.t.id}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-field px-4 text-[15px] font-semibold hover:bg-paper"><Icon name="sliders" size={18} />Adjust</Link>
            {done.found > 0 && <Btn onClick={() => { p.onPublish(done.t); setDone(null); }}>Publish for guests</Btn>}
          </div>
        </Modal>
      )}
    </>
  );
}
