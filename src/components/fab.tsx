"use client";
// Plávajúce tlačidlo „+": rýchle pridanie do ľubovoľného modulu.
import Link from "next/link";
import { useState } from "react";
import { useMod } from "./record-module";
import { Icon, MODULE_ICON } from "./kind";

const TARGETS = ["payments", "subscriptions", "insurance", "vehicles", "documents", "things"] as const;

export function Fab() {
  const m = useMod();
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && (
        <div className="fixed inset-0 z-30 bg-black/30" onClick={() => setOpen(false)}>
          <div
            className="absolute inset-x-0 bottom-0 mx-auto max-w-[560px] rounded-t-[22px] bg-card p-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full" style={{ background: "var(--line)" }} />
            <div className="h2">{m.g.add}</div>
            <div className="grid grid-cols-3 gap-2.5">
              {TARGETS.map((k) => (
                <Link key={k} href={`/${k}?add=1`} onClick={() => setOpen(false)} className="flex flex-col items-center gap-1.5 rounded-[14px] py-3.5 text-center" style={{ background: "var(--soft)" }}>
                  <Icon d={MODULE_ICON[k]} size={22} />
                  <span className="text-[12.5px] font-medium">{m.m[k]}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
      <button type="button" className="fab" aria-label={m.g.add} onClick={() => setOpen(true)}>
        <Icon d="M12 5v14M5 12h14" size={26} stroke={2} />
      </button>
    </>
  );
}
