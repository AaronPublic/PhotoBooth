"use client";
import { useEffect, useMemo } from "react";
import { useVisible } from "@/hooks/useVisible";
import { Caption } from "@/lib/canvas";
import type { FilterId } from "@/lib/filters";
import type { Frame } from "@/lib/frames";
import type { Layout } from "@/lib/layouts";
import { renderSpec, specFromBuiltin } from "@/lib/template";

const NO_PHOTOS: (HTMLCanvasElement | null)[] = [];

/** Live canvas preview of a frame (real names/date). Drawn at display size and only when near the viewport. */
export function FramePreview({ layout, frame, caption, photos = NO_PHOTOS, filter = "original", className, displayWidth = 240 }: { layout: Layout; frame: Frame; caption: Caption; photos?: (HTMLCanvasElement | null)[]; filter?: FilterId; className?: string; displayWidth?: number }) {
  const [ref, seen] = useVisible<HTMLCanvasElement>();
  const { names, date, hashtag } = caption;
  const ratio = useMemo(() => Math.min(1, (displayWidth * (typeof devicePixelRatio === "number" ? Math.min(devicePixelRatio, 2) : 1)) / layout.width), [displayWidth, layout.width]);
  useEffect(() => {
    if (!seen || !ref.current) return;
    renderSpec(ref.current, specFromBuiltin(layout, frame), { photos, filter, caption: { names, date, hashtag }, pixelRatio: ratio }).catch(() => undefined);
  }, [seen, ref, layout, frame, filter, photos, names, date, hashtag, ratio]);
  return <canvas ref={ref} className={className} role="img" aria-label={`${frame.name} frame preview`} style={{ aspectRatio: `${layout.width} / ${layout.height}` }} />;
}
