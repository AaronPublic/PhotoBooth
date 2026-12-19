/**
 * Finds where the photos go on a finished strip design. Runs on raw pixels, no network.
 * A PNG with see-through holes is read from its transparency; anything else is searched for rectangles.
 */
export type Rect = { x: number; y: number; w: number; h: number };
export type Pixels = { data: Uint8ClampedArray; width: number; height: number };
type Seg = { y: number; a: number; b: number };

/** Top to bottom, then left to right: the order the photos are taken in. */
const readingOrder = (r: Rect[]) => r.sort((p, q) => (Math.abs(p.y - q.y) > Math.min(p.h, q.h) / 2 ? p.y - q.y : p.x - q.x));

const overlap = (p: Rect, q: Rect) =>
  (Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x)) * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y))) / Math.min(p.w * p.h, q.w * q.h);

/** Bounding boxes of the large see-through areas. */
export function findHoles({ data, width: W, height: H }: Pixels): Rect[] {
  const seen = new Uint8Array(W * H), stack = new Int32Array(W * H), out: Rect[] = [];
  const clear = (i: number) => data[i * 4 + 3] < 128;
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || !clear(start)) continue;
    let n = 0, area = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
    const visit = (i: number) => { if (!seen[i] && clear(i)) { seen[i] = 1; stack[n++] = i; } };
    visit(start);
    while (n) {
      const i = stack[--n], x = i % W, y = (i / W) | 0;
      area++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0) visit(i - 1);
      if (x < W - 1) visit(i + 1);
      if (y > 0) visit(i - W);
      if (y < H - 1) visit(i + W);
    }
    if (area > W * H * 0.015) out.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  return readingOrder(out);
}

/** Rectangles drawn on an opaque design (placeholder boxes, windows, frames). */
export function findBoxes({ data, width: W, height: H }: Pixels): Rect[] {
  const differs = (i: number, j: number) => Math.max(Math.abs(data[i] - data[j]), Math.abs(data[i + 1] - data[j + 1]), Math.abs(data[i + 2] - data[j + 2])) >= 12;
  const hEdge = new Uint8Array(W * H), vEdge = new Uint8Array(W * H);
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) {
    const i = (y * W + x) * 4;
    if (differs(i, i - W * 4)) hEdge[y * W + x] = 1;
    if (differs(i, i - 4)) vEdge[y * W + x] = 1;
  }
  const minW = W * 0.2, minH = H * 0.08;

  // long horizontal lines
  const segs: Seg[] = [];
  for (let y = 1; y < H; y++) {
    let a = -1, last = -1;
    for (let x = 0; x <= W; x++) {
      if (x < W && hEdge[y * W + x]) { if (a < 0) a = x; last = x; }
      else if (a >= 0 && (x === W || x - last > 3)) { if (last - a >= minW) segs.push({ y, a, b: last + 1 }); a = -1; }
    }
  }

  const across = (y: number, a: number, b: number) => {
    let hit = 0;
    for (let x = a; x < b; x++) for (let d = -2; d <= 2; d++) if (hEdge[(y + d) * W + x]) { hit++; break; }
    return hit / (b - a);
  };
  const down = (x: number, a: number, b: number) => {
    let hit = 0;
    for (let y = a; y < b; y++) for (let d = -3; d <= 3; d++) if (x + d >= 0 && x + d < W && vEdge[y * W + x + d]) { hit++; break; }
    return hit / (b - a);
  };

  // a box is two matching lines joined by two sides
  let found: Rect[] = [];
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const t = segs[i], b = segs[j];
    if (b.y - t.y < minH || Math.abs(t.a - b.a) > 5 || Math.abs(t.b - b.b) > 5) continue;
    const r = { x: Math.max(t.a, b.a), y: t.y, w: Math.min(t.b, b.b) - Math.max(t.a, b.a), h: b.y - t.y };
    if (r.w * r.h > W * H * 0.9) continue;
    if (down(r.x, r.y, r.y + r.h) >= 0.7 && down(r.x + r.w, r.y, r.y + r.h) >= 0.7) found.push(r);
  }

  // one box per drawn frame: of near-identical ones keep the innermost
  found.sort((p, q) => p.w * p.h - q.w * q.h);
  const near = (p: Rect, q: Rect) => Math.abs(p.x - q.x) < 20 && Math.abs(p.y - q.y) < 20 && Math.abs(p.x + p.w - q.x - q.w) < 20 && Math.abs(p.y + p.h - q.y - q.h) < 20;
  found = found.filter((r, i) => !found.slice(0, i).some((k) => near(k, r))).slice(0, 300);

  // real photo boxes repeat at the same size, so prefer the size that appears most often without overlapping
  const same = (p: Rect, q: Rect) => Math.abs(p.w - q.w) < p.w * 0.03 && Math.abs(p.h - q.h) < p.h * 0.03;
  const repeats = new Map(found.map((r) => {
    const set: Rect[] = [];
    for (const q of found) if (same(r, q) && !set.some((s) => overlap(s, q) > 0.05)) set.push(q);
    return [r, set.length];
  }));
  found.sort((p, q) => repeats.get(q)! - repeats.get(p)! || q.w * q.h - p.w * p.h);
  const out: Rect[] = [];
  for (const r of found) if (!out.some((k) => overlap(k, r) > 0.05)) out.push(r);

  // fill gaps in a grid where something covers part of a box (a cut-out photo, a ribbon)
  for (const col of [...out]) for (const row of [...out]) {
    const r = { x: col.x, y: row.y, w: col.w, h: row.h };
    if (same(col, row) && r.x + r.w < W && r.y + r.h < H - 2 && !out.some((k) => overlap(k, r) > 0.05) && across(r.y, r.x, r.x + r.w) >= 0.7) out.push(r);
  }
  return readingOrder(out).slice(0, 8);
}

