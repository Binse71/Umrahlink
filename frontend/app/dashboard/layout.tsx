import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.dashboard;

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return children;
}
