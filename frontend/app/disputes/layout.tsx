import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.disputes;

export default function DisputesLayout({ children }: { children: ReactNode }) {
  return children;
}
