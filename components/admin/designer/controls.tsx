"use client";
import { cx } from "@/components/admin/kit";

const BOX = "h-9 w-full rounded-lg border border-field bg-surface px-2.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-[84px_1fr] items-center gap-2 text-sm"><span className="text-muted">{label}</span><div className="min-w-0">{children}</div></div>;
}

export function Num({ label, value, onChange, onFocus, step = 1, min, max, unit }: { label: string; value: number; onChange: (v: number) => void; onFocus?: () => void; step?: number; min?: number; max?: number; unit?: string }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-medium text-muted">{label}{unit ? ` (${unit})` : ""}</span>
      <input type="number" className={BOX} value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0} step={step} min={min} max={max} onFocus={onFocus} onChange={(e) => { const v = parseFloat(e.target.value); if (!Number.isNaN(v)) onChange(v); }} />
    </label>
  );
}

export function Color({ label, value, onChange, onFocus, allowNone }: { label: string; value: string; onChange: (v: string) => void; onFocus?: () => void; allowNone?: boolean }) {
  const none = !value;
  return (
    <Row label={label}>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={label} value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} className="h-9 w-12 shrink-0 cursor-pointer rounded-lg border border-field bg-surface p-0.5" />
        <input aria-label={`${label} hex`} className={BOX} value={value} placeholder={allowNone ? "none" : "#FFFFFF"} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} />
        {allowNone && <button type="button" onClick={() => onChange(none ? "#C9A96E" : "")} className="h-9 shrink-0 rounded-lg border border-field px-2 text-xs font-medium hover:bg-paper">{none ? "Add" : "None"}</button>}
      </div>
    </Row>
  );
}

export function Select<T extends string>({ label, value, onChange, options, onFocus }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; onFocus?: () => void }) {
  return <Row label={label}><select className={BOX} value={value} onFocus={onFocus} onChange={(e) => onChange(e.target.value as T)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Row>;
}

export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode; aria: string }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg bg-paper p-0.5">
      {options.map((o) => <button key={o.value} type="button" aria-label={o.aria} aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx("h-8 flex-1 rounded-md px-2 text-xs font-semibold", value === o.value ? "bg-surface shadow-sm" : "text-muted")}>{o.label}</button>)}
    </div>
  );
}

export function Panel({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return <section className={cx("border-b border-line p-4", className)}><h3 className="mb-3 text-xs font-semibold uppercase tracking-[.14em] text-gold-ink">{title}</h3><div className="space-y-3">{children}</div></section>;
}
