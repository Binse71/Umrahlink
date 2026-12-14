import type { ReactNode } from "react";

import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata.guide;

export default function GuideLayout({ children }: { children: ReactNode }) {
  return children;
}
