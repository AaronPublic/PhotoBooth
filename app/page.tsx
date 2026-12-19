"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bloom, Divider, Icon, IconName } from "@/components/icons";
import { ZOB } from "@/config/landing";

const POINTS: { icon: IconName; title: string; text: string }[] = [
  { icon: "camera", title: "No app to install", text: "Scan the QR code at your table. The camera opens right in your phone's browser." },
  { icon: "lock", title: "Private by default", text: "Your photos go to the family. Others see them only if you add them to the gallery." },
  { icon: "download", title: "Keep every photo", text: "Save your strip straight to your phone, or share it before the cake is cut." },
];

/** A printed photo strip, drawn with CSS: decorative only. */
function StripArt() {
  const tints = ["from-[#C9D6E6] to-[#8FAACB]", "from-[#F3D3CF] to-[#CC7C72]", "from-[#E9E4B8] to-[#B9AF5F]", "from-[#F5DAD6] to-[#EBADA7]"];
  return (
    <div aria-hidden="true" className="relative mx-auto h-[440px] w-[300px] select-none">
      <div className="absolute left-0 top-10 h-[360px] w-[120px] -rotate-6 rounded-sm border border-line bg-surface p-2 opacity-80 shadow-soft">
        {[0, 1, 2].map((i) => <div key={i} className={`mb-2 h-[96px] rounded-[2px] bg-gradient-to-br ${tints[(i + 1) % 4]}`} />)}
      </div>
      <div className="absolute right-0 top-14 h-[400px] w-[130px] rotate-[5deg] rounded-sm border border-line bg-night p-2 opacity-90 shadow-soft">
        {[0, 1, 2].map((i) => <div key={i} className={`mb-2 h-[104px] rounded-[2px] bg-gradient-to-br ${tints[(i + 2) % 4]}`} />)}
      </div>
      <div className="absolute left-1/2 top-0 h-[430px] w-[168px] -translate-x-1/2 rotate-[-1.5deg] rounded-sm border border-line bg-surface p-3 shadow-lift">
        <div className="absolute inset-[6px] border border-gold/70" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`relative mb-2 h-[78px] overflow-hidden rounded-[2px] bg-gradient-to-br ${tints[i]}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {ZOB.strip[i] ? <img src={ZOB.strip[i]} alt="" className="absolute inset-0 size-full object-cover" /> : <svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full text-ivory/50" fill="currentColor">
              <circle cx="72" cy="62" r="20" /><path d="M30 160C30 118 50 98 72 98C94 98 114 118 114 160Z" /><circle cx="130" cy="58" r="22" /><path d="M84 160C84 112 106 92 130 92C154 92 176 112 176 160Z" />
            </svg>}
          </div>
        ))}
        <div className="mt-3 text-center">
          <div className="whitespace-nowrap font-script text-[24px] leading-8 text-ink">Yzobelle Alyson</div>
          <div className="text-[9px] uppercase tracking-[.2em] text-gold-ink">20.12.2026</div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const clean = code.replace(/[^a-z0-9]/gi, "").toUpperCase();

  return (
    <div className="flex min-h-dvh flex-col bg-ivory">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-ivory"><Icon name="camera" size={20} /></span>
          <span className="font-serif text-xl font-semibold">Photobooth</span>
        </div>
        <Link href="/admin" className="flex h-11 items-center gap-2 rounded-xl border border-line px-4 text-[15px] font-medium text-ink hover:bg-paper">
          <Icon name="users" size={18} />For families
        </Link>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 pb-12 pt-4 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8">
        <section>
          <Bloom w={96} />
          <p className="mt-6 text-sm font-medium uppercase tracking-[.2em] text-gold-ink">Christening photobooth</p>
          <h1 className="mt-3 font-serif text-[clamp(44px,7vw,76px)] font-semibold leading-[1.02] tracking-tight">Your phone is<br />the photobooth.</h1>
          <p className="mt-5 max-w-md text-lg leading-8 text-body">Take framed photo strips with your friends at the christening party. No app, no sign-up. Just scan and smile.</p>

          <form onSubmit={(e) => { e.preventDefault(); if (clean.length >= 4) router.push(`/e/${clean}`); }} className="mt-8 max-w-md rounded-3xl border border-line bg-surface p-5 shadow-soft" aria-labelledby="join-title">
            <h2 id="join-title" className="font-serif text-2xl font-semibold leading-8">Join your event</h2>
            <p className="mt-1 text-sm text-muted">Scan the QR code on your table, or type the code printed on it.</p>
            <label htmlFor="code" className="mt-4 block text-sm font-semibold">Event code</label>
            <div className="mt-1.5 flex gap-2">
              <input id="code" inputMode="text" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. K7M2QX"
                className="h-14 min-w-0 flex-1 rounded-2xl border-[1.5px] border-field bg-surface px-4 text-center font-mono text-2xl font-semibold uppercase tracking-[.3em] placeholder:text-base placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15" />
              <button disabled={clean.length < 4} className="flex h-14 shrink-0 items-center gap-2 rounded-2xl bg-primary px-5 text-lg font-semibold text-ivory shadow-[0_8px_24px_rgba(164,84,75,.28)] transition active:scale-[.98] disabled:opacity-50 disabled:shadow-none">
                Start<Icon name="next" size={20} />
              </button>
            </div>
          </form>
        </section>

        <section className="hidden justify-center lg:flex"><StripArt /></section>
      </main>

      <section aria-label="How it works" className="border-t border-line bg-surface/60">
        <ul className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:grid-cols-3 sm:px-8">
          {POINTS.map((p) => (
            <li key={p.title} className="flex gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-tint text-primary"><Icon name={p.icon} size={22} /></span>
              <div><h3 className="font-serif text-xl font-semibold leading-7">{p.title}</h3><p className="mt-1 text-[15px] leading-6 text-muted">{p.text}</p></div>
            </li>
          ))}
        </ul>
        <Divider className="mx-auto max-w-xs pb-8" />
      </section>
    </div>
  );
}
