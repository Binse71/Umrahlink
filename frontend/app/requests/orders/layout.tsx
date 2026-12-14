import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.requestOrder;

export default function RequestOrdersLayout({ children }: { children: ReactNode }) {
  return children;
}
