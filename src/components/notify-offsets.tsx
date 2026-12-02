"use client";
// Koľko dní vopred upozorniť, zvlášť pre každý modul (user_settings.default_offsets).
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fmt } from "@/i18n/dictionaries";
import { useMod } from "@/components/record-module";

export type Offsets = Record<string, number[]>;
const KEYS = ["payment", "subscription", "insurance", "vehicle", "warranty", "document"] as const;
const CHOICES = [30, 14, 7, 3, 1, 0];
export const DEFAULT_OFFSETS: Offsets = { payment: [7, 3, 0], subscription: [7, 3, 0], insurance: [30, 14, 7, 0], vehicle: [30, 14, 7, 1, 0], warranty: [30, 7], document: [30, 14, 7] };

export function NotifyOffsets({ userId, initial, disabled }: { userId: string; initial: Offsets; disabled: boolean }) {
  const m = useMod();
  const supabase = useMemo(() => createClient(), []);
  const [o, setO] = useState<Offsets>({ ...DEFAULT_OFFSETS, ...initial });
  const [err, setErr] = useState("");

  async function toggle(k: string, d: number) {
    const cur = o[k] ?? [];
    const nextList = (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]).sort((a, b) => b - a);
    const next = { ...o, [k]: nextList };
    setO(next);
    const { error } = await supabase.from("user_settings").update({ default_offsets: next }).eq("user_id", userId);
    if (error) {
      setO(o);
      setErr(error.message);
    } else setErr("");
  }

  return (
    <div className="card" style={{ opacity: disabled ? 0.5 : 1, pointerEvents: disabled ? "none" : undefined }}>
      <h2 className="h2" style={{ marginBottom: 6 }}>{m.ntf.offsetsTitle}</h2>
      <p className="mb-2 text-[13px] text-mute">{m.ntf.offsetsHint}</p>
      {err && <p className="err">{err}</p>}
      {KEYS.map((k) => {
        const sel = o[k] ?? [];
        return (
          <div key={k} className="row" style={{ display: "block" }}>
            <div className="mb-2 text-[15px] font-medium">{(m.ntf.modKeys as Record<string, string>)[k]}</div>
            <div className="flex flex-wrap gap-1.5">
              {CHOICES.map((d) => {
                const on = sel.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(k, d)}
                    className={`rounded-full px-3 py-1.5 text-[13px] ${on ? "bg-ink font-semibold text-bg" : "bg-card text-mute"}`}
                    style={{ border: "1px solid var(--line)" }}
                  >
                    {d === 0 ? m.ntf.dayOf : fmt(m.ntf.daysBefore, { n: d })}
                  </button>
                );
              })}
            </div>
            {sel.length === 0 && <p className="note">{m.ntf.offMod}</p>}
          </div>
        );
      })}
    </div>
  );
}
