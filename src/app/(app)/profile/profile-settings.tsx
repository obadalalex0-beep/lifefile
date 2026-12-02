"use client";
import Link from "next/link";
import { useState } from "react";
import { useMod } from "@/components/record-module";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n, setLangCookie } from "@/i18n/provider";
import { LANGS, LANG_NAMES, type Lang } from "@/i18n/dictionaries";
import { NotifyChannels, type Channels } from "@/components/notify-channels";
import { NotifyOffsets, type Offsets } from "@/components/notify-offsets";
import { DataExport } from "@/components/data-export";
import { SecuritySettings } from "@/components/security-settings";
import { MonthlyReport } from "@/components/monthly-report";
import { LockSettings } from "@/components/lock-settings";
import { SessionsCard } from "@/components/sessions-card";
import { DeleteAccount } from "@/components/delete-account";

type Theme = "light" | "dark" | "auto";

export function ProfileSettings({ userId, email, theme, notifications, channels, offsets, monthlyReport, lastReportAt }: { userId: string; email: string; theme: Theme; notifications: boolean; channels: Channels; offsets: Offsets; monthlyReport: boolean; lastReportAt: string | null }) {
  const { t, lang } = useI18n();
  const md = useMod();
  const router = useRouter();
  const [themeState, setTheme] = useState<Theme>(theme);
  const [notif, setNotif] = useState(notifications);
  const [error, setError] = useState("");

  async function saveTheme(v: Theme) {
    setTheme(v);
    const root = document.documentElement;
    if (v === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", v);
    const { error: err } = await createClient().from("user_settings").update({ theme: v }).eq("user_id", userId);
    setError(err ? t.profile.saveFailed : "");
  }

  async function saveLang(l: Lang) {
    setLangCookie(l);
    const { error: err } = await createClient().from("user_profiles").update({ language: l }).eq("id", userId);
    setError(err ? t.profile.saveFailed : "");
    router.refresh();
  }

  async function saveNotif() {
    const v = !notif;
    setNotif(v);
    const { error: err } = await createClient().from("user_settings").update({ notifications_enabled: v }).eq("user_id", userId);
    if (err) {
      setNotif(!v);
      setError(t.profile.saveFailed);
    } else setError("");
  }

  async function logout() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <h1 className="h1">{t.profile.title}</h1>
      <div className="text-sm text-mute">{email}</div>
      {error && <p className="err" role="alert" style={{ marginTop: 12 }}>{error}</p>}

      <div className="card">
        <div className="lbl" style={{ marginTop: 0 }}>{t.profile.appearance}</div>
        <div className="seg">
          {(["light", "dark", "auto"] as const).map((v) => (
            <button key={v} type="button" className={themeState === v ? "on" : ""} onClick={() => saveTheme(v)}>
              {t.profile[v]}
            </button>
          ))}
        </div>
        <div className="lbl">{t.profile.language}</div>
        <div className="seg">
          {LANGS.map((l) => (
            <button key={l} type="button" className={l === lang ? "on" : ""} onClick={() => saveLang(l)}>
              {LANG_NAMES[l]}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ borderTop: 0 }}>
          <div className="flex-1">
            <div className="text-[15px] font-medium">{t.profile.notifications}</div>
            <div className="mt-0.5 text-xs text-mute">{t.profile.notificationsDesc}</div>
          </div>
          <button type="button" role="switch" aria-checked={notif} aria-label={t.profile.notifications} className={`sw${notif ? " on" : ""}`} onClick={saveNotif} />
        </div>
      </div>

      <SecuritySettings />
      <LockSettings userId={userId} email={email} />
      <SessionsCard />

      <Link href="/family" className="card flex items-center gap-3">
        <div className="flex-1">
          <div className="text-[15px] font-medium">{md.fam.open}</div>
          <div className="mt-0.5 text-xs text-mute">{md.fam.shareSwitchDesc}</div>
        </div>
        <span className="text-xl text-mute">›</span>
      </Link>

      <NotifyChannels userId={userId} email={email} initial={channels} disabled={!notif} />
      <NotifyOffsets userId={userId} initial={offsets} disabled={!notif} />
      <MonthlyReport userId={userId} email={email} initial={monthlyReport} lastAt={lastReportAt} />
      <DataExport />

      <button className="obtn" style={{ marginTop: 16 }} onClick={logout}>{t.profile.logout}</button>

      <DeleteAccount email={email} />
    </>
  );
}
