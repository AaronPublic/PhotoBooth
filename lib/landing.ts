import { LANDING, ZOB } from "@/config/landing";

/** Words and pictures guests see after scanning the QR. One per event, stored in events.landing. */
export type Landing = {
  eyebrow: string; photoUrl: string; greeting: string; message: string[];
  /** "justify" or "left" */
  messageAlign: string;
  stepsTitle: string; steps: string[]; tip: string; closing: string; credit: string;
  /** name step: picture and speech bubble */
  helloPhoto: string; helloText: string;
  waitingPhoto: string; thanksPhoto: string; galleryPhoto: string;
};

/** Used for anything an event has not filled in. Nothing here belongs to a particular family. */
export const DEFAULT_LANDING: Landing = {
  eyebrow: "The Christening of",
  photoUrl: "",
  greeting: "Hello there!",
  message: ["Thank you for being here and sharing this special day with us. Help us keep the memories by taking a few photos."],
  messageAlign: "left",
  stepsTitle: LANDING.stepsTitle,
  steps: [...LANDING.steps],
  tip: LANDING.tip,
  closing: LANDING.closing,
  credit: "",
  helloPhoto: "", helloText: "",
  waitingPhoto: "", thanksPhoto: "", galleryPhoto: "",
};

/** The original hardcoded page, shown only while migration 008 has not been run. */
const LEGACY: Landing = {
  eyebrow: LANDING.eyebrow, photoUrl: LANDING.photoUrl, greeting: LANDING.greeting, message: [...LANDING.message], messageAlign: "left",
  stepsTitle: LANDING.stepsTitle, steps: [...LANDING.steps], tip: LANDING.tip, closing: LANDING.closing, credit: LANDING.credit,
  helloPhoto: ZOB.hello, helloText: "Hi! I'm Zob. Who's taking photos with me?",
  waitingPhoto: ZOB.waiting, thanksPhoto: ZOB.thanks, galleryPhoto: ZOB.gallery,
};

/** `raw` is events.landing: undefined means the column does not exist yet. A saved "" hides that item. */
export function resolveLanding(raw: unknown): Landing {
  if (raw === undefined) return LEGACY;
  const out: Record<string, unknown> = { ...DEFAULT_LANDING };
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  for (const [k, def] of Object.entries(DEFAULT_LANDING)) {
    const v = r[k];
    if (Array.isArray(def)) { if (Array.isArray(v)) out[k] = v.filter((x) => typeof x === "string"); }
    else if (typeof v === "string") out[k] = v;
  }
  return out as Landing;
}
