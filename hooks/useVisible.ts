"use client";
import { useEffect, useRef, useState } from "react";

/** True once the element has come near the viewport. Used to defer expensive canvas work until it can be seen. */
export function useVisible<T extends Element>(margin = "240px") {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") { const raf = requestAnimationFrame(() => setSeen(true)); return () => cancelAnimationFrame(raf); }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [seen, margin]);
  return [ref, seen] as const;
}
