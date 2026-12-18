"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon, IconName, Sprig } from "@/components/icons";
import { supabase } from "@/lib/supabase";

export const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(" ");

/** Signed-in family account (non-anonymous). `ready` is false until the session has been read. */
export function useAdminAuth() {
  const [state, setState] = useState<{ ready: boolean; uid: string | null; email: string }>({ ready: false, uid: null, email: "" });
  useEffect(() => {
    const sb = supabase();
    const read = (u: { id: string; email?: string; is_anonymous?: boolean } | undefined) =>
      setState({ ready: true, uid: u && !u.is_anonymous ? u.id : null, email: u?.email ?? "" });
    sb.auth.getSession().then(({ data }) => read(data.session?.user));
    const { data } = sb.auth.onAuthStateChange((_e, s) => read(s?.user));
    return () => data.subscription.unsubscribe();
  }, []);
  return state;
}

export function AdminShell({ email, children, back }: { email?: string; children: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="min-h-dvh bg-ivory">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link href="/admin" className="flex items-center gap-3 rounded-lg" aria-label="Photobooth admin home">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-ivory"><Icon name="camera" size={20} /></span>
            <span className="leading-tight"><span className="block font-serif text-xl font-semibold">Photobooth</span><span className="block text-[11px] font-medium uppercase tracking-[.18em] text-gold-ink">Family admin</span></span>
          </Link>
          {back && <Link href={back.href} className="ml-2 hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-paper sm:flex"><Icon name="back" size={16} />{back.label}</Link>}
          <div className="flex-1" />
          {email && <span className="hidden max-w-[220px] truncate text-sm text-muted md:block">{email}</span>}
          {email && (
            <button onClick={() => supabase().auth.signOut()} className="flex h-10 items-center gap-2 rounded-xl border border-line px-3.5 text-sm font-medium text-ink hover:bg-paper">
              <Icon name="logout" size={18} /><span className="hidden sm:inline">Sign out</span><span className="sr-only sm:hidden">Sign out</span>
            </button>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

export const Card = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <section className={cx("rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6", className)}>{children}</section>
);
export const SectionTitle = ({ title, hint, right }: { title: string; hint?: string; right?: React.ReactNode }) => (
  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
    <div><h2 className="font-serif text-2xl font-semibold leading-8">{title}</h2>{hint && <p className="mt-0.5 max-w-xl text-sm text-muted">{hint}</p>}</div>{right}
  </div>
);

const FIELD = "h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15 disabled:bg-paper";
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1.5 block text-sm text-danger">{error}</span> : hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>}
    </label>
  );
}
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(FIELD, p.className)} />;

type BtnVariant = "primary" | "secondary" | "danger" | "ghost";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-primary text-ivory hover:bg-primary-dk shadow-sm",
  secondary: "border border-field bg-surface text-ink hover:bg-paper",
  danger: "bg-danger text-ivory hover:bg-[#8A2F2F]",
  ghost: "text-muted hover:bg-paper",
};
export function Btn({ variant = "primary", icon, className, children, ...rest }: { variant?: BtnVariant; icon?: IconName } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={cx("inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-50", BTN[variant], className)}>
      {icon && <Icon name={icon} size={18} />}{children}
    </button>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "ok" | "gold" | "danger"; children: React.ReactNode }) {
  const t = { neutral: "bg-paper text-muted", ok: "bg-[#E4EFDF] text-ok", gold: "bg-[#F3E9D2] text-gold-ink", danger: "bg-danger-tint text-danger" }[tone];
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", t)}>{children}</span>;
}

export function Stat({ icon, label, value, sub }: { icon: IconName; label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-tint text-primary"><Icon name={icon} size={22} /></span>
      <div className="min-w-0"><div className="text-sm text-muted">{label}</div><div className="font-serif text-3xl font-semibold leading-8">{value}</div>{sub && <div className="text-xs text-muted">{sub}</div>}</div>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    return () => { removeEventListener("keydown", onKey); prev?.focus(); };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-night/55 p-0 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={cx("max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-lift focus:outline-none sm:rounded-3xl sm:p-6", wide ? "sm:max-w-4xl" : "sm:max-w-md")}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-serif text-2xl font-semibold leading-8">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-paper"><Icon name="close" size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#CBD6E0] bg-surface/60 px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-accent-tint text-primary"><Icon name={icon} size={26} /></span>
      <h3 className="mt-4 font-serif text-2xl font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function BrandPanel() {
  return (
    <div className="relative hidden flex-col justify-between overflow-hidden bg-accent-tint p-10 lg:flex">
      <Sprig w={150} className="text-accent" />
      <div>
        <div className="text-sm font-medium uppercase tracking-[.2em] text-gold-ink">For the family</div>
        <h2 className="mt-3 font-serif text-5xl font-semibold leading-[1.05]">Every smile,<br />in one place.</h2>
        <p className="mt-4 max-w-sm text-[17px] leading-7 text-[#424D5B]">Create your event, print the table QR, and watch your guests&apos; photos arrive in real time.</p>
      </div>
      <ul className="space-y-2 text-sm text-[#424D5B]">
        {["Private by default, guests only share what they choose", "Download every photo as a ZIP after the party", "Custom frames and backgrounds in your colours"].map((t) => (
          <li key={t} className="flex items-center gap-2"><Icon name="check" size={16} sw={2.4} className="text-primary" />{t}</li>
        ))}
      </ul>
    </div>
  );
}
