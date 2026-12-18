"use client";
import { useState } from "react";
import { ActionBar, Button, H1, Header, Lead, Toast } from "@/components/ui";
import { Divider, Icon, Sprig } from "@/components/icons";
import type { Layout } from "@/lib/layouts";
import type { Frame } from "@/lib/frames";
import { Caption } from "@/lib/composeStrip";
import { TemplateThumb } from "@/components/admin/TemplateThumb";
import type { Spec } from "@/lib/template";
import { FramePreview } from "./FramePreview";

export function Welcome(p: { names: string; dateText: string; onStart: () => void; galleryHref: string }) {
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col items-center px-8 pb-7 pt-14 text-center">
      <Sprig w={132} />
      <div className="mt-6 text-sm font-medium uppercase tracking-[.2em] text-gold-ink">We&apos;re getting married</div>
      <h1 className="mt-3 font-script text-[64px] font-normal leading-[72px]">{p.names}</h1>
      {p.dateText && <div className="mt-3 font-serif text-2xl font-semibold uppercase leading-8 tracking-[.14em]">{p.dateText}</div>}
      <Divider className="my-5 w-52" />
      <p className="max-w-[300px] text-[17px] leading-[26px] text-[#4A453E]">Smile with us! Take a photo in under 30 seconds and keep it forever. <i>Salamat sa pagdalo.</i></p>
      <div className="flex-1" />
      <button onClick={p.onStart} className="anim-breathe mt-8 flex h-14 w-full items-center justify-center gap-2.5 rounded-[20px] bg-primary text-lg font-semibold text-ivory shadow-[0_8px_24px_rgba(74,99,71,.28)] active:scale-[.98]"><Icon name="camera" size={26} />Start Photobooth</button>
      <p className="mt-4 max-w-80 text-sm leading-5 text-muted">Walang sign-up. Your photos go to the couple. Other guests only see what you add to the gallery. No tracking.</p>
      <Button variant="ghost" href={p.galleryHref}>See the wedding gallery</Button>
    </main>
  );
}

export function NameStep(p: { value: string; onChange: (v: string) => void; onContinue: () => void; onSkip: () => void; onBack: () => void; busy: boolean }) {
  return (
    <main className="mx-auto min-h-dvh max-w-md pb-48">
      <Header step={1} onBack={p.onBack} />
      <form className="px-6 pt-12" onSubmit={(e) => { e.preventDefault(); p.onContinue(); }}>
        <H1>What&apos;s your name?</H1>
        <Lead>We&apos;ll show it under your photo in the gallery. You can skip this.</Lead>
        <label htmlFor="gname" className="mt-8 block text-[15px] font-semibold">Your name <span className="font-normal text-muted">(optional)</span></label>
        <input id="gname" value={p.value} onChange={(e) => p.onChange(e.target.value.slice(0, 30))} autoComplete="given-name" autoCapitalize="words" placeholder="e.g. Tita Baby"
          className="mt-2 h-16 w-full rounded-2xl border-2 border-field bg-surface px-5 text-[22px] focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15" />
        <div className="mt-2 text-sm text-muted">Nickname is fine! Up to 30 letters. We&apos;ll remember it on this phone.</div>
        <ActionBar>
          <Button type="submit" disabled={p.busy}>{p.busy ? "One moment…" : "Continue"}</Button>
          <Button type="button" variant="ghost" onClick={p.onSkip} className="self-center">Skip for now</Button>
        </ActionBar>
      </form>
    </main>
  );
}

