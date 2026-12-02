"use client";
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="noprint rounded-xl bg-black px-4 py-2.5 text-[14px] font-semibold text-white" onClick={() => window.print()}>
      {label}
    </button>
  );
}
