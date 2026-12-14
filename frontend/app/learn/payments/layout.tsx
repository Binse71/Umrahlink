import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.payment;

export default function LearnPaymentsLayout({ children }: { children: ReactNode }) {
  return children;
}
