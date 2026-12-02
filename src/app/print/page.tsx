import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/i18n/server";
import { LOCALES, fmt } from "@/i18n/dictionaries";
import { modDicts } from "@/i18n/modules";
import { buildTables, loadRaw } from "@/lib/export-data";
import { PrintButton } from "./print-button";

export default async function PrintPage() {
  const { lang } = await getI18n();
  const m = modDicts[lang];
  const tables = buildTables(await loadRaw(await createClient()), m).filter((t) => t.rows.length > 0);
  return (
    <main className="mx-auto max-w-[1000px] bg-white px-6 py-8 text-[12px] text-black">
      <style>{`@media print { .noprint { display: none } @page { margin: 14mm } } table { border-collapse: collapse; width: 100% } th, td { border-bottom: 1px solid #ddd; padding: 4px 6px; text-align: left; vertical-align: top } th { background: #f4f1ea }`}</style>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold">{m.exp.printTitle}</h1>
          <div className="text-[#777]">{fmt(m.exp.generated, { d: new Date().toLocaleString(LOCALES[lang]) })}</div>
        </div>
        <PrintButton label={m.exp.printBtn} />
      </div>
      {tables.map((t) => (
        <section key={t.key} className="mb-7" style={{ breakInside: "avoid-page" }}>
          <h2 className="mb-2 text-[15px] font-bold">{t.name} ({t.rows.length})</h2>
          <table>
            <thead>
              <tr>{t.headers.map((h) => <th key={h}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {t.rows.map((r, i) => (
                <tr key={i}>{r.map((v, j) => <td key={j}>{typeof v === "number" ? v.toLocaleString(LOCALES[lang]) : v}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}
