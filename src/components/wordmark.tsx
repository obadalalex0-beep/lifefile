import Link from "next/link";

// Logo LIFEFILE: zelená zložka + nápis
export function Wordmark({ href }: { href?: string }) {
  const inner = (
    <>
      <svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true">
        <path d="M1 4.5A2.5 2.5 0 013.5 2H8l2 2.2h8.5A2.5 2.5 0 0121 6.7v8.8a2.5 2.5 0 01-2.5 2.5h-15A2.5 2.5 0 011 15.5z" fill="var(--ink)" />
      </svg>
      LIFEFILE
    </>
  );
  const cls = "flex items-center gap-2 text-[16px] font-extrabold tracking-[.06em]";
  return href ? <Link href={href} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>;
}
