export type FilterId = "original" | "warm" | "bw" | "soft";
export const FILTERS: { id: FilterId; name: string; css: string }[] = [
  { id: "original", name: "Original", css: "none" },
  { id: "warm", name: "Warm film", css: "sepia(.25) saturate(1.2) contrast(1.05) brightness(1.03)" },
  { id: "bw", name: "Black & white", css: "grayscale(1) contrast(1.1)" },
  { id: "soft", name: "Soft glow", css: "brightness(1.08) contrast(.92) saturate(1.05)" },
];
export const filterCss = (id: FilterId) => FILTERS.find((f) => f.id === id)?.css ?? "none";

/** Pixel-level filters, so they work on Safari too (ctx.filter is not available there). Returns a new canvas. */
export function applyFilter(src: HTMLCanvasElement, id: FilterId): HTMLCanvasElement {
  if (id === "original") return src;
  const out = document.createElement("canvas");
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(src, 0, 0);
  if (id === "soft") {
    const t = document.createElement("canvas");
    t.width = Math.max(1, src.width >> 4);
    t.height = Math.max(1, src.height >> 4);
    t.getContext("2d")!.drawImage(src, 0, 0, t.width, t.height);
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.35;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(t, 0, 0, out.width, out.height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    return out;
  }
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    if (id === "bw") {
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      r = g = b = (y - 128) * 1.1 + 128;
    } else {
      r = r * 1.06 + 8; g = g * 1.01 + 3; b = b * 0.9;
      r = (r - 128) * 1.05 + 128; g = (g - 128) * 1.05 + 128; b = (b - 128) * 1.05 + 128;
    }
    d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }
  ctx.putImageData(img, 0, 0);
  return out;
}
