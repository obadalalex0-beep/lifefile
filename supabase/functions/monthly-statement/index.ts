// Mesačný výpis e-mailom (Resend). Spúšťa ho pg_cron 1. dňa v mesiaci (hlavička x-cron-secret)
// pre všetkých so zapnutým výpisom, alebo prihlásený používateľ tlačidlom „Poslať výpis teraz“ (Bearer JWT).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.47.10";

const APP_URL = Deno.env.get("APP_URL") ?? "https://lifefile-app.vercel.app";
const CORS = {
  "Access-Control-Allow-Origin": APP_URL,
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
type R = Record<string, unknown>;

const L: Record<string, Record<string, string>> = {
  sk: {
    subject: "LIFEFILE: mesačný výpis – {m}", hello: "Mesačný výpis za {m}", intro: "Prehľad všetkého, čo máš v LIFEFILE. Tento e-mail si ulož – je to aj tvoja záloha.",
    monthly: "Pravidelné výdavky mesačne", yearly: "Ročne spolu", upcoming: "Čo ťa čaká (najbližších 45 dní)", none: "Nič.",
    payments: "Platby na zaplatenie", paidLast: "Zaplatené minulý mesiac", subs: "Predplatné", ins: "Poistenie", veh: "Vozidlá a termíny", things: "Záruky", docs: "Dokumenty s platnosťou",
    repeat_none: "jednorazovo", repeat_week: "týždenne", repeat_month: "mesačne", repeat_year: "ročne", repeat_q: "každé 3 mesiace", repeat_h: "každých 6 mesiacov",
    until: "do", open: "Otvoriť LIFEFILE", footer: "Výpis si môžeš vypnúť v Profile → Upozornenia. Čísla kariet LIFEFILE nikdy neukladá.",
    autopay: "trvalý príkaz",
  },
  en: {
    subject: "LIFEFILE: monthly statement – {m}", hello: "Monthly statement for {m}", intro: "An overview of everything in LIFEFILE. Keep this email – it is also your backup.",
    monthly: "Regular costs per month", yearly: "Per year", upcoming: "Coming up (next 45 days)", none: "Nothing.",
    payments: "Payments to pay", paidLast: "Paid last month", subs: "Subscriptions", ins: "Insurance", veh: "Vehicles and deadlines", things: "Warranties", docs: "Documents with expiry",
    repeat_none: "one-time", repeat_week: "weekly", repeat_month: "monthly", repeat_year: "yearly", repeat_q: "every 3 months", repeat_h: "every 6 months",
    until: "until", open: "Open LIFEFILE", footer: "You can turn the statement off in Profile → Notifications. LIFEFILE never stores card numbers.",
    autopay: "standing order",
  },
  cs: {
    subject: "LIFEFILE: měsíční výpis – {m}", hello: "Měsíční výpis za {m}", intro: "Přehled všeho, co máš v LIFEFILE. Tento e-mail si ulož – je to i tvoje záloha.",
    monthly: "Pravidelné výdaje měsíčně", yearly: "Ročně celkem", upcoming: "Co tě čeká (nejbližších 45 dní)", none: "Nic.",
    payments: "Platby k zaplacení", paidLast: "Zaplaceno minulý měsíc", subs: "Předplatné", ins: "Pojištění", veh: "Vozidla a termíny", things: "Záruky", docs: "Dokumenty s platností",
    repeat_none: "jednorázově", repeat_week: "týdně", repeat_month: "měsíčně", repeat_year: "ročně", repeat_q: "každé 3 měsíce", repeat_h: "každých 6 měsíců",
    until: "do", open: "Otevřít LIFEFILE", footer: "Výpis si můžeš vypnout v Profilu → Upozornění. Čísla karet LIFEFILE nikdy neukládá.",
    autopay: "trvalý příkaz",
  },
};
const LOCALE: Record<string, string> = { sk: "sk-SK", en: "en-GB", cs: "cs-CZ" };
const KIND: Record<string, string> = { stk: "STK", ek: "EK", pzp: "PZP", casco: "Havarijné / Casco", vignette: "Diaľničná známka", oil: "Olej", service: "Servis", tires: "Pneumatiky", filters: "Filtre", other: "Iné" };

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const perMonth = (a: number, unit: unknown, i: unknown) => {
  const n = Number(i) > 0 ? Number(i) : 1;
  return unit === "week" ? (a * 4.345) / n : unit === "year" ? a / (12 * n) : unit === "month" ? a / n : unit === "day" ? (a * 30.44) / n : 0;
};
const insYear = (r: R) => {
  const p = Number(r.premium) || 0;
  const f = String(r.premium_frequency ?? "year");
  return f === "month" ? p * 12 : f === "quarter" ? p * 4 : f === "half" ? p * 2 : p;
};

async function buildAndSend(supabase: SupabaseClient, uid: string, email: string, resendKey: string, mailFrom: string) {
  const [{ data: prof }, pay, tx, subs, ins, veh, vm, war, docs] = await Promise.all([
    supabase.from("user_profiles").select("language, currency, display_name").eq("id", uid).maybeSingle(),
    supabase.from("payments").select("*").eq("owner_id", uid).neq("status", "cancelled").order("due_date"),
    supabase.from("payment_transactions").select("payment_id, amount_paid, paid_on").eq("owner_id", uid),
    supabase.from("subscriptions").select("*").eq("owner_id", uid).order("name"),
    supabase.from("insurances").select("*").eq("owner_id", uid).order("insurer"),
    supabase.from("vehicles").select("*").eq("owner_id", uid),
    supabase.from("vehicle_maintenance").select("*").eq("owner_id", uid).is("completed_at", null).order("due_date"),
    supabase.from("warranties").select("*").eq("owner_id", uid).order("warranty_end"),
    supabase.from("documents").select("title, expires_on").eq("owner_id", uid).not("expires_on", "is", null).order("expires_on"),
  ]);
  const lang = (prof?.language as string) in L ? (prof!.language as string) : "sk";
  const t = L[lang];
  const loc = LOCALE[lang];
  const cur = String(prof?.currency ?? "EUR").trim() || "EUR";
  const money = (a: unknown, c?: unknown) => new Intl.NumberFormat(loc, { style: "currency", currency: String(c ?? cur).trim() || cur }).format(Number(a) || 0);
  const date = (d: unknown) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString(loc, { day: "numeric", month: "numeric", year: "numeric" }) : "");
  const now = new Date();
  const monthName = now.toLocaleDateString(loc, { month: "long", year: "numeric" });
  const today = now.toISOString().slice(0, 10);
  const horizon = new Date(now.getTime() + 45 * 86400000).toISOString().slice(0, 10);
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 7);
  const rep = (u: unknown, i: unknown) =>
    !u ? t.repeat_none : u === "week" ? t.repeat_week : u === "year" ? t.repeat_year : Number(i) === 3 ? t.repeat_q : Number(i) === 6 ? t.repeat_h : t.repeat_month;

  const payments = (pay.data ?? []) as R[];
  const open = payments.filter((p) => p.status !== "paid");
  const latest = new Map<string, R>();
  for (const p of payments) if (p.recurrence_unit && !p.recurrence_paused) {
    const o = latest.get(String(p.series_id));
    if (!o || Number(o.period_index) < Number(p.period_index)) latest.set(String(p.series_id), p);
  }
  const activeSubs = ((subs.data ?? []) as R[]).filter((s) => s.status === "active");
  const activeIns = ((ins.data ?? []) as R[]).filter((s) => s.status !== "ended");
  const regular =
    [...latest.values()].reduce((s, p) => s + perMonth(Number(p.amount), p.recurrence_unit, p.recurrence_interval), 0) +
    activeSubs.reduce((s, x) => s + perMonth(Number(x.price), x.billing_unit, x.billing_interval), 0) +
    activeIns.reduce((s, x) => s + insYear(x) / 12, 0);
  const payById = new Map(payments.map((p) => [String(p.id), p]));
  const paidLast = ((tx.data ?? []) as R[]).filter((x) => String(x.paid_on).startsWith(lastMonth));
  const vehById = new Map(((veh.data ?? []) as R[]).map((v) => [String(v.id), v]));

  const upcoming: [string, string, string][] = [
    ...open.filter((p) => String(p.due_date) <= horizon).map((p) => [String(p.due_date), String(p.title), money(p.amount, p.currency)] as [string, string, string]),
    ...activeSubs.filter((s) => s.next_payment_date && String(s.next_payment_date) <= horizon).map((s) => [String(s.next_payment_date), String(s.name), money(s.price, s.currency)] as [string, string, string]),
    ...activeIns.filter((x) => x.renewal_date && String(x.renewal_date) <= horizon).map((x) => [String(x.renewal_date), `${t.ins}: ${x.insurer}`, ""] as [string, string, string]),
    ...((vm.data ?? []) as R[]).filter((x) => String(x.due_date) <= horizon).map((x) => {
      const v = vehById.get(String(x.vehicle_id));
      return [String(x.due_date), `${KIND[String(x.kind)] ?? x.kind} · ${v?.plate || [v?.make, v?.model].filter(Boolean).join(" ")}`, ""] as [string, string, string];
    }),
    ...((war.data ?? []) as R[]).filter((x) => x.warranty_end && String(x.warranty_end) >= today && String(x.warranty_end) <= horizon).map((x) => [String(x.warranty_end), `${t.things}: ${x.name}`, ""] as [string, string, string]),
  ].sort((a, b) => a[0].localeCompare(b[0]));

  const section = (title: string, rows: string[][]) =>
    `<h3 style="margin:22px 0 6px;font-size:13px;letter-spacing:.8px;text-transform:uppercase;color:#807d76">${esc(title)}</h3>` +
    (rows.length
      ? `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows
          .map((r) => `<tr>${r.map((c, i) => `<td style="padding:7px 0;border-top:1px solid #ebe7df;${i === r.length - 1 ? "text-align:right;white-space:nowrap" : i === 0 ? "" : "color:#807d76;padding-left:8px"}">${c}</td>`).join("")}</tr>`)
          .join("")}</table>`
      : `<p style="color:#807d76;margin:4px 0">${esc(t.none)}</p>`);

  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#faf8f4;padding:24px;color:#1c1c1a">
