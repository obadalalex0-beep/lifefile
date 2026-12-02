"use client";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { daysUntil, formatDate } from "@/lib/dates";
import { addPeriods, todayStr, type Unit } from "@/lib/recurrence";
import { CURRENCIES, SummaryCard, useMod, useMoney } from "@/components/record-module";

export type PayRow = {
  id: string;
  series_id: string;
  period_index: number;
  title: string;
  category_id: string | null;
  payee: string | null;
  amount: number;
  currency: string;
  due_date: string;
  anchor_due_date: string;
  recurrence_unit: Unit | null;
  recurrence_interval: number | null;
  recurrence_paused: boolean;
  recurrence_ended_on: string | null;
  status: string;
  reference: string | null;
  note: string | null;
  notifications_enabled: boolean;
};
export type TxRow = { id: string; payment_id: string; amount_paid: number; paid_on: string };
export type Cat = { id: string; key: string; names: Record<string, string> };

// Voľby opakovania -> (jednotka, interval)
const REPEATS: Record<string, [Unit, number] | null> = {
  none: null,
  week: ["week", 1],
  month: ["month", 1],
  quarter: ["month", 3],
  half: ["month", 6],
  year: ["year", 1],
};
function repeatKey(u: Unit | null, i: number | null): string {
  if (!u) return "none";
  for (const [k, v] of Object.entries(REPEATS)) if (v && v[0] === u && v[1] === (i ?? 1)) return k;
  return "month";
}

type Form = {
  title: string;
  category_id: string;
  payee: string;
  amount: string;
  currency: string;
  due_date: string;
  repeat: string;
  reference: string;
  note: string;
  notifications_enabled: boolean;
};

