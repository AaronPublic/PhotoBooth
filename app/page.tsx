"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-3xl font-semibold">📸 Wedding Photobooth</h1>
      <p className="text-zinc-500">Ginawang photobooth ang cellphone mo. I-scan ang QR sa mesa o ilagay ang event code.</p>
      <form onSubmit={(e) => { e.preventDefault(); router.push(`/e/${code.trim().toUpperCase()}`); }} className="flex w-full gap-2">
        <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="Event code" className="min-w-0 flex-1 rounded-lg border px-4 py-3 text-center font-mono uppercase" />
        <button className="rounded-lg bg-primary px-5 text-white">Go</button>
      </form>
      <Link href="/admin" className="text-sm text-zinc-500 underline">Couple login</Link>
    </main>
  );
}
