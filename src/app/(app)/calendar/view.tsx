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

  const chipStyle = (e: CalEvent) => ({
    background: `var(--k-${e.kind}-bg)`,
    borderColor: `var(--k-${e.kind})`,
    color: "var(--text)",
    opacity: e.state === "projected" ? 0.6 : 1,
    textDecoration: e.state === "paid" ? "line-through" : undefined,
  });

  return (
    <>
      <h1 className="h1">{m.cal.title}</h1>
      <div className="card" style={{ padding: 12 }}>
        <div className="mb-2 flex items-center justify-between">
          <Link href={`/calendar?m=${prev}`} className="flex h-10 w-11 items-center justify-center rounded-xl text-lg" style={{ border: "1px solid var(--line)" }} aria-label="‹">‹</Link>
          <div className="text-center">
            <div className="text-[17px] font-bold">{title}</div>
            {!today.startsWith(month) && <Link href="/calendar" className="text-xs text-mute underline">{m.cal.today}</Link>}
          </div>
          <Link href={`/calendar?m=${next}`} className="flex h-10 w-11 items-center justify-center rounded-xl text-lg" style={{ border: "1px solid var(--line)" }} aria-label="›">›</Link>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-mute">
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
                className="flex min-h-[76px] min-w-0 flex-col items-stretch rounded-[10px] bg-transparent p-1 text-left md:min-h-[92px]"
                style={{ border: isSel ? "2px solid var(--ink)" : "1px solid var(--line)", padding: isSel ? 3 : 4 }}
              >
                <span className={`text-[13px] ${isToday ? "font-bold underline underline-offset-2" : "font-semibold"}`}>{Number(d.slice(8))}</span>
                {es.slice(0, 2).map((e, j) => (
                  <span key={j} className="chip" style={chipStyle(e)}>{e.title}</span>
                ))}
                {es.length > 2 && <span className="mt-0.5 text-[10px] text-mute">{fmt(m.cal.more, { n: es.length - 2 })}</span>}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[11.5px] text-mute">
          {(["payments", "subscriptions", "insurance", "vehicles", "things", "documents"] as const).map((k) => (
            <span key={k} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: `var(--k-${k})` }} />
              {(m.m as Record<string, string>)[k]}
            </span>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 className="h2">{new Date(`${sel}T12:00:00`).toLocaleDateString(LOCALES[lang], { weekday: "long", day: "numeric", month: "long" })}</h2>
        {dayEvents.length === 0 && <p className="py-2 text-sm text-mute">{events.length === 0 ? m.cal.monthEmpty : m.cal.empty}</p>}
        {dayEvents.map((e, i) => (
          <Link key={i} href={e.href} className="row">
            <span className="h-9 w-1 flex-none rounded-full" style={{ background: `var(--k-${e.kind})` }} />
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
