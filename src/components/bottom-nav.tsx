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
      className="fixed inset-x-0 bottom-0 z-20 border-t"
      style={{
        borderColor: "var(--line)",
        background: "color-mix(in srgb, var(--card) 92%, transparent)",
        backdropFilter: "saturate(1.4) blur(14px)",
        WebkitBackdropFilter: "saturate(1.4) blur(14px)",
        paddingBottom: "calc(6px + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <div className="mx-auto flex max-w-[560px] md:max-w-[720px]">
        {items.map((i) => {
          const active = i.href === "/" ? path === "/" : path.startsWith(i.href);
          return (
            <Link
              key={i.key}
              href={i.href}
              prefetch={true}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center gap-1 pb-1 pt-2.5 text-[11.5px] ${active ? "font-semibold text-ink" : "text-mute"}`}
            >
              {/* jazýček zložky nad aktívnou položkou */}
              <span
                aria-hidden="true"
                className="absolute top-0 h-[4px] w-9 rounded-b-full transition-opacity"
                style={{ background: "var(--ink)", opacity: active ? 1 : 0 }}
              />
              <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.1 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={ICONS[i.key]} />
              </svg>
              {i.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
