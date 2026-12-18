"use client";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAdminAuth } from "@/components/admin/kit";
import { Designer } from "@/components/admin/designer/Designer";
import { Caption } from "@/lib/canvas";
import { coupleOf, shortDate } from "@/lib/event";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { supabase } from "@/lib/supabase";
import { blankSpec, cleanSpec, Spec, specFromBuiltin } from "@/lib/template";

type Loaded = { caption: Caption; name: string; spec: Spec; published: boolean };

function DesignerPage() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { ready, uid } = useAdminAuth();
  const [templateId, setTemplateId] = useState<string | null>(params.get("t"));
  const [data, setData] = useState<Loaded | null>(null);
  const [err, setErr] = useState("");
  const from = params.get("from");

  useEffect(() => {
    if (ready && !uid) router.replace("/admin");
  }, [ready, uid, router]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      const { data: ev } = await sb.from("events").select("name,couple_names,hashtag,event_date").eq("id", id).single();
      if (!ev) return setErr("Event not found.");
      const caption: Caption = { names: coupleOf(ev), date: shortDate(ev.event_date), hashtag: ev.hashtag };
      if (templateId) {
        const { data: t } = await sb.from("templates").select("name,spec,published").eq("id", templateId).single();
        const spec = cleanSpec(t?.spec);
        if (!t || !spec) return setErr("That template could not be loaded.");
        return setData({ caption, name: t.name, spec, published: t.published });
      }
      const [lid, fid] = (from ?? "").split(":");
      const layout = LAYOUTS.find((l) => l.id === lid), frame = FRAMES.find((f) => f.id === fid);
      setData({ caption, name: layout && frame ? `${layout.name} · ${frame.name} (custom)` : "New template", spec: layout && frame ? specFromBuiltin(layout, frame) : blankSpec(600, 1800, 4), published: false });
    })();
    // load once per template id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, id]);

  if (err) return <main className="flex min-h-dvh items-center justify-center p-8 text-center text-lg text-muted">{err}</main>;
  if (!data) return <div className="flex min-h-dvh items-center justify-center bg-ivory text-muted" aria-busy="true">Loading designer…</div>;
  return (
    <Designer eventId={id} templateId={templateId} initialName={data.name} initialSpec={data.spec} initialPublished={data.published} caption={data.caption}
      onSaved={(newId) => { setTemplateId(newId); router.replace(`/admin/${id}/designer?t=${newId}`); }} />
  );
}

export default function Page() {
  return <Suspense fallback={<div className="min-h-dvh bg-ivory" />}><DesignerPage /></Suspense>;
}
