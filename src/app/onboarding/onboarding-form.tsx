"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n, setLangCookie } from "@/i18n/provider";
import { LANGS, LANG_NAMES, type Lang } from "@/i18n/dictionaries";

const COUNTRIES = ["SK", "CZ", "DE", "AT", "PL", "HU", "GB", "US"];
const CURRENCY_BY_COUNTRY: Record<string, string> = { SK: "EUR", DE: "EUR", AT: "EUR", CZ: "CZK", PL: "PLN", HU: "HUF", GB: "GBP", US: "USD" };
const CURRENCIES = ["EUR", "CZK", "PLN", "HUF", "GBP", "USD"];
const TIMEZONES = ["Europe/Bratislava", "Europe/Prague", "Europe/Berlin", "Europe/Vienna", "Europe/Warsaw", "Europe/Budapest", "Europe/London", "America/New_York"];

function Switch({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`sw${on ? " on" : ""}`} onClick={onClick} />;
}

export function OnboardingForm({ userId }: { userId: string }) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [country, setCountry] = useState("SK");
  const [currency, setCurrency] = useState("EUR");
  const [timezone, setTimezone] = useState("Europe/Bratislava");
  const [push, setPush] = useState(true);
  const [mail, setMail] = useState(true);
  const [inApp, setInApp] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) setTimezone(tz);
    } catch {
      /* ponecháme predvolené */
    }
  }, []);

  const tzList = TIMEZONES.includes(timezone) ? TIMEZONES : [timezone, ...TIMEZONES];

  function changeLang(l: Lang) {
    setLangCookie(l);
    router.refresh();
  }

  async function finish(save: boolean) {
    setBusy(true);
    setError("");
    const supabase = createClient();
    const profileUpdate = save
      ? { language: lang, country, currency, timezone, onboarding_done: true }
      : { language: lang, timezone, onboarding_done: true };
    const settingsUpdate = save
      ? { push_enabled: push, email_enabled: mail, in_app_enabled: inApp, notifications_enabled: push || mail || inApp }
      : {};
    const p = await supabase.from("user_profiles").update(profileUpdate).eq("id", userId);
    const s = Object.keys(settingsUpdate).length
      ? await supabase.from("user_settings").update(settingsUpdate).eq("user_id", userId)
      : { error: null };
    setBusy(false);
    if (p.error || s.error) return setError(t.common.error);
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="card" style={{ marginTop: 20 }}>
      <h1 className="h1" style={{ marginTop: 0 }}>{t.onb.title}</h1>
      <div className="text-sm text-mute">{t.onb.sub}</div>

      <div className="lbl">{t.onb.language}</div>
      <div className="seg">
        {LANGS.map((l) => (
          <button key={l} type="button" className={l === lang ? "on" : ""} onClick={() => changeLang(l)}>
            {LANG_NAMES[l]}
          </button>
        ))}
      </div>

      <div className="lbl">{t.onb.country}</div>
      <select
        className="fld"
        value={country}
        onChange={(e) => {
          setCountry(e.target.value);
          setCurrency(CURRENCY_BY_COUNTRY[e.target.value] ?? currency);
        }}
      >
        {COUNTRIES.map((c) => (
          <option key={c} value={c}>
            {new Intl.DisplayNames([lang], { type: "region" }).of(c) ?? c}
          </option>
        ))}
      </select>

      <div className="lbl">{t.onb.currency}</div>
      <select className="fld" value={currency} onChange={(e) => setCurrency(e.target.value)}>
        {CURRENCIES.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>

      <div className="lbl">{t.onb.timezone}</div>
      <select className="fld" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
        {tzList.map((z) => (
          <option key={z} value={z}>{z.replace("_", " ")}</option>
        ))}
      </select>

      <div className="lbl">{t.onb.notifications}</div>
      {[
        { k: "push", label: t.onb.push, on: push, set: setPush },
        { k: "mail", label: t.onb.email, on: mail, set: setMail },
        { k: "app", label: t.onb.inApp, on: inApp, set: setInApp },
      ].map((n) => (
        <div key={n.k} className="row">
          <div className="flex-1 text-[15px]">{n.label}</div>
          <Switch on={n.on} onClick={() => n.set(!n.on)} label={n.label} />
        </div>
      ))}

      {error && <p className="err" role="alert" style={{ marginTop: 12 }}>{error}</p>}
      <button className="pbtn" style={{ marginTop: 14 }} disabled={busy} onClick={() => finish(true)}>{t.onb.go}</button>
      <button className="obtn" disabled={busy} onClick={() => finish(false)}>{t.onb.skip}</button>
    </div>
  );
}
