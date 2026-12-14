import type { ReactNode } from "react";

import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata.supportUs;

export default function SupportUsLayout({ children }: { children: ReactNode }) {
  return children;
}
