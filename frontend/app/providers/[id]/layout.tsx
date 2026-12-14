import type { ReactNode } from "react";

import { providerMetadata } from "@/lib/seo";

export function generateMetadata({ params }: { params: { id: string } }) {
  return providerMetadata(params.id);
}

export default function ProviderLayout({ children }: { children: ReactNode }) {
  return children;
}
