"use client";
// Spoločný zoznam pre moduly (Predplatné, Poistenie, Vozidlá, Moje veci):
// zoznam záznamov, rozbalenie detailu, pridanie, úprava, zmazanie a vypínač upozornení.
import { createContext, useContext, useEffect, useMemo, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { modDicts, type ModDict } from "@/i18n/modules";
import { daysUntil, formatDate } from "@/lib/dates";
import { IconBox, iconFor, type Kind } from "./kind";
import { normalizeUrl } from "@/lib/providers";
import { looksLikeCard } from "@/lib/card-guard";
import { Attachments, type AttachKind } from "./attachments";

export type Row = Record<string, unknown> & { id: string };
export type Opt = { v: string; l: string };
export type Field = {
  key: string;
  label: string;
  type: "text" | "number" | "money" | "date" | "select" | "textarea" | "url";
  required?: boolean;
  options?: Opt[];
  currencyKey?: string; // pri "money": stĺpec s menou
  placeholder?: string;
};

export type ModuleConfig = {
  kind?: Kind;
  attach?: AttachKind;
  table: string;
  title: string;
  addLabel: string;
  empty: string;
  fields: Field[];
  defaults: Record<string, unknown>;
  rowTitle: (r: Row) => string;
  rowSub: (r: Row) => string;
  // dátum, podľa ktorého sa ukáže farebný štítok (napr. ďalšia platba, koniec záruky)
  pill?: (r: Row) => { date: string | null; past?: string; muted?: boolean } | null;
  summary?: (rows: Row[]) => ReactNode;
  hasNotify?: boolean;
  detail?: (r: Row) => ReactNode;
  // rýchle predvyplnenie formulára (napr. obľúbené služby predplatného)
  presets?: { title: string; note?: string; items: { label: string; sub?: string; values: Record<string, string> }[] };
};

export const CURRENCIES = ["EUR", "CZK", "USD", "GBP", "PLN", "HUF", "CHF"];

export function useMod(): ModDict {
  const { lang } = useI18n();
  return modDicts[lang];
}

export function useMoney() {
  const { lang } = useI18n();
  return (a: unknown, c: unknown) =>
    new Intl.NumberFormat(LOCALES[lang], { style: "currency", currency: String(c || "EUR").trim() }).format(Number(a) || 0);
}

export function DuePill({ date, past, muted }: { date: string | null; past?: string; muted?: boolean }) {
  const m = useMod();
  if (!date) return null;
  const n = daysUntil(date);
  const tone = muted ? "text-mute" : n < 0 ? "text-bad" : n <= 14 ? "text-warn" : "text-ok";
  const label = n < 0 ? past ?? fmt(m.g.daysAgo, { n: -n }) : n === 0 ? m.g.today : fmt(m.g.inDays, { n });
  return <span className={`pill ${tone}`}>{label}</span>;
}

function emptyForm(cfg: ModuleConfig, currency: string): Record<string, string | boolean> {
  const f: Record<string, string | boolean> = {};
  for (const fd of cfg.fields) {
    const d = cfg.defaults[fd.key];
    f[fd.key] = d === undefined || d === null ? "" : String(d);
    if (fd.type === "money" && fd.currencyKey) f[fd.currencyKey] = currency;
  }
  f.notifications_enabled = true;
  return f;
}

export function RecordModule({
  cfg,
  rows: serverRows,
  userId,
  currency,
  familyId = null,
}: {
  cfg: ModuleConfig;
  rows: Row[];
  userId: string;
  currency: string;
  familyId?: string | null;
}) {
  const { lang, t } = useI18n();
  const m = useMod();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const locale = LOCALES[lang];

  // Lokálna kópia záznamov: zmeny sa ukážu okamžite, server sa dorovná na pozadí
  const [rows, setRows] = useState<Row[]>(serverRows);
  useEffect(() => setRows(serverRows), [serverRows]);
  const [, startTransition] = useTransition();
  const refresh = () => startTransition(() => router.refresh());
  const [mode, setMode] = useState<"list" | "add" | "edit">("list");
  const [editId, setEditId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [form, setForm] = useState(() => emptyForm(cfg, currency));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");

  const set = (k: string, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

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


  function startAdd() {
    setForm(emptyForm(cfg, currency));
    setEditId(null);
    setMode(mode === "add" ? "list" : "add");
    setError("");
    setMsg("");
  }

  function startEdit(r: Row) {
    const f: Record<string, string | boolean> = {};
    for (const fd of cfg.fields) {
      const v = r[fd.key];
      f[fd.key] = v === null || v === undefined ? "" : String(v).trim();
      if (fd.currencyKey) f[fd.currencyKey] = String(r[fd.currencyKey] ?? currency).trim();
    }
    f.notifications_enabled = r.notifications_enabled !== false;
    f.__share = r.visibility === "family";
    setForm(f);
    setEditId(r.id);
    setMode("edit");
    setError("");
    setMsg("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function payload() {
    const p: Record<string, unknown> = { ...cfg.defaults };
    for (const fd of cfg.fields) {
      const raw = form[fd.key];
      const s = typeof raw === "string" ? raw.trim() : "";
      if (fd.type === "url") p[fd.key] = s === "" ? null : normalizeUrl(s);
      else if (fd.type === "number" || fd.type === "money") p[fd.key] = s === "" ? null : Number(s.replace(",", "."));
      else p[fd.key] = s === "" ? null : s;
      if (fd.currencyKey) p[fd.currencyKey] = form[fd.currencyKey] || currency;
    }
    if (cfg.hasNotify) p.notifications_enabled = form.notifications_enabled !== false;
    if (familyId) {
      p.visibility = form.__share === true ? "family" : "private";
      p.family_group_id = form.__share === true ? familyId : null;
    }
    return p;
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const missing = cfg.fields.some((fd) => fd.required && !String(form[fd.key] ?? "").trim());
    if (missing) return setError(m.g.required);
    const badUrl = cfg.fields.some((fd) => fd.type === "url" && String(form[fd.key] ?? "").trim() && !normalizeUrl(String(form[fd.key])));
    if (badUrl) return setError(m.pay.badUrl);
    const card = cfg.fields.some((fd) => (fd.type === "text" || fd.type === "textarea") && looksLikeCard(form[fd.key]));
    if (card) return setError(m.sec.cardErr);
    setError("");
    const p = payload();
    const before = rows;
    const isEdit = mode === "edit" && !!editId;
    const id = isEdit ? (editId as string) : crypto.randomUUID();
    // Okamžite v zozname
    setRows(isEdit ? rows.map((r) => (r.id === id ? { ...r, ...p } : r)) : [{ ...p, id, owner_id: userId } as Row, ...rows]);
    setMode("list");
    setEditId(null);
    setMsg(m.g.saved);
    const res = isEdit
      ? await supabase.from(cfg.table).update(p).eq("id", id)
      : await supabase.from(cfg.table).insert({ ...p, id, owner_id: userId });
    if (res.error) {
      setRows(before);
      setMsg("");
      return setError(res.error.message);
    }
    refresh();
  }

  async function onDelete(r: Row) {
    const before = rows;
    setRows(rows.filter((x) => x.id !== r.id));
    setConfirmId(null);
    setOpenId(null);
    setMsg(m.g.deleted);
    const { error: err } = await supabase.from(cfg.table).delete().eq("id", r.id);
    if (err) {
      setRows(before);
      setMsg("");
      return setError(err.message);
    }
    refresh();
  }

  async function toggleNotify(r: Row) {
    const v = r.notifications_enabled === false;
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, notifications_enabled: v } : x)));
    const { error: err } = await supabase.from(cfg.table).update({ notifications_enabled: v }).eq("id", r.id);
    if (err) {
      setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, notifications_enabled: !v } : x)));
      return setError(err.message);
    }
    refresh();
  }

  const shown = rows.filter((r) => {
    const n = q.trim().toLowerCase();
    if (!n) return true;
    return `${cfg.rowTitle(r)} ${cfg.rowSub(r)}`.toLowerCase().includes(n);
  });

  const showVal = (fd: Field, r: Row): string | null => {
    const v = r[fd.key];
    if (v === null || v === undefined || v === "") return null;
    if (fd.type === "date") return formatDate(String(v), locale);
    if (fd.type === "money")
      return new Intl.NumberFormat(locale, { style: "currency", currency: String(r[fd.currencyKey ?? ""] ?? "EUR").trim() }).format(Number(v));
    if (fd.type === "select") return fd.options?.find((o) => o.v === String(v))?.l ?? String(v);
    return String(v);
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="h1">{cfg.title}</h1>
        <button type="button" className="pbtn" style={{ width: "auto", marginTop: 0, padding: "10px 16px" }} onClick={startAdd}>
          {mode === "list" ? cfg.addLabel : m.g.back}
        </button>
      </div>

      {msg && <p className="okmsg" style={{ marginTop: 8 }}>{msg}</p>}
      {error && <p className="err" role="alert" style={{ marginTop: 8 }}>{error}</p>}

      {mode !== "list" && (
        <form className="card reveal" onSubmit={onSave} noValidate>
          {mode === "add" && cfg.presets && (
            <div className="mb-4">
              <div className="lbl" style={{ marginTop: 0 }}>{cfg.presets.title}</div>
              <div className="grid grid-cols-3 gap-2">
                {cfg.presets.items.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, ...p.values }))}
                    className={`rounded-[12px] px-1.5 py-2.5 text-center ${form.name === p.values.name ? "bg-ink text-bg" : ""}`}
                    style={{ background: form.name === p.values.name ? undefined : "var(--soft)" }}
                  >
                    <div className="truncate text-[13px] font-semibold">{p.label}</div>
                    {p.sub && <div className="truncate text-[11px] opacity-70">{p.sub}</div>}
                  </button>
                ))}
              </div>
              {cfg.presets.note && <p className="note">{cfg.presets.note}</p>}
            </div>
          )}
          {cfg.fields.map((fd) => (
            <div key={fd.key}>
              <div className="lbl" style={{ marginTop: 0 }}>
                {fd.label}
                {fd.required ? " *" : ""}
              </div>
              {fd.type === "select" ? (
                <select className="fld" value={String(form[fd.key] ?? "")} onChange={(e) => set(fd.key, e.target.value)}>
                  {!fd.required && <option value="">{m.g.none}</option>}
                  {fd.options?.map((o) => (
                    <option key={o.v} value={o.v}>{o.l}</option>
                  ))}
                </select>
              ) : fd.type === "textarea" ? (
                <textarea className="fld" rows={2} placeholder={fd.placeholder} value={String(form[fd.key] ?? "")} onChange={(e) => set(fd.key, e.target.value)} />
              ) : fd.type === "money" ? (
                <div className="flex gap-2">
                  <input className="fld" inputMode="decimal" value={String(form[fd.key] ?? "")} onChange={(e) => set(fd.key, e.target.value)} />
                  <select className="fld" style={{ width: 96 }} value={String(form[fd.currencyKey!] ?? currency)} onChange={(e) => set(fd.currencyKey!, e.target.value)} aria-label={m.g.currency}>
                    {CURRENCIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <input
                  className="fld"
                  type={fd.type === "date" ? "date" : fd.type === "url" ? "url" : "text"}
                  inputMode={fd.type === "number" ? "numeric" : undefined}
                  placeholder={fd.placeholder}
                  value={String(form[fd.key] ?? "")}
                  onChange={(e) => set(fd.key, e.target.value)}
                />
              )}
            </div>
          ))}
          {cfg.hasNotify && (
            <div className="flex items-center justify-between py-2">
              <span className="text-sm">{m.g.notify}</span>
              <button type="button" className={`sw ${form.notifications_enabled !== false ? "on" : ""}`} aria-pressed={form.notifications_enabled !== false} onClick={() => set("notifications_enabled", form.notifications_enabled === false)} />
            </div>
          )}
          {familyId && (
            <div className="flex items-center justify-between gap-3 py-2">
              <div>
                <div className="text-sm">{m.fam.shareSwitch}</div>
                <div className="text-xs text-mute">{m.fam.shareSwitchDesc}</div>
              </div>
              <button type="button" className={`sw ${form.__share === true ? "on" : ""}`} aria-pressed={form.__share === true} onClick={() => set("__share", form.__share !== true)} />
            </div>
          )}
          <button className="pbtn" type="submit" disabled={busy} style={{ marginTop: 12 }}>
            {busy ? "…" : t.common.save}
          </button>
        </form>
      )}

      {mode === "list" && (
        <>
          {cfg.summary && rows.length > 0 && <KindCtx.Provider value={cfg.kind}>{cfg.summary(rows)}</KindCtx.Provider>}
          {rows.length > 5 && (
            <input className="fld" style={{ marginTop: 12 }} type="search" placeholder={m.g.search} value={q} onChange={(e) => setQ(e.target.value)} />
          )}
          <div className="card">
            {shown.length === 0 && <p className="py-4 text-center text-sm text-mute">{cfg.empty}</p>}
            {shown.map((r) => {
              const isOpen = openId === r.id;
              const pill = cfg.pill?.(r);
              return (
                <div key={r.id} id={`item-${r.id}`} className="row" style={{ display: "block" }}>
                  <button type="button" className="flex w-full items-center gap-3 bg-transparent text-left" onClick={() => { setOpenId(isOpen ? null : r.id); setConfirmId(null); }}>
                    {cfg.kind && <IconBox kind={cfg.kind} d={iconFor(cfg.kind, { title: cfg.rowTitle(r) })} />}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[16px] font-medium">{cfg.rowTitle(r)}</div>
                      <div className="mt-0.5 truncate text-xs text-mute">
                        {r.visibility === "family" && <span className="mr-1 rounded px-1 py-px font-semibold" style={{ background: "var(--soft)" }}>{m.fam.shared}</span>}
                        {cfg.rowSub(r)}
                      </div>
                    </div>
                    {pill && <DuePill {...pill} />}
                  </button>
                  {isOpen && (
                    <div className="reveal mt-3 text-sm">
                      {cfg.fields.map((fd) => {
                        const v = showVal(fd, r);
                        if (!v) return null;
                        return (
                          <div key={fd.key} className="flex justify-between gap-4 py-0.5">
                            <span className="text-mute">{fd.label}</span>
                            {fd.type === "url" ? (
                              <a href={v} target="_blank" rel="noreferrer" className="truncate underline">{v}</a>
                            ) : (
                              <span className="text-right">{v}</span>
                            )}
                          </div>
                        );
                      })}
                      {cfg.hasNotify && r.owner_id === userId && (
                        <div className="flex items-center justify-between py-2">
                          <span className="text-mute">{m.g.notify}</span>
                          <button type="button" className={`sw ${r.notifications_enabled !== false ? "on" : ""}`} aria-pressed={r.notifications_enabled !== false} onClick={() => toggleNotify(r)} />
                        </div>
                      )}
                      {cfg.detail?.(r)}
                      {cfg.attach && r.owner_id === userId && <Attachments kind={cfg.attach} entityId={r.id} userId={userId} itemTitle={cfg.rowTitle(r)} />}
                      {r.owner_id === userId && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" className="obtn" style={{ width: "auto", marginTop: 0 }} onClick={() => startEdit(r)}>{m.g.edit}</button>
                        {confirmId === r.id ? (
                          <button type="button" className="obtn text-bad" style={{ width: "auto", marginTop: 0 }} disabled={busy} onClick={() => onDelete(r)}>{m.g.deleteYes}</button>
                        ) : (
                          <button type="button" className="obtn text-bad" style={{ width: "auto", marginTop: 0 }} onClick={() => setConfirmId(r.id)}>{m.g.delete}</button>
                        )}
                      </div>
                      )}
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

const KindCtx = createContext<Kind | undefined>(undefined);

// Súhrn modulu ako farebná „zložka" v farbe modulu
export function SummaryCard({ items }: { items: { l: string; v: string }[] }) {
  const kind = useContext(KindCtx);
  return (
    <div
      className="folder mt-9 grid grid-cols-2 gap-3 p-[18px]"
      style={{ background: kind ? `var(--k-${kind}-bg)` : "var(--soft)" }}
    >
      {items.map((i, n) => (
        <div key={i.l} className="min-w-0">
          <div className="truncate text-[14px] font-semibold" style={{ color: kind ? `var(--k-${kind})` : "var(--mute)" }}>{i.l}</div>
          <div className={`mt-1 truncate font-bold leading-none ${n === 0 ? "text-[30px]" : "text-[22px] pt-2"}`} style={{ letterSpacing: "-0.03em" }}>{i.v}</div>
        </div>
      ))}
    </div>
  );
}
