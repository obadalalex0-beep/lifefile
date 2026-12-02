// Známi poskytovatelia: podľa názvu platby navrhneme stránku, kde sa dá prihlásiť a zaplatiť.
// LIFEFILE platby nespracúva, iba otvorí stránku poskytovateľa.
export const PROVIDERS: { re: RegExp; name: string; url: string }[] = [
  { re: /\bzse\b|západoslov.*energ/i, name: "ZSE", url: "https://www.zse.sk" },
  { re: /\bsse\b|stredoslov.*energ/i, name: "SSE", url: "https://www.sse.sk" },
  { re: /\bvse\b|východoslov.*energ/i, name: "VSE", url: "https://www.vse.sk" },
  { re: /\bspp\b/i, name: "SPP", url: "https://www.spp.sk" },
  { re: /\bčez\b|\bcez\b/i, name: "ČEZ", url: "https://www.cez.cz" },
  { re: /telekom/i, name: "Slovak Telekom", url: "https://www.telekom.sk" },
  { re: /orange/i, name: "Orange", url: "https://www.orange.sk" },
  { re: /\bo2\b/i, name: "O2", url: "https://www.o2.sk" },
  { re: /\b4ka\b/i, name: "4ka", url: "https://www.4ka.sk" },
  { re: /\bbvs\b|bratislavsk.*vodár/i, name: "BVS", url: "https://www.bvsas.sk" },
  { re: /netflix/i, name: "Netflix", url: "https://www.netflix.com/YourAccount" },
  { re: /spotify/i, name: "Spotify", url: "https://www.spotify.com/account/" },
  { re: /youtube/i, name: "YouTube", url: "https://www.youtube.com/paid_memberships" },
  { re: /allianz/i, name: "Allianz", url: "https://www.allianzsp.sk" },
  { re: /generali/i, name: "Generali", url: "https://www.generali.sk" },
  { re: /kooperativa/i, name: "Kooperativa", url: "https://www.koop.sk" },
  { re: /union/i, name: "Union", url: "https://www.union.sk" },
  { re: /\bpsp?a?\b.*sociáln|sociálna poisťovňa/i, name: "Sociálna poisťovňa", url: "https://www.socpoist.sk" },
];

export function suggestProvider(title: string): { name: string; url: string } | null {
  const t = title.trim();
  if (!t) return null;
  return PROVIDERS.find((p) => p.re.test(t)) ?? null;
}

// Povolíme iba http(s) odkazy; bez schémy doplníme https://
export function normalizeUrl(v: string): string | null {
  const s = v.trim();
  if (!s) return null;
  const withScheme = /^https?:\/\//i.test(s) ? s : /^[a-z][a-z0-9+.-]*:/i.test(s) ? "" : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
