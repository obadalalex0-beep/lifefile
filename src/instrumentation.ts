// Server na Verceli beží v svetovom čase (UTC). Aby „dnes", počty dní a dátumy
// sedeli aj krátko po polnoci, počítame v stredoeurópskom čase (SK/CZ).
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") process.env.TZ = "Europe/Bratislava";
}
