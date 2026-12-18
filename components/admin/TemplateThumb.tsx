"use client";
import { useEffect } from "react";
import { useVisible } from "@/hooks/useVisible";
import type { Caption } from "@/lib/canvas";
import { renderSpec, Spec } from "@/lib/template";

/** Small live preview of a template. Renders at thumbnail resolution, and only once it scrolls into view. */
export function TemplateThumb({ spec, caption, className, label, maxHeight = 230 }: { spec: Spec; caption: Caption; className?: string; label: string; maxHeight?: number }) {
  const [ref, seen] = useVisible<HTMLCanvasElement>();
  const { names, date, hashtag } = caption;
  useEffect(() => {
    if (!seen || !ref.current) return;
    const dpr = typeof devicePixelRatio === "number" ? Math.min(devicePixelRatio, 2) : 1;
    renderSpec(ref.current, spec, { caption: { names, date, hashtag }, placeholder: "silhouette", pixelRatio: (maxHeight * dpr) / spec.height }).catch(() => undefined);
  }, [seen, ref, spec, names, date, hashtag, maxHeight]);
  return <canvas ref={ref} className={className} role="img" aria-label={label} style={{ aspectRatio: `${spec.width} / ${spec.height}` }} />;
}
