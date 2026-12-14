import type { ReactNode } from "react";

import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata.privacy;

export default function PrivacyLayout({ children }: { children: ReactNode }) {
  return children;
}
