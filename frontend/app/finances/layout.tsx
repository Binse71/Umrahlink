import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.finances;

export default function FinancesLayout({ children }: { children: ReactNode }) {
  return children;
}
