import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import type { Row } from "@/components/record-module";
import { InsuranceView } from "./view";

export default async function Page() {
  const { user, profile } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("insurances").select("*").order("renewal_date", { ascending: true, nullsFirst: false });
  return <InsuranceView rows={(data ?? []) as Row[]} userId={user!.id} currency={profile?.currency?.trim() || "EUR"} />;
}
