"use client";
import { useRef, useState } from "react";
import { Chip, IconButton, Button, H1, Lead, ActionBar } from "@/components/ui";
import { Icon } from "@/components/icons";
import { useCamera } from "@/hooks/useCamera";
import { useCapture } from "@/hooks/useCapture";
import { FILTERS, FilterId, filterCss } from "@/lib/filters";
import type { Layout } from "@/lib/layouts";
import { CanvasThumb } from "./CanvasThumb";

type Props = {
  layout: Layout;
  frameName: string;
  names: string;
  hashtag: string;
  dateText: string;
  seconds: number;
  filter: FilterId;
  onFilter: (f: FilterId) => void;
  onDone: (photos: HTMLCanvasElement[]) => void;
  onClose: () => void;
};

async function fileToCanvas(f: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
  const max = 2000, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

export function CameraStage(p: Props) {
  const { setVideo, error, facing, snap, flip, retry } = useCamera();
  const cap = useCapture({ shots: p.layout.shots, seconds: p.seconds, snap, onDone: p.onDone });
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"ios" | "android">(/Android/i.test(typeof navigator === "undefined" ? "" : navigator.userAgent) ? "android" : "ios");

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    const cs = await Promise.all(files.slice(0, p.layout.shots).map(fileToCanvas));
    const filled = Array.from({ length: p.layout.shots }, (_, i) => cs[i % cs.length]);
    p.onDone(filled);
  }
  const fileInput = <input ref={fileRef} type="file" accept="image/*" multiple={p.layout.shots > 1} className="hidden" onChange={onFiles} />;

  if (error) {
    return (
      <main className="mx-auto min-h-dvh max-w-md px-6 pb-56 pt-4">
        {fileInput}
        <IconButton icon="close" label="Close" size={48} onClick={p.onClose} />
        <div className="mt-6 flex size-[88px] items-center justify-center rounded-full bg-accent-tint text-primary"><span className="relative"><Icon name="camera" size={44} sw={1.6} /><span className="absolute inset-0 flex items-center justify-center"><Icon name="slash" size={56} sw={2} /></span></span></div>
        <H1 className="mt-4">{error === "denied" ? "Camera is blocked" : "We can't find a camera"}</H1>
        <Lead>{error === "denied" ? "No worries, it's a 10-second fix. Your phone just needs your OK." : "Try another browser, or upload a photo from your gallery instead."}</Lead>
        {error === "denied" && (
          <>
            <div className="mt-4 flex rounded-2xl bg-paper p-1" role="tablist">
              {(["ios", "android"] as const).map((t) => (
                <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-12 flex-1 rounded-xl text-base ${tab === t ? "bg-surface font-semibold shadow-sm" : "font-medium text-muted"}`}>{t === "ios" ? "iPhone" : "Android"}</button>
              ))}
            </div>
            <ol className="mt-3 space-y-2">
              {(tab === "ios"
                ? ["Tap **aA** on the left of the address bar.", "Tap **Website Settings**, then set **Camera** to **Allow**.", "Come back here and tap the button below."]
                : ["Tap the **lock icon** next to the address.", "Tap **Permissions**, then set **Camera** to **Allow**.", "Come back here and tap the button below."]
              ).map((t, i) => (
                <li key={i} className="flex min-h-16 items-center gap-3.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-base">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-[1.5px] border-gold-ink font-semibold text-gold-ink">{i + 1}</span>
                  <span dangerouslySetInnerHTML={{ __html: t.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>") }} />
                </li>
              ))}
            </ol>
          </>
        )}
        <ActionBar>
          <Button icon="retake" onClick={retry}>I fixed it. Try again</Button>
          <Button variant="secondary" size="md" icon="image" onClick={() => fileRef.current?.click()}>Upload a photo instead</Button>
        </ActionBar>
      </main>
    );
  }

  const ph = cap.phase;
  const count = ph.kind === "count" ? ph : null;
  const shown = count ? count.index + 1 : ph.kind === "pause" ? ph.next - 1 : 1;
  const lastShot = cap.photos.filter(Boolean).slice(-1)[0] ?? null;

  return (
    <main className="dark-ui fixed inset-0 z-40 mx-auto max-w-md overflow-hidden bg-night text-ivory">
      {fileInput}
      <video ref={setVideo} playsInline muted autoPlay className="absolute inset-0 h-full w-full object-cover" style={{ filter: filterCss(p.filter), transform: facing === "user" ? "scaleX(-1)" : undefined }} />
      <div className="absolute inset-x-4 bottom-[min(250px,34dvh)] top-[76px] rounded-md border-[1.5px] border-gold/95" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-[calc(min(250px,34dvh)+12px)] text-center text-ivory [text-shadow:0_1px_8px_rgba(0,0,0,.5)]" aria-hidden="true">
        <div className="font-script text-[38px] leading-[44px]">{p.names}</div>
        <div className="text-xs uppercase tracking-[.16em] text-[#E9D7AE]">{[p.dateText, p.hashtag].filter(Boolean).join(" · ")}</div>
      </div>
      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-[max(16px,env(safe-area-inset-top))]">
        <IconButton icon="close" label="Close camera" dark size={48} onClick={p.onClose} />
        <div className="flex h-10 items-center rounded-full border border-ivory/30 bg-night/60 px-4 text-[15px] font-medium">{p.layout.name} · {p.frameName}</div>
        <span className="w-12" />
      </div>

      {!cap.shooting && (
        <>
          <div className="absolute inset-x-0 bottom-0 h-[300px] bg-gradient-to-b from-night/0 to-night/85" />
          <div className="absolute inset-x-0 bottom-[186px] text-center text-base [text-shadow:0_1px_6px_rgba(0,0,0,.6)]">Tap the big button. We&apos;ll count to {p.seconds}.</div>
          <div className="absolute inset-x-0 bottom-32 flex h-12 gap-2 overflow-x-auto px-4">
            {FILTERS.map((f) => <Chip key={f.id} dark selected={p.filter === f.id} onClick={() => p.onFilter(f.id)}>{f.name}</Chip>)}
          </div>
          <div className="absolute inset-x-0 bottom-5 flex items-end justify-between px-6 pb-[env(safe-area-inset-bottom)]">
            <div className="flex w-[72px] flex-col items-center gap-1"><IconButton icon="image" label="Upload from gallery" dark onClick={() => fileRef.current?.click()} /><span className="text-sm">Gallery</span></div>
            <button type="button" aria-label="Take photo" onClick={cap.start} className="flex size-[92px] items-center justify-center rounded-full border-4 border-gold active:scale-95"><span className="size-[70px] rounded-full bg-ivory" /></button>
            <div className="flex w-[72px] flex-col items-center gap-1"><IconButton icon="flip" label="Flip camera" dark onClick={flip} /><span className="text-sm">Flip</span></div>
          </div>
        </>
      )}

      {cap.shooting && (
        <div className="absolute inset-0 flex flex-col bg-night/55 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(20px,env(safe-area-inset-top))]">
          <div className="mt-12 shrink-0 text-center">
            <div className="font-serif text-[clamp(24px,4.2dvh,32px)] font-semibold leading-tight">Photo {Math.min(shown, p.layout.shots)} of {p.layout.shots}</div>
            <div className="mt-2 flex justify-center gap-2" role="img" aria-label={`Photo ${shown} of ${p.layout.shots}`}>
              {Array.from({ length: p.layout.shots }, (_, i) => <span key={i} className={`h-1.5 rounded-sm ${i + 1 === shown ? "w-9" : "w-6"} ${i + 1 <= shown ? "bg-gold" : "bg-ivory/30"}`} />)}
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center text-center">
            {count && (
              <>
                <div className="relative flex items-center justify-center" style={{ width: "min(62vw, 34dvh)", height: "min(62vw, 34dvh)" }}>
                  <span className="anim-ring absolute inset-0 rounded-full border-2 border-gold/50" />
                  <span className="absolute inset-[12%] rounded-full border-2 border-gold/80" />
                  <div key={`${count.index}-${count.n}`} className="anim-num font-serif font-medium leading-none" style={{ fontSize: "min(46vw, 25dvh)" }} role="img" aria-label={String(count.n)}>{count.n}</div>
                </div>
                <div className="mt-[2dvh] font-serif text-[clamp(20px,3.4dvh,30px)] italic leading-tight text-[#F0E3C2]">Smile! Ngiti na!</div>
              </>
            )}
            {ph.kind === "pause" && lastShot && (
              <>
                <div className="relative -rotate-2 border-[6px] border-ivory shadow-lift" style={{ height: "min(30dvh, 240px)", aspectRatio: "5 / 6" }}>
                  <CanvasThumb src={lastShot} w={188} h={228} className="size-full" />
                  <span className="absolute -right-[18px] -top-[18px] flex size-11 items-center justify-center rounded-full border-[3px] border-ivory bg-primary"><Icon name="check" size={24} sw={2.6} /></span>
                </div>
                <div className="mt-[3dvh] font-serif text-[clamp(26px,4.8dvh,40px)] font-semibold leading-tight">Ang ganda!</div>
                <div className="mt-1 text-[clamp(16px,2.4dvh,20px)]">Get ready for photo {ph.next}</div>
                <button onClick={cap.skipPause} className="mt-2 h-12 text-base text-[#F0E3C2] underline underline-offset-4">Tap to skip the wait</button>
              </>
            )}
          </div>
          <div className="flex shrink-0 justify-center gap-2.5">
            {Array.from({ length: p.layout.shots }, (_, i) => cap.photos[i]
              ? <CanvasThumb key={i} src={cap.photos[i]!} w={68} h={52} className="h-[52px] w-[68px] rounded-lg border-[1.5px] border-gold" />
              : <span key={i} className={`h-[52px] w-[68px] rounded-lg border-[1.5px] ${i + 1 === shown ? "border-dashed border-gold" : "border-ivory/30"}`} />)}
          </div>
        </div>
      )}
      {cap.flash > 0 && <div key={cap.flash} className="anim-flash pointer-events-none absolute inset-0 bg-white" />}
    </main>
  );
}
