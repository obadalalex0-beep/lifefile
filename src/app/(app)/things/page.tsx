import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import type { Row } from "@/components/record-module";
import { ThingsView } from "./view";

export default async function Page() {
  const { user, profile } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("warranties").select("*").order("warranty_end", { ascending: true, nullsFirst: false });
  return <ThingsView rows={(data ?? []) as Row[]} userId={user!.id} currency={profile?.currency?.trim() || "EUR"} />;
}
