import { ImageItem, Spec, SlotItem, uid } from "./template";

/**
 * The client's Canva frames, ready to pick under "Start from" in the template designer.
 * Artwork lives in /public/frames. Each photo slot sits exactly on top of a Canva sky-and-grass
 * guide box (which only marks where photos go), so guests never see the guide.
 * Where Zob's photo overlaps a box, a cut-out of that part is laid over the guest photo.
 * Names and date are part of the Canva artwork, so these carry no text items.
 */
const slot = (x: number, y: number, w: number, h: number): SlotItem =>
  ({ id: uid(), kind: "slot", x, y, w, h, rotate: 0, radius: 0, borderWidth: 0, borderColor: "#FFFFFF" });
const overlay = (url: string, x: number, y: number, w: number, h: number): ImageItem =>
  ({ id: uid(), kind: "image", url, x, y, w, h, rotate: 0, opacity: 1, fit: "contain", radius: 0 });

// 4R: two columns × two rows, measured from the Canva export (inner edge of the thin border).
const FOUR_R = [[52, 66], [615, 66], [52, 715], [615, 715]].map(([x, y]) => () => slot(x, y, 533, 600));

export const EVENT_PRESETS: { id: string; name: string; make: () => Spec }[] = [
  {
    id: "zob-strip",
    name: "Yzobelle · Strip 2×6 (wildflowers)",
    make: () => ({ width: 600, height: 1800, bg: { type: "image", url: "/frames/zob-strip.jpg" }, items: [59, 391, 721, 1052].map((y) => slot(45, y, 510, 316)) }),
  },
  {
    id: "zob-4r-cream",
    name: "Yzobelle · 4R 4×6 (cream, bow)",
    make: () => ({ width: 1200, height: 1800, bg: { type: "image", url: "/frames/zob-4r-cream.jpg" }, items: [...FOUR_R.map((s) => s()), overlay("/frames/zob-4r-cream-top.png", 129, 1232, 284, 91)] }),
  },
  {
    id: "zob-4r-pink",
    name: "Yzobelle · 4R 4×6 (pink, flower crown)",
    make: () => ({ width: 1200, height: 1800, bg: { type: "image", url: "/frames/zob-4r-pink.jpg" }, items: [...FOUR_R.map((s) => s()), overlay("/frames/zob-4r-pink-top.png", 716, 1226, 440, 97)] }),
  },
];
