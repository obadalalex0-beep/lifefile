"use client";
import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { addPeriods, todayStr } from "@/lib/recurrence";
import { useMod, useMoney } from "@/components/record-module";

export type CalEvent = {
  date: string;
  title: string;
  kind: "payments" | "subscriptions" | "insurance" | "vehicles" | "things" | "documents";
  href: string;
  amount?: number;
  currency?: string;
  state: "open" | "paid" | "projected";
};

export function CalendarView({ month, events }: { month: string; events: CalEvent[] }) {
  const { lang } = useI18n();
  const m = useMod();
  const money = useMoney();
  const today = todayStr();
  const first = `${month}-01`;
  const [sel, setSel] = useState<string>(today.startsWith(month) ? today : first);

  const daysInMonth = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
  const lead = (new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1, 1)).getUTCDay() + 6) % 7; // pondelok = 0
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => addPeriods(first, "day", 1, i))];
  while (cells.length % 7) cells.push(null);

  const byDay = new Map<string, CalEvent[]>();
  for (const e of events) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const prev = addPeriods(first, "month", 1, -1).slice(0, 7);
  const next = addPeriods(first, "month", 1, 1).slice(0, 7);
  const title = new Date(`${first}T12:00:00`).toLocaleDateString(LOCALES[lang], { month: "long", year: "numeric" });

  const tone = (e: CalEvent) =>
    e.state === "paid" ? "text-ok" : e.state === "projected" ? "text-mute" : e.date < today ? "text-bad" : e.date <= addPeriods(today, "day", 1, 7) ? "text-warn" : "";

  const dayEvents = byDay.get(sel) ?? [];

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h1 className="h1 capitalize">{title}</h1>
        <div className="flex gap-1.5">
          <Link href={`/calendar?m=${prev}`} className="obtn" style={{ width: 40, marginTop: 0, padding: "8px 0" }} aria-label="‹">‹</Link>
          {!today.startsWith(month) && (
            <Link href="/calendar" className="obtn" style={{ width: "auto", marginTop: 0, padding: "8px 12px" }}>{m.cal.today}</Link>
          )}
          <Link href={`/calendar?m=${next}`} className="obtn" style={{ width: 40, marginTop: 0, padding: "8px 0" }} aria-label="›">›</Link>
        </div>
      </div>

      <div className="card" style={{ padding: 8 }}>
        <div className="grid grid-cols-7 gap-px text-center text-[11px] uppercase tracking-wide text-mute">
          {m.cal.days.map((d) => <div key={d} className="py-1.5">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <div key={i} />;
            const es = byDay.get(d) ?? [];
            const isSel = d === sel;
            const isToday = d === today;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSel(d)}
                aria-pressed={isSel}
                className={`flex min-h-[64px] flex-col items-stretch rounded-lg p-1 text-left md:min-h-[84px] ${isSel ? "bg-ink text-bg" : "bg-transparent"}`}
                style={{ border: `1px solid ${isToday && !isSel ? "var(--ink)" : "var(--line)"}` }}
              >
                <span className={`text-[12px] ${isToday ? "font-bold" : ""}`}>{Number(d.slice(8))}</span>
                {es.slice(0, 2).map((e, j) => (
                  <span key={j} className={`truncate text-[9.5px] leading-[1.25] md:text-[11px] ${isSel ? "" : tone(e)}`}>{e.title}</span>
                ))}
                {es.length > 2 && <span className={`text-[9.5px] ${isSel ? "" : "text-mute"}`}>{fmt(m.cal.more, { n: es.length - 2 })}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="card">
        <h2 className="h2">{new Date(`${sel}T12:00:00`).toLocaleDateString(LOCALES[lang], { weekday: "long", day: "numeric", month: "long" })}</h2>
        {dayEvents.length === 0 && <p className="py-2 text-sm text-mute">{events.length === 0 ? m.cal.monthEmpty : m.cal.empty}</p>}
        {dayEvents.map((e, i) => (
          <Link key={i} href={e.href} className="row">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium">{e.title}</div>
              <div className="text-xs text-mute">
                {(m.m as Record<string, string>)[e.kind]}
                {e.amount !== undefined ? ` · ${money(e.amount, e.currency)}` : ""}
              </div>
            </div>
            {e.state !== "open" && <span className={`pill ${tone(e)}`}>{e.state === "paid" ? m.cal.paid : m.cal.projected}</span>}
          </Link>
        ))}
      </div>
    </>
  );
}
