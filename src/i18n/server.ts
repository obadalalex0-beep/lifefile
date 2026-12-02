import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { dicts, isLang, type Lang } from "./dictionaries";

export type Theme = "light" | "dark" | "auto";

// Jazyk, vzhľad a používateľ pre aktuálnu požiadavku (cache = jeden dotaz na požiadavku).
export const getI18n = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const cookieLang = (await cookies()).get("lang")?.value;
  let lang: Lang = isLang(cookieLang) ? cookieLang : "sk";
  let theme: Theme = "auto";
  let profile: { display_name: string | null; onboarding_done: boolean; currency: string; country: string | null } | null = null;
  let showBell = true;
  let unread = 0;

  if (user) {
    // Všetko naraz (jedna cesta do databázy namiesto viacerých za sebou)
    const [p, s, n] = await Promise.all([
      supabase.from("user_profiles").select("display_name, language, onboarding_done, currency, country").eq("id", user.id).maybeSingle(),
      supabase.from("user_settings").select("theme, in_app_enabled, notifications_enabled").eq("user_id", user.id).maybeSingle(),
      supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    ]);
    showBell = s.data?.in_app_enabled !== false && s.data?.notifications_enabled !== false;
    unread = showBell ? n.count ?? 0 : 0;
    if (p.data) {
      if (isLang(p.data.language)) lang = p.data.language;
      profile = {
        display_name: p.data.display_name,
        onboarding_done: p.data.onboarding_done,
        currency: p.data.currency,
        country: p.data.country,
      };
    }
    if (s.data?.theme === "light" || s.data?.theme === "dark" || s.data?.theme === "auto") theme = s.data.theme;
  }

  return { lang, dict: dicts[lang], theme, user, profile, showBell, unread };
});
