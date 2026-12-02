"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";

export function ResetForm() {
  const { t } = useI18n();
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return setError(t.auth.errPw);
    if (pw !== pw2) return setError(t.auth.errMatch);
    setBusy(true);
    setError("");
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (err) return setError(`${t.auth.errGeneric} ${err.message}`);
    setDone(true);
    setTimeout(() => {
      router.replace("/");
      router.refresh();
    }, 1200);
  }

  return (
    <div className="card" style={{ marginTop: 20 }}>
      <h1 className="h1" style={{ marginTop: 0 }}>{t.auth.resetTitle}</h1>
      <form onSubmit={onSubmit} noValidate>
        {error && <p className="err" role="alert">{error}</p>}
        {done && <p className="okmsg">{t.auth.resetDone}</p>}
        <input className="fld" type="password" autoComplete="new-password" placeholder={t.auth.password} value={pw} onChange={(e) => setPw(e.target.value)} />
        <input className="fld" type="password" autoComplete="new-password" placeholder={t.auth.password2} value={pw2} onChange={(e) => setPw2(e.target.value)} />
        <button className="pbtn" type="submit" disabled={busy || done}>{t.auth.resetSave}</button>
      </form>
    </div>
  );
}
