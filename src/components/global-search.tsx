"use client";
// Vyhľadávanie naprieč modulmi (platby, predplatné, poistenie, vozidlá, veci, dokumenty).
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useMod } from "./record-module";
import { Icon, IconBox, iconFor, type Kind } from "./kind";

type Hit = { kind: Kind; id: string; title: string; sub: string };

const SOURCES: { kind: Kind; table: string; cols: string[]; title: (r: Record<string, string | null>) => string; sub: (r: Record<string, string | null>) => string }[] = [
  { kind: "payments", table: "payments", cols: ["title", "payee", "note", "reference"], title: (r) => r.title ?? "", sub: (r) => [r.payee, r.due_date].filter(Boolean).join(" · ") },
  { kind: "subscriptions", table: "subscriptions", cols: ["name", "note"], title: (r) => r.name ?? "", sub: () => "" },
  { kind: "insurance", table: "insurances", cols: ["insurer", "contract_number", "note"], title: (r) => r.insurer ?? "", sub: (r) => r.contract_number ?? "" },
  { kind: "vehicles", table: "vehicles", cols: ["make", "model", "plate", "vin"], title: (r) => [r.make, r.model].filter(Boolean).join(" "), sub: (r) => r.plate ?? "" },
  { kind: "things", table: "warranties", cols: ["name", "brand", "model", "serial_number", "seller"], title: (r) => r.name ?? "", sub: (r) => [r.brand, r.model].filter(Boolean).join(" ") },
  { kind: "documents", table: "documents", cols: ["title", "note"], title: (r) => r.title ?? "", sub: () => "" },
];

export function GlobalSearch() {
  const m = useMod();
  const supabase = useMemo(() => createClient(), []);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);

  useEffect(() => {
    // Odstránime znaky, ktoré majú v PostgREST filtroch špeciálny význam
    const term = q.replace(/[%,()*\\:"]/g, " ").trim();
    if (term.length < 2) return setHits(null);
    let alive = true;
    const timer = setTimeout(async () => {
      const res = await Promise.all(
        SOURCES.map((s) =>
          supabase
            .from(s.table)
            .select("*")
            .or(s.cols.map((c) => `${c}.ilike.%${term}%`).join(","))
            .limit(5)
            .then(({ data }) => (data ?? []).map((r) => ({ kind: s.kind, id: r.id as string, title: s.title(r), sub: s.sub(r) }))),
        ),
      );
      if (alive) setHits(res.flat());
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, supabase]);

  return (
    <div className="mt-3">
      <label className="relative block">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute">
          <Icon d="M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4" size={18} />
        </span>
        <input className="fld" style={{ marginBottom: 0, paddingLeft: 38 }} type="search" placeholder={m.home.search} value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {hits && (
        <div className="card" style={{ marginTop: 8 }}>
          {hits.length === 0 && <p className="py-2 text-center text-sm text-mute">{m.home.noHits}</p>}
          {hits.map((h) => (
            <Link key={`${h.kind}-${h.id}`} href={`/${h.kind}?open=${h.id}`} className="row">
              <IconBox kind={h.kind} d={iconFor(h.kind, { title: h.title })} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-medium">{h.title}</div>
                <div className="truncate text-xs text-mute">{[(m.m as Record<string, string>)[h.kind], h.sub].filter(Boolean).join(" · ")}</div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
