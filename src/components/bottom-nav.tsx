"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/provider";

const ICONS: Record<string, string> = {
  home: "M4 11l8-7 8 7v9H4z",
  payments: "M3 6h18v12H3zM3 10h18",
  calendar: "M4 5h16v15H4zM4 10h16M9 3v4M15 3v4",
  profile: "M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-4 4-6 8-6s7 2 8 6",
};

export function BottomNav() {
  const { t } = useI18n();
  const path = usePathname();
  const items = [
    { href: "/", key: "home", label: t.nav.home },
    { href: "/payments", key: "payments", label: t.nav.payments },
    { href: "/calendar", key: "calendar", label: t.nav.calendar },
    { href: "/profile", key: "profile", label: t.nav.profile },
  ];
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 flex border-t bg-card px-1 pt-2"
      style={{ borderColor: "var(--line)", paddingBottom: "calc(8px + env(safe-area-inset-bottom, 0px))" }}
    >
      {items.map((i) => {
        const active = i.href === "/" ? path === "/" : path.startsWith(i.href);
        return (
          <Link
            key={i.key}
            href={i.href}
            prefetch={true}
            aria-current={active ? "page" : undefined}
            className={`mx-0.5 flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] ${active ? "bg-bg font-semibold text-[color:var(--text)]" : "text-mute"}`}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={ICONS[i.key]} />
            </svg>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
