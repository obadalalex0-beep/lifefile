import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { LOCALES, fmt } from "@/i18n/dictionaries";

type PaymentRow = { id: string; title: string; amount: number | string; currency: string; due_date: string; status: string };

function daysUntil(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const due = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((due - today) / 86400000);
}

export default async function DashboardPage() {
  const { lang, dict: t, user, profile } = await getI18n();
  const supabase = await createClient();

  const [payments, docs, subs] = await Promise.all([
    supabase
      .from("payments")
      .select("id, title, amount, currency, due_date, status")
      .in("status", ["unpaid", "partial", "overdue"])
      .order("due_date", { ascending: true })
      .limit(10),
    supabase.from("documents").select("id", { count: "exact", head: true }),
    supabase.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "active"),
  ]);

  const rows: PaymentRow[] = payments.data ?? [];
  const soon = rows.filter((r) => daysUntil(r.due_date) <= 14).length;
  const name = profile?.display_name || user?.email?.split("@")[0] || "";
  const money = (a: number, c: string) => new Intl.NumberFormat(LOCALES[lang], { style: "currency", currency: c }).format(a);

  return (
    <>
      <h1 className="h1">{fmt(t.dash.hello, { name })}</h1>
      <div className="text-sm text-mute">
        {new Date().toLocaleDateString(LOCALES[lang], { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        {[
          { n: rows.length, l: t.dash.pending, href: "/payments" },
          { n: soon, l: t.dash.soon14, href: "/calendar" },
          { n: docs.count ?? 0, l: t.dash.docs, href: "/documents" },
          { n: subs.count ?? 0, l: t.dash.subs, href: "" },
        ].map((s) => {
          const inner = (
            <>
              <div className="text-[30px] font-bold tracking-tight">{s.n}</div>
              <div className="text-xs text-mute">{s.l}</div>
            </>
          );
          const cls = "block rounded-[14px] bg-card p-3.5";
          const st = { border: "1px solid var(--line)" };
          return s.href ? (
            <Link key={s.l} href={s.href} className={cls} style={st}>{inner}</Link>
          ) : (
            <div key={s.l} className={cls} style={st}>{inner}</div>
          );
        })}
      </div>

      <div className="card">
        <h2 className="h2">{t.dash.attention}</h2>
        {rows.length === 0 && <p className="py-4 text-center text-sm text-mute">{t.dash.none}</p>}
        {rows.map((r) => {
          const d = daysUntil(r.due_date);
          const tone = d < 0 ? "text-bad" : d <= 7 ? "text-warn" : "text-ok";
          const label = d < 0 ? fmt(t.dash.overdue, { n: -d }) : d === 0 ? t.dash.today : fmt(t.dash.inDays, { n: d });
          return (
            <div key={r.id} className="row">
              <div className="flex-1">
                <div className="text-[15px] font-medium">{r.title}</div>
                <div className="mt-0.5 text-xs text-mute">{money(Number(r.amount), r.currency)}</div>
              </div>
              <span className={`pill ${tone}`}>{label}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}
