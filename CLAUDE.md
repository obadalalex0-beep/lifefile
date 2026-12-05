# LIFEFILE – pravidlá pre Claude

Aplikácia: Next.js 15 (App Router) + Supabase (projekt `wlrkmttyyakajravvotw`) + Vercel
(tím `sameagency`, projekt `lifefile-app`, ID `prj_bN1CCzgoCz8GVUpuApczlE4AIHoP`).
Ostrá adresa: https://lifefile-app.vercel.app
Server beží vo Frankfurte (`vercel.json` → `fra1`) vedľa databázy – nemeniť (inak sa aplikácia spomalí).

## Spolupráca s používateľom
- Komunikuj po slovensky, jednoducho, bez technického žargónu.
- Každú hotovú zmenu: build (`npx next build`) → commit → push na `main` → nasadiť priamo do
  produkcie (Vercel `create_deployment` s `target: "production"` a `gitSource` GitHub
  `obadalalex0-beep/lifefile`). Používateľ chce zmeny vidieť hneď na lifefile-app.vercel.app.
- Na konci každej práce ponúkni ďalšie kroky cez výber (AskUserQuestion, 2–4 možnosti,
  odporúčaná prvá). Po kliknutí ju rovno urob, bez ďalších otázok.

## Dizajn
- Biele / jemne krémové pozadie, žiadna modrá, žiadne „AI" farby, žiadne emoji logá.
- Písmo Schibsted Grotesk (`@fontsource-variable`, bez externého zdroja). Hlavná farba `--ink` = tmavozelená.
  Motív „zložka z kartotéky": trieda `.folder` (jazýček hore), farby modulov `--k-<modul>` / `--k-<modul>-bg`.
- Svetlý aj tmavý režim (CSS premenné v `src/app/globals.css`), texty v sk/en/cs
  (`src/i18n/dictionaries.ts`, moduly v `src/i18n/modules.ts`).
- Dolné menu: Domov, Platby, Kalendár, Profil.

## Pravidlá správania
- LIFEFILE NIE JE platobná aplikácia: platby nespracúva. Tlačidlo „Zaplatiť“ iba otvorí stránku
  poskytovateľa (`pay_url`, `src/lib/providers.ts`); pri trvalom príkaze (`autopay`) sa nezobrazí.
- Opakovaná platba: ďalší termín vždy od pôvodného dňa série (`anchor_due_date`), s ohľadom
  na koniec mesiaca (`src/lib/recurrence.ts`). Nikdy automaticky „zaplatené". História sa nemaže.
- Upozornenia sa dajú vypnúť globálne aj pri každej položke (`notifications_enabled`).

## Upozornenia
- `generate_notifications()` (SQL) + Edge Function `send-notifications` (kód v
  `supabase/functions/`), spúšťa pg_cron `lifefile-daily-notifications` o 05:00 UTC.
- Push: VAPID kľúče vo Vault (`vapid_public`, `vapid_private`), verejný aj v
  `src/components/notify-channels.tsx`. E-mail: Edge secret `RESEND_API_KEY` (+ `MAIL_FROM`).
  SMS: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`.
- Mesačný výpis: Edge Function `monthly-statement` (cron `lifefile-monthly-statement`, 1. deň o 06:13 UTC;
  ručne z Profilu cez JWT, max raz za 10 min), nastavenie `user_settings.monthly_report`.

## Bezpečnosť (nemeniť bez dôvodu)
- 2FA (TOTP): `/mfa`, Profil → Bezpečnosť. Middleware posiela reláciu aal1 s overeným faktorom na `/mfa`.
  V DB reštriktívna RLS `require_mfa` (funkcia `public.mfa_ok()`) na všetkých tabuľkách s údajmi
  a `require_mfa_docs` na storage bucket `documents`. Nové tabuľky s údajmi musia dostať tiež `require_mfa`.
- Čísla platobných kariet sa nikdy neukladajú: `src/lib/card-guard.ts` + DB `public.no_card_number()`.
- Bezpečnostné hlavičky (CSP, HSTS, frame-ancestors) v `next.config.mjs`; nový externý zdroj treba pridať do CSP.
- Zámok aplikácie (na zariadení): `src/lib/app-lock.ts`, `LockGate` v `(app)/layout.tsx`; PIN len ako PBKDF2 hash v localStorage, biometria cez WebAuthn, 5 zlých pokusov = odhlásenie.
- Záznam prihlásení: trigger `lifefile_on_session_created` na `auth.sessions` → `public.login_events` (IP skrátená), nové zariadenie → Edge Function `security-alert` (e-mail). RPC `my_sessions()`, `revoke_session(id)`.

## Mobilná aplikácia
- `mobile/` = Capacitor 7 obal (appId `sk.lifefile.app`), načítava https://lifefile-app.vercel.app (`capacitor.config.json` → `server.url`).
  Zmeny webu sa v aplikácii prejavia hneď, bez novej verzie v obchode.
- Ikony/splash: `mobile/assets/*` → `npm run assets` (v `mobile/`). Android APK zostavuje GitHub Actions `.github/workflows/android.yml`.

## Právne
- `/privacy`, `/terms` (verejné), texty v `src/lib/legal.ts` – údaje prevádzkovateľa v `OPERATOR`.
- Súhlas pri registrácii (user metadata `terms_accepted_at`, `terms_version`). Zmazanie účtu: Edge Function `delete-account`
  (JWT + potvrdenie e-mailom + 2FA), zmaže súbory v `documents/<uid>/` a používateľa (DB kaskádou).
