"use client";
import { modDicts } from "@/i18n/modules";
import { Icon, MODULE_ICON } from "@/components/kind";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { LEGAL_VERSION } from "@/lib/legal";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n, setLangCookie } from "@/i18n/provider";
import { LANGS, LANG_NAMES, type Lang } from "@/i18n/dictionaries";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function LoginForm({ callbackError }: { callbackError: boolean }) {
  const { t, lang } = useI18n();
  const md = modDicts[lang];
  const [agree, setAgree] = useState(false);
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState(callbackError ? t.auth.callbackError : "");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  function changeLang(l: Lang) {
    setLangCookie(l);
    router.refresh();
  }

  function validate(): boolean {
    if (!EMAIL_RE.test(email.trim())) return fail(t.auth.errEmail);
    if (password.length < 8) return fail(t.auth.errPw);
    if (mode === "register" && password !== password2) return fail(t.auth.errMatch);
    if (mode === "register" && !agree) return fail(md.legal.agreeErr);
    return true;
  }
  function fail(m: string) {
    setError(m);
    setInfo("");
    return false;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    setError("");
    setInfo("");
    const supabase = createClient();
    try {
      if (mode === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) {
          setError(`${t.auth.errGeneric} ${err.message}`);
        } else {
          router.replace("/");
          router.refresh();
        }
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { name: email.trim().split("@")[0], terms_accepted_at: new Date().toISOString(), terms_version: LEGAL_VERSION },
            emailRedirectTo: `${location.origin}/auth/callback`,
          },
        });
        if (err) setError(`${t.auth.errGeneric} ${err.message}`);
        else if (data.session) {
          router.replace("/");
          router.refresh();
        } else {
          setInfo(t.auth.confirmSent);
          setMode("login");
        }
      }
    } catch {
      setError(t.common.error);
    } finally {
      setBusy(false);
    }
  }

  async function onGoogle() {
    setError("");
    const supabase = createClient();
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
    if (err) setError(`${t.auth.errGeneric} ${err.message}`);
  }

  async function onForgot() {
    if (!EMAIL_RE.test(email.trim())) {
      fail(t.auth.errEmail);
      return;
    }
    setError("");
    const supabase = createClient();
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${location.origin}/auth/callback?next=/reset-password`,
    });
    if (err) setError(`${t.auth.errGeneric} ${err.message}`);
    else setInfo(t.auth.resetSent);
  }

  return (
    <div>
      <div className="flex items-center justify-between py-2.5">
        <div className="flex items-center gap-2 text-[16px] font-extrabold tracking-[.06em]"><svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true"><path d="M1 4.5A2.5 2.5 0 013.5 2H8l2 2.2h8.5A2.5 2.5 0 0121 6.7v8.8a2.5 2.5 0 01-2.5 2.5h-15A2.5 2.5 0 011 15.5z" fill="var(--ink)" /></svg>LIFEFILE</div>
        <select
          aria-label="Language"
          className="rounded-xl border bg-card px-2.5 py-1.5 text-[13px]"
          style={{ borderColor: "var(--line)" }}
          value={lang}
          onChange={(e) => changeLang(e.target.value as Lang)}
        >
          {LANGS.map((l) => (
            <option key={l} value={l}>
              {LANG_NAMES[l]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col md:grid md:grid-cols-2 md:items-start md:gap-x-8">
      <section className="order-1 pb-1 pt-5 md:pt-10">
        <h1 className="text-[32px] font-bold leading-[1.08] md:text-[42px]" style={{ letterSpacing: "-0.03em" }}>
          {md.intro.h1a}
          <br />
          <span className="text-mute">{md.intro.h1b}</span>
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-mute">{md.intro.lead}</p>
      </section>

        <div className="order-3 mt-7 grid grid-cols-2 gap-x-2.5 gap-y-5 md:col-start-1 md:mt-4">
          {[
            { k: "payments", i: MODULE_ICON.payments, h: md.intro.f1, d: md.intro.f1d },
            { k: "vehicles", i: MODULE_ICON.vehicles, h: md.intro.f2, d: md.intro.f2d },
            { k: "documents", i: MODULE_ICON.documents, h: md.intro.f3, d: md.intro.f3d },
            { k: "insurance", i: "M6 9a6 6 0 1112 0c0 5 2 6.5 2 6.5H4S6 14 6 9zM10 19a2 2 0 004 0", h: md.intro.f4, d: md.intro.f4d },
          ].map((f) => (
            <div key={f.h} className="folder p-3.5" style={{ background: `var(--k-${f.k}-bg)` }}>
              <span style={{ color: `var(--k-${f.k})` }}><Icon d={f.i} size={22} stroke={1.8} /></span>
              <div className="mt-2 text-[14px] font-semibold leading-tight">{f.h}</div>
              <div className="mt-1 text-[12.5px] leading-snug" style={{ color: "color-mix(in srgb, var(--text) 70%, transparent)" }}>{f.d}</div>
            </div>
          ))}
        </div>
      <div className="order-2 md:col-start-2 md:row-span-2 md:row-start-1">
      <div className="card" style={{ marginTop: 16 }}>
        <h2 className="text-[22px] font-bold tracking-tight">{t.auth.welcome}</h2>

        <div className="seg" style={{ margin: "14px 0" }}>
          <button type="button" className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>
            {t.auth.login}
          </button>
          <button type="button" className={mode === "register" ? "on" : ""} onClick={() => setMode("register")}>
            {t.auth.register}
          </button>
        </div>

        <form onSubmit={onSubmit} noValidate>
          {error && <p className="err" role="alert">{error}</p>}
          {info && <p className="okmsg">{info}</p>}
          <input className="fld" type="email" autoComplete="email" placeholder={t.auth.email} value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className="fld" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} placeholder={t.auth.password} value={password} onChange={(e) => setPassword(e.target.value)} />
          {mode === "register" && (
            <input className="fld" type="password" autoComplete="new-password" placeholder={t.auth.password2} value={password2} onChange={(e) => setPassword2(e.target.value)} />
          )}
          {mode === "register" && (
            <label className="mb-3 flex items-start gap-2.5 text-[13px] leading-snug text-mute">
              <input type="checkbox" className="mt-0.5 h-4 w-4 flex-none accent-[color:var(--ink)]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>
                {md.legal.agree.split(/(\{terms\}|\{privacy\})/).map((part, i) =>
                  part === "{terms}" ? <Link key={i} href="/terms" target="_blank" className="underline">{md.legal.termsLink}</Link>
                  : part === "{privacy}" ? <Link key={i} href="/privacy" target="_blank" className="underline">{md.legal.privacyLink}</Link>
                  : <span key={i}>{part}</span>,
                )}
              </span>
            </label>
          )}
          <button className="pbtn" type="submit" disabled={busy}>
            {busy ? "…" : mode === "register" ? t.auth.submitRegister : t.auth.submitLogin}
          </button>
        </form>

        {mode === "login" && (
          <div className="mt-3.5 text-center text-xs text-mute">
            <button type="button" className="underline" onClick={onForgot}>
              {t.auth.forgot}
            </button>
          </div>
        )}

        <div className="mt-3.5 text-center text-xs text-mute">{t.auth.or}</div>
        <button type="button" className="obtn" onClick={onGoogle}>
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          {t.auth.google}
        </button>
      </div>
      <p className="mt-3 px-2 text-center text-xs text-mute">{md.intro.privacy}</p>
      <p className="mt-2 text-center text-xs text-mute">
        <Link href="/privacy" className="underline">{md.legal.privacy}</Link> · <Link href="/terms" className="underline">{md.legal.terms}</Link>
      </p>
      </div>
      </div>
    </div>
  );
}
