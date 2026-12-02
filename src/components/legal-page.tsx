import Link from "next/link";
import type { LegalDoc } from "@/lib/legal";

export function LegalPage({ doc, back }: { doc: LegalDoc; back: string }) {
  return (
    <main className="wrap" style={{ paddingBottom: 48 }}>
      <div className="flex items-center justify-between py-2.5">
        <Link href="/" className="text-[15px] font-bold tracking-[2px]">LIFEFILE</Link>
        <Link href="/" className="text-sm text-mute underline">{back}</Link>
      </div>
      <article className="card">
        <h1 className="h1">{doc.title}</h1>
        <p className="text-xs text-mute">{doc.updated}</p>
        <p className="mt-3 text-[15px] leading-relaxed">{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.h} className="mt-5">
            <h2 className="mb-1.5 text-[16px] font-semibold">{s.h}</h2>
            {s.p.map((t, i) => (
              <p key={i} className="mb-2 text-[14px] leading-relaxed text-[color:var(--text)]">{t}</p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}
