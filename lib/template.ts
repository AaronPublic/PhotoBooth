import { applyFilter, FilterId } from "./filters";
import type { Frame } from "./frames";
import type { Layout } from "./layouts";
import { Caption, coverCrop, loadImage } from "./canvas";
import { CROSS_PATH, DOVE_PATH } from "./motifs";

export type Bg = { type: "color"; color: string } | { type: "gradient"; from: string; to: string; angle: number } | { type: "image"; url: string };
type Base = { id: string; x: number; y: number; w: number; h: number; rotate: number };
export type SlotItem = Base & { kind: "slot"; radius: number; borderWidth: number; borderColor: string };
export type TextSource = "names" | "date" | "hashtag" | "datehash" | "custom";
export type TextItem = Base & { kind: "text"; source: TextSource; text: string; font: "script" | "serif" | "sans"; size: number; weight: number; color: string; align: "left" | "center" | "right"; spacing: number };
export type ShapeItem = Base & { kind: "shape"; shape: "rect" | "sprig" | "dove" | "cross"; fill: string; stroke: string; strokeWidth: number; radius: number; opacity: number };
export type ImageItem = Base & { kind: "image"; url: string; opacity: number; fit: "cover" | "contain"; radius: number };
export type Item = SlotItem | TextItem | ShapeItem | ImageItem;
export type Spec = { width: number; height: number; bg: Bg; items: Item[] };

export const SIZES = [
  { id: "strip", name: "Photo strip 2×6 in", width: 600, height: 1800 },
  { id: "postcard", name: "Postcard 4×6 in", width: 1200, height: 1800 },
  { id: "square", name: "Square 1:1", width: 1080, height: 1080 },
] as const;

export const uid = () => Math.random().toString(36).slice(2, 9);
export const slotsOf = (s: Spec) => s.items.filter((i): i is SlotItem => i.kind === "slot");

const SPRIG = ["M4 30 C30 28 60 20 116 12", "M28 27 C24 18 30 12 38 10 C40 18 36 24 28 27Z", "M50 24 C48 34 54 40 62 40 C64 32 58 26 50 24Z", "M72 19 C70 10 76 4 84 3 C86 11 80 17 72 19Z", "M92 16 C92 26 98 31 106 30 C106 22 100 17 92 16Z"];

