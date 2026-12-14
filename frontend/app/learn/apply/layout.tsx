import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.learnApply;

export default function LearnApplyLayout({ children }: { children: ReactNode }) {
  return children;
}
