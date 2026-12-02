// Okamžitá odozva pri prechode medzi stránkami: kostra obsahu, kým sa načítajú údaje.
export default function Loading() {
  const bar = (w: string, h = 14) => <div className="animate-pulse rounded-md" style={{ width: w, height: h, background: "var(--soft)" }} />;
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="mt-1 mb-3">{bar("45%", 28)}</div>
      {[0, 1].map((c) => (
        <div key={c} className="card">
          {[0, 1, 2, 3].map((r) => (
            <div key={r} className="row">
              <div className="h-11 w-11 flex-none animate-pulse rounded-xl" style={{ background: "var(--soft)" }} />
              <div className="flex-1 space-y-2">
                {bar("60%")}
                {bar("35%", 11)}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
