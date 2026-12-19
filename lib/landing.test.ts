import { describe, expect, it, vi } from "vitest";

vi.mock("@/config/landing", () => import("../config/landing"));
const { DEFAULT_LANDING, resolveLanding } = await import("./landing");

describe("resolveLanding", () => {
  it("gives a new event a page with no family's content in it", () => {
    expect(resolveLanding({})).toEqual(DEFAULT_LANDING);
    expect(JSON.stringify(resolveLanding(null))).not.toMatch(/zob/i);
  });
  it("keeps the original page until the column exists", () => {
    expect(resolveLanding(undefined).photoUrl).toBe("/zob/hero.jpg");
  });
  it("keeps saved values, including empty ones, and ignores wrong types", () => {
    const l = resolveLanding({ greeting: "Hi", tip: "", steps: ["a", 1], message: "nope" });
    expect([l.greeting, l.tip, l.steps]).toEqual(["Hi", "", ["a"]]);
    expect(l.message).toEqual(DEFAULT_LANDING.message);
  });
});