<div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #ebe7df;border-radius:16px;padding:24px">
<div style="font-weight:700;letter-spacing:2px;margin-bottom:14px">LIFEFILE</div>
<h2 style="margin:0 0 6px;font-size:22px">${esc(t.hello.replace("{m}", monthName))}</h2>
<p style="margin:0 0 16px;color:#807d76">${esc(t.intro)}</p>
<table style="width:100%;border-collapse:separate;border-spacing:8px 0;margin:0 -8px"><tr>
<td style="background:#f4f1ea;border-radius:12px;padding:14px"><div style="font-size:22px;font-weight:700">${esc(money(regular))}</div><div style="font-size:12px;color:#807d76">${esc(t.monthly)}</div></td>
<td style="background:#f4f1ea;border-radius:12px;padding:14px"><div style="font-size:22px;font-weight:700">${esc(money(regular * 12))}</div><div style="font-size:12px;color:#807d76">${esc(t.yearly)}</div></td>
</tr></table>
${section(t.upcoming, upcoming.map(([d, n, a]) => [esc(n), esc(date(d)), esc(a)]))}
${section(t.payments, open.map((p) => [esc(p.title), esc(`${date(p.due_date)} · ${rep(p.recurrence_unit, p.recurrence_interval)}${p.autopay ? ` · ${t.autopay}` : ""}`), esc(money(p.amount, p.currency))]))}
${section(t.paidLast, paidLast.map((x) => { const p = payById.get(String(x.payment_id)); return [esc(p?.title), esc(date(x.paid_on)), esc(money(x.amount_paid, p?.currency))]; }))}
${section(t.subs, activeSubs.map((s) => [esc(s.name), esc(`${rep(s.billing_unit, s.billing_interval)}${s.next_payment_date ? ` · ${date(s.next_payment_date)}` : ""}`), esc(money(s.price, s.currency))]))}
${section(t.ins, activeIns.map((x) => [esc(`${x.insurer}${x.contract_number ? ` · ${x.contract_number}` : ""}`), esc(x.renewal_date ? date(x.renewal_date) : ""), esc(x.premium ? money(x.premium, x.currency) : "")]))}
${section(t.veh, ((veh.data ?? []) as R[]).map((v) => {
    const next = ((vm.data ?? []) as R[]).filter((x) => x.vehicle_id === v.id).slice(0, 3).map((x) => `${KIND[String(x.kind)] ?? x.kind} ${date(x.due_date)}`).join(", ");
    return [esc([v.make, v.model].filter(Boolean).join(" ")), esc(next), esc(v.plate)];
  }))}
