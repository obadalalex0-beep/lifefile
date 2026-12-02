import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import type { Row } from "@/components/record-module";
import { VehiclesView, type TaskRow } from "./view";
import { getFamilyId } from "@/lib/family";

export default async function Page() {
  const { user, profile } = await getI18n();
  const supabase = await createClient();
  const familyId = await getFamilyId();
  const [v, t] = await Promise.all([
    supabase.from("vehicles").select("*").order("created_at"),
    supabase.from("vehicle_maintenance").select("id, vehicle_id, kind, title, due_date, completed_at, notifications_enabled").order("due_date"),
  ]);
  return (
    <VehiclesView
      rows={(v.data ?? []) as Row[]}
      tasks={(t.data ?? []) as TaskRow[]}
      userId={user!.id}
      currency={profile?.currency?.trim() || "EUR"}
      familyId={familyId}
    />
  );
}
