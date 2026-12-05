"use client";
// Druhý krok prihlásenia: 6-miestny kód z aplikácie Authenticator (TOTP).
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useMod } from "@/components/record-module";
import { Wordmark } from "@/components/wordmark";

export default function MfaPage() {
  const m = useMod();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    supabase.auth.mfa.listFactors().then(({ data }) => setFactorId(data?.totp.find((f) => f.status === "verified")?.id ?? null));
  }, [supabase]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setBusy(true);
    setErr("");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\s/g, "") });
    setBusy(false);
    if (error) {
      setErr(m.sec.badCode);
      setCode("");
      return;
    }
    router.replace("/");
    router.refresh();
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="wrap">
      <div className="py-2.5"><Wordmark /></div>
      <form className="card" onSubmit={submit} style={{ marginTop: 24 }}>
        <h1 className="h1">{m.sec.mfaTitle}</h1>
        <p className="mb-4 text-sm text-mute">{m.sec.mfaPrompt}</p>
        {err && <p className="err" role="alert">{err}</p>}
        <input
          className="fld text-center text-[24px] tracking-[8px]"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
          placeholder="000000"
        />
        <button className="pbtn" disabled={busy || code.replace(/\s/g, "").length !== 6 || !factorId}>{busy ? "…" : m.sec.verify}</button>
        <button type="button" className="mt-4 w-full text-center text-sm text-mute underline" onClick={logout}>{m.sec.logout}</button>
      </form>
    </main>
  );
}