export function PaymentsView({ rows, txs, cats, userId, currency }: { rows: PayRow[]; txs: TxRow[]; cats: Cat[]; userId: string; currency: string }) {
  const { lang, t } = useI18n();
  const m = useMod();
  const money = useMoney();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const locale = LOCALES[lang];

  const blank = (): Form => ({ title: "", category_id: "", payee: "", amount: "", currency, due_date: todayStr(), repeat: "month", reference: "", note: "", notifications_enabled: true });
  const [tab, setTab] = useState<"open" | "paid">("open");
  const [mode, setMode] = useState<"list" | "add" | "edit">("list");
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const catName = (id: string | null) => {
    const c = cats.find((x) => x.id === id);
    return c ? c.names[lang] ?? c.names.sk ?? c.key : null;
  };
  const repeatLabel = (k: string) => (m.every as Record<string, string>)[k];

  const openRows = rows.filter((r) => r.status !== "paid");
  const paidRows = rows.filter((r) => r.status === "paid").sort((a, b) => b.due_date.localeCompare(a.due_date));
  const txFor = (id: string) => txs.filter((x) => x.payment_id === id);
  const totalOpen = openRows.reduce((s, r) => s + Number(r.amount), 0);
  const overdue = openRows.filter((r) => daysUntil(r.due_date) < 0).length;

  function flash(s: string) {
    setMsg(s);
    setError("");
  }

  function startEdit(r: PayRow) {
    setForm({
      title: r.title,
      category_id: r.category_id ?? "",
      payee: r.payee ?? "",
      amount: String(r.amount),
      currency: r.currency.trim(),
      due_date: r.due_date,
      repeat: repeatKey(r.recurrence_unit, r.recurrence_interval),
      reference: r.reference ?? "",
      note: r.note ?? "",
      notifications_enabled: r.notifications_enabled,
    });
    setEditId(r.id);
    setMode("edit");
    setError("");
    setMsg("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const amount = Number(form.amount.replace(",", "."));
    if (!form.title.trim() || !form.due_date || !(amount >= 0) || form.amount.trim() === "") return setError(m.g.required);
    setBusy(true);
    const rep = REPEATS[form.repeat];
    const p = {
      title: form.title.trim(),
      category_id: form.category_id || null,
      payee: form.payee.trim() || null,
      amount,
      currency: form.currency,
      due_date: form.due_date,
      recurrence_unit: rep ? rep[0] : null,
      recurrence_interval: rep ? rep[1] : null,
      reference: form.reference.trim() || null,
      note: form.note.trim() || null,
      notifications_enabled: form.notifications_enabled,
    };
    let res;
    if (mode === "edit" && editId) {
      const old = rows.find((r) => r.id === editId)!;
      // Zmena dátumu alebo opakovania = nová séria od nového dňa. Staré zaplatené záznamy ostávajú v histórii.
      const restart = old.due_date !== form.due_date || repeatKey(old.recurrence_unit, old.recurrence_interval) !== form.repeat;
      const extra = restart ? { series_id: crypto.randomUUID(), period_index: 0, anchor_due_date: form.due_date, recurrence_paused: false } : {};
      res = await supabase.from("payments").update({ ...p, ...extra }).eq("id", editId);
    } else {
      res = await supabase.from("payments").insert({ ...p, owner_id: userId, anchor_due_date: form.due_date, period_index: 0 });
    }
    setBusy(false);
    if (res.error) return setError(res.error.message);
    setMode("list");
    setEditId(null);
    flash(m.g.saved);
    router.refresh();
  }

  // Termín nasledujúceho obdobia: vždy od pôvodného dňa série (anchor), nie od posledného termínu.
  function nextDue(r: PayRow): string | null {
    if (!r.recurrence_unit || r.recurrence_paused) return null;
    const next = addPeriods(r.anchor_due_date, r.recurrence_unit, r.recurrence_interval ?? 1, r.period_index + 1);
    if (r.recurrence_ended_on && next > r.recurrence_ended_on) return null;
    return next;
  }

  async function markPaid(r: PayRow) {
    setBusy(true);
    const { error: e1 } = await supabase.from("payment_transactions").insert({ payment_id: r.id, owner_id: userId, amount_paid: r.amount, paid_on: todayStr(), source: "manual", confirmed_by_user: true });
    if (e1) {
      setBusy(false);
      return setError(e1.message);
    }
    await supabase.from("payments").update({ status: "paid" }).eq("id", r.id);
    const nd = nextDue(r);
    let created: string | null = null;
    if (nd) {
      const exists = rows.some((x) => x.series_id === r.series_id && x.period_index === r.period_index + 1);
      if (!exists) {
        const { error: e2 } = await supabase.from("payments").insert({
          owner_id: userId,
          series_id: r.series_id,
          period_index: r.period_index + 1,
          title: r.title,
          category_id: r.category_id,
          payee: r.payee,
          amount: r.amount,
          currency: r.currency,
          due_date: nd,
          anchor_due_date: r.anchor_due_date,
          recurrence_unit: r.recurrence_unit,
          recurrence_interval: r.recurrence_interval,
          recurrence_ended_on: r.recurrence_ended_on,
          reference: r.reference,
          note: r.note,
          notifications_enabled: r.notifications_enabled,
          status: "unpaid",
        });
        if (!e2) created = nd;
      }
    }
    setBusy(false);
    setOpenId(null);
    flash(created ? fmt(m.pay.nextCreated, { d: formatDate(created, locale) }) : m.pay.paidMsg);
    router.refresh();
  }

  async function unmark(r: PayRow) {
    setBusy(true);
    await supabase.from("payment_transactions").delete().eq("payment_id", r.id);
    await supabase.from("payments").update({ status: "unpaid" }).eq("id", r.id);
    setBusy(false);
    flash(m.g.saved);
    router.refresh();
  }

  async function stopRepeat(r: PayRow) {
    await supabase.from("payments").update({ recurrence_paused: true }).eq("series_id", r.series_id);
    flash(m.pay.stopped);
    router.refresh();
  }

  async function toggleNotify(r: PayRow) {
    await supabase.from("payments").update({ notifications_enabled: !r.notifications_enabled }).eq("id", r.id);
    router.refresh();
  }

  async function onDelete(r: PayRow) {
    setBusy(true);
    await supabase.from("payment_transactions").delete().eq("payment_id", r.id);
    const { error: err } = await supabase.from("payments").delete().eq("id", r.id);
    setBusy(false);
    if (err) return setError(err.message);
    setConfirmId(null);
    setOpenId(null);
    flash(m.g.deleted);
    router.refresh();
  }

  function pill(r: PayRow) {
    if (r.status === "paid") {
      const tx = txFor(r.id)[0];
      return <span className="pill text-ok">{tx ? fmt(m.pay.paidOn, { d: formatDate(tx.paid_on, locale) }) : "✓"}</span>;
    }
    const n = daysUntil(r.due_date);
    const tone = n < 0 ? "text-bad" : n <= 7 ? "text-warn" : "text-ok";
    const label = n < 0 ? fmt(m.pay.overdue, { n: -n }) : n === 0 ? m.g.today : fmt(m.g.inDays, { n });
    return <span className={`pill ${tone}`}>{label}</span>;
  }

  const list = tab === "open" ? openRows : paidRows;

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="h1">{m.pay.title}</h1>
        <button
          type="button"
          className="pbtn"
          style={{ width: "auto", marginTop: 0, padding: "10px 16px" }}
          onClick={() => {
            setForm(blank());
            setEditId(null);
            setMode(mode === "list" ? "add" : "list");
            setError("");
            setMsg("");
          }}
        >
          {mode === "list" ? m.pay.add : m.g.back}
        </button>
      </div>

      {msg && <p className="okmsg" style={{ marginTop: 8 }}>{msg}</p>}
      {error && <p className="err" role="alert" style={{ marginTop: 8 }}>{error}</p>}

      {mode !== "list" && (
        <form className="card" onSubmit={onSave} noValidate>
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fTitle} *</div>
          <input className="fld" value={form.title} onChange={(e) => set("title", e.target.value)} />
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fAmount} *</div>
          <div className="flex gap-2">
            <input className="fld" inputMode="decimal" value={form.amount} onChange={(e) => set("amount", e.target.value)} />
            <select className="fld" style={{ width: 96 }} value={form.currency} onChange={(e) => set("currency", e.target.value)} aria-label={m.g.currency}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fDue} *</div>
          <input className="fld" type="date" value={form.due_date} onChange={(e) => set("due_date", e.target.value)} />
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fRepeat}</div>
          <select className="fld" value={form.repeat} onChange={(e) => set("repeat", e.target.value)}>
            {Object.keys(REPEATS).map((k) => <option key={k} value={k}>{repeatLabel(k)}</option>)}
          </select>
          {form.repeat !== "none" && <div className="note" style={{ marginTop: -4, marginBottom: 10 }}>{m.pay.repeatNote}</div>}
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fCategory}</div>
          <select className="fld" value={form.category_id} onChange={(e) => set("category_id", e.target.value)}>
            <option value="">{m.pay.noCategory}</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.names[lang] ?? c.names.sk ?? c.key}</option>)}
          </select>
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fPayee}</div>
          <input className="fld" value={form.payee} onChange={(e) => set("payee", e.target.value)} />
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fRef}</div>
          <input className="fld" value={form.reference} onChange={(e) => set("reference", e.target.value)} />
          <div className="lbl" style={{ marginTop: 0 }}>{m.g.note}</div>
          <textarea className="fld" rows={2} value={form.note} onChange={(e) => set("note", e.target.value)} />
          <div className="flex items-center justify-between py-2">
            <span className="text-sm">{m.g.notify}</span>
            <button type="button" className={`sw ${form.notifications_enabled ? "on" : ""}`} aria-pressed={form.notifications_enabled} onClick={() => set("notifications_enabled", !form.notifications_enabled)} />
          </div>
          <button className="pbtn" type="submit" disabled={busy} style={{ marginTop: 12 }}>{busy ? "…" : t.common.save}</button>
        </form>
      )}

      {mode === "list" && (
        <>
          {openRows.length > 0 && (
            <SummaryCard
              items={[
                { l: m.pay.totalOpen, v: money(totalOpen, currency) },
                { l: m.pay.overdueCount, v: String(overdue) },
              ]}
            />
          )}
          <div className="seg mt-3">
            <button type="button" className={tab === "open" ? "on" : ""} onClick={() => setTab("open")}>{m.pay.tabOpen} ({openRows.length})</button>
            <button type="button" className={tab === "paid" ? "on" : ""} onClick={() => setTab("paid")}>{m.pay.tabPaid} ({paidRows.length})</button>
          </div>
          <div className="card">
            {list.length === 0 && <p className="py-4 text-center text-sm text-mute">{tab === "open" ? m.pay.empty : m.pay.noPaid}</p>}
            {list.map((r) => {
              const isOpen = openId === r.id;
              const cat = catName(r.category_id);
              const rk = repeatKey(r.recurrence_unit, r.recurrence_interval);
              return (
                <div key={r.id} className="row" style={{ display: "block" }}>
                  <button type="button" className="flex w-full items-center gap-3 bg-transparent text-left" onClick={() => { setOpenId(isOpen ? null : r.id); setConfirmId(null); }}>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-medium">{r.title}</div>
                      <div className="mt-0.5 truncate text-xs text-mute">
                        {money(r.amount, r.currency)} · {formatDate(r.due_date, locale)}
                        {rk !== "none" && !r.recurrence_paused ? ` · ${repeatLabel(rk)}` : ""}
                      </div>
                    </div>
                    {pill(r)}
                  </button>
                  {isOpen && (
                    <div className="mt-3 text-sm">
                      {cat && <Info l={m.pay.fCategory} v={cat} />}
                      {r.payee && <Info l={m.pay.fPayee} v={r.payee} />}
                      {r.reference && <Info l={m.pay.fRef} v={r.reference} />}
                      {r.note && <p className="mt-1">{r.note}</p>}
                      {txFor(r.id).map((x) => (
                        <Info key={x.id} l={fmt(m.pay.paidOn, { d: formatDate(x.paid_on, locale) })} v={money(x.amount_paid, r.currency)} />
                      ))}
                      <div className="flex items-center justify-between py-2">
                        <span className="text-mute">{m.g.notify}</span>
                        <button type="button" className={`sw ${r.notifications_enabled ? "on" : ""}`} aria-pressed={r.notifications_enabled} onClick={() => toggleNotify(r)} />
                      </div>
                      {r.status !== "paid" && (
                        <button type="button" className="pbtn" disabled={busy} onClick={() => markPaid(r)}>{m.pay.markPaid}</button>
                      )}
                      <div className="mt-2 flex flex-wrap gap-2">
                        {r.status === "paid" ? (
                          <button type="button" className="obtn" style={{ width: "auto", marginTop: 0 }} disabled={busy} onClick={() => unmark(r)}>{m.pay.unmark}</button>
                        ) : (
                          <button type="button" className="obtn" style={{ width: "auto", marginTop: 0 }} onClick={() => startEdit(r)}>{m.g.edit}</button>
                        )}
                        {rk !== "none" && !r.recurrence_paused && r.status !== "paid" && (
                          <button type="button" className="obtn" style={{ width: "auto", marginTop: 0 }} onClick={() => stopRepeat(r)}>{m.pay.stopRepeat}</button>
                        )}
                        {confirmId === r.id ? (
                          <button type="button" className="obtn text-bad" style={{ width: "auto", marginTop: 0 }} disabled={busy} onClick={() => onDelete(r)}>{m.g.deleteYes}</button>
                        ) : (
                          <button type="button" className="obtn text-bad" style={{ width: "auto", marginTop: 0 }} onClick={() => setConfirmId(r.id)}>{m.g.delete}</button>
                        )}
                      </div>
                      {confirmId === r.id && <div className="note">{m.g.deleteWarn}</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

function Info({ l, v }: { l: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 py-0.5">
      <span className="text-mute">{l}</span>
      <span className="text-right">{v}</span>
    </div>
  );
}
