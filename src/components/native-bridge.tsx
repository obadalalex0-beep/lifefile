"use client";
// V mobilnej aplikácii: ťuknutie na upozornenie otvorí správnu stránku.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { listenPushTaps } from "@/lib/native";

export function NativeBridge() {
  const router = useRouter();
  useEffect(() => listenPushTaps((url) => router.push(url)), [router]);
  return null;
}
