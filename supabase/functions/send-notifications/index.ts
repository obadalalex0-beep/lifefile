// Doručenie upozornení: push (web push), e-mail (Resend) a SMS (Twilio).
// Spúšťa ho denne pg_cron po funkcii generate_notifications(). Overenie cez hlavičku x-cron-secret.
// E-mail sa posiela, len ak je nastavený tajný kľúč RESEND_API_KEY, SMS len s TWILIO_* kľúčmi.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.47.10";
import webpush from "npm:web-push@3.6.7";

type N = {
  id: string;
  owner_id: string;
  entity_type: string;
  subkind: string | null;
  title: string;
  due_date: string;
  offset_days: number;
  href: string;
};

const APP_URL = Deno.env.get("APP_URL") ?? "https://lifefile-app.vercel.app";

const T: Record<string, Record<string, string>> = {
  sk: {
    payment: "Platba", subscription: "Predplatné", insurance: "Poistenie", vehicle: "Vozidlo", warranty: "Koniec záruky", document: "Koniec platnosti dokumentu",
    today: "dnes", tomorrow: "zajtra", inDays: "o {n} dní", subject: "LIFEFILE: blíži sa termín", open: "Otvoriť LIFEFILE",
    intro: "Pripomíname termíny, ktoré sa blížia:", footer: "Upozornenia si môžeš vypnúť v Profile alebo pri každej položke.",
  },
  en: {
    payment: "Payment", subscription: "Subscription", insurance: "Insurance", vehicle: "Vehicle", warranty: "Warranty ends", document: "Document expires",
    today: "today", tomorrow: "tomorrow", inDays: "in {n} days", subject: "LIFEFILE: upcoming deadline", open: "Open LIFEFILE",
    intro: "A reminder of your upcoming deadlines:", footer: "You can turn notifications off in Profile or on each item.",
  },
  cs: {
    payment: "Platba", subscription: "Předplatné", insurance: "Pojištění", vehicle: "Vozidlo", warranty: "Konec záruky", document: "Konec platnosti dokumentu",
    today: "dnes", tomorrow: "zítra", inDays: "za {n} dní", subject: "LIFEFILE: blíží se termín", open: "Otevřít LIFEFILE",
    intro: "Připomínáme termíny, které se blíží:", footer: "Upozornění si můžeš vypnout v Profilu nebo u každé položky.",
  },
};
const KIND: Record<string, Record<string, string>> = {
  sk: { stk: "STK", ek: "Emisná kontrola", pzp: "PZP", casco: "Havarijné poistenie", vignette: "Diaľničná známka", oil: "Výmena oleja", service: "Servis", tires: "Prezutie", filters: "Filtre", other: "Termín" },
  en: { stk: "Inspection", ek: "Emissions check", pzp: "Liability insurance", casco: "Comprehensive insurance", vignette: "Vignette", oil: "Oil change", service: "Service", tires: "Tyre change", filters: "Filters", other: "Deadline" },
  cs: { stk: "STK", ek: "Měření emisí", pzp: "Povinné ručení", casco: "Havarijní pojištění", vignette: "Dálniční známka", oil: "Výměna oleje", service: "Servis", tires: "Přezutí", filters: "Filtry", other: "Termín" },
};

function line(n: N, lang: string) {
  const t = T[lang] ?? T.sk;
  const when = n.offset_days === 0 ? t.today : n.offset_days === 1 ? t.tomorrow : t.inDays.replace("{n}", String(n.offset_days));
  const what = n.entity_type === "vehicle" ? `${(KIND[lang] ?? KIND.sk)[n.subkind ?? "other"] ?? n.subkind} · ${n.title}` : `${t[n.entity_type]}: ${n.title}`;
  return { what, when, text: `${what} – ${when}` };
}