function LayoutIcon({ id, spec, caption }: { id: string; spec?: Spec; caption: Caption }) {
  if (spec) return <TemplateThumb spec={spec} caption={caption} label="Template preview" className="h-[112px] w-auto max-w-[130px] rounded-sm shadow-soft" />;
  const tint = "bg-gradient-to-br from-[#CDBB9C] to-[#8F8A6E]";
  if (id === "strip4") return <span className="flex flex-col gap-1 rounded-[3px] border border-gold bg-surface p-1.5 shadow-soft">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-[22px] w-10 rounded-sm ${tint}`} />)}</span>;
  if (id === "portrait") return <span className={`block h-[104px] w-[78px] rounded-[10px] ${tint}`} />;
  return <span className={`block size-24 rounded-[10px] ${tint}`} />;
}

export function LayoutStep(p: { layouts: Layout[]; specs: Record<string, Spec>; caption: Caption; value: string; onChange: (id: string) => void; onContinue: () => void; onBack: () => void }) {
  return (
    <main className="mx-auto min-h-dvh max-w-md pb-40">
      <Header step={2} onBack={p.onBack} />
      <div className="px-6 pt-12">
        <H1>Pick a style</H1>
        <Lead>Not sure? Just tap Continue. We picked a favourite for you.</Lead>
        <div className="mt-5 grid grid-cols-2 gap-4">
          {p.layouts.map((l) => {
            const sel = l.id === p.value;
            return (
              <button key={l.id} aria-pressed={sel} onClick={() => p.onChange(l.id)}
                className={`relative flex h-52 flex-col items-center rounded-[20px] px-2 pb-2.5 pt-3.5 transition active:scale-[.97] ${sel ? "border-2 border-primary bg-[#EEF3E8]" : "border-[1.5px] border-[#D9D0BD] bg-surface"}`}>
                {sel && <span className="absolute right-2.5 top-2.5 flex size-7 items-center justify-center rounded-full bg-primary text-ivory"><Icon name="check" size={18} sw={2.4} /></span>}
                <span className="flex h-[116px] items-center justify-center"><LayoutIcon id={l.id} spec={p.specs[l.id]} caption={p.caption} /></span>
                <span className="mt-2.5 text-lg font-semibold leading-6">{l.name}</span>
                <span className="text-sm text-muted">{l.sub}</span>
              </button>
            );
          })}
        </div>
      </div>
      <ActionBar><Button onClick={p.onContinue}>Continue</Button></ActionBar>
    </main>
  );
}

export function FrameStep(p: { frames: Frame[]; layout: Layout; caption: Caption; value: string; onChange: (id: string) => void; onContinue: () => void; onBack: () => void }) {
  const [i, setI] = useState(Math.max(0, p.frames.findIndex((f) => f.id === p.value)));
  const choose = (n: number) => { setI(n); p.onChange(p.frames[n].id); };
  return (
    <main className="mx-auto min-h-dvh max-w-md pb-40">
      <Header step={3} onBack={p.onBack} />
      <div className="px-6 pt-12"><H1>Choose your frame</H1><Lead>Swipe to see more. Your names and date are already on it.</Lead></div>
      <div className="mt-5 flex min-w-0 snap-x snap-mandatory items-start gap-4 overflow-x-auto px-[calc(50%-118px)] py-4"
        onScroll={(e) => { const el = e.currentTarget; const n = Math.round(el.scrollLeft / 252); if (n !== i && n >= 0 && n < p.frames.length) choose(n); }}>
        {p.frames.map((f, n) => (
          <button key={f.id} onClick={() => { choose(n); }} aria-label={`${f.name} frame`} aria-pressed={n === i}
            className={`w-[236px] min-w-0 shrink-0 snap-center rounded-sm shadow-soft transition ${n === i ? "outline outline-[3px] outline-offset-4 outline-primary" : "scale-[.92] opacity-70"}`}>
            <FramePreview layout={p.layout} frame={f} caption={p.caption} className="block w-full" />
          </button>
        ))}
      </div>
      <div className="text-center">
        <div className="flex justify-center gap-2" role="img" aria-label={`Frame ${i + 1} of ${p.frames.length}`}>
          {p.frames.map((f, n) => <span key={f.id} className={`h-2 rounded ${n === i ? "w-6 bg-primary" : "w-2 bg-[#D9D0BD]"}`} />)}
        </div>
        <div className="mt-3 font-serif text-[26px] font-semibold leading-8">{p.frames[i].name}</div>
        <div className="text-sm text-muted">{i + 1} of {p.frames.length} · swipe for more</div>
      </div>
      <ActionBar><Button onClick={p.onContinue}>Use this frame</Button></ActionBar>
    </main>
  );
}

export function InAppScreen(p: { onContinueAnyway: () => void; onBack: () => void }) {
  const [copied, setCopied] = useState(false);
  const url = typeof location === "undefined" ? "" : location.href;
  async function copy() {
    try { await navigator.clipboard.writeText(url); } catch { /* clipboard blocked */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }
  const steps = ["Tap the **•••** menu, then **Open in Safari** (or Chrome).", "Or copy the link and paste it in your browser."];
  return (
    <main className="mx-auto min-h-dvh max-w-md px-6 pb-56 pt-16">
      <div className="flex size-[72px] items-center justify-center rounded-full bg-paper text-gold-ink"><Icon name="ext" size={36} sw={1.6} /></div>
      <H1 className="mt-4">Open this in your browser</H1>
      <Lead>Messenger&apos;s mini-browser often blocks the camera. Two quick fixes:</Lead>
      <ol className="mt-4 space-y-2">
        {steps.map((t, i) => (
          <li key={i} className="flex min-h-16 items-center gap-3.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-base">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-[1.5px] border-gold-ink font-semibold text-gold-ink">{i + 1}</span>
            <span dangerouslySetInnerHTML={{ __html: t.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>") }} />
          </li>
        ))}
      </ol>
      <div className="mt-4 flex h-14 items-center rounded-2xl border-[1.5px] border-field bg-surface px-4 text-base"><span className="min-w-0 flex-1 truncate">{url}</span></div>
      {copied && <Toast>Link copied! Paste it in Safari or Chrome.</Toast>}
      <ActionBar>
        <Button icon="copy" onClick={copy}>Copy link</Button>
        <Button variant="ghost" onClick={p.onContinueAnyway}>Try here anyway</Button>
      </ActionBar>
    </main>
  );
}

