"use client";
import { RecordModule, SummaryCard, useMod, useMoney, type ModuleConfig, type Row } from "@/components/record-module";

export function ThingsView({ rows, userId, currency, familyId }: { rows: Row[]; userId: string; currency: string; familyId: string | null }) {
  const m = useMod();
  const money = useMoney();
  const cfg: ModuleConfig = {
    attach: "warranty",
    kind: "things",
    table: "warranties",
    title: m.thing.title,
    addLabel: m.thing.add,
    empty: m.thing.empty,
    hasNotify: true,
    defaults: {},
    fields: [
      { key: "name", label: m.thing.fName, type: "text", required: true },
      { key: "brand", label: m.thing.fBrand, type: "text" },
      { key: "model", label: m.thing.fModel, type: "text" },
      { key: "purchase_date", label: m.thing.fBought, type: "date" },
      { key: "warranty_end", label: m.thing.fWarranty, type: "date" },
      { key: "price", label: m.thing.fPrice, type: "money", currencyKey: "currency" },
      { key: "seller", label: m.thing.fSeller, type: "text" },
      { key: "serial_number", label: m.thing.fSerial, type: "text" },
      { key: "note", label: m.g.note, type: "textarea" },
    ],
    rowTitle: (r) => String(r.name),
    rowSub: (r) => [r.brand, r.model, r.price ? money(r.price, r.currency) : ""].filter(Boolean).join(" · "),
    pill: (r) => ({ date: (r.warranty_end as string) ?? null, past: m.thing.expired }),
    summary: (rs) => (
      <SummaryCard
        items={[
          { l: m.thing.title, v: String(rs.length) },
          { l: m.thing.total, v: money(rs.reduce((s, r) => s + (Number(r.price) || 0), 0), currency) },
        ]}
      />
    ),
  };
  return <RecordModule cfg={cfg} rows={rows} userId={userId} currency={currency} familyId={familyId} />;
}