// Firebase Cloud Messaging (mobilná aplikácia). Kľúč servisného účtu je v Edge secret FCM_SERVICE_ACCOUNT (JSON).
type SA = { client_email: string; private_key: string; project_id: string };
let fcmToken: { token: string; exp: number } | null = null;
const b64url = (b: ArrayBuffer | string) =>
  btoa(typeof b === "string" ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function fcmAccess(sa: SA): Promise<string> {
  if (fcmToken && fcmToken.exp > Date.now() + 60000) return fcmToken.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${b64url(sig)}` }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("fcm_auth_failed");
  fcmToken = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return fcmToken.token;
}
async function fcmSend(sa: SA, token: string, title: string, body: string, url: string): Promise<"ok" | "gone" | "error"> {
  const access = await fcmAccess(sa);
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { token, notification: { title, body }, data: { url }, android: { priority: "high" }, apns: { payload: { aps: { sound: "default" } } } } }),
  });
  if (r.ok) return "ok";
  return r.status === 404 || r.status === 400 ? "gone" : "error";
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const CORS = {
  "Access-Control-Allow-Origin": APP_URL,
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const TEST: Record<string, [string, string]> = {
  sk: ["LIFEFILE", "Skúšobné upozornenie – všetko funguje."],
  en: ["LIFEFILE", "Test notification – everything works."],
  cs: ["LIFEFILE", "Zkušební upozornění – vše funguje."],
};

// Skúšobné upozornenie pre prihláseného používateľa (tlačidlo v Profile)
async function sendTest(req: Request, supabase: SupabaseClient) {
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const { data: u } = await supabase.auth.getUser(token);
  if (!u?.user) return json({ error: "unauthorized" }, 401);
  const uid = u.user.id;
  const [{ data: vPriv }, { data: vPub }, { data: subs }, { data: p }] = await Promise.all([
    supabase.rpc("app_secret", { secret_name: "vapid_private" }),
    supabase.rpc("app_secret", { secret_name: "vapid_public" }),
    supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("owner_id", uid).limit(10),
    supabase.from("user_profiles").select("language").eq("id", uid).maybeSingle(),
  ]);
  if (vPriv && vPub) webpush.setVapidDetails("mailto:noreply@lifefile.app", vPub as string, vPriv as string);
  let fcmSa: SA | null = null;
  try {
    const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
    if (raw) fcmSa = JSON.parse(raw) as SA;
  } catch {
    fcmSa = null;
  }
  const [title, body] = TEST[(p?.language as string) ?? "sk"] ?? TEST.sk;
  const out = { devices: subs?.length ?? 0, sent: 0, failed: 0, fcm_configured: !!fcmSa, errors: [] as string[] };
  for (const sub of (subs ?? []) as { id: string; endpoint: string; p256dh: string; auth: string }[]) {
    try {
      if (sub.endpoint.startsWith("fcm:")) {
        if (!fcmSa) { out.failed++; out.errors.push("fcm_not_configured"); continue; }
        const r = await fcmSend(fcmSa, sub.endpoint.slice(4), title, body, "/profile");
        if (r === "ok") out.sent++;
        else { out.failed++; out.errors.push(`fcm_${r}`); if (r === "gone") await supabase.from("push_subscriptions").delete().eq("id", sub.id); }
      } else {
        if (!vPriv) { out.failed++; continue; }
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify({ title, body, url: "/profile", tag: "test" }));
        out.sent++;
      }
    } catch (e) {
      out.failed++;
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await supabase.from("push_subscriptions").delete().eq("id", sub.id);
      out.errors.push(String((e as Error).message ?? e).slice(0, 120));
    }
  }
  return json(out);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  if (!req.headers.get("x-cron-secret") && (req.headers.get("authorization") ?? "").startsWith("Bearer ")) return sendTest(req, supabase);
  const { data: cronSecret } = await supabase.rpc("app_secret", { secret_name: "cron_secret" });
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) return new Response("forbidden", { status: 403 });

  const [{ data: vPriv }, { data: vPub }] = await Promise.all([
    supabase.rpc("app_secret", { secret_name: "vapid_private" }),
    supabase.rpc("app_secret", { secret_name: "vapid_public" }),
  ]);
  if (vPriv && vPub) webpush.setVapidDetails("mailto:noreply@lifefile.app", vPub as string, vPriv as string);

  const since = new Date(Date.now() - 2 * 86400000).toISOString();
  const { data: notes } = await supabase
    .from("notifications")
    .select("id, owner_id, entity_type, subkind, title, due_date, offset_days, href")
    .gte("created_at", since)
    .order("due_date");
  const ids = (notes ?? []).map((n) => n.id);
  const { data: logs } = ids.length
    ? await supabase.from("notification_logs").select("notification_id, channel").in("notification_id", ids)
    : { data: [] as { notification_id: string; channel: string }[] };
  const done = new Set((logs ?? []).map((l) => `${l.notification_id}:${l.channel}`));

  const byUser = new Map<string, N[]>();
  for (const n of (notes ?? []) as N[]) byUser.set(n.owner_id, [...(byUser.get(n.owner_id) ?? []), n]);

  const resendKey = Deno.env.get("RESEND_API_KEY");
  const mailFrom = Deno.env.get("MAIL_FROM") ?? "LIFEFILE <onboarding@resend.dev>";
  const twSid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const twToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  const twFrom = Deno.env.get("TWILIO_FROM");
  const stats = { users: byUser.size, push: 0, email: 0, sms: 0, failed: 0 };
  let fcmSa: SA | null = null;
  try {
    const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
    if (raw) fcmSa = JSON.parse(raw) as SA;
  } catch {
    fcmSa = null;
  }

  const log = (n: N, channel: string, status: string, error?: string) =>
    supabase.from("notification_logs").insert({
      owner_id: n.owner_id,
      notification_id: n.id,
      channel,
      status,
      error: error ?? null,
      dedupe_key: `${n.id}:${channel}`,
      sent_at: status === "sent" ? new Date().toISOString() : null,
    });

  for (const [uid, list] of byUser) {
    const [{ data: s }, { data: p }] = await Promise.all([
      supabase.from("user_settings").select("notifications_enabled, push_enabled, email_enabled, sms_enabled, phone").eq("user_id", uid).maybeSingle(),
      supabase.from("user_profiles").select("language").eq("id", uid).maybeSingle(),
    ]);
    if (!s?.notifications_enabled) continue;
    const lang = p?.language ?? "sk";
    const t = T[lang] ?? T.sk;

    // Push: jedno upozornenie na položku
    if (s.push_enabled && (vPriv || fcmSa)) {
      const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("owner_id", uid);
      for (const n of list) {
        if (done.has(`${n.id}:push`) || !subs?.length) continue;
        const l = line(n, lang);
        let ok = false;
        let lastErr = "";
        for (const sub of subs) {
          if (sub.endpoint.startsWith("fcm:")) {
            if (!fcmSa) continue;
            try {
              const res = await fcmSend(fcmSa, sub.endpoint.slice(4), l.what, l.when, n.href);
              if (res === "ok") ok = true;
              else if (res === "gone") await supabase.from("push_subscriptions").delete().eq("id", sub.id);
              else lastErr = "fcm_error";
            } catch (e) {
              lastErr = String((e as Error).message ?? e);
            }
            continue;
          }
          try {
            if (!vPriv) continue;
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
              JSON.stringify({ title: l.what, body: l.when, url: n.href, tag: n.id }),
            );
            ok = true;
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode;
            if (code === 404 || code === 410) await supabase.from("push_subscriptions").delete().eq("id", sub.id);
            lastErr = String((e as Error).message ?? e);
          }
        }
        await log(n, "push", ok ? "sent" : "failed", ok ? undefined : lastErr);
        ok ? stats.push++ : stats.failed++;
      }
    }

    // E-mail: jeden súhrnný e-mail za deň
    const forMail = list.filter((n) => !done.has(`${n.id}:email`));
    if (s.email_enabled && resendKey && forMail.length) {
      const { data: u } = await supabase.auth.admin.getUserById(uid);
      const to = u?.user?.email;
      if (to) {
        const items = forMail.map((n) => line(n, lang));
        const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#faf8f4;padding:24px;color:#1c1c1a">
<div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #ebe7df;border-radius:16px;padding:24px">
<div style="font-weight:700;letter-spacing:2px;margin-bottom:16px">LIFEFILE</div>
<p style="margin:0 0 12px">${esc(t.intro)}</p>
${items.map((i) => `<div style="padding:10px 0;border-top:1px solid #ebe7df"><b>${esc(i.what)}</b><br><span style="color:#807d76">${esc(i.when)}</span></div>`).join("")}
<p style="margin:20px 0 0"><a href="${APP_URL}" style="display:inline-block;background:#24241f;color:#faf8f4;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:600">${esc(t.open)}</a></p>
<p style="color:#807d76;font-size:12px;margin-top:20px">${esc(t.footer)}</p></div></div>`;
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: mailFrom, to, subject: t.subject, html, text: items.map((i) => i.text).join("\n") }),
        });
        const err = r.ok ? undefined : await r.text();
        for (const n of forMail) await log(n, "email", r.ok ? "sent" : "failed", err);
        r.ok ? stats.email++ : stats.failed++;
      }
    }

    // SMS: jedna krátka správa za deň
    const forSms = list.filter((n) => !done.has(`${n.id}:sms`));
    if (s.sms_enabled && s.phone && twSid && twToken && twFrom && forSms.length) {
      const body = `LIFEFILE: ${forSms.slice(0, 3).map((n) => line(n, lang).text).join("; ")}${forSms.length > 3 ? ` (+${forSms.length - 3})` : ""}`;
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twSid}/Messages.json`, {
        method: "POST",
        headers: { Authorization: `Basic ${btoa(`${twSid}:${twToken}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ To: s.phone, From: twFrom, Body: body.slice(0, 320) }),
      });
      const err = r.ok ? undefined : await r.text();
      for (const n of forSms) await log(n, "sms", r.ok ? "sent" : "failed", err);
      r.ok ? stats.sms++ : stats.failed++;
    }
  }

  return new Response(JSON.stringify(stats), { headers: { "Content-Type": "application/json" } });
});
