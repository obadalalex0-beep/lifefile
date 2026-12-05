import type { ReactNode } from "react";

// Pri každom prechode medzi obrazovkami sa obsah jemne objaví
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-in">{children}</div>;
}
