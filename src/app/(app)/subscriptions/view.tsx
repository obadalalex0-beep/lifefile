"use client";
import { RecordModule, SummaryCard, useMod, useMoney, type ModuleConfig, type Row } from "@/components/record-module";
import { perMonth } from "@/lib/recurrence";

export function SubscriptionsView({ rows, userId, currency }: { rows: Row[]; userId: string; currency: string }) {
  const m = useMod();
  const money = useMoney();
  const billing = [
    { v: "month", l: m.every.month },
    { v: "year", l: m.every.year },
    { v: "week", l: m.every.week },
  ];
  const cfg: ModuleConfig = {
    kind: "subscriptions",
    table: "subscriptions",
    title: m.sub.title,
    addLabel: m.sub.add,
    empty: m.sub.empty,
    hasNotify: true,
    defaults: { billing_unit: "month", billing_interval: 1, status: "active" },
    fields: [
      { key: "name", label: m.sub.fName, type: "text", required: true },
      { key: "price", label: m.sub.fPrice, type: "money", currencyKey: "currency", required: true },
      { key: "billing_unit", label: m.sub.fBilling, type: "select", options: billing, required: true },
      { key: "next_payment_date", label: m.sub.fNext, type: "date" },
      { key: "start_date", label: m.sub.fStart, type: "date" },
      { key: "payment_method", label: m.sub.fMethod, type: "text" },
      { key: "manage_url", label: m.sub.fUrl, type: "url" },
      { key: "status", label: m.sub.fStatus, type: "select", required: true, options: [{ v: "active", l: m.sub.active }, { v: "cancelled", l: m.sub.cancelled }] },
      { key: "note", label: m.g.note, type: "textarea" },
    ],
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
  return <RecordModule cfg={cfg} rows={rows} userId={userId} currency={currency} />;
}
