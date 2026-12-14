import type { ReactNode } from "react";

import { serviceMetadata } from "@/lib/seo";

export function generateMetadata({ params }: { params: { id: string } }) {
  return serviceMetadata(params.id);
}

export default function ServiceLayout({ children }: { children: ReactNode }) {
  return children;
}
