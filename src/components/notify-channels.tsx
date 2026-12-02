"use client";
// Nastavenia kanálov upozornení: v aplikácii, push v tomto zariadení, e-mail, SMS.
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fmt } from "@/i18n/dictionaries";
import { useMod } from "@/components/record-module";
import { isNative, nativePushRegister, platform } from "@/lib/native";

export const VAPID_PUBLIC = "BBfDvs0LmCjzUd85379P8uECnVIG4FEp1m3mY_Q2WIlk57SMWnBs4rq7RJ_5GiH7CcZLBVtLs01_iyXyouTKVM4";

function keyBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export type Channels = { in_app_enabled: boolean; push_enabled: boolean; email_enabled: boolean; sms_enabled: boolean; phone: string | null };

export function NotifyChannels({ userId, email, initial, disabled }: { userId: string; email: string; initial: Channels; disabled: boolean }) {
  const m = useMod();
  const supabase = useMemo(() => createClient(), []);
  const [c, setC] = useState<Channels>(initial);
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [pushState, setPushState] = useState<"unknown" | "unsupported" | "denied" | "off" | "on">("unknown");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [testMsg, setTestMsg] = useState("");

  useEffect(() => {
    (async () => {
      if (isNative()) {
        const tok = localStorage.getItem("lf_native_push");
        return setPushState(tok ? "on" : "off");
      }
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setPushState("unsupported");
      if (Notification.permission === "denied") return setPushState("denied");
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      setPushState(sub ? "on" : "off");
    })();
  }, []);

  async function save(p: Partial<Channels>) {
    const next = { ...c, ...p };
    setC(next);
    const { error } = await supabase.from("user_settings").update(p).eq("user_id", userId);
    if (error) {
      setC(c);
      setErr(error.message);
    } else setErr("");
  }

  async function pushOn() {
    setBusy(true);
    setErr("");
    if (isNative()) {
      const r = await nativePushRegister();
      if (r.token) {
        const { error } = await supabase.from("push_subscriptions").upsert(
          { owner_id: userId, endpoint: `fcm:${r.token}`, p256dh: "native", auth: platform(), user_agent: navigator.userAgent.slice(0, 200) },
          { onConflict: "endpoint" },
        );
        if (error) setErr(error.message);
        else {
          localStorage.setItem("lf_native_push", r.token);
          if (!c.push_enabled) await save({ push_enabled: true });
          setPushState("on");
        }
      } else {
        setPushState(r.error === "denied" ? "denied" : "off");
        setErr(r.error === "denied" ? "" : (r.error ?? ""));
      }
      setBusy(false);
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setPushState(perm === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) });
      const j = sub.toJSON();
      const { error } = await supabase.from("push_subscriptions").upsert(
        { owner_id: userId, endpoint: sub.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, user_agent: navigator.userAgent.slice(0, 200) },
        { onConflict: "endpoint" },
      );
      if (error) throw error;
      if (!c.push_enabled) await save({ push_enabled: true });
      setPushState("on");
      await reg.showNotification("LIFEFILE", { body: m.ntf.pushActive, icon: "/icon.svg" });
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setTestMsg(m.ntf.testSending);
    const { data, error } = await supabase.functions.invoke("send-notifications", { body: { test: true } });
    const r = data as { devices?: number; sent?: number; fcm_configured?: boolean; errors?: string[] } | null;
    if (error || !r) return setTestMsg(fmt(m.ntf.testFail, { e: String(error?.message ?? "?") }));
    if (!r.devices) return setTestMsg(m.ntf.testNone);
    if (r.sent) return setTestMsg(fmt(m.ntf.testOk, { n: r.sent }) + (r.errors?.includes("fcm_not_configured") ? ` ${m.ntf.testFcm}` : ""));
    if (r.errors?.includes("fcm_not_configured")) return setTestMsg(m.ntf.testFcm);
    setTestMsg(fmt(m.ntf.testFail, { e: (r.errors ?? []).join(", ") || "?" }));
  }

  async function pushOff() {
    setBusy(true);
    if (isNative()) {
      const tok = localStorage.getItem("lf_native_push");
      if (tok) await supabase.from("push_subscriptions").delete().eq("endpoint", `fcm:${tok}`);
      localStorage.removeItem("lf_native_push");
      setPushState("off");
      setBusy(false);
      return;
    }
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
    setPushState("off");
    setBusy(false);
  }

  async function savePhone() {
    const v = phone.replace(/[\s-]/g, "");
    if (v && !/^\+\d{8,15}$/.test(v)) return setErr(m.ntf.phoneErr);
    await save({ phone: v || null, sms_enabled: !!v });
  }

  const Row = ({ title, desc, on, k }: { title: string; desc: string; on: boolean; k: keyof Channels }) => (
    <div className="row">
      <div className="flex-1">
        <div className="text-[15px] font-medium">{title}</div>
        <div className="mt-0.5 text-xs text-mute">{desc}</div>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label={title} className={`sw${on ? " on" : ""}`} onClick={() => save({ [k]: !on } as Partial<Channels>)} />
    </div>
  );

  return (
    <div className="card" style={{ opacity: disabled ? 0.5 : 1, pointerEvents: disabled ? "none" : undefined }}>
      <h2 className="h2">{m.ntf.channels}</h2>
      {err && <p className="err">{err}</p>}
      <Row title={m.ntf.inApp} desc={m.ntf.inAppDesc} on={c.in_app_enabled} k="in_app_enabled" />

      <div className="row" style={{ display: "block" }}>
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="text-[15px] font-medium">{m.ntf.push}</div>
            <div className="mt-0.5 text-xs text-mute">{m.ntf.pushDesc}</div>
          </div>
          <button type="button" role="switch" aria-checked={c.push_enabled} aria-label={m.ntf.push} className={`sw${c.push_enabled ? " on" : ""}`} onClick={() => save({ push_enabled: !c.push_enabled })} />
        </div>
        {c.push_enabled && (
          <div className="mt-2">
            {pushState === "unsupported" && <p className="note">{m.ntf.pushUnsupported}</p>}
            {pushState === "denied" && <p className="note text-bad">{m.ntf.pushDenied}</p>}
            {pushState === "off" && <button type="button" className="obtn" disabled={busy} onClick={pushOn}>{busy ? "…" : m.ntf.pushOn}</button>}
            {pushState === "on" && (
              <>
                <button type="button" className="obtn" onClick={sendTest}>{m.ntf.testBtn}</button>
                {testMsg && <p className="note">{testMsg}</p>}
              </>
            )}
            {pushState === "on" && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-ok">✓ {m.ntf.pushActive}</span>
                <button type="button" className="text-xs text-mute underline" disabled={busy} onClick={pushOff}>{m.ntf.pushOff}</button>
              </div>
            )}
          </div>
        )}
      </div>

      <Row title={m.ntf.email} desc={fmt(m.ntf.emailDesc, { email })} on={c.email_enabled} k="email_enabled" />

      <div className="row" style={{ display: "block" }}>
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="text-[15px] font-medium">{m.ntf.sms}</div>
            <div className="mt-0.5 text-xs text-mute">{m.ntf.smsDesc}</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={c.sms_enabled}
            aria-label={m.ntf.sms}
            className={`sw${c.sms_enabled ? " on" : ""}`}
            onClick={() => (c.phone ? save({ sms_enabled: !c.sms_enabled }) : setC({ ...c, sms_enabled: !c.sms_enabled }))}
          />
        </div>
        {c.sms_enabled && (
          <div className="mt-2 flex gap-2">
            <input className="fld" style={{ marginBottom: 0 }} type="tel" inputMode="tel" placeholder={m.ntf.phone} value={phone} onChange={(e) => setPhone(e.target.value)} />
            <button type="button" className="pbtn" style={{ width: "auto", marginTop: 0, padding: "0 16px" }} onClick={savePhone}>OK</button>
          </div>
        )}
      </div>
    </div>
  );
}
