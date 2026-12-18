"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type CapturePhase = { kind: "idle" } | { kind: "count"; n: number; index: number } | { kind: "pause"; next: number };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Runs: 3-2-1 → flash → snap → short "get ready" pause → next shot. */
export function useCapture(opts: { shots: number; seconds: number; snap: () => HTMLCanvasElement | null; onDone: (photos: HTMLCanvasElement[]) => void }) {
  const { shots, seconds, snap, onDone } = opts;
  const [photos, setPhotos] = useState<(HTMLCanvasElement | null)[]>(() => Array(shots).fill(null));
  const [phase, setPhase] = useState<CapturePhase>({ kind: "idle" });
  const [flash, setFlash] = useState(0);
  const alive = useRef(true);
  const skip = useRef(false);
  const running = useRef(false);
  const snapRef = useRef(snap);
  const doneRef = useRef(onDone);
  useEffect(() => { snapRef.current = snap; doneRef.current = onDone; });
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const start = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    const got: (HTMLCanvasElement | null)[] = Array(shots).fill(null);
    for (let i = 0; i < shots && alive.current; i++) {
      for (let n = seconds; n >= 1 && alive.current; n--) { setPhase({ kind: "count", n, index: i }); await wait(1000); }
      if (!alive.current) break;
      setFlash((f) => f + 1);
      const c = snapRef.current();
      if (c) got[i] = c; else { i--; continue; }
      setPhotos([...got]);
      if (i < shots - 1) {
        skip.current = false;
        setPhase({ kind: "pause", next: i + 2 });
        for (let t = 0; t < 18 && alive.current && !skip.current; t++) await wait(100);
      }
    }
    running.current = false;
    if (alive.current) { setPhase({ kind: "idle" }); doneRef.current(got.filter((x): x is HTMLCanvasElement => !!x)); }
  }, [shots, seconds]);

  return { photos, phase, flash, start, skipPause: () => { skip.current = true; }, shooting: phase.kind !== "idle" };
}
