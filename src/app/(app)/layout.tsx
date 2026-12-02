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
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, profile } = await getI18n();
  if (!user) redirect("/login");
  if (!profile?.onboarding_done) redirect("/onboarding");
  const supabase = await createClient();
  const [{ count }, { data: st }] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    supabase.from("user_settings").select("in_app_enabled, notifications_enabled").eq("user_id", user.id).maybeSingle(),
  ]);
  const showBell = st?.in_app_enabled !== false && st?.notifications_enabled !== false;
  const unread = showBell ? count ?? 0 : 0;
  return (
    <LockGate>
      <main className="wrap">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-bg py-2.5">
          <Link href="/" className="text-[15px] font-bold tracking-[2px]">LIFEFILE</Link>
          <div className="flex items-center gap-2">
          {showBell && (
            <Link href="/notifications" aria-label={`Notifications${unread ? ` (${unread})` : ""}`} className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-card" style={{ border: "1px solid var(--line)" }}>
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
