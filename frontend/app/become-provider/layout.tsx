import type { ReactNode } from "react";

import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata.becomeProvider;

export default function BecomeProviderLayout({ children }: { children: ReactNode }) {
  return children;
}
