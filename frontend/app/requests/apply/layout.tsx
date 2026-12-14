import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.requestsApply;

export default function RequestsApplyLayout({ children }: { children: ReactNode }) {
  return children;
}