/** Keeps only solid patches: drops the hairlines left where two copies of a box differ by a pixel of anti-aliasing. */
function solid(mask: Uint8Array, w: number, h: number, r = 4) {
  const sweep = (src: Uint8Array, keepIfAll: boolean, r: number) => {
    let cur = src;
    for (const [step, len, lines, stride] of [[1, w, h, w], [w, h, w, 1]]) {
      const next = new Uint8Array(w * h);
      for (let l = 0; l < lines; l++) for (let k = 0; k < len; k++) {
        let n = 0, total = 0;
        for (let d = Math.max(0, k - r); d <= Math.min(len - 1, k + r); d++) { n += cur[l * stride + d * step]; total++; }
        next[l * stride + k * step] = (keepIfAll ? n === total : n > 0) ? 1 : 0;
      }
      cur = next;
    }
    return cur;
  };
  const core = sweep(sweep(mask, true, r), false, r); // shrink, then grow back
  // a last 2px trim takes off the fringe of placeholder colour around soft edges such as hair
  return sweep(mask.map((v, i) => v & core[i]), true, 2);
}

/**
 * When identical placeholder boxes have something laid over one of them (the child's photo, say),
 * returns those pixels so they can be drawn on top of the guest's photo.
 */
export function findOverlaps({ data, width: W }: Pixels, boxes: Rect[]): { rect: Rect; rgba: Uint8ClampedArray }[] {
  if (boxes.length < 3) return [];
  const w = Math.min(...boxes.map((b) => b.w)), h = Math.min(...boxes.map((b) => b.h));
  if (boxes.some((b) => b.w - w > 4 || b.h - h > 4)) return [];
  const masks = boxes.map(() => new Uint8Array(w * h));
  const vals = new Array<number>(boxes.length), mid = boxes.length >> 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = boxes.map((b) => ((b.y + y) * W + b.x + x) * 4);
    for (let c = 0; c < 3; c++) {
      for (let i = 0; i < at.length; i++) vals[i] = data[at[i] + c];
      const s = [...vals].sort((p, q) => p - q), median = boxes.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
      // with an even count the covered box pulls the median, so compare against the closer middle value too
      for (let i = 0; i < at.length; i++) if (Math.min(Math.abs(vals[i] - median), Math.abs(vals[i] - s[mid - 1]), Math.abs(vals[i] - s[mid])) > 28) masks[i][y * w + x] = 1;
    }
  }
  const share = masks.map((m) => m.reduce((n, v) => n + v, 0) / m.length);
  // if most boxes differ from each other they hold different artwork, not a shared placeholder
  if (share.filter((s) => s < 0.01).length < Math.ceil(boxes.length / 2)) return [];
  return boxes.flatMap((b, i) => {
    if (share[i] < 0.01 || share[i] > 0.7) return [];
    const mask = solid(masks[i], w, h);
    if (mask.reduce((n, v) => n + v, 0) < mask.length * 0.01) return [];
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      const from = ((b.y + y) * W + b.x + x) * 4, to = (y * w + x) * 4;
      rgba.set(data.subarray(from, from + 3), to);
      rgba[to + 3] = 255;
    }
    return [{ rect: { x: b.x, y: b.y, w, h }, rgba }];
  });
}
