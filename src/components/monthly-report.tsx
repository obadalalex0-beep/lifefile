"use client";
// Profil → Mesačný výpis e-mailom: vypínač a odoslanie výpisu hneď.
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { useMod } from "./record-module";

export function MonthlyReport({ userId, email, initial, lastAt }: { userId: string; email: string; initial: boolean; lastAt: string | null }) {
  const m = useMod();
  const { lang } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function toggle() {
    const v = !on;
    setOn(v);
    const { error } = await supabase.from("user_settings").update({ monthly_report: v }).eq("user_id", userId);
    if (error) {
      setOn(!v);
      setErr(error.message);
    }
  }

  async function sendNow() {
    setBusy(true);
    setErr("");
    setMsg("");
    const { data, error } = await supabase.functions.invoke("monthly-statement", { body: {} });
    setBusy(false);
    let code = (data as { error?: string } | null)?.error;
    if (error) {
      try {
        code = (await (error as { context?: Response }).context?.json())?.error;
      } catch {
        code = "x";
      }
    }
    if (!code && (data as { ok?: boolean })?.ok) return setMsg(fmt(m.rep.sent, { email }));
    setErr(code === "no_email_provider" ? m.rep.noProvider : code === "too_often" ? m.rep.tooOften : code === "mfa_required" ? m.rep.mfa : String((data as { error?: string })?.error ?? code ?? "Error"));
  }

  return (
    <div className="card">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div className="text-[15px] font-medium">{m.rep.title}</div>
          <div className="mt-0.5 text-xs text-mute">{m.rep.desc}</div>
          {lastAt && <div className="mt-1 text-xs text-mute">{fmt(m.rep.last, { d: new Date(lastAt).toLocaleString(LOCALES[lang]) })}</div>}
        </div>
        <button type="button" role="switch" aria-checked={on} aria-label={m.rep.title} className={`sw${on ? " on" : ""}`} onClick={toggle} />
      </div>
      {msg && <p className="okmsg" style={{ marginTop: 10 }}>{msg}</p>}
      {err && <p className="err" style={{ marginTop: 10 }}>{err}</p>}
      <button type="button" className="obtn" disabled={busy} onClick={sendNow}>{busy ? m.rep.sending : m.rep.sendNow}</button>
    </div>
  );
}
