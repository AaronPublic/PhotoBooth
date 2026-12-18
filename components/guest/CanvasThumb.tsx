"use client";
import { useEffect, useRef } from "react";
import { coverCrop } from "@/lib/composeStrip";

/** Draws a (large) photo canvas small, cropped to fill the box. */
export function CanvasThumb({ src, w = 136, h = 104, className }: { src: HTMLCanvasElement; w?: number; h?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.width = w; c.height = h;
    const k = coverCrop(src.width, src.height, w, h);
    c.getContext("2d")!.drawImage(src, k.sx, k.sy, k.sw, k.sh, 0, 0, w, h);
  }, [src, w, h]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
