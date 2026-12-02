"use client";
// Profil → Bezpečnosť: zapnutie/vypnutie 2FA (TOTP) a odhlásenie zo všetkých zariadení.
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useMod } from "./record-module";

type Enroll = { factorId: string; qr: string; secret: string };

export function SecuritySettings() {
  const m = useMod();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [verifiedId, setVerifiedId] = useState<string | null | undefined>(undefined);
  const [enroll, setEnroll] = useState<Enroll | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [confirmOff, setConfirmOff] = useState(false);

  async function refresh() {
    const { data } = await supabase.auth.mfa.listFactors();
    setVerifiedId(data?.totp.find((f) => f.status === "verified")?.id ?? null);
    return data;
  }
  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function start() {
    setBusy(true);
    setErr("");
    // nedokončené pokusy o zapnutie odstránime, aby nová registrácia prešla
    const { data: all } = await supabase.auth.mfa.listFactors();
    for (const f of all?.all ?? []) if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `LIFEFILE ${new Date().toISOString().slice(0, 10)}` });
    setBusy(false);
    if (error || !data) return setErr(error?.message ?? "");
    setEnroll({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function confirm(e: FormEvent) {
    e.preventDefault();
    if (!enroll) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enroll.factorId, code: code.replace(/\s/g, "") });
    setBusy(false);
    if (error) return setErr(m.sec.badCode);
    setEnroll(null);
    setCode("");
    setErr("");
    setMsg(m.sec.enabled);
    await refresh();
    router.refresh();
  }

  async function disable() {
    if (!verifiedId) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.unenroll({ factorId: verifiedId });
    setBusy(false);
    setConfirmOff(false);
    if (error) return setErr(error.message);
    setMsg("");
    await supabase.auth.refreshSession();
    await refresh();
    router.refresh();
  }

  async function signOutAll() {
    await supabase.auth.signOut({ scope: "global" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="card">
      <h2 className="h2">{m.sec.title}</h2>
      {err && <p className="err">{err}</p>}
      {msg && <p className="okmsg">{msg}</p>}
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div className="text-[15px] font-medium">{m.sec.mfa}</div>
          <div className="mt-0.5 text-xs text-mute">{m.sec.mfaDesc}</div>
        </div>
        {verifiedId && <span className="pill text-ok">{m.sec.mfaOn}</span>}
      </div>

      {verifiedId === null && !enroll && (
        <button type="button" className="pbtn" style={{ marginTop: 12 }} disabled={busy} onClick={start}>{busy ? "…" : m.sec.enable}</button>
      )}

      {enroll && (
        <form onSubmit={confirm} className="mt-3 text-sm">
          <p>{m.sec.step1}</p>
          <p className="mt-2">{m.sec.step2}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enroll.qr} alt="QR" width={180} height={180} className="my-2 rounded-lg bg-white p-2" />
          <p className="text-xs text-mute">{m.sec.manual}</p>
          <code className="mb-2 block break-all rounded-lg p-2 text-[13px]" style={{ background: "var(--soft)" }}>{enroll.secret}</code>
          <p className="mt-2">{m.sec.step3}</p>
          <input className="fld mt-2 text-center text-[20px] tracking-[6px]" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))} placeholder="000000" />
          <button className="pbtn" disabled={busy || code.replace(/\s/g, "").length !== 6}>{busy ? "…" : m.sec.verify}</button>
        </form>
      )}

      {verifiedId && (
        <div className="mt-3">
          {confirmOff ? (
            <>
              <p className="note text-bad">{m.sec.disableWarn}</p>
              <button type="button" className="obtn text-bad" disabled={busy} onClick={disable}>{m.sec.disable}</button>
            </>
          ) : (
            <button type="button" className="text-sm text-mute underline" onClick={() => setConfirmOff(true)}>{m.sec.disable}</button>
          )}
        </div>
      )}

      <div className="row mt-3">
        <div className="flex-1">
          <div className="text-[15px] font-medium">{m.sec.signOutAll}</div>
          <div className="mt-0.5 text-xs text-mute">{m.sec.signOutAllDesc}</div>
        </div>
      </div>
      <button type="button" className="obtn text-bad" onClick={signOutAll}>{m.sec.signOutAll}</button>
    </div>
  );
}
