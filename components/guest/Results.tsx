"use client";
import { useEffect, useRef } from "react";
import { ActionBar, Button, H1, Lead } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ZOB } from "@/config/landing";
import { CanvasView } from "./CanvasView";

export function Processing({ progress, label }: { progress: number; label: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center px-8 pt-24 text-center">
      {ZOB.waiting
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={ZOB.waiting} alt="" aria-hidden="true" className="anim-breathe h-44 w-auto rounded-[28px] border-[6px] border-surface object-cover shadow-lift" />
        : <div className="shimmer h-40 w-28 rounded-sm shadow-lift" aria-hidden="true" />}
      <H1 className="mt-14">Creating your photo…</H1>
      <Lead>Adding your frame and filter. Konting hintay lang!</Lead>
      <div className="mt-7 h-2 w-70 overflow-hidden rounded bg-line" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label="Creating your photo">
        <div className="h-2 rounded bg-primary transition-[width] duration-300" style={{ width: `${progress}%` }} />
      </div>
      <div className="mt-3 text-sm text-muted">{label}</div>
      <div className="mt-6 text-sm text-gold-ink">Please keep this page open.</div>
    </main>
  );
}

export function UploadFailed(p: { onRetry: () => void; onSave: () => void; onLater: () => void; busy: boolean; composed: HTMLCanvasElement | null }) {
  return (
    <main className="mx-auto min-h-dvh max-w-md px-6 pb-60 pt-5 text-center">
      <div className="font-serif text-[28px] font-semibold leading-8">Your photo</div>
      <CanvasView source={p.composed} label="Your finished photo" className="mx-auto mt-4 max-h-[300px] w-auto max-w-full shadow-lift" />
      <div className="mt-5 rounded-2xl border border-[#E0B9B3] bg-danger-tint p-4 text-left text-[#6E2525]" role="alert">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 text-danger"><Icon name="wifi" size={26} /></span>
          <div>
            <div className="text-[17px] font-semibold leading-6">Hindi pa na-upload. Mahina ang signal.</div>
            <div className="mt-1 text-[15px] leading-[22px]">Don&apos;t worry, your photo is safe on this phone. Save it now, or try again.</div>
          </div>
        </div>
      </div>
      <ActionBar>
        <Button icon="retake" onClick={p.onRetry} disabled={p.busy}>{p.busy ? "Trying…" : "Try again"}</Button>
        <Button variant="secondary" size="md" icon="download" onClick={p.onSave}>Save to phone</Button>
        <Button variant="ghost" onClick={p.onLater} className="self-center">Continue without uploading</Button>
      </ActionBar>
    </main>
  );
}

export function Review(p: { source: HTMLCanvasElement | null; shared: boolean; uploaded: boolean; busy: boolean; onSave: () => void; onShare: () => void; onGallery: () => void; onRetake: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { source } = p;
  useEffect(() => {
    const c = ref.current;
    if (!c || !source) return;
    c.width = source.width; c.height = source.height;
    c.getContext("2d")!.drawImage(source, 0, 0);
  }, [source]);
  return (
    <main className="mx-auto min-h-dvh max-w-md px-6 pb-60 pt-5 text-center">
      <div className="font-serif text-[28px] font-semibold leading-8">Your photo is ready</div>
      <canvas ref={ref} className="mx-auto mt-4 max-h-[52dvh] w-auto max-w-full shadow-lift" aria-label="Your finished photo" />
      <ActionBar>
        <Button icon="download" onClick={p.onSave}>Save to phone</Button>
        <div className="flex gap-3">
          <Button variant="secondary" size="md" icon="share" onClick={p.onShare}>Share</Button>
          <Button variant="secondary" size="md" icon={p.shared ? "check" : "grid"} onClick={p.onGallery} disabled={p.busy || !p.uploaded}>{p.shared ? "Added" : "Add to gallery"}</Button>
        </div>
        <Button variant="ghost" icon="retake" onClick={p.onRetake} className="self-center">Retake</Button>
      </ActionBar>
    </main>
  );
}

const PETALS = [[40, 60, -30, "#EBADA7", 1, 0], [310, 40, 25, "#8FAACB", 1.2, 0.3], [120, 24, 50, "#D2C677", 1, 0.6], [250, 96, -50, "#CC7C72", 0.9, 0.2], [20, 190, 20, "#8FAACB", 0.8, 0.9], [340, 210, -20, "#EBADA7", 1.1, 0.5], [190, 70, 10, "#B9AF5F", 0.8, 0.1], [74, 130, -60, "#D2C677", 0.9, 0.7], [296, 150, 40, "#CC7C72", 0.8, 0.4]] as const;

export function Success(p: { names: string; hashtag: string; shared: boolean; onAnother: () => void; galleryHref: string }) {
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col items-center overflow-hidden px-8 pb-48 pt-24 text-center">
      {PETALS.map(([x, y, r, c, s, d], i) => (
        <svg key={i} className="anim-petal absolute" style={{ left: x, top: y - 60, animationDelay: `${d}s`, transform: `rotate(${r}deg)` }} width={22 * s} height={30 * s} viewBox="0 0 22 30" aria-hidden="true"><path d="M11 1C20 9 21 22 11 29C1 22 2 9 11 1Z" fill={c} /></svg>
      ))}
      {ZOB.thanks ? (
        <div className="relative">
          <div aria-hidden="true" className="absolute -inset-2.5 rounded-full bg-gradient-to-br from-blossom/70 via-grass/50 to-sky/70" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ZOB.thanks} alt="Zob smiling" className="relative size-40 rounded-full border-[5px] border-surface object-cover shadow-lift" />
          <span className="absolute -bottom-1 -right-1 flex size-12 items-center justify-center rounded-full border-[3px] border-surface bg-primary text-ivory"><Icon name="check" size={26} sw={2.6} /></span>
        </div>
      ) : <div className="flex size-[88px] items-center justify-center rounded-full border-2 border-gold"><span className="flex size-[68px] items-center justify-center rounded-full bg-primary text-ivory"><Icon name="check" size={38} sw={2.6} /></span></div>}
      <h1 className="mt-5 font-serif text-[52px] font-semibold leading-[56px]">Salamat!</h1>
      <p className="mt-2 max-w-[300px] text-[17px] leading-[26px] text-body">{p.shared ? `Your photo is now in the christening gallery for ${p.names} to enjoy.` : `Your photo was sent to ${p.names}. Add it to the gallery anytime from My photos.`}</p>
      {p.hashtag && <div className="mt-8 text-sm uppercase tracking-[.16em] text-gold-ink">Tag us · {p.hashtag}</div>}
      <ActionBar>
        <Button icon="camera" onClick={p.onAnother}>Take another</Button>
        <Button variant="secondary" href={p.galleryHref}>View the gallery</Button>
      </ActionBar>
    </main>
  );
}
