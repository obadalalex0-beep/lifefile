"use client";
// Profil → Zmazať účet (natrvalo, s potvrdením e-mailom).
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { writeLock } from "@/lib/app-lock";
import { useMod } from "./record-module";

export function DeleteAccount({ email }: { email: string }) {
  const m = useMod();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function del() {
    setBusy(true);
    setErr("");
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("delete-account", { body: { confirm } });
    let code = (data as { error?: string } | null)?.error;
    if (error) {
      try {
        code = (await (error as { context?: Response }).context?.json())?.error;
      } catch {
        code = "x";
      }
    }
    if (!code && (data as { ok?: boolean })?.ok) {
      writeLock(null);
      try { localStorage.clear(); sessionStorage.clear(); } catch {}
      await supabase.auth.signOut().catch(() => {});
      router.replace("/login");
      router.refresh();
      return;
    }
    setBusy(false);
    setErr(code === "mfa_required" ? m.legal.deleteMfa : m.legal.deleteErr);
  }

  return (
    <div className="card">
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        <Link href="/privacy" className="underline">{m.legal.privacy}</Link>
        <Link href="/terms" className="underline">{m.legal.terms}</Link>
      </div>
      <div className="row mt-3">
        <div className="flex-1">
          <div className="text-[15px] font-medium text-bad">{m.legal.deleteTitle}</div>
          <div className="mt-0.5 text-xs text-mute">{m.legal.deleteDesc}</div>
        </div>
      </div>
      {!open ? (
        <button type="button" className="obtn text-bad" onClick={() => setOpen(true)}>{m.legal.deleteTitle}</button>
      ) : (
        <div className="mt-2">
          <div className="lbl" style={{ marginTop: 0 }}>{m.legal.deleteConfirm}</div>
          <input className="fld" type="email" autoComplete="off" placeholder={email} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {err && <p className="err">{err}</p>}
          <button type="button" className="pbtn" style={{ background: "var(--bad)" }} disabled={busy || confirm.trim().toLowerCase() !== email.toLowerCase()} onClick={del}>
            {busy ? m.legal.deleting : m.legal.deleteBtn}
          </button>
        </div>
      )}
    </div>
  );
}
