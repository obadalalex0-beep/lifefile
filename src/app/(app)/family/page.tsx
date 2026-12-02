import { createClient } from "@/lib/supabase/server";
import { FamilyView, type Member } from "./view";

export default async function FamilyPage() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("family_overview");
  return <FamilyView members={(data ?? []) as Member[]} />;
}
