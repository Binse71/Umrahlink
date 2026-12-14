import type { ReactNode } from "react";

import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata.terms;

export default function TermsLayout({ children }: { children: ReactNode }) {
  return children;
}
