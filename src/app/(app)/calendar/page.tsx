import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { modDicts } from "@/i18n/modules";
import { addPeriods, todayStr, type Unit } from "@/lib/recurrence";
import { CalendarView, type CalEvent } from "./view";

function monthBounds(m: string) {
  const first = `${m}-01`;
  const last = addPeriods(first, "day", 1, -1 + Number(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate()));
  return { first, last };
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { lang } = await getI18n();
  const md = modDicts[lang];
  const sp = await searchParams;
  const month = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : todayStr().slice(0, 7);
  const { first, last } = monthBounds(month);
  const inMonth = (d: string | null | undefined) => !!d && d >= first && d <= last;
  const supabase = await createClient();

  const [pay, subs, ins, maint, veh, war, docs] = await Promise.all([
    supabase.from("payments").select("id, series_id, period_index, title, amount, currency, due_date, anchor_due_date, status, recurrence_unit, recurrence_interval, recurrence_paused, recurrence_ended_on").neq("status", "cancelled"),
    supabase.from("subscriptions").select("id, name, price, currency, billing_unit, billing_interval, next_payment_date, created_at").eq("status", "active"),
    supabase.from("insurances").select("id, insurer, type, renewal_date, end_date, status").neq("status", "ended"),
    supabase.from("vehicle_maintenance").select("id, vehicle_id, kind, title, due_date").is("completed_at", null).gte("due_date", first).lte("due_date", last),
    supabase.from("vehicles").select("id, make, model, plate"),
    supabase.from("warranties").select("id, name, warranty_end").gte("warranty_end", first).lte("warranty_end", last),
    supabase.from("documents").select("id, title, expires_on").gte("expires_on", first).lte("expires_on", last),
  ]);

  const ev: CalEvent[] = [];
  const pays = pay.data ?? [];
  for (const p of pays) {
    if (inMonth(p.due_date)) ev.push({ date: p.due_date, title: p.title, kind: "payments", href: "/payments", amount: Number(p.amount), currency: p.currency.trim(), state: p.status === "paid" ? "paid" : "open" });
  }
  // Budúce termíny opakovaných platieb, ktoré ešte nie sú vytvorené (plánované)
  const latest = new Map<string, (typeof pays)[number]>();
  for (const p of pays) if (p.recurrence_unit && !p.recurrence_paused) {
    const o = latest.get(p.series_id);
    if (!o || o.period_index < p.period_index) latest.set(p.series_id, p);
  }
  for (const p of latest.values()) {
    for (let k = p.period_index + 1; k < p.period_index + 400; k++) {
      const d = addPeriods(p.anchor_due_date, p.recurrence_unit as Unit, p.recurrence_interval ?? 1, k);
      if (d > last || (p.recurrence_ended_on && d > p.recurrence_ended_on)) break;
      if (d >= first) ev.push({ date: d, title: p.title, kind: "payments", href: "/payments", amount: Number(p.amount), currency: p.currency.trim(), state: "projected" });
    }
  }
  // Predplatné: od dátumu ďalšej platby dopredu, dozadu najviac po dátum pridania
  for (const s of subs.data ?? []) {
    if (!s.next_payment_date) continue;
    const u = s.billing_unit as Unit;
    const i = s.billing_interval ?? 1;
    for (let k = -60; k < 400; k++) {
      const d = addPeriods(s.next_payment_date, u, i, k);
      if (d > last) break;
      // Dozadu len po dátum pridania predplatného (pred tým ešte neplatil)
      if (k < 0 && s.created_at && d < String(s.created_at).slice(0, 10)) continue;
      if (d >= first) ev.push({ date: d, title: s.name, kind: "subscriptions", href: "/subscriptions", amount: Number(s.price), currency: s.currency.trim(), state: d === s.next_payment_date ? "open" : "projected" });
    }
  }
  const types = md.ins.types as Record<string, string>;
  for (const x of ins.data ?? []) {
    const name = `${types[x.type] ?? x.type} · ${x.insurer}`;
    if (inMonth(x.renewal_date)) ev.push({ date: x.renewal_date!, title: `${md.cal.ins}: ${name}`, kind: "insurance", href: "/insurance", state: "open" });
    if (inMonth(x.end_date)) ev.push({ date: x.end_date!, title: `${md.cal.insEnd}: ${name}`, kind: "insurance", href: "/insurance", state: "open" });
  }
  const kinds = md.veh.kind as Record<string, string>;
  for (const x of maint.data ?? []) {
    const v = (veh.data ?? []).find((v) => v.id === x.vehicle_id);
    const car = v ? v.plate || [v.make, v.model].filter(Boolean).join(" ") : "";
    ev.push({ date: x.due_date, title: `${kinds[x.kind] ?? x.kind}${car ? ` · ${car}` : ""}`, kind: "vehicles", href: "/vehicles", state: "open" });
  }
  for (const x of war.data ?? []) ev.push({ date: x.warranty_end!, title: `${md.cal.warranty}: ${x.name}`, kind: "things", href: "/things", state: "open" });
  for (const x of docs.data ?? []) ev.push({ date: x.expires_on!, title: `${md.cal.docExp}: ${x.title}`, kind: "documents", href: "/documents", state: "open" });

  ev.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  return <CalendarView month={month} events={ev} />;
}
