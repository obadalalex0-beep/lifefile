// Ochrana pred uložením čísla platobnej karty (13–19 číslic, aj s medzerami či pomlčkami).
// Rovnaké pravidlo platí aj v databáze (public.no_card_number).
export function looksLikeCard(v: unknown): boolean {
  return typeof v === "string" && /(\d[ -]?){12,18}\d/.test(v);
}
