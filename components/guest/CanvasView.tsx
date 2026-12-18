"use client";
import { useEffect, useRef } from "react";

/** Shows a finished canvas (copies the pixels), scaled by CSS. */
export function CanvasView({ source, className, label }: { source: HTMLCanvasElement | null; className?: string; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !source) return;
    c.width = source.width;
    c.height = source.height;
    c.getContext("2d")!.drawImage(source, 0, 0);
  }, [source]);
  return <canvas ref={ref} className={className} role="img" aria-label={label} />;
}
