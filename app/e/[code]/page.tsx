"use client";
import { useParams } from "next/navigation";
import { GuestFlow } from "@/components/guest/GuestFlow";

export default function GuestPage() {
  const { code } = useParams<{ code: string }>();
  return <GuestFlow code={code} />;
}
