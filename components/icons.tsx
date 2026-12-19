import { CROSS_PATH, DOVE_PATH } from "@/lib/motifs";

const P: Record<string, React.ReactNode> = {
  text: <path d="M5 7V5h14v2M12 5v14M9 19h6" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M5 20c0-3.9 3.1-6 7-6s7 2.1 7 6" /></>,
  hash: <path d="M5 9h15M4 15h15M10 4L8 20M16 4l-2 16" />,
  frame: <><rect x="4" y="3" width="16" height="18" rx="1" /><rect x="7" y="6" width="10" height="12" /></>,
  leaf: <><path d="M5 19C5 10 11 5 20 4c0 10-6 15-15 15z" /><path d="M5 19l8-8" /></>,
  dove: <path d="M3 14c4 4 11 4 14-2l4-3-4-1c-1-3-5-3-6 0L5 4c-1 4 1 7 4 8z" />,
  cross: <path d="M12 3v18M6 9h12" />,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  flip: <><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" /><path d="M18 3v4h-4M6 21v-4h4" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  image: <><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="M4 18l5-5 4 4 3-3 4 4" /></>,
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  share: <path d="M12 15V4M8 8l4-4 4 4M5 12v7h14v-7" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  retake: <path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5" />,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  wifi: <><path d="M3 9a14 14 0 0 1 18 0M6 12.5a9 9 0 0 1 12 0M9 16a4 4 0 0 1 6 0" /><path d="M12 19.5v.01" /></>,
  slash: <path d="M4 4l16 16" />,
  ext: <path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 5a3.5 3.5 0 0 1 0 7M18 14c2 .6 3.5 2.4 3.5 6" /></>,
  logout: <path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />,
  plus: <path d="M12 5v14M5 12h14" />,
  qr: <><rect x="4" y="4" width="6" height="6" /><rect x="14" y="4" width="6" height="6" /><rect x="4" y="14" width="6" height="6" /><path d="M14 14h3v3M20 14v6h-6" /></>,
  sliders: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>,
};
export type IconName = keyof typeof P;

export function Icon({ name, size = 24, sw = 1.8, className }: { name: IconName; size?: number; sw?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {P[name]}
    </svg>
  );
}

export function Dove({ w = 96, className = "text-accent" }: { w?: number; className?: string }) {
  return (
    <svg width={w} height={w * 0.8} viewBox="0 0 120 96" fill="currentColor" aria-hidden="true" className={className}>
      <path d={DOVE_PATH} />
    </svg>
  );
}

/** A little spring bouquet in the event palette (Berry, Blossom, Sky, Grass, Thicket). Decorative only. */
export function Bloom({ w = 96, className = "" }: { w?: number; className?: string }) {
  const petals = (cx: number, cy: number, r: number, fill: string, n = 5, rot = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i * 360) / n + rot;
      return <ellipse key={i} cx={cx} cy={cy - r} rx={r * 0.62} ry={r} fill={fill} transform={`rotate(${a} ${cx} ${cy})`} />;
    });
  return (
    <svg width={w} height={w * 0.8} viewBox="0 0 120 96" aria-hidden="true" className={className}>
      {/* stems + leaves */}
      <g fill="none" stroke="#9A9350" strokeWidth="2.2" strokeLinecap="round">
        <path d="M60 50 C60 66 59 80 58 94" /><path d="M33 46 C40 62 50 78 57 92" /><path d="M88 44 C80 62 68 78 60 92" />
      </g>
      <path d="M58 76 C46 74 38 66 36 56 C48 58 56 66 58 76Z" fill="#B9AF5F" />
      <path d="M60 70 C70 66 80 58 84 48 C72 50 63 58 60 70Z" fill="#D2C677" />
      {/* side flowers */}
      {petals(32, 40, 8.5, "#8FAACB", 5, 18)}<circle cx="32" cy="40" r="4.2" fill="#F4E6B8" />
      {petals(89, 38, 8.5, "#EBADA7", 5, -10)}<circle cx="89" cy="38" r="4.2" fill="#F4E6B8" />
      {/* main flower */}
      {petals(60, 34, 13, "#CC7C72", 5)}{petals(60, 34, 8, "#EBADA7", 5, 36)}<circle cx="60" cy="34" r="5.5" fill="#D2C677" />
      {/* buds */}
      <circle cx="46" cy="16" r="3.2" fill="#EBADA7" /><circle cx="76" cy="14" r="2.6" fill="#8FAACB" /><circle cx="104" cy="22" r="2.4" fill="#D2C677" /><circle cx="16" cy="24" r="2.4" fill="#CC7C72" />
    </svg>
  );
}

export function Sprig({ w = 120, className = "text-accent" }: { w?: number; className?: string }) {
  return (
    <svg width={w} height={w * 0.4} viewBox="0 0 120 48" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className={className}>
      <path d="M4 30 C30 28 60 20 116 12" /><path d="M28 27 C24 18 30 12 38 10 C40 18 36 24 28 27Z" /><path d="M50 24 C48 34 54 40 62 40 C64 32 58 26 50 24Z" />
      <path d="M72 19 C70 10 76 4 84 3 C86 11 80 17 72 19Z" /><path d="M92 16 C92 26 98 31 106 30 C106 22 100 17 92 16Z" />
    </svg>
  );
}

export function Divider({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
      <span className="h-px flex-1 bg-gold" /><svg width="10" height="14" viewBox="31 8 58 80" className="fill-gold"><path d={CROSS_PATH} /></svg><span className="h-px flex-1 bg-gold" />
    </div>
  );
}
