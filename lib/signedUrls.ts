import { supabase } from "./supabase";

const TTL = 3600;
const cache = new Map<string, { url: string; at: number }>();

/** Signed URLs for private photos, cached so polling never changes a URL (which would make browsers re-download every image). */
export async function signPaths(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now();
  const fresh = (p: string) => { const c = cache.get(p); return !!c && now - c.at < (TTL - 600) * 1000; };
  const missing = [...new Set(paths.filter((p) => !fresh(p)))];
  if (missing.length) {
    const { data } = await supabase().storage.from("photos").createSignedUrls(missing, TTL);
    data?.forEach((d, i) => { if (d.signedUrl) cache.set(missing[i], { url: d.signedUrl, at: now }); });
  }
  const out: Record<string, string> = {};
  for (const p of paths) { const c = cache.get(p); if (c) out[p] = c.url; }
  return out;
}

/** A tiny JPEG for grids: longest side `max` px. */
export function makeThumb(src: HTMLCanvasElement, max = 640): Promise<Blob> {
  const k = Math.min(1, max / Math.max(src.width, src.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(src.width * k));
  c.height = Math.max(1, Math.round(src.height * k));
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("thumb failed"))), "image/jpeg", 0.8));
}
