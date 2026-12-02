import { createClient } from "@/lib/supabase/server";
import { NotificationsView, type Note } from "./view";

export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, entity_type, subkind, title, due_date, offset_days, href, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  return <NotificationsView notes={(data ?? []) as Note[]} />;
}
