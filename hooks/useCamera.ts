"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type CamError = "denied" | "unavailable" | null;
export type Facing = "user" | "environment";

/** getUserMedia with front/rear switch. Highest resolution the device will give (up to 1920×1440). */
export function useCamera() {
  const videoEl = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<Facing>("user");
  const [error, setError] = useState<CamError>(null);
  const [attempt, setAttempt] = useState(0);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      stop();
      if (!navigator.mediaDevices?.getUserMedia) return setError("unavailable");
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        streamRef.current = s;
        setError(null);
        const v = videoEl.current;
        if (v) { v.srcObject = s; await v.play().catch(() => undefined); }
      } catch (e) {
        if (cancelled) return;
        const n = (e as DOMException).name;
        setError(n === "NotAllowedError" || n === "SecurityError" ? "denied" : "unavailable");
      }
    })();
    return () => { cancelled = true; stop(); };
  }, [facing, attempt, stop]);

  /** Callback ref for the <video>; attaches the live stream if it started first. */
  const setVideo = useCallback((el: HTMLVideoElement | null) => {
    videoEl.current = el;
    if (el && streamRef.current) { el.srcObject = streamRef.current; void el.play().catch(() => undefined); }
  }, []);

  /** Grab the current frame. The front camera is mirrored, like the preview. */
  const snap = useCallback((): HTMLCanvasElement | null => {
    const v = videoEl.current;
    if (!v || !v.videoWidth) return null;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d")!;
    if (facing === "user") { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, 0, 0);
    return c;
  }, [facing]);

  return {
    setVideo, error, facing, snap,
    flip: () => setFacing((f) => (f === "user" ? "environment" : "user")),
    retry: () => setAttempt((a) => a + 1),
  };
}
