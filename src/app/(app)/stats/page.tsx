import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { LOCALES } from "@/i18n/dictionaries";
import { modDicts } from "@/i18n/modules";
import { perMonth, todayStr, addPeriods } from "@/lib/recurrence";
import { daysUntil } from "@/lib/dates";

type Pay = { id: string; series_id: string; period_index: number; title: string; amount: number; currency: string; due_date: string; status: string; category_id: string | null; recurrence_unit: string | null; recurrence_interval: number | null; recurrence_paused: boolean };

function Bars({ items, fmtv }: { items: { l: string; v: number; k?: string }[]; fmtv: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.v));
  return (
    <div className="space-y-2.5">
      {items.map((i) => (
        <div key={i.l}>
          <div className="mb-1 flex justify-between text-sm">
            <span>{i.l}</span>
            <span className="font-semibold">{fmtv(i.v)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full" style={{ background: "var(--soft)" }}>
            <div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.round((i.v / max) * 100))}%`, background: i.k ? `var(--k-${i.k})` : "var(--ink)" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default async function StatsPage() {
  const { lang, profile } = await getI18n();
  const m = modDicts[lang];
  const locale = LOCALES[lang];
  const cur = profile?.currency?.trim() || "EUR";
  const money = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);
  const supabase = await createClient();

  const [p, tx, subs, ins, cats, veh, things, docs, maint] = await Promise.all([
    supabase.from("payments").select("id, series_id, period_index, title, amount, currency, due_date, status, category_id, recurrence_unit, recurrence_interval, recurrence_paused").neq("status", "cancelled"),
    supabase.from("payment_transactions").select("payment_id, amount_paid, paid_on"),
    supabase.from("subscriptions").select("name, price, billing_unit, billing_interval, next_payment_date, status"),
    supabase.from("insurances").select("insurer, type, premium, premium_frequency, renewal_date, status"),
    supabase.from("categories").select("id, names").eq("kind", "payment"),
    supabase.from("vehicles").select("id", { count: "exact", head: true }),
    supabase.from("warranties").select("id", { count: "exact", head: true }),
    supabase.from("documents").select("id", { count: "exact", head: true }),
    supabase.from("vehicle_maintenance").select("kind, due_date, completed_at").is("completed_at", null),
  ]);
  const pays = (p.data ?? []) as Pay[];
  const txs = (tx.data ?? []) as { payment_id: string; amount_paid: number; paid_on: string }[];
  const today = todayStr();
  const ym = today.slice(0, 7);
  const y = today.slice(0, 4);

  // Pravidelné výdavky: posledná položka každej opakovanej série + aktívne predplatné + poistenie
  const latest = new Map<string, Pay>();
  for (const r of pays) if (r.recurrence_unit && !r.recurrence_paused) {
    const o = latest.get(r.series_id);
    if (!o || o.period_index < r.period_index) latest.set(r.series_id, r);
  }
  const regPay = [...latest.values()].reduce((s, r) => s + perMonth(Number(r.amount), r.recurrence_unit, r.recurrence_interval), 0);
  const activeSubs = (subs.data ?? []).filter((s) => s.status === "active");
  const regSubs = activeSubs.reduce((s, r) => s + perMonth(Number(r.price), r.billing_unit, r.billing_interval), 0);
  const insYear = (r: { premium: number | null; premium_frequency: string | null }) => {
    const v = Number(r.premium) || 0;
    const f = r.premium_frequency ?? "year";
    return f === "month" ? v * 12 : f === "quarter" ? v * 4 : f === "half" ? v * 2 : v;
  };
  const activeIns = (ins.data ?? []).filter((i) => i.status !== "ended");
  const regIns = activeIns.reduce((s, r) => s + insYear(r) / 12, 0);
  const regular = regPay + regSubs + regIns;

  const paidMonth = txs.filter((x) => x.paid_on.startsWith(ym)).reduce((s, x) => s + Number(x.amount_paid), 0);
  const paidYear = txs.filter((x) => x.paid_on.startsWith(y)).reduce((s, x) => s + Number(x.amount_paid), 0);
  const openNow = pays.filter((r) => r.status !== "paid").reduce((s, r) => s + Number(r.amount), 0);

  const catName = (id: string | null) => {
    const c = (cats.data ?? []).find((c) => c.id === id);
    return c ? (c.names as Record<string, string>)[lang] ?? (c.names as Record<string, string>).sk : m.stats.other;
  };
  const byCat = new Map<string, number>();
  for (const x of txs) if (x.paid_on.startsWith(y)) {
    const pay = pays.find((r) => r.id === x.payment_id);
    const k = catName(pay?.category_id ?? null);
    byCat.set(k, (byCat.get(k) ?? 0) + Number(x.amount_paid));
  }
  const months = Array.from({ length: 6 }, (_, i) => addPeriods(`${ym}-01`, "month", 1, i - 5).slice(0, 7));
  const byMonth = months.map((mo) => ({
    l: new Date(`${mo}-15`).toLocaleDateString(locale, { month: "long", year: "numeric" }),
    v: txs.filter((x) => x.paid_on.startsWith(mo)).reduce((s, x) => s + Number(x.amount_paid), 0),
  }));

  // Najbližších 30 dní naprieč modulmi
  const kinds = m.veh.kind as Record<string, string>;
  const upcoming = [
    ...pays.filter((r) => r.status !== "paid").map((r) => ({ d: r.due_date, l: r.title, v: money(Number(r.amount)), href: "/payments" })),
    ...activeSubs.filter((s) => s.next_payment_date).map((s) => ({ d: s.next_payment_date as string, l: s.name, v: money(Number(s.price)), href: "/subscriptions" })),
    ...activeIns.filter((i) => i.renewal_date).map((i) => ({ d: i.renewal_date as string, l: `${(m.ins.types as Record<string, string>)[i.type] ?? i.type} · ${i.insurer}`, v: "", href: "/insurance" })),
    ...(maint.data ?? []).map((x) => ({ d: x.due_date, l: kinds[x.kind] ?? x.kind, v: "", href: "/vehicles" })),
  ]
    .filter((u) => daysUntil(u.d) <= 30)
    .sort((a, b) => a.d.localeCompare(b.d));

  const empty = pays.length === 0 && activeSubs.length === 0 && activeIns.length === 0;

  return (
    <>
      <h1 className="h1">{m.stats.title}</h1>
      {empty && <div className="card text-sm text-mute">{m.stats.nothing}</div>}

      <div className="folder mt-7 p-[18px]" style={{ background: "var(--k-stats-bg)" }}>
        <div className="text-[15px] font-semibold" style={{ color: "var(--k-stats)" }}>{m.stats.monthly}</div>
        <div className="mt-1 text-[40px] font-bold leading-none" style={{ letterSpacing: "-0.03em" }}>{money(regular)}</div>
        <div className="mt-2 text-[13px] leading-snug" style={{ color: "color-mix(in srgb, var(--text) 70%, transparent)" }}>{m.stats.monthlyNote}</div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {[
          { l: m.stats.paidMonth, v: paidMonth },
          { l: m.stats.paidYear, v: paidYear },
          { l: m.stats.openNow, v: openNow },
        ].map((s) => (
          <div key={s.l} className="rounded-[16px] bg-card p-3" style={{ border: "1px solid var(--line)" }}>
            <div className="text-[19px] font-bold" style={{ letterSpacing: "-0.02em" }}>{money(s.v)}</div>
            <div className="mt-0.5 text-[12px] leading-tight text-mute">{s.l}</div>
          </div>
        ))}
      </div>

      {regular > 0 && (
        <div className="card">
          <h2 className="h2">{m.stats.split}</h2>
          <Bars
            fmtv={money}
            items={[
              { l: m.m.payments, v: regPay, k: "payments" },
              { l: m.m.subscriptions, v: regSubs, k: "subscriptions" },
              { l: m.m.insurance, v: regIns, k: "insurance" },
            ].filter((i) => i.v > 0)}
          />
        </div>
      )}

      {byCat.size > 0 && (
        <div className="card">
          <h2 className="h2">{m.stats.byCategory}</h2>
          <Bars fmtv={money} items={[...byCat.entries()].map(([l, v]) => ({ l, v })).sort((a, b) => b.v - a.v)} />
        </div>
      )}

      {txs.length > 0 && (
        <div className="card">
          <h2 className="h2">{m.stats.byMonth}</h2>
          <Bars fmtv={money} items={byMonth} />
        </div>
      )}

      <div className="card">
        <h2 className="h2">{m.stats.upcoming}</h2>
        {upcoming.length === 0 && <p className="py-2 text-sm text-mute">{m.g.none}</p>}
        {upcoming.slice(0, 12).map((u, i) => {
          const n = daysUntil(u.d);
          const tone = n < 0 ? "text-bad" : n <= 7 ? "text-warn" : "text-ok";
          return (
            <Link key={i} href={u.href} className="row">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-medium">{u.l}</div>
                {u.v && <div className="text-xs text-mute">{u.v}</div>}
              </div>
              <span className={`pill ${tone}`}>{n === 0 ? m.g.today : n < 0 ? m.g.daysAgo.replace("{n}", String(-n)) : m.g.inDays.replace("{n}", String(n))}</span>
            </Link>
          );
        })}
      </div>

      <div className="card">
        <h2 className="h2">{m.stats.counts}</h2>
        {[
          { l: m.m.subscriptions, v: activeSubs.length, h: "/subscriptions" },
          { l: m.m.insurance, v: activeIns.length, h: "/insurance" },
          { l: m.m.vehicles, v: veh.count ?? 0, h: "/vehicles" },
          { l: m.m.documents, v: docs.count ?? 0, h: "/documents" },
          { l: m.m.things, v: things.count ?? 0, h: "/things" },
        ].map((c) => (
          <Link key={c.l} href={c.h} className="row">
            <span className="flex-1 text-[15px]">{c.l}</span>
            <span className="font-semibold">{c.v}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
