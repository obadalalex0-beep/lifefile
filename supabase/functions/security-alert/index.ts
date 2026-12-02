// Upozornenie e-mailom pri prihlásení z nového zariadenia. Volá ho databáza (trigger na auth.sessions).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.47.10";

const APP_URL = Deno.env.get("APP_URL") ?? "https://lifefile-app.vercel.app";
const T: Record<string, Record<string, string>> = {
  sk: { subject: "LIFEFILE: nové prihlásenie", title: "Nové prihlásenie do tvojho účtu", device: "Zariadenie", when: "Kedy", ip: "IP adresa (približne)", ok: "Ak si to bol ty, nemusíš nič robiť.", bad: "Ak to nebol ty, okamžite si zmeň heslo a v Profile → Bezpečnosť klikni na „Odhlásiť zo všetkých zariadení“. Odporúčame zapnúť 2FA.", open: "Otvoriť LIFEFILE" },
  en: { subject: "LIFEFILE: new sign-in", title: "New sign-in to your account", device: "Device", when: "When", ip: "IP address (approximate)", ok: "If this was you, there is nothing to do.", bad: "If this was not you, change your password now and in Profile → Security tap \"Sign out of all devices\". We recommend turning on 2FA.", open: "Open LIFEFILE" },
  cs: { subject: "LIFEFILE: nové přihlášení", title: "Nové přihlášení do tvého účtu", device: "Zařízení", when: "Kdy", ip: "IP adresa (přibližně)", ok: "Pokud jsi to byl ty, nemusíš nic dělat.", bad: "Pokud to nebyl ty, okamžitě si změň heslo a v Profilu → Bezpečnost klikni na „Odhlásit ze všech zařízení“. Doporučujeme zapnout 2FA.", open: "Otevřít LIFEFILE" },
};
const LOCALE: Record<string, string> = { sk: "sk-SK", en: "en-GB", cs: "cs-CZ" };
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

Deno.serve(async (req) => {
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: secret } = await supabase.rpc("app_secret", { secret_name: "cron_secret" });
  if (!secret || req.headers.get("x-cron-secret") !== secret) return json({ error: "forbidden" }, 403);
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!resendKey) return json({ error: "no_email_provider" }, 503);

  const { event_id } = await req.json().catch(() => ({ event_id: null }));
  if (!event_id) return json({ error: "bad_request" }, 400);
  const { data: ev } = await supabase.from("login_events").select("owner_id, created_at, device_label, ip_masked, is_new_device").eq("id", event_id).maybeSingle();
  if (!ev?.is_new_device) return json({ skipped: true });

  const [{ data: u }, { data: p }] = await Promise.all([
    supabase.auth.admin.getUserById(ev.owner_id),
    supabase.from("user_profiles").select("language").eq("id", ev.owner_id).maybeSingle(),
  ]);
  const to = u?.user?.email;
  if (!to) return json({ skipped: true });
  const lang = (p?.language as string) in T ? (p!.language as string) : "sk";
  const t = T[lang];
  const when = new Date(ev.created_at).toLocaleString(LOCALE[lang], { timeZone: "Europe/Bratislava" });
  const row = (k: string, v: string) => `<tr><td style="padding:6px 0;color:#807d76">${esc(k)}</td><td style="padding:6px 0;text-align:right;font-weight:600">${esc(v)}</td></tr>`;
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#faf8f4;padding:24px;color:#1c1c1a">
<div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #ebe7df;border-radius:16px;padding:24px">
<div style="font-weight:700;letter-spacing:2px;margin-bottom:14px">LIFEFILE</div>
<h2 style="margin:0 0 12px;font-size:20px">${esc(t.title)}</h2>
<table style="width:100%;border-collapse:collapse;font-size:14px">${row(t.device, ev.device_label)}${row(t.when, when)}${row(t.ip, ev.ip_masked ?? "—")}</table>
<p style="margin:16px 0 6px">${esc(t.ok)}</p>
<p style="margin:0;color:#b84040">${esc(t.bad)}</p>
<p style="margin:20px 0 0"><a href="${APP_URL}/profile" style="display:inline-block;background:#24241f;color:#faf8f4;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:600">${esc(t.open)}</a></p>
</div></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: Deno.env.get("MAIL_FROM") ?? "LIFEFILE <onboarding@resend.dev>", to, subject: t.subject, html }),
  });
  return json({ ok: r.ok });
});
