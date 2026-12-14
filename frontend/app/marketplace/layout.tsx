import type { ReactNode } from "react";

import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata.marketplace;

export default function MarketplaceLayout({ children }: { children: ReactNode }) {
  return children;
}
