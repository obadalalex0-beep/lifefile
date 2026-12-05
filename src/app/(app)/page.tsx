import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { modDicts } from "@/i18n/modules";
import { daysUntil } from "@/lib/dates";
import { Icon, MODULE_ICON, iconFor, type Kind } from "@/components/kind";
import { GlobalSearch } from "@/components/global-search";

const MODULES = ["payments", "subscriptions", "insurance", "vehicles", "documents", "things", "stats"] as const;
const HORIZON = 30; // koľko dní dopredu ukazovať v „Blíži sa"

type Up = { kind: Kind; title: string; sub: string; date: string; href: string; icon: string };

export default async function DashboardPage() {
  const { lang, dict: t, user, profile } = await getI18n();
  const m = modDicts[lang];
  const supabase = await createClient();
  const money = (a: number, c: string) => new Intl.NumberFormat(LOCALES[lang], { style: "currency", currency: c.trim() }).format(a);

  const [pay, cats, subs, ins, maint, veh, war, docs, anyPay, pushSubs] = await Promise.all([
    supabase.from("payments").select("id, title, amount, currency, due_date, category_id").in("status", ["unpaid", "partial", "overdue"]),
    supabase.from("categories").select("id, key, names").eq("kind", "payment"),
    supabase.from("subscriptions").select("id, name, price, currency, next_payment_date").eq("status", "active"),
    supabase.from("insurances").select("id, insurer, type, premium, currency, renewal_date, end_date").neq("status", "ended"),
    supabase.from("vehicle_maintenance").select("id, vehicle_id, kind, title, due_date").is("completed_at", null),
    supabase.from("vehicles").select("id, make, model, plate"),
    supabase.from("warranties").select("id, name, warranty_end"),
    supabase.from("documents").select("id, title, expires_on"),
    supabase.from("payments").select("id", { count: "exact", head: true }),
    supabase.from("push_subscriptions").select("id", { count: "exact", head: true }),
  ]);
  const steps = [
    { done: (anyPay.count ?? 0) > 0, t: m.intro.s1, d: m.intro.s1d, href: "/payments?add=1" },
    { done: (veh.data?.length ?? 0) + (ins.data?.length ?? 0) > 0, t: m.intro.s2, d: m.intro.s2d, href: "/vehicles?add=1" },
    { done: (pushSubs.count ?? 0) > 0, t: m.intro.s3, d: m.intro.s3d, href: "/profile" },
  ];
  const showStart = steps.some((x) => !x.done);

  const up: Up[] = [];
  for (const p of pay.data ?? []) {
    const c = (cats.data ?? []).find((x) => x.id === p.category_id);
    const cn = c ? (c.names as Record<string, string>)[lang] ?? c.key : m.pay.invoice;
    up.push({ kind: "payments", title: p.title, sub: `${cn} · ${money(Number(p.amount), p.currency)}`, date: p.due_date, href: "/payments", icon: iconFor("payments", { catKey: c?.key, title: p.title }) });
  }
  for (const s of subs.data ?? []) if (s.next_payment_date)
    up.push({ kind: "subscriptions", title: s.name, sub: `${m.m.subscriptions} · ${money(Number(s.price), s.currency)}`, date: s.next_payment_date, href: "/subscriptions", icon: iconFor("subscriptions") });
  const types = m.ins.types as Record<string, string>;
  for (const x of ins.data ?? []) {
    const d = x.renewal_date ?? x.end_date;
    if (d) up.push({ kind: "insurance", title: `${types[x.type] ?? x.type} · ${x.insurer}`, sub: [m.m.insurance, x.premium ? money(Number(x.premium), x.currency) : ""].filter(Boolean).join(" · "), date: d, href: "/insurance", icon: iconFor("insurance") });
  }
  const kinds = m.veh.kind as Record<string, string>;
  for (const x of maint.data ?? []) {
    const v = (veh.data ?? []).find((v) => v.id === x.vehicle_id);
    const car = v ? v.plate || [v.make, v.model].filter(Boolean).join(" ") : m.m.vehicles;
    up.push({ kind: "vehicles", title: kinds[x.kind] ?? x.kind, sub: car, date: x.due_date, href: "/vehicles", icon: iconFor("vehicles") });
  }
  for (const x of war.data ?? []) if (x.warranty_end)
    up.push({ kind: "things", title: x.name, sub: m.cal.warranty, date: x.warranty_end, href: "/things", icon: iconFor("things") });
  for (const x of docs.data ?? []) if (x.expires_on)
    up.push({ kind: "documents", title: x.title, sub: m.cal.docExp, date: x.expires_on, href: "/documents", icon: iconFor("documents") });

  // Po splatnosti iba platby (ostatné sa po termíne už neukazujú), ostatné do 30 dní
  const soon = up
    .filter((u) => {
      const d = daysUntil(u.date);
      return d <= HORIZON && (d >= 0 || u.kind === "payments" || u.kind === "vehicles");
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const badge = (k: string) => soon.filter((u) => u.kind === k).length;
  const name = profile?.display_name || user?.email?.split("@")[0] || "";

  return (
    <>
      <h1 className="h1">{fmt(t.dash.hello, { name })}</h1>
      <div className="text-[15px] text-mute first-letter:uppercase">
        {new Date().toLocaleDateString(LOCALES[lang], { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </div>

      <GlobalSearch />

      {showStart && (
        <div className="card">
          <h2 className="h2">{m.intro.startTitle}</h2>
          {steps.map((x, i) => (
            <Link key={i} href={x.href} className="row">
              <span
                className={`flex h-8 w-8 flex-none items-center justify-center rounded-full text-[14px] font-bold ${x.done ? "bg-ok text-white" : "bg-ink text-bg"}`}
              >
                {x.done ? "✓" : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className={`text-[15px] font-medium ${x.done ? "text-mute line-through" : ""}`}>{x.t}</div>
                <div className="text-xs text-mute">{x.done ? m.intro.done : x.d}</div>
              </div>
              {!x.done && <span className="text-xl text-mute">›</span>}
            </Link>
          ))}
        </div>
      )}

      <div className="card">
        <h2 className="h2">{m.home.upcoming}</h2>
        {soon.length === 0 && <p className="py-3 text-center text-sm text-mute">{t.dash.none}</p>}
        {soon.slice(0, 8).map((u, i) => {
          const d = daysUntil(u.date);
          const tone = d < 0 ? "text-bad" : d <= 7 ? "text-warn" : "text-ok";
          const label = d < 0 ? fmt(t.dash.overdue, { n: -d }) : d === 0 ? t.dash.today : fmt(t.dash.inDays, { n: d });
          const dt = new Date(u.date + "T00:00:00");
          return (
            <Link key={i} href={u.href} className="row">
              <span
                className="flex h-[50px] w-[46px] flex-none flex-col items-center justify-center rounded-[14px] leading-none"
                style={{ background: `var(--k-${u.kind}-bg)`, color: `var(--k-${u.kind})` }}
              >
                <span className="num text-[19px] font-bold">{dt.getDate()}</span>
                <span className="mt-1 text-[10.5px] font-semibold">{dt.toLocaleDateString(LOCALES[lang], { month: "short" }).replace(".", "")}</span>
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[16px] font-medium">{u.title}</div>
                <div className="mt-0.5 truncate text-[13px] text-mute">{u.sub}</div>
              </div>
              <span className={`pill ${tone}`}>{label}</span>
            </Link>
          );
        })}
        {soon.length > 8 && (
          <Link href="/calendar" className="row justify-center text-sm text-mute underline">{m.cal.title} (+{soon.length - 8})</Link>
        )}
      </div>

      <div className="card">
        <h2 className="h2">{m.modules}</h2>
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-4 pt-2 sm:grid-cols-4">
          {MODULES.map((k) => {
            const n = k === "stats" ? 0 : badge(k);
            return (
              <Link
                key={k}
                href={`/${k}`}
                prefetch={true}
                className="folder flex flex-col items-start gap-5 px-3 pb-3 pt-3.5 transition-transform active:scale-[.97]"
                style={{ background: `var(--k-${k}-bg)`, color: `var(--k-${k})` }}
              >
                <span className="flex w-full items-start justify-between">
                  <Icon d={MODULE_ICON[k]} size={24} stroke={1.8} />
                  {n > 0 && (
                    <span className="num flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-[11.5px] font-bold" style={{ background: `var(--k-${k})`, color: "var(--card)" }}>{n}</span>
                  )}
                </span>
                <span className="text-[13.5px] font-semibold leading-tight text-[color:var(--text)]">{m.m[k]}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}
