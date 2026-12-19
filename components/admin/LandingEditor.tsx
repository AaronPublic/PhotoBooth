"use client";
import { useState } from "react";
import { Btn, Card, Field, Input, SectionTitle } from "@/components/admin/kit";
import { Welcome } from "@/components/guest/Steps";
import { Landing, resolveLanding } from "@/lib/landing";
import { supabase } from "@/lib/supabase";

const AREA = "w-full rounded-xl border border-field bg-surface px-3.5 py-2.5 text-[15px] leading-6 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15";
const lines = (t: string, sep: RegExp) => t.split(sep).map((s) => s.trim()).filter(Boolean);

/** Longest side 1200px, so a phone photo does not make guests wait. PNG stays PNG to keep transparency. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1200 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not read that image."))), type, 0.85));
}

type PhotoKey = "photoUrl" | "helloPhoto" | "waitingPhoto" | "thanksPhoto" | "galleryPhoto";
const stamp = () => Date.now();

export function LandingEditor(p: { eventId: string; raw: unknown; names: string; dateText: string; onSaved: (l: Landing) => void; flash: (t: string) => void }) {
  const ready = p.raw !== undefined; // false until migration 008 has run
  const [l, setL] = useState(() => resolveLanding(p.raw));
  const [message, setMessage] = useState(() => l.message.join("\n\n"));
  const [steps, setSteps] = useState(() => l.steps.join("\n"));
  const [busy, setBusy] = useState("");
  const set = (patch: Partial<Landing>) => setL((x) => ({ ...x, ...patch }));
  const draft: Landing = { ...l, message: lines(message, /\n\s*\n/), steps: lines(steps, /\n/) };

  async function upload(key: PhotoKey, file?: File) {
    if (!file) return;
    setBusy(key);
    try {
      const blob = await shrink(file);
      const path = `${p.eventId}/landing-${key}-${stamp()}.${blob.type === "image/png" ? "png" : "jpg"}`;
      const bucket = supabase().storage.from("designs");
      const { error } = await bucket.upload(path, blob, { contentType: blob.type });
      if (error) throw error;
      set({ [key]: bucket.getPublicUrl(path).data.publicUrl });
      p.flash("Photo added. Press Save to show it to guests.");
    } catch (e) {
      p.flash((e as Error).message);
    }
    setBusy("");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy("save");
    const { error } = await supabase().from("events").update({ landing: draft }).eq("id", p.eventId);
    setBusy("");
    if (error) return p.flash(error.message);
    p.onSaved(draft);
    p.flash("Saved. Guests see it the next time they scan.");
  }

  const text = (key: "eyebrow" | "greeting" | "stepsTitle" | "tip" | "closing" | "credit" | "helloText", label: string, hint?: string) =>
    <Field label={label} hint={hint}><Input value={l[key]} onChange={(e) => set({ [key]: e.target.value })} /></Field>;

  const photo = (key: PhotoKey, label: string) => (
    <div>
      <div className="mb-1.5 text-sm font-semibold">{label}</div>
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {l[key] ? <img src={l[key]} alt="" className="size-16 rounded-xl border border-line object-cover" /> : <span className="flex size-16 items-center justify-center rounded-xl border border-dashed border-field text-xs text-muted">None</span>}
        <label className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-field px-3 text-sm font-semibold hover:bg-paper focus-within:outline focus-within:outline-[3px] focus-within:outline-gold-ink">
          {busy === key ? "Uploading…" : l[key] ? "Change" : "Upload"}
          <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={(e) => { upload(key, e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {l[key] && <button type="button" onClick={() => set({ [key]: "" })} className="h-10 px-2 text-sm text-danger underline underline-offset-4">Remove</button>}
      </div>
    </div>
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card>
        <SectionTitle title="Welcome page" hint="What guests see after scanning your QR code. Leave a box empty to hide it. The child's name and date come from Event details." />
        {!ready && <p role="alert" className="mb-4 rounded-xl bg-danger-tint px-4 py-3 text-sm text-[#6E2525]">Run supabase/migrations/008_event_landing.sql in Supabase first, then reload this page.</p>}
        <form onSubmit={save} className="space-y-4">
          {text("eyebrow", "Line above the name")}
          {photo("photoUrl", "Main photo")}
          {text("greeting", "Greeting")}
          <Field label="Message" hint="Leave a blank line between paragraphs."><textarea rows={6} value={message} onChange={(e) => setMessage(e.target.value)} className={AREA} /></Field>
          <label className="flex items-center gap-2.5 text-sm font-semibold">
            <input type="checkbox" checked={l.messageAlign === "justify"} onChange={(e) => set({ messageAlign: e.target.checked ? "justify" : "left" })} className="size-5 accent-primary" />
            Justify the message (straight edges on both sides)
          </label>
          {text("stepsTitle", "Instructions title")}
          <Field label="Instructions" hint="One step per line. **word** makes it bold."><textarea rows={8} value={steps} onChange={(e) => setSteps(e.target.value)} className={AREA} /></Field>
          {text("tip", "Tip under the instructions")}
          {text("closing", "Closing line")}
          {text("credit", "Small credit at the bottom", "For example, your photographer.")}
          <h3 className="pt-2 font-serif text-xl font-semibold">Other guest screens</h3>
          {photo("helloPhoto", "Photo on the name step")}
          {text("helloText", "Speech bubble beside that photo")}
          <div className="grid gap-4 sm:grid-cols-3">
            {photo("waitingPhoto", "While creating")}
            {photo("thanksPhoto", "Thank-you screen")}
            {photo("galleryPhoto", "Empty gallery")}
          </div>
          <div className="flex justify-end pt-2"><Btn type="submit" disabled={!ready || !!busy}>{busy === "save" ? "Saving…" : "Save welcome page"}</Btn></div>
        </form>
      </Card>
      <div className="lg:sticky lg:top-24">
        <div className="mb-2 text-sm font-semibold">Preview</div>
        <div className="max-h-[75dvh] overflow-y-auto rounded-3xl border border-line bg-ivory shadow-soft">
          <div inert>
          <Welcome landing={draft} names={p.names} dateText={p.dateText} onStart={() => {}} galleryHref="#" />
          </div>
        </div>
      </div>
    </div>
  );
}
