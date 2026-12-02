"use client";
// Profil → Prihlásenia a zariadenia: aktívne relácie (s odhlásením) a história prihlásení.
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { useMod } from "./record-module";

type Sess = { id: string; created_at: string; last_active: string; device_label: string; ip_masked: string | null; is_current: boolean };
type Ev = { id: string; created_at: string; device_label: string; ip_masked: string | null; is_new_device: boolean };

export function SessionsCard() {
  const m = useMod();
  const { lang } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [sessions, setSessions] = useState<Sess[]>([]);
  const [events, setEvents] = useState<Ev[]>([]);
  const when = (d: string) => new Date(d).toLocaleString(LOCALES[lang], { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });

  async function load() {
    const [s, e] = await Promise.all([
      supabase.rpc("my_sessions"),
      supabase.from("login_events").select("id, created_at, device_label, ip_masked, is_new_device").order("created_at", { ascending: false }).limit(15),
    ]);
    setSessions((s.data ?? []) as Sess[]);
    setEvents((e.data ?? []) as Ev[]);
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function revoke(id: string) {
    await supabase.rpc("revoke_session", { p_id: id });
    load();
  }

  return (
    <div className="card">
      <div className="text-[15px] font-medium">{m.sess.title}</div>
      <div className="mt-0.5 text-xs text-mute">{m.sess.desc}</div>

      <div className="lbl">{m.sess.active}</div>
      {sessions.length === 0 && <p className="text-sm text-mute">{m.sess.none}</p>}
      {sessions.map((s) => (
        <div key={s.id} className="row">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-medium">{s.device_label}</div>
            <div className="truncate text-xs text-mute">{[s.ip_masked, fmt(m.sess.lastActive, { d: when(s.last_active) })].filter(Boolean).join(" · ")}</div>
          </div>
          {s.is_current ? (
            <span className="pill text-ok">{m.sess.current}</span>
          ) : (
            <button type="button" className="text-sm font-semibold text-bad" onClick={() => revoke(s.id)}>{m.sess.revoke}</button>
          )}
        </div>
      ))}

      <div className="lbl">{m.sess.history}</div>
      {events.length === 0 && <p className="text-sm text-mute">{m.sess.none}</p>}
      {events.map((e) => (
        <div key={e.id} className="row">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px]">{e.device_label}</div>
            <div className="truncate text-xs text-mute">{[when(e.created_at), e.ip_masked].filter(Boolean).join(" · ")}</div>
          </div>
          {e.is_new_device && <span className="pill text-warn">{m.sess.newDevice}</span>}
        </div>
      ))}
    </div>
  );
}
