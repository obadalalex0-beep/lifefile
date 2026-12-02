"use client";
// Obal celej aplikácie: po nečinnosti zobrazí zámok a skryje obsah, kým sa používateľ neodomkne.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { fmt } from "@/i18n/dictionaries";
import { MAX_TRIES, bioVerify, checkPin, lastActive, readLock, touch, writeLock, type LockConfig } from "@/lib/app-lock";
import { useMod } from "./record-module";
import { isNative, nativeBioVerify } from "@/lib/native";

export function LockGate({ children }: { children: ReactNode }) {
  const m = useMod();
  const router = useRouter();
  const [cfg, setCfg] = useState<LockConfig | null>(null);
  const [locked, setLocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [pin, setPin] = useState("");
  const [tries, setTries] = useState(0);
  const [err, setErr] = useState("");
  const bioTried = useRef(false);

  const expired = useCallback((c: LockConfig | null) => !!c && Date.now() - lastActive() > c.minutes * 60000, []);

  useEffect(() => {
    const load = () => {
      const c = readLock();
      setCfg(c);
      // pri prvom načítaní: zamknúť, ak vypršal čas (alebo ešte nebola aktivita v tejto relácii)
      setLocked((prev) => prev || (!!c && (expired(c) || !sessionStorage.getItem("lf_unlocked"))));
      setReady(true);
    };
    load();
    window.addEventListener("lf-lock-changed", load);
    return () => window.removeEventListener("lf-lock-changed", load);
  }, [expired]);

  // Sledovanie aktivity a kontrola nečinnosti
  useEffect(() => {
    if (!cfg) return;
    const act = () => {
      if (!locked) touch();
    };
    const check = () => {
      if (!locked && expired(cfg)) {
        sessionStorage.removeItem("lf_unlocked");
        setLocked(true);
      }
    };
    const vis = () => (document.visibilityState === "visible" ? check() : touch());
    const events = ["pointerdown", "keydown", "scroll", "touchstart"];
    events.forEach((e) => window.addEventListener(e, act, { passive: true }));
    document.addEventListener("visibilitychange", vis);
    const timer = setInterval(check, 15000);
    const manual = () => {
      sessionStorage.removeItem("lf_unlocked");
      setLocked(true);
    };
    window.addEventListener("lf-lock-now", manual);
    return () => {
      events.forEach((e) => window.removeEventListener(e, act));
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("lf-lock-now", manual);
      clearInterval(timer);
    };
  }, [cfg, locked, expired]);

  const unlock = useCallback(() => {
    touch();
    sessionStorage.setItem("lf_unlocked", "1");
    setLocked(false);
    setPin("");
    setTries(0);
    setErr("");
    bioTried.current = false;
  }, []);

  async function signOut() {
    writeLock(null);
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  async function bio() {
    if (cfg?.nativeBio && isNative()) {
      if (await nativeBioVerify(m.lock.useBio)) unlock();
    } else if (cfg?.credId && (await bioVerify(cfg.credId))) unlock();
  }
  const hasBio = !!(cfg?.credId || (cfg?.nativeBio && isNative()));
  // Biometriu ponúkneme automaticky raz pri zamknutí
  useEffect(() => {
    if (locked && (cfg?.credId || cfg?.nativeBio) && !bioTried.current) {
      bioTried.current = true;
      bio();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, cfg]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!cfg) return;
    if (await checkPin(pin, cfg)) return unlock();
    const n = tries + 1;
    setTries(n);
    setPin("");
    if (n >= MAX_TRIES) return signOut();
    setErr(fmt(m.lock.wrong, { n: MAX_TRIES - n }));
  }

  if (!ready) return null;
  if (!cfg || !locked) return <>{children}</>;

  return (
    <main className="fixed inset-0 z-50 flex items-center justify-center bg-bg px-4">
      <form onSubmit={submit} className="card w-full max-w-[360px] text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-ink text-bg">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
            <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3" />
          </svg>
        </div>
        <h1 className="text-[20px] font-bold">{m.lock.locked}</h1>
        <p className="mb-4 mt-1 text-sm text-mute">{m.lock.enterPin}</p>
        {err && <p className="err">{err}</p>}
        <input
          className="fld text-center text-[24px] tracking-[10px]"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        />
        <button className="pbtn" disabled={pin.length < 4}>{m.lock.unlock}</button>
        {hasBio && <button type="button" className="obtn" onClick={bio}>{m.lock.useBio}</button>}
        <button type="button" className="mt-4 text-sm text-mute underline" onClick={signOut}>{m.lock.forgot}</button>
      </form>
    </main>
  );
}
