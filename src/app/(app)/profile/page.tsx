import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { ProfileSettings, type Section } from "./profile-settings";

const SECTIONS = ["look", "notif", "security", "data", "account"];

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const sp = await searchParams;
  const section = (SECTIONS.includes(sp.s ?? "") ? sp.s : null) as Section | null;
  const { user, theme } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_settings")
    .select("notifications_enabled, in_app_enabled, push_enabled, email_enabled, sms_enabled, phone, default_offsets, monthly_report, last_report_at")
    .eq("user_id", user!.id)
    .maybeSingle();
  return (
    <ProfileSettings
      section={section}
      userId={user!.id}
      email={user!.email ?? ""}
      theme={theme}
      notifications={data?.notifications_enabled ?? true}
      monthlyReport={data?.monthly_report ?? true}
      lastReportAt={data?.last_report_at ?? null}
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
