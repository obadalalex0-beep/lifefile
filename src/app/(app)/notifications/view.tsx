"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { daysUntil, formatDate } from "@/lib/dates";
import { useMod } from "@/components/record-module";

export type Note = { id: string; entity_type: string; subkind: string | null; title: string; due_date: string; offset_days: number; href: string; read_at: string | null; created_at: string };

export function NotificationsView({ notes }: { notes: Note[] }) {
  const { lang } = useI18n();
  const m = useMod();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const unread = notes.filter((n) => !n.read_at);

  async function markAll() {
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    router.refresh();
  }
  async function open(n: Note) {
    if (!n.read_at) await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", n.id);
  }
  const what = (n: Note) =>
    n.entity_type === "vehicle"
      ? `${(m.veh.kind as Record<string, string>)[n.subkind ?? "other"] ?? n.subkind} · ${n.title}`
      : n.entity_type === "insurance"
        ? `${(m.ins.types as Record<string, string>)[n.subkind ?? "other"] ?? m.ntf.kind.insurance} · ${n.title}`
        : `${(m.ntf.kind as Record<string, string>)[n.entity_type]}: ${n.title}`;
  const when = (n: Note) => {
    const d = daysUntil(n.due_date);
    return d < 0 ? fmt(m.g.daysAgo, { n: -d }) : d === 0 ? m.g.today : d === 1 ? m.ntf.tomorrow : fmt(m.g.inDays, { n: d });
  };

  return (
    <>
      <h1 className="h1">{m.ntf.title}</h1>
      {unread.length > 0 && (
        <button type="button" className="text-sm text-mute underline" onClick={markAll}>{m.ntf.markAll}</button>
      )}
      <div className="card">
        {notes.length === 0 && <p className="py-4 text-center text-sm text-mute">{m.ntf.empty}</p>}
        {notes.map((n) => {
          const d = daysUntil(n.due_date);
          const tone = d < 0 ? "text-bad" : d <= 3 ? "text-warn" : "text-ok";
          return (
            <Link key={n.id} href={n.href} onClick={() => open(n)} className="row">
              <span className="h-2 w-2 flex-none rounded-full" style={{ background: n.read_at ? "transparent" : "var(--ink)" }} />
              <div className="min-w-0 flex-1">
                <div className={`truncate text-[15px] ${n.read_at ? "" : "font-semibold"}`}>{what(n)}</div>
                <div className="text-xs text-mute">{formatDate(n.due_date, LOCALES[lang])}</div>
              </div>
              <span className={`pill ${tone}`}>{when(n)}</span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
