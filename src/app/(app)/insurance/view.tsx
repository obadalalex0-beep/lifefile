"use client";
import { RecordModule, SummaryCard, useMod, useMoney, type ModuleConfig, type Row } from "@/components/record-module";
import { perMonth } from "@/lib/recurrence";

export function InsuranceView({ rows, userId, currency, familyId }: { rows: Row[]; userId: string; currency: string; familyId: string | null }) {
  const m = useMod();
  const money = useMoney();
  const types = Object.entries(m.ins.types).map(([v, l]) => ({ v, l }));
  const freq = [
    { v: "month", l: m.every.month },
    { v: "quarter", l: m.every.quarter },
    { v: "half", l: m.every.half },
    { v: "year", l: m.every.year },
  ];
  const yearly = (r: Row) => {
    const p = Number(r.premium) || 0;
    const f = String(r.premium_frequency ?? "year");
    return f === "month" ? p * 12 : f === "quarter" ? p * 4 : f === "half" ? p * 2 : p;
  };
  const cfg: ModuleConfig = {
    attach: "insurance",
    kind: "insurance",
    table: "insurances",
    title: m.ins.title,
    addLabel: m.ins.add,
    empty: m.ins.empty,
    hasNotify: true,
    defaults: { status: "active", premium_frequency: "year" },
    fields: [
      { key: "insurer", label: m.ins.fInsurer, type: "text", required: true },
      { key: "type", label: m.ins.fType, type: "select", options: types, required: true },
      { key: "contract_number", label: m.ins.fNumber, type: "text" },
      { key: "premium", label: m.ins.fPremium, type: "money", currencyKey: "currency" },
      { key: "premium_frequency", label: m.ins.fFreq, type: "select", options: freq },
      { key: "start_date", label: m.ins.fStart, type: "date" },
      { key: "renewal_date", label: m.ins.fRenewal, type: "date" },
      { key: "end_date", label: m.ins.fEnd, type: "date" },
      { key: "insurer_contact", label: m.ins.fContact, type: "text" },
      { key: "portal_url", label: m.ins.fPortal, type: "url" },
      { key: "status", label: m.ins.fStatus, type: "select", required: true, options: Object.entries(m.ins.st).map(([v, l]) => ({ v, l })) },
      { key: "note", label: m.g.note, type: "textarea" },
    ],
    detail: (r) =>
      r.portal_url ? (
        <a href={String(r.portal_url)} target="_blank" rel="noopener noreferrer" className="pbtn mt-2 block text-center">{m.ins.portalBtn}</a>
      ) : null,
    rowTitle: (r) => `${types.find((t) => t.v === r.type)?.l ?? r.type} · ${r.insurer}`,
    rowSub: (r) =>
      [r.premium ? `${money(r.premium, r.currency)} ${freq.find((f) => f.v === r.premium_frequency)?.l.toLowerCase() ?? ""}` : "", r.contract_number ? `č. ${r.contract_number}` : ""]
        .filter(Boolean)
        .join(" · "),
    pill: (r) => (r.status === "ended" ? null : { date: ((r.renewal_date ?? r.end_date) as string) ?? null }),
    summary: (rs) => {
      const active = rs.filter((r) => r.status !== "ended");
      const y = active.reduce((s, r) => s + yearly(r), 0);
      return (
        <SummaryCard
          items={[
            { l: m.ins.yearly, v: money(y, currency) },
            { l: m.g.perMonth, v: money(perMonth(y, "year", 1), currency) },
          ]}
        />
      );
    },
  };
  return <RecordModule cfg={cfg} rows={rows} userId={userId} currency={currency} familyId={familyId} />;
}
