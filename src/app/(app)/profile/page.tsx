import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { ProfileSettings } from "./profile-settings";

export default async function ProfilePage() {
  const { user, theme } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_settings")
    .select("notifications_enabled, in_app_enabled, push_enabled, email_enabled, sms_enabled, phone, default_offsets")
    .eq("user_id", user!.id)
    .maybeSingle();
  return (
    <ProfileSettings
      userId={user!.id}
      email={user!.email ?? ""}
      theme={theme}
      notifications={data?.notifications_enabled ?? true}
      offsets={(data?.default_offsets ?? {}) as Record<string, number[]>}
      channels={{
        in_app_enabled: data?.in_app_enabled ?? true,
        push_enabled: data?.push_enabled ?? true,
        email_enabled: data?.email_enabled ?? true,
        sms_enabled: data?.sms_enabled ?? false,
        phone: data?.phone ?? null,
      }}
    />
  );
}
