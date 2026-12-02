"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { Dict, Lang } from "./dictionaries";

const Ctx = createContext<{ lang: Lang; t: Dict } | null>(null);

export function I18nProvider({ lang, dict, children }: { lang: Lang; dict: Dict; children: ReactNode }) {
  return <Ctx.Provider value={{ lang, t: dict }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const c = useContext(Ctx);
  if (!c) throw new Error("I18nProvider chýba");
  return c;
}

export function setLangCookie(lang: Lang) {
  document.cookie = `lang=${lang};path=/;max-age=31536000;samesite=lax`;
}
