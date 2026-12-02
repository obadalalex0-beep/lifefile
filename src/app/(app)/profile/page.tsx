import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { ProfileSettings } from "./profile-settings";

export default async function ProfilePage() {
  const { user, theme } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.from("user_settings").select("notifications_enabled").eq("user_id", user!.id).maybeSingle();
  return <ProfileSettings userId={user!.id} email={user!.email ?? ""} theme={theme} notifications={data?.notifications_enabled ?? true} />;
}
