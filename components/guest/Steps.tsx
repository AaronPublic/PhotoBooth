"use client";
import { useState } from "react";
import { ActionBar, Button, H1, Header, Lead, Toast } from "@/components/ui";
import { Bloom, Divider, Icon } from "@/components/icons";
import type { Landing } from "@/lib/landing";
import type { Layout } from "@/lib/layouts";
import { Caption } from "@/lib/composeStrip";
import { TemplateThumb } from "@/components/admin/TemplateThumb";
import type { Spec } from "@/lib/template";

const bold = (t: string) => t.split(/\*\*(.+?)\*\*/g).map((s, i) => (i % 2 ? <b key={i} className="font-semibold text-ink">{s}</b> : s));

export function Welcome(p: { landing: Landing; names: string; dateText: string; onStart: () => void; galleryHref: string }) {
  const l = p.landing;
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col items-center overflow-hidden px-7 pb-7 pt-12 text-center">
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 size-64 rounded-full bg-blossom/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-28 top-40 size-72 rounded-full bg-sky/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-20 bottom-24 size-60 rounded-full bg-grass/25 blur-3xl" />

      <Bloom w={88} className="relative" />
      <div className="relative mt-5 font-serif text-lg font-semibold uppercase tracking-[.22em] text-gold-ink">{l.eyebrow}</div>
      <h1 className="relative mt-1 font-script text-[60px] font-normal leading-[68px] text-ink">{p.names}</h1>
      {p.dateText && <div className="relative mt-2 font-serif text-xl font-semibold uppercase leading-7 tracking-[.16em] text-primary">{p.dateText}</div>}

      <figure className="relative mt-7">
        <div aria-hidden="true" className="absolute -inset-3 rounded-full bg-gradient-to-br from-blossom/60 via-grass/40 to-sky/60" />
        <div className="relative size-56 overflow-hidden rounded-full border-[6px] border-surface bg-paper shadow-lift">
          {l.photoUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={l.photoUrl} alt={p.names} className="size-full object-cover" />
            : <span className="flex size-full items-center justify-center bg-gradient-to-br from-blossom/40 to-sky/40"><Bloom w={110} /></span>}
        </div>
      </figure>

      <Divider className="my-7 w-52" />

      {(l.greeting || l.message.length > 0) && <section className="relative w-full rounded-[28px] border border-line bg-surface/85 px-6 py-7 text-left shadow-soft">
        <h2 className="text-center font-script text-[42px] leading-[48px] text-primary">{l.greeting}</h2>
        {l.message.map((m, i) => <p key={i} className={`mt-4 text-[17px] leading-[27px] text-body ${l.messageAlign === "justify" ? "hyphens-auto text-justify" : ""}`}>{m}</p>)}
      </section>}

      {l.steps.length > 0 && <section className="relative mt-5 w-full rounded-[28px] border border-line bg-surface/85 px-5 py-6 text-left shadow-soft" aria-labelledby="how-title">
        <h2 id="how-title" className="px-1 font-serif text-[22px] font-semibold leading-7">{l.stepsTitle}</h2>
        <ol className="mt-4 space-y-3">
          {l.steps.map((s, i) => (
            <li key={i} className="flex gap-3.5">
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold text-surface ${["bg-primary", "bg-sky-dk", "bg-thicket-dk"][i % 3]}`}>{i + 1}</span>
              <span className="pt-1 text-base leading-6 text-body">{bold(s)}</span>
            </li>
          ))}
        </ol>
        {l.tip && <p className="mt-5 flex gap-2.5 rounded-2xl bg-accent-tint px-4 py-3 text-[15px] leading-[22px] text-body"><Icon name="ext" size={20} className="mt-0.5 shrink-0 text-sky-dk" />{l.tip}</p>}
      </section>}

      <p className="relative mt-8 font-script text-[38px] leading-[44px] text-ink">{l.closing}</p>
      <button onClick={p.onStart} className="anim-breathe relative mt-5 flex h-14 w-full items-center justify-center gap-2.5 rounded-[20px] bg-primary text-lg font-semibold text-surface shadow-[0_8px_24px_rgba(164,84,75,.3)] active:scale-[.98]"><Icon name="camera" size={26} />Start Photobooth</button>
      <p className="mt-4 max-w-80 text-sm leading-5 text-muted">Walang sign-up. Your photos go to the family. Other guests only see what you add to the gallery. No tracking.</p>
      <Button variant="ghost" href={p.galleryHref}>See the christening gallery</Button>
      {l.credit && <p className="mt-3 text-xs text-muted">{l.credit}</p>}
    </main>
  );
}

export function NameStep(p: { photo: string; hello: string; value: string; onChange: (v: string) => void; onContinue: () => void; onSkip: () => void; onBack: () => void; busy: boolean }) {
  return (
    <main className="mx-auto min-h-dvh max-w-md pb-48">
      <Header step={1} onBack={p.onBack} />
      <form className="px-6 pt-10" onSubmit={(e) => { e.preventDefault(); p.onContinue(); }}>
        {(p.photo || p.hello) && (
          <div className="mb-5 flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.photo && <img src={p.photo} alt="" className="size-16 rounded-full border-[3px] border-surface object-cover shadow-soft ring-2 ring-blossom" />}
            {p.hello && <span className="relative rounded-2xl rounded-bl-sm bg-paper px-4 py-2.5 text-[15px] leading-5 text-body">{p.hello}</span>}
          </div>
        )}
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
                className={`relative flex h-52 flex-col items-center rounded-[20px] px-2 pb-2.5 pt-3.5 transition active:scale-[.97] ${sel ? "border-2 border-primary bg-paper" : "border-[1.5px] border-line bg-surface"}`}>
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

