export type Slot = { x: number; y: number; w: number; h: number };
export type Layout = {
  id: string;
  name: string;
  sub: string;
  shots: number;
  width: number;
  height: number;
  slots: Slot[];
  /** top of the caption area (names, date, hashtag) */
  captionY: number;
};

/** 2×6 strip at 300 DPI: 600×1800 */
function strip4(): Layout {
  const pad = 40, w = 520, h = 340, gap = 24;
  const slots = Array.from({ length: 4 }, (_, i) => ({ x: pad, y: pad + i * (h + gap), w, h }));
  return { id: "strip4", name: "Photo strip", sub: "4 shots · classic", shots: 4, width: 600, height: 1800, slots, captionY: pad + 4 * h + 3 * gap + 20 };
}
/** 4×6 postcard at 300 DPI: 1200×1800 */
const portrait = (): Layout => ({ id: "portrait", name: "Portrait", sub: "1 photo · 4×6", shots: 1, width: 1200, height: 1800, slots: [{ x: 60, y: 60, w: 1080, h: 1340 }], captionY: 1440 });
/** Instagram square: 1080×1080 */
const square = (): Layout => ({ id: "square", name: "Square", sub: "1 photo · 1:1", shots: 1, width: 1080, height: 1080, slots: [{ x: 50, y: 50, w: 980, h: 780 }], captionY: 850 });

export const LAYOUTS: Layout[] = [strip4(), portrait(), square()];
export const getLayout = (id: string) => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
