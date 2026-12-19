"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BOOTH } from "@/config/booth";
import { Caption, canvasToBlob, composeStrip } from "@/lib/composeStrip";
import { coupleOf, EventInfo, formatDate, shortDate } from "@/lib/event";
import { FilterId } from "@/lib/filters";
import { resolveLanding } from "@/lib/landing";
import { Frame, frameFromDesign, FRAMES, getFrame } from "@/lib/frames";
import { getLayout, Layout, LAYOUTS } from "@/lib/layouts";
import { cleanSpec, renderSpec, Spec, templateLayout } from "@/lib/template";
import { makeThumb } from "@/lib/signedUrls";
import { ensureAnonymousSession, supabase } from "@/lib/supabase";
import { CameraStage } from "./CameraStage";
import { Processing, Review, Success, UploadFailed } from "./Results";
import { InAppScreen, LayoutStep, NameStep, Welcome } from "./Steps";

type Step = "welcome" | "inapp" | "name" | "layout" | "camera" | "processing" | "failed" | "review" | "success";
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|MicroMessenger|Snapchat|TikTok/i;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function GuestFlow({ code }: { code: string }) {
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [frames, setFrames] = useState<Frame[]>(FRAMES);
  const [templates, setTemplates] = useState<{ id: string; name: string; spec: Spec }[]>([]);
  const [step, setStep] = useState<Step>("welcome");
  const [name, setName] = useState("");
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);
  const [layoutId, setLayoutId] = useState("strip4");
  const [filter, setFilter] = useState<FilterId>("original");
  const [raw, setRaw] = useState<HTMLCanvasElement[]>([]);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [stripId, setStripId] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const [composed, setComposed] = useState<HTMLCanvasElement | null>(null);
  const userId = useRef("");

  const layouts = useMemo<Layout[]>(() => {
    const allowed = LAYOUTS.filter((l) => event?.layout_ids?.includes(l.id));
    const custom = templates.map((t) => templateLayout(t.id, t.name, t.spec));
    return [...(allowed.length || !custom.length ? (allowed.length ? allowed : LAYOUTS) : []), ...custom];
  }, [event, templates]);
  const specs = useMemo(() => Object.fromEntries(templates.map((t) => [`tpl:${t.id}`, t.spec])), [templates]);
  const isTpl = layoutId.startsWith("tpl:");
  const layout = layouts.find((l) => l.id === layoutId) ?? getLayout(layoutId);
  const frame = getFrame(frames, event?.frame_id);
  const caption: Caption = useMemo(() => event ? { names: coupleOf(event), date: shortDate(event.event_date), hashtag: event.hashtag } : { names: "", date: "", hashtag: "" }, [event]);

  // Only joined guests can read the event's designs (RLS), so call this after joining.
  const loadDesigns = useCallback(async (ev: EventInfo) => {
    const sb = supabase();
    const { data: rows } = await sb.from("designs").select("id,name,background_url,text_color").eq("event_id", ev.id);
    if (rows?.length) setFrames([...FRAMES, ...rows.map(frameFromDesign)]);
    const { data: tp } = await sb.from("templates").select("id,name,spec").eq("event_id", ev.id).eq("published", true).order("created_at");
    const tpl = ((tp ?? []) as { id: string; name: string; spec: unknown }[]).flatMap((r) => { const sp = cleanSpec(r.spec); return sp && sp.items.some((i) => i.kind === "slot") ? [{ id: r.id, name: r.name, spec: sp }] : []; });
    setTemplates(tpl);
    if (!LAYOUTS.some((l) => ev.layout_ids.includes(l.id)) && tpl.length) setLayoutId((cur) => (cur.startsWith("tpl:") ? cur : `tpl:${tpl[0].id}`));
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const user = await ensureAnonymousSession();
        userId.current = user.id;
        const sb = supabase();
        const { data, error } = await sb.rpc("get_event_by_code", { p_code: code });
        if (error || !data?.length) throw new Error("Hindi mahanap ang event. Check the code on your table card.");
        const ev = data[0] as EventInfo;
        if (!ev.layout_ids.includes("strip4") && !ev.layout_ids.includes("portrait") && !ev.layout_ids.includes("square")) setLayoutId("strip4");
        else if (!ev.layout_ids.includes("strip4")) setLayoutId(ev.layout_ids.find((id) => LAYOUTS.some((l) => l.id === id)) ?? "strip4");
        const saved = localStorage.getItem(BOOTH.nameKey) ?? "";
        const { data: g } = await sb.from("guests").select("display_name").eq("event_id", ev.id).eq("user_id", user.id).maybeSingle();
        if (g) { setName(g.display_name === "Guest" ? saved : g.display_name); setJoined(true); } else setName(saved);
        if (g) await loadDesigns(ev);
        setEvent(ev);
      } catch (e) {
        setLoadErr((e as Error).message);
      }
    })();
  }, [code, loadDesigns]);

  async function join(n: string) {
    setBusy(true);
    const clean = n.trim() || "Guest";
    const { error } = await supabase().rpc("join_event", { p_code: code, p_name: clean });
    if (error) { setBusy(false); setLoadErr(error.message); return false; }
    if (event) await loadDesigns(event);
    setBusy(false);
    try { if (n.trim()) localStorage.setItem(BOOTH.nameKey, clean); else localStorage.removeItem(BOOTH.nameKey); } catch { /* private mode */ }
    setJoined(true);
    return true;
  }

  function start() {
    if (IN_APP.test(navigator.userAgent)) return setStep("inapp");
    afterWelcome();
  }
  const afterWelcome = () => { setStep(joined && name ? "layout" : "name"); };

  async function nameDone(skip: boolean) {
    if (skip) setName("");
    if (await join(skip ? "" : name)) setStep("layout");
  }

  const upload = useCallback(async (): Promise<boolean> => {
    if (!event || !composed) return false;
    const sb = supabase();
    const stamp = Date.now();
    const base = `${event.id}/${userId.current}`;
    try {
      if (!joined) await join(name);
      setProgressLabel("Uploading your photo");
      const stripPath = `${base}/${stamp}-strip.jpg`;
      const up = await sb.storage.from("photos").upload(stripPath, await canvasToBlob(composed), { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const thumbPath = `${base}/${stamp}-thumb.jpg`;
      const th = await sb.storage.from("photos").upload(thumbPath, await makeThumb(composed), { contentType: "image/jpeg" });
      setProgress(65);
      const rawPaths: string[] = [];
      for (let i = 0; i < raw.length; i++) {
        const p = `${base}/${stamp}-raw${i}.jpg`;
        const r = await sb.storage.from("photos").upload(p, await canvasToBlob(raw[i], "image/jpeg", 0.9), { contentType: "image/jpeg" });
        if (r.error) throw r.error;
        rawPaths.push(p);
        setProgress(65 + ((i + 1) / raw.length) * 30);
      }
      const { data, error } = await sb.from("strips").insert({
        event_id: event.id, guest_user_id: userId.current, layout_id: layoutId, design_id: isTpl ? layoutId : frame.id, frame_id: isTpl ? null : frame.id, filter_id: filter,
        raw_paths: rawPaths, strip_path: stripPath, thumb_path: th.error ? null : thumbPath, guest_name: name.trim() || "Guest", shared: false,
      }).select("id").single();
      if (error) throw error;
      setStripId(data.id);
      setProgress(100);
      return true;
    } catch {
      return false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, composed, raw, layoutId, isTpl, frame.id, filter, name, joined]);

  async function finish(photos: HTMLCanvasElement[]) {
    setRaw(photos);
    setShared(false);
    setStripId(null);
    setStep("processing");
    setComposed(null);
    setProgress(8);
    setProgressLabel("Placing your photos");
    const c = document.createElement("canvas");
    const tpl = isTpl ? templates.find((t) => `tpl:${t.id}` === layoutId) : null;
    if (tpl) await renderSpec(c, tpl.spec, { photos, filter, caption });
    else await composeStrip(c, layout, frame, filter, photos, caption);
    setComposed(c);
    setProgress(40);
  }

  // After compose finishes (raw set + composed ready), upload with automatic retries.
  const uploading = useRef(false);
  useEffect(() => {
    if (step !== "processing" || !composed || uploading.current) return;
    uploading.current = true;
    (async () => {
      for (const delay of [0, 2000, 5000]) {
        if (delay) await wait(delay);
        if (await upload()) { uploading.current = false; setStep("review"); return; }
      }
      uploading.current = false;
      setStep("failed");
    })();
  }, [step, composed, upload]);

  async function retryUpload() {
    setBusy(true);
    const ok = await upload();
    setBusy(false);
    if (ok) setStep("review");
  }

  async function save() {
    if (!composed) return;
    const blob = await canvasToBlob(composed);
    const file = new File([blob], "christening-photobooth.jpg", { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch { /* cancelled */ }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "christening-photobooth.jpg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  async function addToGallery() {
    if (!stripId) return;
    setBusy(true);
    const { error } = await supabase().rpc("set_strip_shared", { p_id: stripId, p_shared: true });
    setBusy(false);
    if (!error) { setShared(true); setStep("success"); }
  }

  if (loadErr) return <main className="mx-auto flex min-h-dvh max-w-sm items-center justify-center p-8 text-center text-lg">{loadErr}</main>;
  if (!event) return <main className="mx-auto flex min-h-dvh items-center justify-center text-muted">Loading…</main>;

  const names = coupleOf(event);
  const landing = resolveLanding(event.landing);
  const galleryHref = `/e/${code}/gallery`;

  switch (step) {
    case "welcome":
      return <Welcome landing={landing} names={names} dateText={formatDate(event.event_date)} onStart={start} galleryHref={galleryHref} />;
    case "inapp":
      return <InAppScreen onBack={() => setStep("welcome")} onContinueAnyway={afterWelcome} />;
    case "name":
      return <NameStep photo={landing.helloPhoto} hello={landing.helloText} value={name} onChange={setName} busy={busy} onBack={() => setStep("welcome")} onContinue={() => nameDone(false)} onSkip={() => nameDone(true)} />;
    case "layout":
      return <LayoutStep layouts={layouts} specs={specs} caption={caption} value={layoutId} onChange={setLayoutId} onBack={() => setStep(joined && name ? "welcome" : "name")} onContinue={() => setStep("camera")} />;
    case "camera":
      return <CameraStage layout={layout} frameName={isTpl ? "Custom design" : frame.name} names={names} hashtag={event.hashtag} dateText={shortDate(event.event_date)} seconds={BOOTH.countdownSeconds} filter={filter} onFilter={setFilter} onClose={() => setStep("layout")} onDone={finish} />;
    case "processing":
      return <Processing photo={landing.waitingPhoto} progress={progress} label={progressLabel} />;
    case "failed":
      return <UploadFailed composed={composed} busy={busy} onRetry={retryUpload} onSave={save} onLater={() => setStep("review")} />;
    case "review":
      return <Review source={composed} shared={shared} uploaded={!!stripId} busy={busy} onSave={save} onShare={save} onGallery={addToGallery} onRetake={() => setStep("camera")} />;
    case "success":
      return <Success photo={landing.thanksPhoto} names={names} hashtag={event.hashtag} shared={shared} galleryHref={galleryHref} onAnother={() => setStep("layout")} />;
  }
}
