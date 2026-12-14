import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.admin;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