function cssFont(variable: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return v ? `${v}, ${fallback}` : fallback;
}
const FONT_VARS = { script: ["--font-great-vibes", "cursive"], serif: ["--font-cormorant", "Georgia, serif"], sans: ["--font-inter", "system-ui, sans-serif"] } as const;
export const fontFamily = (f: TextItem["font"]) => cssFont(FONT_VARS[f][0], FONT_VARS[f][1]);

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function textContent(t: TextItem, c: Caption) {
  switch (t.source) {
    case "names": return c.names;
    case "date": return c.date;
    case "hashtag": return c.hashtag;
    case "datehash": return [c.date, c.hashtag].filter(Boolean).join("  ·  ").toUpperCase();
    default: return t.text;
  }
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, s: SlotItem, n: number, mode: "silhouette" | "gray") {
  ctx.save();
  rrect(ctx, s.x, s.y, s.w, s.h, s.radius);
  ctx.clip();
  if (mode === "gray") { ctx.fillStyle = "rgba(0,0,0,0.12)"; ctx.fillRect(s.x, s.y, s.w, s.h); ctx.restore(); return; }
  const g = ctx.createLinearGradient(s.x, s.y, s.x + s.w, s.y + s.h);
  g.addColorStop(0, ["#BCD2E6", "#E8CCD0", "#E6D5AE", "#C3DACF"][n % 4]);
  g.addColorStop(1, ["#6C8CAD", "#A9787F", "#9C8454", "#6F9384"][n % 4]);
  ctx.fillStyle = g;
  ctx.fillRect(s.x, s.y, s.w, s.h);
  const k = Math.min(s.w / 200, s.h / 160) * 1.1;
  ctx.translate(s.x + s.w / 2 - 100 * k, s.y + s.h - 160 * k);
  ctx.scale(k, k);
  ctx.fillStyle = "rgba(251,249,246,0.5)";
  ctx.beginPath(); ctx.arc(72, 62, 20, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(130, 58, 22, 0, 7); ctx.fill();
  ctx.fill(new Path2D("M30 160C30 118 50 98 72 98C94 98 114 118 114 160Z"));
  ctx.fill(new Path2D("M84 160C84 112 106 92 130 92C154 92 176 112 176 160Z"));
  ctx.restore();
}

export type RenderOpts = {
  photos?: (HTMLCanvasElement | null)[]; filter?: FilterId; caption: Caption; placeholder?: "silhouette" | "gray";
  /** Output scale. 1 = full design size (export); lower for previews/thumbnails so they cost a fraction of the pixels. */
  pixelRatio?: number;
};

const fontsLoaded = new Set<string>();
async function ensureFonts(items: Item[]) {
  const wanted = new Set(items.flatMap((i) => (i.kind === "text" ? [i.font] : [])));
  await Promise.all([...wanted].map(async (f) => {
    if (fontsLoaded.has(f)) return;
    await document.fonts?.load(`40px ${fontFamily(f)}`).catch(() => undefined);
    fontsLoaded.add(f);
  }));
}

/** Draws a whole template. Items are painted bottom-to-top in array order. */
export async function renderSpec(canvas: HTMLCanvasElement, spec: Spec, o: RenderOpts) {
  const { width: W, height: H } = spec;
  const r = Math.min(1, Math.max(0.05, o.pixelRatio ?? 1));
  canvas.width = Math.max(1, Math.round(W * r));
  canvas.height = Math.max(1, Math.round(H * r));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / W, canvas.height / H);
  const filter = o.filter ?? "original";
  const mode = o.placeholder ?? "gray";

  const bg = spec.bg;
  if (bg.type === "color") { ctx.fillStyle = bg.color; ctx.fillRect(0, 0, W, H); }
  else if (bg.type === "gradient") {
    const a = (bg.angle * Math.PI) / 180, cx = W / 2, cy = H / 2, r = Math.abs((W / 2) * Math.sin(a)) + Math.abs((H / 2) * Math.cos(a));
    const g = ctx.createLinearGradient(cx - Math.sin(a) * r, cy + Math.cos(a) * r, cx + Math.sin(a) * r, cy - Math.cos(a) * r);
    g.addColorStop(0, bg.from); g.addColorStop(1, bg.to);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, W, H);
    try { const img = await loadImage(bg.url); const c = coverCrop(img.naturalWidth, img.naturalHeight, W, H); ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, 0, 0, W, H); } catch { /* keep white */ }
  }

  await ensureFonts(spec.items);

  let slotN = 0;
  for (const it of spec.items) {
    ctx.save();
    if (it.rotate) { ctx.translate(it.x + it.w / 2, it.y + it.h / 2); ctx.rotate((it.rotate * Math.PI) / 180); ctx.translate(-(it.x + it.w / 2), -(it.y + it.h / 2)); }
    if (it.kind === "slot") {
      const n = slotN++;
      const p = o.photos?.[n];
      if (p) {
        // Crop + shrink to the slot's own pixel size first, then filter. Filtering the full camera frame is ~10x more pixels.
        const tw = Math.max(1, Math.round(it.w * canvas.width / W)), th = Math.max(1, Math.round(it.h * canvas.height / H));
        const tmp = document.createElement("canvas");
        tmp.width = tw; tmp.height = th;
        const c = coverCrop(p.width, p.height, tw, th);
        tmp.getContext("2d")!.drawImage(p, c.sx, c.sy, c.sw, c.sh, 0, 0, tw, th);
        const f = applyFilter(tmp, filter);
        ctx.save(); rrect(ctx, it.x, it.y, it.w, it.h, it.radius); ctx.clip();
        ctx.drawImage(f, it.x, it.y, it.w, it.h);
        ctx.restore();
      } else drawPlaceholder(ctx, it, n, mode);
      if (it.borderWidth > 0) { ctx.strokeStyle = it.borderColor; ctx.lineWidth = it.borderWidth; rrect(ctx, it.x, it.y, it.w, it.h, it.radius); ctx.stroke(); }
    } else if (it.kind === "text") {
      const txt = textContent(it, o.caption);
      if (txt) {
        ctx.fillStyle = it.color;
        ctx.font = `${it.weight} ${it.size}px ${fontFamily(it.font)}`;
        ctx.textBaseline = "middle";
        ctx.textAlign = it.align;
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${it.spacing}px`;
        const x = it.align === "left" ? it.x : it.align === "right" ? it.x + it.w : it.x + it.w / 2;
        ctx.fillText(txt, x, it.y + it.h / 2, it.w);
      }
    } else if (it.kind === "shape") {
      ctx.globalAlpha = it.opacity;
      if (it.shape === "rect") {
        rrect(ctx, it.x, it.y, it.w, it.h, it.radius);
        if (it.fill) { ctx.fillStyle = it.fill; ctx.fill(); }
        if (it.stroke && it.strokeWidth > 0) { ctx.strokeStyle = it.stroke; ctx.lineWidth = it.strokeWidth; ctx.stroke(); }
      } else if (it.shape === "dove" || it.shape === "cross") {
        // Solid motifs, coloured by the stroke swatch. Both are drawn on a 120 × 96 box.
        ctx.translate(it.x, it.y); ctx.scale(it.w / 120, it.w / 120);
        ctx.fillStyle = it.stroke;
        ctx.fill(new Path2D(it.shape === "dove" ? DOVE_PATH : CROSS_PATH));
      } else {
        ctx.translate(it.x, it.y); ctx.scale(it.w / 120, it.w / 120);
        ctx.strokeStyle = it.stroke; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1, it.strokeWidth) * (120 / it.w);
        SPRIG.forEach((d) => ctx.stroke(new Path2D(d)));
      }
    } else if (it.kind === "image") {
      try {
        const img = await loadImage(it.url);
        ctx.globalAlpha = it.opacity;
        rrect(ctx, it.x, it.y, it.w, it.h, it.radius); ctx.clip();
        if (it.fit === "cover") { const c = coverCrop(img.naturalWidth, img.naturalHeight, it.w, it.h); ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, it.x, it.y, it.w, it.h); }
        else { const k = Math.min(it.w / img.naturalWidth, it.h / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k; ctx.drawImage(img, it.x + (it.w - w) / 2, it.y + (it.h - h) / 2, w, h); }
      } catch { /* missing image: skip */ }
    }
    ctx.restore();
  }
}

/** The built-in layout + frame expressed as an editable template. */
export function specFromBuiltin(layout: Layout, frame: Frame): Spec {
  const { width: W, height: H } = layout;
  const items: Item[] = [];
  const m = Math.round(W * 0.012) + 6;
  const shape = (p: Partial<ShapeItem> & Pick<ShapeItem, "x" | "y" | "w" | "h">): ShapeItem => ({ id: uid(), kind: "shape", shape: "rect", rotate: 0, fill: "", stroke: "#C9A96E", strokeWidth: Math.max(2, W * 0.003), radius: 0, opacity: 1, ...p });
  if (frame.decor !== "none" && frame.decor !== "botanical") items.push(shape({ x: m, y: m, w: W - m * 2, h: H - m * 2 }));
  if (frame.decor === "gold") items.push(shape({ x: m * 1.8, y: m * 1.8, w: W - m * 3.6, h: H - m * 3.6, opacity: 0.6, strokeWidth: Math.max(1, W * 0.0015) }));
  if (frame.decor === "dove" || frame.decor === "cross") items.push(shape({ shape: frame.decor, x: W - W * 0.14 - m * 2.5, y: layout.captionY - 4, w: W * 0.14, h: W * 0.112, stroke: frame.sub, opacity: 0.85 }));
  if (frame.decor === "botanical") items.push(shape({ shape: "sprig", x: W - W * 0.3 - m, y: layout.captionY - 8, w: W * 0.3, h: W * 0.12, stroke: "#9CAF88", strokeWidth: 1.5 }));
  layout.slots.forEach((s) => items.push({ id: uid(), kind: "slot", x: s.x, y: s.y, w: s.w, h: s.h, rotate: 0, radius: 0, borderWidth: Math.max(3, W * 0.005), borderColor: frame.edge }));
  const area = H - layout.captionY;
  const t = (p: Partial<TextItem> & Pick<TextItem, "source" | "y" | "h" | "size" | "font" | "color">): TextItem => ({ id: uid(), kind: "text", x: 40, w: W - 80, rotate: 0, text: "", weight: 500, align: "center", spacing: 0, ...p });
  items.push(t({ source: "names", font: "script", weight: 400, color: frame.ink, size: Math.min(area * 0.34, W * 0.13), y: layout.captionY + area * 0.4 - area * 0.2, h: area * 0.4 }));
  items.push(t({ source: "datehash", font: "sans", color: frame.sub, size: Math.max(14, Math.min(area * 0.1, W * 0.032)), y: layout.captionY + area * 0.68 - area * 0.07, h: area * 0.14 }));
  const bg: Bg = frame.imageUrl ? { type: "image", url: frame.imageUrl } : { type: "color", color: frame.bg };
  return { width: W, height: H, bg, items };
}

/** A blank strip with N photo slots, evenly spaced. */
export function blankSpec(width: number, height: number, shots: number): Spec {
  const pad = Math.round(width * 0.07), capH = Math.round(height * 0.16), gap = Math.round(width * 0.04);
  const h = (height - pad * 2 - capH - gap * (shots - 1)) / shots;
  const items: Item[] = Array.from({ length: shots }, (_, i) => ({ id: uid(), kind: "slot", x: pad, y: pad + i * (h + gap), w: width - pad * 2, h, rotate: 0, radius: 0, borderWidth: 0, borderColor: "#FFFFFF" }));
  items.push({ id: uid(), kind: "text", source: "names", text: "", font: "script", size: Math.round(width * 0.13), weight: 400, color: "#2B2B2B", align: "center", spacing: 0, x: pad, y: height - capH - pad / 2, w: width - pad * 2, h: capH * 0.55, rotate: 0 });
  items.push({ id: uid(), kind: "text", source: "datehash", text: "", font: "sans", size: Math.round(width * 0.03), weight: 500, color: "#7A5C22", align: "center", spacing: 2, x: pad, y: height - capH * 0.45 - pad / 2, w: width - pad * 2, h: capH * 0.3, rotate: 0 });
  return { width, height, bg: { type: "color", color: "#FFFDF9" }, items };
}

/** Rescale every item when the canvas size changes. */
export function resizeSpec(s: Spec, width: number, height: number): Spec {
  const kx = width / s.width, ky = height / s.height, k = Math.min(kx, ky);
  return { ...s, width, height, items: s.items.map((i) => ({ ...i, x: i.x * kx, y: i.y * ky, w: i.w * kx, h: i.h * ky, ...(i.kind === "text" ? { size: i.size * k } : {}) })) as Item[] };
}

/** Defensive parse of a spec loaded from the database. */
export function cleanSpec(raw: unknown): Spec | null {
  const s = raw as Spec | null;
  if (!s || typeof s.width !== "number" || typeof s.height !== "number" || !Array.isArray(s.items) || !s.bg) return null;
  return s;
}

/** Layout-like view of a template so the booth can treat it like a built-in layout. */
export function templateLayout(id: string, name: string, spec: Spec): Layout {
  const slots = slotsOf(spec);
  return { id: `tpl:${id}`, name, sub: `${slots.length} ${slots.length === 1 ? "photo" : "photos"} · custom`, shots: slots.length, width: spec.width, height: spec.height, slots: slots.map(({ x, y, w, h }) => ({ x, y, w, h })), captionY: spec.height };
}
