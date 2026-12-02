"use client";
import { RecordModule, SummaryCard, useMod, useMoney, type ModuleConfig, type Row } from "@/components/record-module";
import { addPeriods, perMonth, todayStr } from "@/lib/recurrence";

// Obľúbené služby: názov, cena (EUR, orientačne), obdobie a odkaz na správu/zrušenie predplatného.
const SERVICES: [string, string, "month" | "year", string][] = [
  ["Netflix", "12.99", "month", "https://www.netflix.com/cancelplan"],
  ["Spotify", "11.99", "month", "https://www.spotify.com/account/subscription/"],
  ["YouTube Premium", "12.99", "month", "https://www.youtube.com/paid_memberships"],
  ["Disney+", "9.99", "month", "https://www.disneyplus.com/account/subscription"],
  ["HBO Max", "9.99", "month", "https://www.max.com/"],
  ["Apple Music", "10.99", "month", "https://apps.apple.com/account/subscriptions"],
  ["Apple TV+", "9.99", "month", "https://apps.apple.com/account/subscriptions"],
  ["iCloud+", "0.99", "month", "https://apps.apple.com/account/subscriptions"],
  ["Google One", "1.99", "month", "https://one.google.com/settings"],
  ["Amazon Prime", "8.99", "month", "https://www.amazon.de/mc"],
  ["Microsoft 365", "99.99", "year", "https://account.microsoft.com/services"],
  ["ChatGPT Plus", "23.00", "month", "https://chatgpt.com/"],
  ["Claude Pro", "18.00", "month", "https://claude.ai/settings/billing"],
  ["Xbox Game Pass", "14.99", "month", "https://account.microsoft.com/services"],
  ["PlayStation Plus", "71.99", "year", "https://www.playstation.com/acct/management"],
];

export function SubscriptionsView({ rows, userId, currency, familyId }: { rows: Row[]; userId: string; currency: string; familyId: string | null }) {
  const m = useMod();
  const money = useMoney();
  const billing = [
    { v: "month", l: m.every.month },
    { v: "year", l: m.every.year },
    { v: "week", l: m.every.week },
  ];
  const cfg: ModuleConfig = {
    attach: "subscription",
    kind: "subscriptions",
    table: "subscriptions",
    title: m.sub.title,
    addLabel: m.sub.add,
    empty: m.sub.empty,
    hasNotify: true,
    defaults: { billing_unit: "month", billing_interval: 1, status: "active" },
    presets: {
      title: m.sub.quick,
      note: m.sub.quickNote,
      items: SERVICES.map(([name, price, unit, url]) => ({
        label: name,
        sub: `${money(price, currency)} / ${unit === "year" ? m.g.perYear : m.g.perMonth}`,
        values: { name, price, billing_unit: unit, manage_url: url, start_date: todayStr(), next_payment_date: addPeriods(todayStr(), unit, 1, 1) },
      })),
    },
    fields: [
      { key: "name", label: m.sub.fName, type: "text", required: true },
      { key: "price", label: m.sub.fPrice, type: "money", currencyKey: "currency", required: true },
      { key: "billing_unit", label: m.sub.fBilling, type: "select", options: billing, required: true },
      { key: "next_payment_date", label: m.sub.fNext, type: "date" },
      { key: "start_date", label: m.sub.fStart, type: "date" },
      { key: "payment_method", label: m.sub.fMethod, type: "text", placeholder: m.sec.cardHint },
      { key: "manage_url", label: m.sub.fUrl, type: "url" },
      { key: "status", label: m.sub.fStatus, type: "select", required: true, options: [{ v: "active", l: m.sub.active }, { v: "cancelled", l: m.sub.cancelled }] },
      { key: "note", label: m.g.note, type: "textarea" },
    ],
    detail: (r) =>
      r.manage_url ? (
        <a href={String(r.manage_url)} target="_blank" rel="noopener noreferrer" className="pbtn mt-2 block text-center">{m.sub.manageBtn}</a>
      ) : null,
    rowTitle: (r) => String(r.name),
    rowSub: (r) =>
      `${money(r.price, r.currency)} · ${billing.find((b) => b.v === r.billing_unit)?.l ?? ""}${r.status === "cancelled" ? ` · ${m.sub.cancelled}` : ""}`,
    pill: (r) => (r.status === "active" ? { date: (r.next_payment_date as string) ?? null } : null),
    summary: (rs) => {
      const active = rs.filter((r) => r.status === "active");
      const total = active.reduce((s, r) => s + perMonth(Number(r.price), String(r.billing_unit), Number(r.billing_interval)), 0);
      return (
        <SummaryCard
          items={[
            { l: m.sub.monthly, v: money(total, currency) },
            { l: m.sub.yearly, v: money(total * 12, currency) },
          ]}
        />
      );
    },
  };
  return <RecordModule cfg={cfg} rows={rows} userId={userId} currency={currency} familyId={familyId} />;
}
