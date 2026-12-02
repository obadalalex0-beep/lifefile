// Zostavenie tabuliek pre export (Excel, tlač/PDF). Funguje so serverovým aj prehliadačovým klientom Supabase.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ModDict } from "@/i18n/modules";

export type Table = { key: string; name: string; headers: string[]; rows: (string | number)[][] };

const REP: Record<string, string> = { "day:1": "day", "week:1": "week", "month:1": "month", "month:3": "quarter", "month:6": "half", "year:1": "year" };

export async function loadRaw(supabase: SupabaseClient) {
  const q = (t: string, order: string) => supabase.from(t).select("*").order(order).then((r) => r.data ?? []);
  const [payments, tx, subscriptions, insurances, vehicles, maint, warranties, documents, cats] = await Promise.all([
    q("payments", "due_date"),
    q("payment_transactions", "paid_on"),
    q("subscriptions", "name"),
    q("insurances", "insurer"),
    q("vehicles", "make"),
    q("vehicle_maintenance", "due_date"),
    q("warranties", "name"),
    q("documents", "title"),
    q("categories", "key"),
  ]);
  return { payments, payment_transactions: tx, subscriptions, insurances, vehicles, vehicle_maintenance: maint, warranties, documents, categories: cats };
}

export function buildTables(raw: Awaited<ReturnType<typeof loadRaw>>, m: ModDict): Table[] {
  const c = m.exp.cols;
  const s = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());
  const n = (v: unknown) => (v === null || v === undefined || v === "" ? "" : Number(v));
  const every = m.every as Record<string, string>;
  const payById = new Map(raw.payments.map((p) => [p.id, p]));
  const vehById = new Map(raw.vehicles.map((v) => [v.id, v]));
  const kinds = m.veh.kind as Record<string, string>;
  const types = m.ins.types as Record<string, string>;
  const st = (v: unknown) => (m.exp.st as Record<string, string>)[String(v)] ?? s(v);
  const repeat = (u: unknown, i: unknown) => (u ? every[REP[`${u}:${i ?? 1}`] ?? "month"] : every.none);

  return [
    {
      key: "payments",
      name: m.exp.sheets.payments,
      headers: [c.title, c.amount, c.currency, c.due, c.repeat, c.status, c.payee, c.ref, c.url, c.note],
      rows: raw.payments.map((p) => [s(p.title), n(p.amount), s(p.currency), s(p.due_date), repeat(p.recurrence_unit, p.recurrence_interval), st(p.status), s(p.payee), s(p.reference), s(p.pay_url), s(p.note)]),
    },
    {
      key: "history",
      name: m.exp.sheets.history,
      headers: [c.title, c.paidOn, c.amount, c.currency, c.due],
      rows: raw.payment_transactions.map((t) => {
        const p = payById.get(t.payment_id);
        return [s(p?.title), s(t.paid_on), n(t.amount_paid), s(p?.currency), s(p?.due_date)];
      }),
    },
    {
      key: "subscriptions",
      name: m.exp.sheets.subscriptions,
      headers: [c.title, c.price, c.currency, c.billing, c.next, c.status, c.url, c.note],
      rows: raw.subscriptions.map((x) => [s(x.name), n(x.price), s(x.currency), repeat(x.billing_unit, x.billing_interval), s(x.next_payment_date), st(x.status), s(x.manage_url), s(x.note)]),
    },
    {
      key: "insurance",
      name: m.exp.sheets.insurance,
      headers: [c.insurer, c.type, c.number, c.premium, c.currency, c.renewal, c.end, c.status, c.note],
      rows: raw.insurances.map((x) => [s(x.insurer), types[x.type] ?? s(x.type), s(x.contract_number), n(x.premium), s(x.currency), s(x.renewal_date), s(x.end_date), st(x.status), s(x.note)]),
    },
    {
      key: "vehicles",
      name: m.exp.sheets.vehicles,
      headers: [c.make, c.model, c.plate, c.year, c.vin, c.note],
      rows: raw.vehicles.map((x) => [s(x.make), s(x.model), s(x.plate), n(x.year), s(x.vin), s(x.note)]),
    },
    {
      key: "tasks",
      name: m.exp.sheets.tasks,
      headers: [c.vehicle, c.kind, c.due, c.done, c.note],
      rows: raw.vehicle_maintenance.map((x) => {
        const v = vehById.get(x.vehicle_id);
        return [v ? s(v.plate) || [v.make, v.model].filter(Boolean).join(" ") : "", kinds[x.kind] ?? s(x.kind), s(x.due_date), s(x.completed_at), s(x.title ?? x.note)];
      }),
    },
    {
      key: "things",
      name: m.exp.sheets.things,
      headers: [c.title, c.make, c.model, c.bought, c.warranty, c.price, c.currency, c.seller, c.serial],
      rows: raw.warranties.map((x) => [s(x.name), s(x.brand), s(x.model), s(x.purchase_date), s(x.warranty_end), n(x.price), s(x.currency), s(x.seller), s(x.serial_number)]),
    },
    {
      key: "documents",
      name: m.exp.sheets.documents,
      headers: [c.title, c.issued, c.expires, c.note],
      rows: raw.documents.map((x) => [s(x.title), s(x.issued_on), s(x.expires_on), s(x.note)]),
    },
  ];
}
