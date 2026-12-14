import type { ReactNode } from "react";

import { requestProviderMetadata } from "@/lib/seo";

export function generateMetadata({ params }: { params: { id: string } }) {
  return requestProviderMetadata(params.id);
}

export default function RequestProviderLayout({ children }: { children: ReactNode }) {
  return children;
}
