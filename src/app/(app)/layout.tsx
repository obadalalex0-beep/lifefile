import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getI18n } from "@/i18n/server";
import { BottomNav } from "@/components/bottom-nav";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, profile } = await getI18n();
  if (!user) redirect("/login");
  if (!profile?.onboarding_done) redirect("/onboarding");
  return (
    <>
      <main className="wrap">
        <div className="sticky top-0 z-10 bg-bg py-2.5">
          <div className="text-[15px] font-bold tracking-[2px]">LIFEFILE</div>
        </div>
        {children}
      </main>
      <BottomNav />
    </>
  );
}
