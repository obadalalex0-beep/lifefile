import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";
import { terms } from "@/lib/legal";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "LIFEFILE – Podmienky používania" };

export default async function TermsPage() {
  const { lang, dict } = await getI18n();
  return <LegalPage doc={terms(lang)} back={dict.common.back} />;
}
