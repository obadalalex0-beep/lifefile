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
import { Icon } from "@/components/kind";

export type Section = "look" | "notif" | "security" | "data" | "account";
const ICON: Record<string, string> = {
  look: "M12 3a9 9 0 100 18c1 0 1.5-.8 1.5-1.5 0-1-.8-1.4-.8-2.3 0-.9.7-1.5 1.6-1.5H17a4 4 0 004-4c0-4.4-4-7.7-9-7.7zM7.5 12a1 1 0 100-2 1 1 0 000 2zM10 8a1 1 0 100-2 1 1 0 000 2zM15 8a1 1 0 100-2 1 1 0 000 2z",
  notif: "M6 9a6 6 0 1112 0c0 5 2 6.5 2 6.5H4S6 14 6 9zM10 19a2 2 0 004 0",
  security: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z",
  family: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c.5-3 3-5 6-5s5.5 2 6 5M17 11a2.5 2.5 0 100-5M21 19c-.3-2.2-1.7-3.8-3.7-4.4",
  data: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  account: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
};

type Theme = "light" | "dark" | "auto";

export function ProfileSettings({ section, userId, email, theme, notifications, channels, offsets, monthlyReport, lastReportAt }: { section: Section | null; userId: string; email: string; theme: Theme; notifications: boolean; channels: Channels; offsets: Offsets; monthlyReport: boolean; lastReportAt: string | null }) {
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

  const pf = md.pf as Record<string, string>;
  const back = (
    <Link href="/profile" className="mb-1 inline-flex items-center gap-1 text-sm text-mute">
      <span className="text-lg leading-none">‹</span> {md.pf.back}
    </Link>
  );

  // Hlavné menu Profilu: skupiny nastavení
  if (!section) {
    const Row = ({ k, href }: { k: string; href: string }) => (
      <Link href={href} className="row">
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[14px]" style={{ background: "var(--k-stats-bg)", color: "var(--k-stats)" }}>
          <Icon d={ICON[k]} size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-medium">{pf[k]}</div>
          <div className="truncate text-xs text-mute">{pf[`${k}D`]}</div>
        </div>
        <span className="text-xl text-mute" aria-hidden="true">›</span>
      </Link>
    );
    return (
      <>
        <h1 className="h1">{t.profile.title}</h1>
        <div className="mt-3 flex items-center gap-3.5">
          <span className="flex h-14 w-14 flex-none items-center justify-center rounded-[18px] bg-ink text-[22px] font-bold text-bg" aria-hidden="true">
            {(email[0] ?? "?").toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[16px] font-semibold">{email.split("@")[0]}</div>
            <div className="truncate text-[13px] text-mute">{email}</div>
          </div>
        </div>
        <div className="card">
          <Row k="look" href="/profile?s=look" />
          <Row k="notif" href="/profile?s=notif" />
          <Row k="security" href="/profile?s=security" />
        </div>
        <div className="card">
          <Row k="family" href="/family" />
          <Row k="data" href="/profile?s=data" />
          <Row k="account" href="/profile?s=account" />
        </div>
        <button className="obtn" style={{ marginTop: 16 }} onClick={logout}>{t.profile.logout}</button>
      </>
    );
  }

  return (
    <>
      {back}
      <h1 className="h1">{pf[section]}</h1>
      {error && <p className="err" role="alert" style={{ marginTop: 12 }}>{error}</p>}

      {section === "look" && (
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
      )}

      {section === "notif" && (
        <>
          <div className="card">
            <div className="row" style={{ borderTop: 0 }}>
              <div className="flex-1">
                <div className="text-[15px] font-medium">{t.profile.notifications}</div>
                <div className="mt-0.5 text-xs text-mute">{t.profile.notificationsDesc}</div>
              </div>
              <button type="button" role="switch" aria-checked={notif} aria-label={t.profile.notifications} className={`sw${notif ? " on" : ""}`} onClick={saveNotif} />
            </div>
          </div>
          <NotifyChannels userId={userId} email={email} initial={channels} disabled={!notif} />
          <NotifyOffsets userId={userId} initial={offsets} disabled={!notif} />
          <MonthlyReport userId={userId} email={email} initial={monthlyReport} lastAt={lastReportAt} />
        </>
      )}

      {section === "security" && (
        <>
          <SecuritySettings />
          <LockSettings userId={userId} email={email} />
          <SessionsCard />
        </>
      )}

      {section === "data" && <DataExport />}

      {section === "account" && (
        <>
          <div className="card text-sm text-mute">{email}</div>
          <DeleteAccount email={email} />
        </>
      )}
    </>
  );
}
