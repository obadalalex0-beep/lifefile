import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { privacy } from "@/lib/legal";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "LIFEFILE – Ochrana osobných údajov" };

export default async function PrivacyPage() {
  const { lang, dict } = await getI18n();
  return <LegalPage doc={privacy(lang)} back={dict.common.back} />;
}
