// Ikony a farby podľa druhu položky (platba podľa kategórie, predplatné, poistenie, vozidlo…).
export type Kind = "payments" | "subscriptions" | "insurance" | "vehicles" | "things" | "documents";

const P = {
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  flame: "M12 3c1 3 5 5 5 10a5 5 0 01-10 0c0-3 2-4 2-6 1 1 2 2 2 3 0-3 0-5 1-7z",
  drop: "M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z",
  globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z",
  phone: "M8 2h8a1 1 0 011 1v18a1 1 0 01-1 1H8a1 1 0 01-1-1V3a1 1 0 011-1zM11 18h2",
  home: "M4 11l8-7 8 7v9H4zM10 20v-5h4v5",
  bank: "M3 9l9-5 9 5M5 9v9M19 9v9M9.5 9v9M14.5 9v9M3 20h18",
  card: "M3 6h18v12H3zM3 10h18M7 15h3",
  play: "M8 5v14l11-7z",
  shield: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z",
  car: "M5 15v-3l2-5h10l2 5v3M3 15h18v3H3zM6 18v1.5M18 18v1.5M5 12h14",
  file: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  box: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  stats: "M4 20V10M10 20V4M16 20v-7M22 20H2",
};

const CAT: Record<string, keyof typeof P> = {
  electricity: "bolt",
  gas: "flame",
  water: "drop",
  internet: "globe",
  phone: "phone",
  rent: "home",
  loan: "bank",
};
// Ikona aj bez kategórie podľa názvu (Elektrina, Internet, Nájom…)
const WORDS: [RegExp, keyof typeof P][] = [
  [/elektr|electric|energ/i, "bolt"],
  [/plyn|gas/i, "flame"],
  [/vod[aey]|water/i, "drop"],
  [/internet|wifi|optik|fiber/i, "globe"],
  [/telef|mobil|phone|orange|telekom|o2|4ka/i, "phone"],
  [/n[aá]j[oe]m|rent|byt|hypot|mortgage/i, "home"],
  [/[uú]ver|loan|spl[aá]tk|leasing|bank/i, "bank"],
  [/poist|insur|pojist/i, "shield"],
  [/stk|auto|car|servis|di[aá]ln/i, "car"],
  [/netflix|spotify|youtube|hbo|disney|apple|icloud|prime|max|predplat|subscr/i, "play"],
];

export function iconFor(kind: Kind, opts: { catKey?: string | null; title?: string | null } = {}): string {
  if (kind === "subscriptions") return P.play;
  if (kind === "insurance") return P.shield;
  if (kind === "vehicles") return P.car;
  if (kind === "things") return P.box;
  if (kind === "documents") return P.file;
  if (opts.catKey && CAT[opts.catKey]) return P[CAT[opts.catKey]];
  for (const [re, k] of WORDS) if (opts.title && re.test(opts.title)) return P[k];
  return P.card;
}

export const MODULE_ICON: Record<string, string> = {
  payments: P.card,
  subscriptions: P.play,
  insurance: P.shield,
  vehicles: P.car,
  documents: P.file,
  things: P.box,
  stats: P.stats,
};

export function Icon({ d, size = 20, stroke = 1.6 }: { d: string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function IconBox({ d, kind }: { d: string; kind?: Kind | "stats" }) {
  const style = kind
    ? { background: `var(--k-${kind}-bg)`, color: `var(--k-${kind})` }
    : { background: "var(--soft)" };
  return (
    <span className="flex h-11 w-11 flex-none items-center justify-center rounded-[14px]" style={style}>
      <Icon d={d} />
    </span>
  );
}
