import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { getI18n } from "@/i18n/server";
import { I18nProvider } from "@/i18n/provider";

export const metadata: Metadata = {
  title: "LIFEFILE",
  description: "Your Life. Your Documents. Your Deadlines. One Place.",
  appleWebApp: { capable: true, title: "LIFEFILE", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f6f6f1",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { lang, dict, theme } = await getI18n();
  return (
    <html lang={lang} data-theme={theme === "auto" ? undefined : theme}>
      <body>
        <I18nProvider lang={lang} dict={dict}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
