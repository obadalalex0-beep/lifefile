"use client";
// Hlavička: prepínač svetlý/tmavý režim a výber jazyka v rozbaľovacom zozname.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useI18n, setLangCookie } from "@/i18n/provider";
import { LANGS, type Lang } from "@/i18n/dictionaries";
import { Icon } from "./kind";

const MOON = "M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z";
const SUN = "M12 7a5 5 0 100 10 5 5 0 000-10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4";

export function HeaderControls({ userId }: { userId: string }) {
  const { lang } = useI18n();
  const router = useRouter();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const attr = document.documentElement.getAttribute("data-theme");
    setDark(attr ? attr === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches);
  }, []);

  async function toggleTheme() {
    const v = dark ? "light" : "dark";
    setDark(!dark);
    document.documentElement.setAttribute("data-theme", v);
    await createClient().from("user_settings").update({ theme: v }).eq("user_id", userId);
  }

  async function changeLang(l: Lang) {
    setLangCookie(l);
    await createClient().from("user_profiles").update({ language: l }).eq("id", userId);
    router.refresh();
  }

  const box = "flex h-10 items-center justify-center rounded-xl bg-card";
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={toggleTheme} className={`${box} w-10`} style={{ border: "1px solid var(--line)" }} aria-label={dark ? "Light mode" : "Dark mode"}>
        <Icon d={dark ? SUN : MOON} size={18} />
      </button>
      <label className={`${box} relative gap-1.5 pl-3 pr-2 text-sm font-semibold`} style={{ border: "1px solid var(--line)" }}>
        {lang.toUpperCase()}
        <Icon d="M6 9l6 6 6-6" size={16} />
        <select aria-label="Jazyk / Language" value={lang} onChange={(e) => changeLang(e.target.value as Lang)} className="absolute inset-0 cursor-pointer opacity-0">
          {LANGS.map((l) => (
            <option key={l} value={l}>{l === "sk" ? "Slovenčina" : l === "en" ? "English" : "Čeština"}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
