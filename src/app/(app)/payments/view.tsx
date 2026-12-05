"use client";
import { useEffect, useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { daysUntil, formatDate } from "@/lib/dates";
import { addPeriods, todayStr, type Unit } from "@/lib/recurrence";
import { CURRENCIES, useMod, useMoney } from "@/components/record-module";
import { IconBox, iconFor } from "@/components/kind";
import { normalizeUrl, suggestProvider } from "@/lib/providers";
import { Attachments } from "@/components/attachments";
import { looksLikeCard } from "@/lib/card-guard";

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
  owner_id: string;
  pay_url: string | null;
  autopay: boolean;
  visibility: string;
  family_group_id: string | null;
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
  share: boolean;
  pay_url: string;
  autopay: boolean;
};

export function PaymentsView({ rows: serverRows, txs: serverTxs, cats, userId, currency, familyId }: { rows: PayRow[]; txs: TxRow[]; cats: Cat[]; userId: string; currency: string; familyId: string | null }) {
  const { lang, t } = useI18n();
  const m = useMod();
  const money = useMoney();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const locale = LOCALES[lang];

  const blank = (): Form => ({ title: "", category_id: "", payee: "", amount: "", currency, due_date: todayStr(), repeat: "month", reference: "", note: "", notifications_enabled: true, share: false, pay_url: "", autopay: false });
  const [mode, setMode] = useState<"list" | "add" | "edit">("list");
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [justPaid, setJustPaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const [more, setMore] = useState(false);
  // Lokálne kópie: zmeny sa ukážu okamžite, uloženie dobehne na pozadí
  const [rows, setRows] = useState<PayRow[]>(serverRows);
  const [txs, setTxs] = useState<TxRow[]>(serverTxs);
  useEffect(() => setRows(serverRows), [serverRows]);
  useEffect(() => setTxs(serverTxs), [serverTxs]);
  const [, startTransition] = useTransition();
  const refresh = () => startTransition(() => router.refresh());
  const patch = (id: string, p: Partial<PayRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  function fail(prevRows: PayRow[], prevTxs: TxRow[], message: string) {
    setRows(prevRows);
    setTxs(prevTxs);
    setMsg("");
    setError(message);
  }
  useEffect(() => {
    const openParam = new URLSearchParams(window.location.search).get("open");
    if (openParam) {
      setOpenId(openParam);
      window.history.replaceState(null, "", window.location.pathname);
      setTimeout(() => document.getElementById(`item-${openParam}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
    }
    if (new URLSearchParams(window.location.search).get("add")) {
      setMode("add");
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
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
      share: r.visibility === "family",
      pay_url: r.pay_url ?? "",
      autopay: r.autopay,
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
    if ([form.title, form.payee, form.note].some(looksLikeCard)) return setError(m.sec.cardErr);
    const payUrl = form.pay_url.trim() ? normalizeUrl(form.pay_url) : null;
    if (form.pay_url.trim() && !payUrl) return setError(m.pay.badUrl);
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
      pay_url: payUrl,
      autopay: form.autopay,
      ...(familyId ? { visibility: form.share ? "family" : "private", family_group_id: form.share ? familyId : null } : {}),
    };
    const prevRows = rows;
    const prevTxs = txs;
    setMode("list");
    setEditId(null);
    flash(m.g.saved);
    if (editId) {
      const old = rows.find((r) => r.id === editId)!;
      // Zmena dátumu alebo opakovania = nová séria od nového dňa. Staré zaplatené záznamy ostávajú v histórii.
      const restart = old.due_date !== form.due_date || repeatKey(old.recurrence_unit, old.recurrence_interval) !== form.repeat;
      const extra = restart ? { series_id: crypto.randomUUID(), period_index: 0, anchor_due_date: form.due_date, recurrence_paused: false } : {};
      patch(editId, { ...(p as Partial<PayRow>), ...extra });
      const res = await supabase.from("payments").update({ ...p, ...extra }).eq("id", editId);
      if (res.error) return fail(prevRows, prevTxs, res.error.message);
      // Staré obdobia pôvodnej série ostávajú v histórii, ale už sa z nich neplánuje ďalej.
      if (restart) await supabase.from("payments").update({ recurrence_paused: true }).eq("series_id", old.series_id).neq("id", editId);
    } else {
      const id = crypto.randomUUID();
      const series_id = crypto.randomUUID();
      const row = {
        ...p, id, series_id, owner_id: userId, anchor_due_date: form.due_date, period_index: 0, status: "unpaid",
        recurrence_paused: false, recurrence_ended_on: null, visibility: (p as { visibility?: string }).visibility ?? "private",
        family_group_id: (p as { family_group_id?: string | null }).family_group_id ?? null,
      } as PayRow;
      setRows((rs) => [...rs, row].sort((x, y) => x.due_date.localeCompare(y.due_date)));
      const res = await supabase.from("payments").insert({ ...p, id, series_id, owner_id: userId, anchor_due_date: form.due_date, period_index: 0 });
      if (res.error) return fail(prevRows, prevTxs, res.error.message);
    }
    refresh();
  }

  // Termín nasledujúceho obdobia: vždy od pôvodného dňa série (anchor), nie od posledného termínu.
  function nextDue(r: PayRow): string | null {
    if (!r.recurrence_unit || r.recurrence_paused) return null;
    const next = addPeriods(r.anchor_due_date, r.recurrence_unit, r.recurrence_interval ?? 1, r.period_index + 1);
    if (r.recurrence_ended_on && next > r.recurrence_ended_on) return null;
    return next;
  }

  async function markPaid(r: PayRow) {
    const prevRows = rows;
    const prevTxs = txs;
    const txId = crypto.randomUUID();
    const nd = nextDue(r);
    const exists = rows.some((x) => x.series_id === r.series_id && x.period_index === r.period_index + 1);
    const next: PayRow | null =
      nd && !exists ? { ...r, id: crypto.randomUUID(), period_index: r.period_index + 1, due_date: nd, status: "unpaid" } : null;
    // Okamžite: zaplatené + ďalší termín v zozname
    patch(r.id, { status: "paid" });
    setJustPaid(r.id);
    setTxs((t) => [{ id: txId, payment_id: r.id, amount_paid: r.amount, paid_on: todayStr() }, ...t]);
    if (next) setRows((rs) => [...rs, next].sort((x, y) => x.due_date.localeCompare(y.due_date)));
    setOpenId(null);
    flash(next ? fmt(m.pay.nextCreated, { d: formatDate(next.due_date, locale) }) : m.pay.paidMsg);

    const { error: e1 } = await supabase.from("payment_transactions").insert({ id: txId, payment_id: r.id, owner_id: userId, amount_paid: r.amount, paid_on: todayStr(), source: "manual", confirmed_by_user: true });
    if (e1) return fail(prevRows, prevTxs, e1.message);
    const { error: e2 } = await supabase.from("payments").update({ status: "paid" }).eq("id", r.id);
    if (e2) return fail(prevRows, prevTxs, e2.message);
    if (next) {
      await supabase.from("payments").insert({
        id: next.id,
        owner_id: userId,
        series_id: r.series_id,
        period_index: next.period_index,
        title: r.title,
        category_id: r.category_id,
        payee: r.payee,
        amount: r.amount,
        currency: r.currency,
        due_date: next.due_date,
        anchor_due_date: r.anchor_due_date,
        recurrence_unit: r.recurrence_unit,
        recurrence_interval: r.recurrence_interval,
        recurrence_ended_on: r.recurrence_ended_on,
        reference: r.reference,
        note: r.note,
        notifications_enabled: r.notifications_enabled,
        visibility: r.visibility,
        family_group_id: r.family_group_id,
        pay_url: r.pay_url,
        autopay: r.autopay,
        status: "unpaid",
      });
    }
    refresh();
  }

  async function unmark(r: PayRow) {
    const prevRows = rows;
    const prevTxs = txs;
    patch(r.id, { status: "unpaid" });
    setTxs((t) => t.filter((x) => x.payment_id !== r.id));
    flash(m.g.saved);
    await supabase.from("payment_transactions").delete().eq("payment_id", r.id);
    const { error } = await supabase.from("payments").update({ status: "unpaid" }).eq("id", r.id);
    if (error) return fail(prevRows, prevTxs, error.message);
    refresh();
  }

  async function stopRepeat(r: PayRow) {
    const prevRows = rows;
    setRows((rs) => rs.map((x) => (x.series_id === r.series_id ? { ...x, recurrence_paused: true } : x)));
    flash(m.pay.stopped);
    const { error } = await supabase.from("payments").update({ recurrence_paused: true }).eq("series_id", r.series_id);
    if (error) return fail(prevRows, txs, error.message);
    refresh();
  }

  async function toggleNotify(r: PayRow) {
    const v = !r.notifications_enabled;
    patch(r.id, { notifications_enabled: v });
    const { error } = await supabase.from("payments").update({ notifications_enabled: v }).eq("id", r.id);
    if (error) {
      patch(r.id, { notifications_enabled: !v });
      return setError(error.message);
    }
    refresh();
  }

  async function onDelete(r: PayRow) {
    const prevRows = rows;
    const prevTxs = txs;
    setRows((rs) => rs.filter((x) => x.id !== r.id));
    setTxs((t) => t.filter((x) => x.payment_id !== r.id));
    setConfirmId(null);
    setOpenId(null);
    flash(m.g.deleted);
    await supabase.from("payment_transactions").delete().eq("payment_id", r.id);
    const { error: err } = await supabase.from("payments").delete().eq("id", r.id);
    if (err) return fail(prevRows, prevTxs, err.message);
    // Zmazaním aktuálnej opakovanej platby sa séria končí (zaplatená história ostáva).
    if (r.status !== "paid" && r.recurrence_unit) await supabase.from("payments").update({ recurrence_paused: true }).eq("series_id", r.series_id);
    refresh();
  }

  function pill(r: PayRow) {
    if (r.status === "paid") {
      const tx = txFor(r.id)[0];
      return <span className={`pill text-ok${justPaid === r.id ? " pop" : ""}`}>{tx ? fmt(m.pay.paidOn, { d: formatDate(tx.paid_on, locale) }) : "✓"}</span>;
    }
    const n = daysUntil(r.due_date);
    const tone = n < 0 ? "text-bad" : n <= 7 ? "text-warn" : "text-ok";
    const label = n < 0 ? fmt(m.pay.overdue, { n: -n }) : n === 0 ? m.g.today : fmt(m.g.inDays, { n });
    return <span className={`pill ${tone}`}>{label}</span>;
  }

  const catKey = (id: string | null) => cats.find((x) => x.id === id)?.key ?? null;
  const repText = (r: PayRow) => {
    const k = repeatKey(r.recurrence_unit, r.recurrence_interval);
    return k === "none" || r.recurrence_paused ? m.pay.once : (m.pay.rep as Record<string, string>)[k];
  };
  const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale, { day: "numeric", month: "numeric" });
  const repeatChoices = ["none", "week", "month", "year"];
  if (!repeatChoices.includes(form.repeat)) repeatChoices.splice(3, 0, form.repeat);

  // Bežná funkcia (nie komponent): zoznam sa pri každej zmene neprestavuje celý nanovo
  function renderItem(r: PayRow) {
    const isOpen = openId === r.id;
    const n = daysUntil(r.due_date);
    const late = r.status !== "paid" && n < 0;
    const mine = r.owner_id === userId;
    return (
      <div key={r.id} id={`item-${r.id}`} className={`row${justPaid === r.id ? " reveal" : ""}`} style={{ display: "block" }}>
        <div className="flex items-center gap-3">
          <button type="button" className="flex min-w-0 flex-1 items-center gap-3 bg-transparent text-left" onClick={() => { setOpenId(isOpen ? null : r.id); setConfirmId(null); }}>
            <IconBox kind="payments" d={iconFor("payments", { catKey: catKey(r.category_id), title: r.title })} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[16px] font-medium">
                {r.visibility === "family" && <span className="mr-1.5 rounded px-1 py-px align-middle text-[11px] font-semibold" style={{ background: "var(--soft)" }}>{m.fam.shared}</span>}
                {r.title}
              </div>
              <div className={`mt-0.5 text-[13px] ${late ? "text-bad" : "text-mute"}`}>
                {shortDate(r.due_date)} · {money(r.amount, r.currency)} · {repText(r)}
                {r.autopay ? ` · ${m.pay.autopayTag}` : ""}
                {late ? ` · ${fmt(m.pay.overdue, { n: -n })}` : ""}
              </div>
            </div>
          </button>
          {r.status === "paid" || !mine ? (
            r.status === "paid" ? pill(r) : null
          ) : (
            <button type="button" role="switch" aria-checked={r.notifications_enabled} aria-label={m.g.notify} className={`sw${r.notifications_enabled ? " on" : ""}`} onClick={() => toggleNotify(r)} />
          )}
        </div>
        {isOpen && (
          <div className="reveal mt-3 text-sm">
            {catName(r.category_id) && <Info l={m.pay.fCategory} v={catName(r.category_id)!} />}
            {r.payee && <Info l={m.pay.fPayee} v={r.payee} />}
            {r.reference && <Info l={m.pay.fRef} v={r.reference} />}
            {r.note && <p className="mt-1">{r.note}</p>}
            {txFor(r.id).map((x) => (
              <Info key={x.id} l={fmt(m.pay.paidOn, { d: formatDate(x.paid_on, locale) })} v={money(x.amount_paid, r.currency)} />
            ))}
            {r.status !== "paid" && !r.autopay && (r.pay_url || suggestProvider(r.title)) && (
              <a href={r.pay_url ?? suggestProvider(r.title)!.url} target="_blank" rel="noopener noreferrer" className="pbtn mt-2 block text-center">
                {m.pay.payBtn}
              </a>
            )}
            {mine && r.status !== "paid" && (
              <button type="button" className="obtn" style={{ marginTop: 8 }} disabled={busy} onClick={() => markPaid(r)}>{m.pay.markPaid}</button>
            )}
            {mine && (
            <div className="mt-2 flex flex-wrap gap-2">
              {r.status === "paid" ? (
                <button type="button" className="obtn" style={{ width: "auto", marginTop: 0 }} disabled={busy} onClick={() => unmark(r)}>{m.pay.unmark}</button>
              ) : (
                <button type="button" className="obtn" style={{ width: "auto", marginTop: 0 }} onClick={() => startEdit(r)}>{m.g.edit}</button>
              )}
              {repeatKey(r.recurrence_unit, r.recurrence_interval) !== "none" && !r.recurrence_paused && r.status !== "paid" && (
                <button type="button" className="obtn" style={{ width: "auto", marginTop: 0 }} onClick={() => stopRepeat(r)}>{m.pay.stopRepeat}</button>
              )}
              {confirmId === r.id ? (
                <button type="button" className="obtn text-bad" style={{ width: "auto", marginTop: 0 }} disabled={busy} onClick={() => onDelete(r)}>{m.g.deleteYes}</button>
              ) : (
                <button type="button" className="obtn text-bad" style={{ width: "auto", marginTop: 0 }} onClick={() => setConfirmId(r.id)}>{m.g.delete}</button>
              )}
            </div>
            )}
            {confirmId === r.id && <div className="note">{m.g.deleteWarn}</div>}
            {mine && <Attachments kind="payment" entityId={r.id} userId={userId} itemTitle={r.title} />}
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <h1 className="h1">{m.pay.title}</h1>
      {mode === "list" && openRows.length > 0 && (
        <div className="folder mb-3 mt-9 flex items-end justify-between gap-3 p-[18px]" style={{ background: "var(--k-payments-bg)" }}>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold" style={{ color: "var(--k-payments)" }}>{m.pay.totalOpen}</div>
            <div className="mt-1 text-[36px] font-bold leading-none" style={{ letterSpacing: "-0.03em" }}>{money(totalOpen, currency)}</div>
          </div>
          <span className="num flex h-9 min-w-9 items-center justify-center rounded-full px-2.5 text-[15px] font-bold" style={{ background: "var(--k-payments)", color: "var(--card)" }}>{openRows.length}</span>
        </div>
      )}
      {mode === "list" ? (
        <button type="button" className="pbtn" style={{ padding: "16px 12px", fontSize: 17 }} onClick={() => { setForm(blank()); setEditId(null); setMode("add"); setError(""); setMsg(""); setMore(false); }}>
          {m.pay.addBig}
        </button>
      ) : (
        <button type="button" className="obtn" onClick={() => { setMode("list"); setError(""); }}>{m.g.back}</button>
      )}

      {msg && <p className="okmsg" style={{ marginTop: 8 }}>{msg}</p>}
      {error && <p className="err" role="alert" style={{ marginTop: 8 }}>{error}</p>}

      {mode !== "list" && (
        <form className="card reveal" onSubmit={onSave} noValidate>
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fTitle} *</div>
          <input className="fld" value={form.title} onChange={(e) => set("title", e.target.value)} autoFocus />
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fAmount} *</div>
          <div className="flex gap-2">
            <input className="fld" inputMode="decimal" placeholder="0,00" value={form.amount} onChange={(e) => set("amount", e.target.value)} />
            <select className="fld" style={{ width: 96 }} value={form.currency} onChange={(e) => set("currency", e.target.value)} aria-label={m.g.currency}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fDue} *</div>
          <input className="fld" type="date" value={form.due_date} onChange={(e) => set("due_date", e.target.value)} />
          <div className="lbl" style={{ marginTop: 0 }}>{m.pay.fRepeat}</div>
          <div className="mb-2.5 grid grid-cols-2 gap-2">
            {repeatChoices.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => set("repeat", k)}
                className={`rounded-[12px] px-2 py-2.5 text-[14px] transition-colors ${form.repeat === k ? "bg-ink font-semibold text-bg" : "bg-card"}`}
                style={{ border: form.repeat === k ? "1px solid var(--ink)" : "1px solid var(--line)" }}
              >
                {repeatLabel(k)}
              </button>
            ))}
          </div>
          {form.repeat !== "none" && <div className="note" style={{ marginTop: 0, marginBottom: 10 }}>{m.pay.repeatNote}</div>}
          <div className="flex items-center justify-between gap-3 py-2">
            <div>
              <div className="text-sm">{m.pay.autopay}</div>
              <div className="text-xs text-mute">{m.pay.autopayDesc}</div>
            </div>
            <button type="button" className={`sw ${form.autopay ? "on" : ""}`} aria-pressed={form.autopay} onClick={() => set("autopay", !form.autopay)} />
          </div>
          {!form.autopay && (
            <>
              <div className="lbl" style={{ marginTop: 4 }}>{m.pay.payUrl}</div>
              <input className="fld" type="url" inputMode="url" placeholder="www.zse.sk" value={form.pay_url} onChange={(e) => set("pay_url", e.target.value)} />
              {!form.pay_url && suggestProvider(form.title) && (
                <button type="button" className="mb-2 rounded-full px-3 py-1.5 text-[13px] font-semibold" style={{ background: "var(--soft)" }} onClick={() => set("pay_url", suggestProvider(form.title)!.url)}>
                  {fmt(m.pay.useProvider, { name: suggestProvider(form.title)!.name })}
                </button>
              )}
              <p className="note" style={{ marginTop: 0, marginBottom: 8 }}>{m.pay.payUrlHint}</p>
            </>
          )}
          <div className="flex items-center justify-between py-2">
            <span className="text-sm">{m.g.notify}</span>
            <button type="button" className={`sw ${form.notifications_enabled ? "on" : ""}`} aria-pressed={form.notifications_enabled} onClick={() => set("notifications_enabled", !form.notifications_enabled)} />
          </div>
          {familyId && (
            <div className="flex items-center justify-between gap-3 py-2">
              <div>
                <div className="text-sm">{m.fam.shareSwitch}</div>
                <div className="text-xs text-mute">{m.fam.shareSwitchDesc}</div>
              </div>
              <button type="button" className={`sw ${form.share ? "on" : ""}`} aria-pressed={form.share} onClick={() => set("share", !form.share)} />
            </div>
          )}
          <button type="button" className="mb-2 text-sm text-mute underline" onClick={() => setMore(!more)}>{m.pay.more}</button>
          {more && (
            <>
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
            </>
          )}
          <button className="pbtn" type="submit" disabled={busy} style={{ marginTop: 12 }}>{busy ? "…" : t.common.save}</button>
        </form>
      )}

      {mode === "list" && (
        <>
          <div className="card">
            <h2 className="h2" style={{ marginBottom: 6 }}>{m.pay.listTitle}</h2>
            <p className="mb-1 text-[13px] text-mute">{m.pay.listHint}</p>
            {openRows.length === 0 && <p className="py-4 text-center text-sm text-mute">{m.pay.empty}</p>}
            {openRows.map(renderItem)}
          </div>
          <div className="card">
            <h2 className="h2">{m.pay.history}</h2>
            {paidRows.length === 0 && <p className="py-2 text-sm text-mute">{m.pay.noPaid}</p>}
            {paidRows.slice(0, 50).map(renderItem)}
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
