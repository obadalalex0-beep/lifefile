"use client";
// Profil → Moje údaje: Excel, tlač/PDF a záloha JSON.
import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useMod } from "./record-module";
import { buildTables, loadRaw } from "@/lib/export-data";
import { todayStr } from "@/lib/recurrence";

function download(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}

export function DataExport() {
  const m = useMod();
  const [busy, setBusy] = useState<"" | "xlsx" | "json">("");
  const [err, setErr] = useState("");

  async function excel() {
    setBusy("xlsx");
    setErr("");
    try {
      const XLSX = await import("xlsx");
      const raw = await loadRaw(createClient());
      const wb = XLSX.utils.book_new();
      for (const t of buildTables(raw, m)) {
        const ws = XLSX.utils.aoa_to_sheet([t.headers, ...t.rows]);
        ws["!cols"] = t.headers.map((h, i) => ({ wch: Math.min(40, Math.max(h.length, ...t.rows.map((r) => String(r[i] ?? "").length)) + 2) }));
        XLSX.utils.book_append_sheet(wb, ws, t.name.slice(0, 31));
      }
      const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      download(`LIFEFILE-${todayStr()}.xlsx`, new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy("");
    }
  }

  async function json() {
    setBusy("json");
    setErr("");
    try {
      const raw = await loadRaw(createClient());
      const body = JSON.stringify({ app: "LIFEFILE", exported_at: new Date().toISOString(), ...raw }, null, 2);
      download(`LIFEFILE-zaloha-${todayStr()}.json`, new Blob([body], { type: "application/json" }));
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="card">
      <h2 className="h2" style={{ marginBottom: 6 }}>{m.exp.title}</h2>
      <p className="mb-3 text-[13px] text-mute">{m.exp.hint}</p>
      {err && <p className="err">{err}</p>}
      <button type="button" className="pbtn" disabled={!!busy} onClick={excel}>{busy === "xlsx" ? m.exp.working : m.exp.excel}</button>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Link href="/print" className="obtn" style={{ marginTop: 0 }}>{m.exp.pdf}</Link>
        <button type="button" className="obtn" style={{ marginTop: 0 }} disabled={!!busy} onClick={json}>{busy === "json" ? m.exp.working : m.exp.json}</button>
      </div>
    </div>
  );
}
