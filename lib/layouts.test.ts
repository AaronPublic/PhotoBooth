import { describe, expect, it } from "vitest";
import { LAYOUTS } from "./layouts";
import { coverCrop } from "./composeStrip";

describe("layouts", () => {
  it.each(LAYOUTS)("$id: slots fit inside canvas and do not overlap", (l) => {
    expect(l.slots).toHaveLength(l.shots);
    for (const s of l.slots) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.x + s.w).toBeLessThanOrEqual(l.width);
      expect(s.y + s.h).toBeLessThanOrEqual(l.captionY);
    }
    for (let i = 0; i < l.slots.length; i++)
      for (let j = i + 1; j < l.slots.length; j++) {
        const a = l.slots[i], b = l.slots[j];
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlap).toBe(false);
      }
  });
});

describe("coverCrop", () => {
  it("crops a wide image to a square target from the center", () => {
    const c = coverCrop(200, 100, 50, 50);
    expect(c).toEqual({ sx: 50, sy: 0, sw: 100, sh: 100 });
  });
});
