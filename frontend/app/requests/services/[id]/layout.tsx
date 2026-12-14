import type { ReactNode } from "react";

import { requestServiceMetadata } from "@/lib/seo";

export function generateMetadata({ params }: { params: { id: string } }) {
  return requestServiceMetadata(params.id);
}

export default function RequestServiceLayout({ children }: { children: ReactNode }) {
  return children;
}
