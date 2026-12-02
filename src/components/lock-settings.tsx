"use client";
// Profil → Zámok aplikácie (nastavenie len pre toto zariadenie).
import { useEffect, useState, type FormEvent } from "react";
import { fmt } from "@/i18n/dictionaries";
import { bioAvailable, bioRegister, hashPin, readLock, touch, writeLock, type LockConfig } from "@/lib/app-lock";
import { useMod } from "./record-module";
import { isNative, nativeBioAvailable, nativeBioVerify } from "@/lib/native";

const TIMES = [1, 5, 15, 30];

export function LockSettings({ userId, email }: { userId: string; email: string }) {
  const m = useMod();
  const [cfg, setCfg] = useState<LockConfig | null>(null);
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [minutes, setMinutes] = useState(5);
  const [bioOk, setBioOk] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const c = readLock();
    setCfg(c);
    if (c) setMinutes(c.minutes);
    if (isNative()) nativeBioAvailable().then(setBioOk);
    else bioAvailable().then(setBioOk);
  }, []);

  async function enable(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(pin)) return setErr(m.lock.pinErr);
    if (pin !== pin2) return setErr(m.lock.pinMatch);
    setBusy(true);
    const h = await hashPin(pin);
    const c = { ...h, minutes };
    writeLock(c);
    touch();
    sessionStorage.setItem("lf_unlocked", "1");
    setCfg(c);
    setPin("");
    setPin2("");
    setErr("");
    setBusy(false);
  }

  function update(p: Partial<LockConfig>) {
    if (!cfg) return;
    const c = { ...cfg, ...p };
    writeLock(c);
    setCfg(c);
  }

  async function addBio() {
    setErr("");
    if (isNative()) {
      if (await nativeBioVerify(m.lock.bio)) update({ nativeBio: true });
      return;
    }
    try {
      const id = await bioRegister(userId, email);
      if (id) update({ credId: id });
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    }
  }

  return (
    <div className="card">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div className="text-[15px] font-medium">{m.lock.title}</div>
          <div className="mt-0.5 text-xs text-mute">{m.lock.desc}</div>
        </div>
        {cfg && <span className="pill text-ok">{m.lock.on}</span>}
      </div>
      {err && <p className="err" style={{ marginTop: 10 }}>{err}</p>}

      {!cfg && (
        <form onSubmit={enable} className="mt-3">
          <div className="lbl" style={{ marginTop: 0 }}>{m.lock.setPin}</div>
          <div className="flex gap-2">
            <input className="fld text-center tracking-[6px]" type="password" inputMode="numeric" maxLength={6} placeholder={m.lock.pin} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
            <input className="fld text-center tracking-[6px]" type="password" inputMode="numeric" maxLength={6} placeholder={m.lock.pin2} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ""))} />
          </div>
          <div className="lbl" style={{ marginTop: 0 }}>{m.lock.after}</div>
          <div className="seg mb-3">
            {TIMES.map((t) => (
              <button key={t} type="button" className={minutes === t ? "on" : ""} onClick={() => setMinutes(t)}>{fmt(m.lock.min, { n: t })}</button>
            ))}
          </div>
          <button className="pbtn" disabled={busy}>{busy ? "…" : m.lock.save}</button>
        </form>
      )}

      {cfg && (
        <div className="mt-3">
          <div className="lbl" style={{ marginTop: 0 }}>{m.lock.after}</div>
          <div className="seg mb-3">
            {TIMES.map((t) => (
              <button key={t} type="button" className={cfg.minutes === t ? "on" : ""} onClick={() => update({ minutes: t })}>{fmt(m.lock.min, { n: t })}</button>
            ))}
          </div>
          {cfg.credId || cfg.nativeBio ? (
            <p className="text-sm text-ok">✓ {m.lock.bioOn}</p>
          ) : bioOk ? (
            <button type="button" className="obtn" onClick={addBio}>{m.lock.bio}</button>
          ) : (
            <p className="note">{m.lock.bioNa}</p>
          )}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" className="obtn" style={{ marginTop: 0 }} onClick={() => window.dispatchEvent(new Event("lf-lock-now"))}>{m.lock.lockNow}</button>
            <button type="button" className="obtn text-bad" style={{ marginTop: 0 }} onClick={() => { writeLock(null); setCfg(null); }}>{m.lock.off}</button>
          </div>
        </div>
      )}
    </div>
  );
}