${section(t.things, ((war.data ?? []) as R[]).filter((x) => x.warranty_end).map((x) => [esc(x.name), esc(`${t.until} ${date(x.warranty_end)}`), esc(x.price ? money(x.price, x.currency) : "")]))}
${section(t.docs, ((docs.data ?? []) as R[]).map((x) => [esc(x.title), "", esc(date(x.expires_on))]))}
<p style="margin:24px 0 0"><a href="${APP_URL}" style="display:inline-block;background:#24241f;color:#faf8f4;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:600">${esc(t.open)}</a></p>
<p style="color:#807d76;font-size:12px;margin-top:20px">${esc(t.footer)}</p></div></div>`;

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: mailFrom, to: email, subject: t.subject.replace("{m}", monthName), html }),
  });
  if (r.ok) await supabase.from("user_settings").update({ last_report_at: new Date().toISOString() }).eq("user_id", uid);
  return { ok: r.ok, error: r.ok ? undefined : (await r.text()).slice(0, 300) };
}

function jwtPayload(token: string): R {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return {};
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const mailFrom = Deno.env.get("MAIL_FROM") ?? "LIFEFILE <onboarding@resend.dev>";

  // 1) Ručné odoslanie prihláseným používateľom
  const auth = req.headers.get("authorization") ?? "";
  if (auth.startsWith("Bearer ") && !req.headers.get("x-cron-secret")) {
    const token = auth.slice(7);
    const { data: u } = await supabase.auth.getUser(token);
    if (!u?.user?.email) return json({ error: "unauthorized" }, 401);
    // Ak má používateľ 2FA, musí byť relácia overená kódom
    const { data: f } = await supabase.auth.admin.mfa.listFactors({ userId: u.user.id });
    if ((f?.factors ?? []).some((x) => x.status === "verified") && jwtPayload(token).aal !== "aal2") return json({ error: "mfa_required" }, 403);
    if (!resendKey) return json({ error: "no_email_provider" }, 503);
    const { data: s } = await supabase.from("user_settings").select("last_report_at").eq("user_id", u.user.id).maybeSingle();
    if (s?.last_report_at && Date.now() - new Date(s.last_report_at).getTime() < 10 * 60 * 1000) return json({ error: "too_often" }, 429);
    return json(await buildAndSend(supabase, u.user.id, u.user.email, resendKey, mailFrom));
  }

  // 2) Mesačné odoslanie všetkým (cron)
  const { data: cronSecret } = await supabase.rpc("app_secret", { secret_name: "cron_secret" });
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) return json({ error: "forbidden" }, 403);
  if (!resendKey) return json({ error: "no_email_provider" }, 503);
  const { data: users } = await supabase.from("user_settings").select("user_id").eq("monthly_report", true);
  const stats = { sent: 0, failed: 0 };
  for (const row of users ?? []) {
    const { data: u } = await supabase.auth.admin.getUserById(row.user_id);
    if (!u?.user?.email) continue;
    const r = await buildAndSend(supabase, row.user_id, u.user.email, resendKey, mailFrom);
    r.ok ? stats.sent++ : stats.failed++;
  }
  return json(stats);
});
