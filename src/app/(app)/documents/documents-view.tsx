"use client";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { daysUntil, formatDate } from "@/lib/dates";
import { looksLikeCard } from "@/lib/card-guard";
import Link from "next/link";
import { modDicts } from "@/i18n/modules";
import { IconBox, iconFor } from "@/components/kind";

const ENTITY_PATH: Record<string, [string, string]> = { payment: ["payments", "payments"], subscription: ["subscriptions", "subscriptions"], insurance: ["insurance", "insurance"], vehicle: ["vehicles", "vehicles"], warranty: ["things", "things"] };

export type DocRow = {
  id: string;
  title: string;
  category_id: string | null;
  issued_on: string | null;
  expires_on: string | null;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  note: string | null;
  created_at: string;
  entity_type: string | null;
  entity_id: string | null;
};
export type CatRow = { id: string; key: string; names: Record<string, string> };

const MAX_BYTES = 10 * 1024 * 1024;

function safeName(n: string): string {
  const s = n.replace(/[^a-zA-Z0-9._-]+/g, "_");
  return s.slice(-80) || "file";
}

function sizeLabel(b: number | null): string {
  if (!b) return "";
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} kB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export function DocumentsView({ userId, docs, cats }: { userId: string; docs: DocRow[]; cats: CatRow[] }) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const locale = LOCALES[lang];

  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const [title, setTitle] = useState("");
  const [catId, setCatId] = useState("");
  const [issued, setIssued] = useState("");
  const [expires, setExpires] = useState("");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const replaceFor = useRef<DocRow | null>(null);


  useEffect(() => {
    const openParam = new URLSearchParams(window.location.search).get("open");
    if (openParam) {
      setOpenId(openParam);
      window.history.replaceState(null, "", window.location.pathname);
      setTimeout(() => document.getElementById(`item-${openParam}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
    }
    if (new URLSearchParams(window.location.search).get("add")) {
      setAdding(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const catName = (c: CatRow) => c.names[lang] ?? c.names.sk ?? c.key;
  const catById = (id: string | null) => cats.find((c) => c.id === id);

  const shown = docs.filter((d) => {
    if (cat && d.category_id !== cat) return false;
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    const c = catById(d.category_id);
    return `${d.title} ${c ? catName(c) : ""} ${d.note ?? ""}`.toLowerCase().includes(needle);
  });

  function fail(m: string) {
    setError(m);
    setMsg("");
    setBusy(false);
  }

  async function upload(f: File): Promise<string | null> {
    const path = `${userId}/${crypto.randomUUID()}-${safeName(f.name)}`;
    const { error: err } = await supabase.storage.from("documents").upload(path, f, {
      contentType: f.type || undefined,
      upsert: false,
    });
    return err ? null : path;
  }

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return fail(t.docs.errTitle);
    if (looksLikeCard(title) || looksLikeCard(note)) return fail(modDicts[lang].sec.cardErr);
    if (!file) return fail(t.docs.errFile);
    if (file.size > MAX_BYTES) return fail(t.docs.errBig);
    setBusy(true);
    setError("");
    const path = await upload(file);
    if (!path) return fail(t.docs.errUpload);
    const { error: err } = await supabase.from("documents").insert({
      owner_id: userId,
      title: title.trim(),
      category_id: catId || null,
      issued_on: issued || null,
      expires_on: expires || null,
      storage_path: path,
      mime_type: file.type || null,
      size_bytes: file.size,
      note: note.trim() || null,
    });
    if (err) {
      await supabase.storage.from("documents").remove([path]);
      return fail(t.common.error);
    }
    setTitle("");
    setCatId("");
    setIssued("");
    setExpires("");
    setNote("");
    setFile(null);
    setAdding(false);
    setBusy(false);
    setMsg(t.docs.added);
    router.refresh();
  }

  async function onOpen(d: DocRow) {
    setError("");
    const { data, error: err } = await supabase.storage.from("documents").createSignedUrl(d.storage_path, 120);
    if (err || !data?.signedUrl) return fail(t.docs.errOpen);
    window.location.assign(data.signedUrl);
  }

  async function onReplaceChosen(f: File | undefined) {
    const d = replaceFor.current;
    if (!f || !d) return;
    if (f.size > MAX_BYTES) return fail(t.docs.errBig);
    setBusy(true);
    setError("");
    const path = await upload(f);
    if (!path) return fail(t.docs.errUpload);
    const { error: err } = await supabase
      .from("documents")
      .update({ storage_path: path, mime_type: f.type || null, size_bytes: f.size })
      .eq("id", d.id);
    if (err) {
      await supabase.storage.from("documents").remove([path]);
      return fail(t.common.error);
    }
    await supabase.storage.from("documents").remove([d.storage_path]);
    if (replaceRef.current) replaceRef.current.value = "";
    setBusy(false);
    setMsg(t.docs.replaced);
    router.refresh();
  }

  async function onDelete(d: DocRow) {
    setBusy(true);
    setError("");
    const { error: err } = await supabase.from("documents").delete().eq("id", d.id);
    if (err) return fail(t.common.error);
    await supabase.storage.from("documents").remove([d.storage_path]);
    setConfirmId(null);
    setOpenId(null);
    setBusy(false);
    setMsg(t.docs.deleted);
    router.refresh();
  }

  function expiry(d: DocRow) {
    if (!d.expires_on) return null;
    const n = daysUntil(d.expires_on);
    const tone = n < 0 ? "text-bad" : n <= 30 ? "text-warn" : "text-ok";
    const label = n < 0 ? t.docs.expired : n === 0 ? t.docs.expiresToday : fmt(t.docs.expiresIn, { n });
    return <span className={`pill ${tone}`}>{label}</span>;
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="h1">{t.docs.title}</h1>
        <button type="button" className="pbtn" style={{ width: "auto", marginTop: 0, padding: "10px 16px" }} onClick={() => { setAdding(!adding); setError(""); setMsg(""); }}>
          {adding ? t.common.cancel : t.docs.add}
        </button>
      </div>

      {msg && <p className="okmsg" style={{ marginTop: 8 }}>{msg}</p>}
      {error && <p className="err" role="alert" style={{ marginTop: 8 }}>{error}</p>}

      {adding && (
        <form className="card reveal" onSubmit={onAdd} noValidate>
          <input className="fld" placeholder={t.docs.fTitle} value={title} onChange={(e) => setTitle(e.target.value)} />
          <select className="fld" value={catId} onChange={(e) => setCatId(e.target.value)} aria-label={t.docs.fCategory}>
            <option value="">{t.docs.noCategory}</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>{catName(c)}</option>
            ))}
          </select>
          <div className="lbl" style={{ marginTop: 0 }}>{t.docs.fIssued}</div>
          <input className="fld" type="date" value={issued} onChange={(e) => setIssued(e.target.value)} />
          <div className="lbl" style={{ marginTop: 0 }}>{t.docs.fExpires}</div>
          <input className="fld" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
          <textarea className="fld" rows={2} placeholder={t.docs.fNote} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="lbl" style={{ marginTop: 0 }}>{t.docs.fFile}</div>
          <input className="fld" type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <div className="note">{t.docs.limit}</div>
          <button className="pbtn" type="submit" disabled={busy} style={{ marginTop: 12 }}>{busy ? "…" : t.common.save}</button>
        </form>
      )}

      <input className="fld" style={{ marginTop: 12 }} type="search" placeholder={t.docs.search} value={q} onChange={(e) => setQ(e.target.value)} />

      <div className="mt-1 flex flex-wrap gap-2">
        {[{ id: null as string | null, label: t.docs.all }, ...cats.map((c) => ({ id: c.id as string | null, label: catName(c) }))].map((c) => (
          <button
            key={c.id ?? "all"}
            type="button"
            onClick={() => setCat(c.id)}
            className={`rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors ${cat === c.id ? "bg-ink font-semibold text-bg" : "text-[color:var(--text)]"}`}
            style={{ background: cat === c.id ? undefined : "var(--k-documents-bg)" }}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="card">
        {shown.length === 0 && <p className="py-4 text-center text-sm text-mute">{docs.length === 0 ? t.docs.empty : t.docs.noResults}</p>}
        {shown.map((d) => {
          const c = catById(d.category_id);
          const isOpen = openId === d.id;
          return (
            <div key={d.id} id={`item-${d.id}`} className="row" style={{ display: "block" }}>
              <button type="button" className="flex w-full items-center gap-3 bg-transparent text-left" onClick={() => { setOpenId(isOpen ? null : d.id); setConfirmId(null); }}>
                <IconBox kind="documents" d={iconFor("documents")} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[16px] font-medium">{d.title}</div>
                  <div className="mt-0.5 text-xs text-mute">{c ? catName(c) : t.docs.noCategory}</div>
                </div>
                {expiry(d)}
              </button>
              {isOpen && (
                <div className="reveal mt-3 text-sm">
                  {d.issued_on && <div className="text-mute">{t.docs.fIssued}: {formatDate(d.issued_on, locale)}</div>}
                  {d.expires_on && <div className="text-mute">{t.docs.fExpires}: {formatDate(d.expires_on, locale)}</div>}
                  {d.size_bytes ? <div className="text-mute">{sizeLabel(d.size_bytes)}</div> : null}
                  {d.note && <p className="mt-2">{d.note}</p>}
                  {d.entity_type && d.entity_id && ENTITY_PATH[d.entity_type] && (
                    <div className="mt-1 text-mute">
                      {modDicts[lang].att.belongs}:{" "}
                      <Link className="underline" href={`/${ENTITY_PATH[d.entity_type][0]}?open=${d.entity_id}`}>
                        {(modDicts[lang].m as Record<string, string>)[ENTITY_PATH[d.entity_type][1]]}
                      </Link>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="obtn" style={{ width: "auto", marginTop: 0 }} disabled={busy} onClick={() => onOpen(d)}>{t.docs.open}</button>
                    <button type="button" className="obtn" style={{ width: "auto", marginTop: 0 }} disabled={busy} onClick={() => { replaceFor.current = d; replaceRef.current?.click(); }}>{t.docs.replace}</button>
                    {confirmId === d.id ? (
                      <button type="button" className="obtn text-bad" style={{ width: "auto", marginTop: 0 }} disabled={busy} onClick={() => onDelete(d)}>{t.docs.deleteYes}</button>
                    ) : (
                      <button type="button" className="obtn text-bad" style={{ width: "auto", marginTop: 0 }} disabled={busy} onClick={() => setConfirmId(d.id)}>{t.docs.delete}</button>
                    )}
                  </div>
                  {confirmId === d.id && <div className="note">{t.docs.deleteWarn}</div>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <input ref={replaceRef} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => onReplaceChosen(e.target.files?.[0])} />
    </>
  );
}
