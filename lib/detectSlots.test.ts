import { describe, expect, it } from "vitest";
import { findBoxes, findHoles, findOverlaps, Pixels, Rect } from "./detectSlots";

function sheet(W: number, H: number, boxes: Rect[], paint: number[]): Pixels {
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  for (const b of boxes) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) data.set(paint, (y * W + x) * 4);
  return { data, width: W, height: H };
}
const strip = [0, 1, 2].map((i) => ({ x: 20, y: 20 + i * 150, w: 160, h: 130 }));

describe("photo box detection", () => {
  it("finds drawn boxes in shooting order", () => {
    expect(findBoxes(sheet(200, 600, strip, [120, 180, 220, 255]))).toEqual(strip);
  });
  it("finds see-through holes", () => {
    expect(findHoles(sheet(200, 600, strip, [0, 0, 0, 0]))).toEqual(strip);
  });
  it("finds nothing on a blank page", () => {
    expect(findBoxes(sheet(200, 600, [], []))).toEqual([]);
  });
});

describe("things laid over a box", () => {
  it("returns a sticker covering one of several identical boxes", () => {
    const px = sheet(200, 600, strip, [120, 180, 220, 255]);
    const sticker = { x: 40, y: 360, w: 60, h: 60 };
    for (let y = sticker.y; y < sticker.y + sticker.h; y++) for (let x = sticker.x; x < sticker.x + sticker.w; x++) px.data.set([200, 40, 90, 255], (y * 200 + x) * 4);
    const found = findOverlaps(px, strip);
    expect(found).toHaveLength(1);
    expect(found[0].rect).toEqual(strip[2]);
    const alpha = (x: number, y: number) => found[0].rgba[((y - strip[2].y) * strip[2].w + x - strip[2].x) * 4 + 3];
    expect([alpha(70, 390), alpha(150, 390)]).toEqual([255, 0]);
  });
});
