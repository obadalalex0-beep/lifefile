import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import type { Row } from "@/components/record-module";
import { getFamilyId } from "@/lib/family";
import { SubscriptionsView } from "./view";

export default async function Page() {
  const { user, profile } = await getI18n();
  const supabase = await createClient();
  const familyId = await getFamilyId();
  const { data } = await supabase.from("subscriptions").select("*").order("next_payment_date", { ascending: true, nullsFirst: false });
  return <SubscriptionsView rows={(data ?? []) as Row[]} userId={user!.id} currency={profile?.currency?.trim() || "EUR"} familyId={familyId} />;
}
