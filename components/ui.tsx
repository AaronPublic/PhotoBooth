import Link from "next/link";
import { Icon, IconName } from "./icons";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

type BtnProps = {
  variant?: "primary" | "secondary" | "ghost";
  icon?: IconName;
  href?: string;
  size?: "lg" | "md";
  className?: string;
  children: React.ReactNode;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className">;

const BASE = "flex w-full items-center justify-center gap-2.5 font-semibold transition active:scale-[.98] disabled:opacity-50 disabled:active:scale-100";
const VARIANTS = {
  primary: "bg-primary text-ivory shadow-[0_8px_24px_rgba(61,98,135,.28)] active:bg-primary-dk",
  secondary: "border-[1.5px] border-primary text-[#2C4A68]",
  ghost: "text-muted underline underline-offset-4 font-medium",
};

export function Button({ variant = "primary", icon, href, size = "lg", className, children, ...rest }: BtnProps) {
  const cls = cx(BASE, VARIANTS[variant], variant === "ghost" ? "h-12 text-base" : size === "lg" ? "h-14 rounded-[20px] text-lg" : "h-[52px] rounded-[20px] text-base", className);
  const inner = (<>{icon && <Icon name={icon} size={size === "lg" ? 24 : 22} />}{children}</>);
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  return <button className={cls} {...rest}>{inner}</button>;
}

export function IconButton({ icon, label, dark, size = 56, onClick, href, disabled }: { icon: IconName; label: string; dark?: boolean; size?: number; onClick?: () => void; href?: string; disabled?: boolean }) {
  const cls = cx("flex shrink-0 items-center justify-center rounded-full border-[1.5px] transition active:scale-95", dark ? "border-ivory/40 bg-night/60 text-ivory" : "border-[#CBD6E0] bg-surface text-ink");
  const style = { width: size, height: size };
  const el = <Icon name={icon} size={size >= 56 ? 24 : 22} />;
  if (href) return <Link href={href} aria-label={label} className={cls} style={style}>{el}</Link>;
  return <button type="button" aria-label={label} onClick={onClick} disabled={disabled} className={cls} style={style}>{el}</button>;
}

export function Chip({ selected, dark, children, onClick }: { selected: boolean; dark?: boolean; children: React.ReactNode; onClick?: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick}
      className={cx("h-12 shrink-0 whitespace-nowrap rounded-3xl border-[1.5px] px-5 text-base font-medium transition",
        selected ? (dark ? "border-ivory bg-ivory text-night" : "border-primary bg-primary text-ivory") : dark ? "border-ivory/40 bg-night/60 text-ivory" : "border-[#CBD6E0] bg-surface text-ink")}>
      {children}
    </button>
  );
}

export function StepBar({ step, total = 3 }: { step: number; total?: number }) {
  return (
    <div>
      <div className="flex gap-1.5" role="img" aria-label={`Step ${step} of ${total}`}>
        {Array.from({ length: total }, (_, i) => <span key={i} className={cx("h-1 flex-1 rounded-sm", i < step ? "bg-primary" : "bg-line")} />)}
      </div>
      <div className="mt-1.5 text-sm text-muted">Step {step} of {total}</div>
    </div>
  );
}

export function Header({ step, onBack }: { step: number; onBack: () => void }) {
  return (
    <div className="flex items-center gap-4 px-6 pt-4">
      <IconButton icon="back" label="Back" size={48} onClick={onBack} />
      <div className="flex-1"><StepBar step={step} /></div>
    </div>
  );
}

/** Fixed bottom action bar that fades in over scrolling content. */
export function ActionBar({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <div className={cx("fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-md flex-col gap-2 px-6 pb-[max(28px,env(safe-area-inset-bottom))] pt-4",
      dark ? "bg-gradient-to-b from-night/0 to-night/90" : "bg-gradient-to-b from-ivory/0 via-ivory/95 to-ivory")}>
      {children}
    </div>
  );
}

export const H1 = ({ children, className }: { children: React.ReactNode; className?: string }) => <h1 className={cx("font-serif text-[34px] font-semibold leading-10", className)}>{children}</h1>;
export const Lead = ({ children, className }: { children: React.ReactNode; className?: string }) => <p className={cx("mt-2 text-[17px] leading-[26px] text-muted", className)}>{children}</p>;

export function Toast({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "error" }) {
  return (
    <div role="status" className={cx("anim-rise fixed inset-x-6 bottom-44 z-30 mx-auto flex max-w-sm items-center gap-3 rounded-2xl px-4 py-3.5 text-base text-ivory shadow-soft", tone === "ok" ? "bg-ink" : "bg-[#6E2525]")}>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ivory/20"><Icon name={tone === "ok" ? "check" : "wifi"} size={18} sw={2.4} /></span>
      {children}
    </div>
  );
}
