"use client";
// Ak používateľ prišiel cez pozvánku pred prihlásením, po prihlásení ju dokončíme.
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function InvitePickup() {
  const router = useRouter();
  useEffect(() => {
    try {
      const t = localStorage.getItem("lf_invite");
      if (t) router.replace(`/join?t=${encodeURIComponent(t)}`);
    } catch {}
  }, [router]);
  return null;
}
