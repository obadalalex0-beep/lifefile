// Zmazanie účtu na žiadosť používateľa: zmaže súbory dokumentov a potom účet (údaje v DB sa zmažú kaskádou).
// Vyžaduje platné prihlásenie (JWT), potvrdenie e-mailom a 2FA reláciu, ak má používateľ 2FA zapnuté.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.47.10";

const APP_URL = Deno.env.get("APP_URL") ?? "https://lifefile-app.vercel.app";
const CORS = {
  "Access-Control-Allow-Origin": APP_URL,
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const { data: u } = await supabase.auth.getUser(token);
  const user = u?.user;
  if (!user?.email) return json({ error: "unauthorized" }, 401);

  const body = await req.json().catch(() => ({}));
  if (String(body.confirm ?? "").trim().toLowerCase() !== user.email.toLowerCase()) return json({ error: "confirm_mismatch" }, 400);

  const { data: f } = await supabase.auth.admin.mfa.listFactors({ userId: user.id });
  let aal = "";
  try {
    aal = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).aal ?? "";
  } catch { /* neplatný token už odmietol getUser */ }
  if ((f?.factors ?? []).some((x) => x.status === "verified") && aal !== "aal2") return json({ error: "mfa_required" }, 403);

  // Súbory dokumentov (všetko pod priečinkom používateľa)
  const bucket = supabase.storage.from("documents");
  for (let round = 0; round < 50; round++) {
    const { data: files } = await bucket.list(user.id, { limit: 1000 });
    if (!files?.length) break;
    const { error } = await bucket.remove(files.map((x) => `${user.id}/${x.name}`));
    if (error) return json({ error: "storage_failed" }, 500);
  }

  const { error } = await supabase.auth.admin.deleteUser(user.id);
  if (error) return json({ error: "delete_failed" }, 500);
  return json({ ok: true });
});
