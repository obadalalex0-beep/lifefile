// Opakovanie platieb. Termín k-tého obdobia sa vždy počíta od pôvodného dňa (anchor),
// nie od predchádzajúceho termínu, takže 31. január -> 28./29. február -> 31. marec.
export type Unit = "day" | "week" | "month" | "year";

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayStr(): string {
  return toDateStr(new Date());
}

export function addPeriods(anchor: string, unit: Unit, interval: number, k: number): string {
  const [y, m, d] = anchor.split("-").map(Number);
  if (unit === "day" || unit === "week") {
    const days = (unit === "week" ? 7 : 1) * interval * k;
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
  }
  const months = (unit === "year" ? 12 : 1) * interval * k;
  const total = m - 1 + months;
  const ny = y + Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${pad(nm + 1)}-${pad(Math.min(d, last))}`;
}

// Prepočet ceny na mesiac (pre štatistiky a súčty predplatného).
export function perMonth(amount: number, unit: string | null, interval: number | null): number {
  const i = interval && interval > 0 ? interval : 1;
  switch (unit) {
    case "day":
      return (amount * 30.44) / i;
    case "week":
      return (amount * 4.345) / i;
    case "year":
      return amount / (12 * i);
    case "month":
      return amount / i;
    default:
      return 0;
  }
}
