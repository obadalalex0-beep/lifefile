import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getI18n } from "@/i18n/server";
import Link from "next/link";
import { BottomNav } from "@/components/bottom-nav";
import { HeaderControls } from "@/components/header-controls";
import { Fab } from "@/components/fab";
import { InvitePickup } from "@/components/invite-pickup";
import { LockGate } from "@/components/lock-gate";
import { NativeBridge } from "@/components/native-bridge";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, profile, showBell, unread } = await getI18n();
  if (!user) redirect("/login");
  if (!profile?.onboarding_done) redirect("/onboarding");
  return (
    <LockGate>
      <main className="wrap">
        <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between px-4 py-2.5" style={{ background: "color-mix(in srgb, var(--bg) 88%, transparent)", backdropFilter: "saturate(1.4) blur(12px)", WebkitBackdropFilter: "saturate(1.4) blur(12px)" }}>
          <Link href="/" className="flex items-center gap-2 text-[16px] font-extrabold tracking-[.06em]">
            <svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true">
              <path d="M1 4.5A2.5 2.5 0 013.5 2H8l2 2.2h8.5A2.5 2.5 0 0121 6.7v8.8a2.5 2.5 0 01-2.5 2.5h-15A2.5 2.5 0 011 15.5z" fill="var(--ink)" />
            </svg>
            LIFEFILE
          </Link>
          <div className="flex items-center gap-2">
          {showBell && (
            <Link href="/notifications" aria-label={`Notifications${unread ? ` (${unread})` : ""}`} className="relative flex h-10 w-10 items-center justify-center rounded-[14px] bg-card" style={{ border: "1px solid var(--line)" }}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9a6 6 0 1112 0c0 5 2 6.5 2 6.5H4S6 14 6 9zM10 19a2 2 0 004 0" />
              </svg>
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-bad px-1 text-[10px] font-bold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
          )}
          <HeaderControls userId={user.id} />
          </div>
        </div>
        {children}
      </main>
      <InvitePickup />
      <NativeBridge />
      <Fab />
      <BottomNav />
    </LockGate>
  );
}
