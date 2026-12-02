import { redirect } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage() {
  const { user, profile } = await getI18n();
  if (!user) redirect("/login");
  if (profile?.onboarding_done) redirect("/");
  return (
    <main className="wrap">
      <OnboardingForm userId={user.id} />
    </main>
  );
}
