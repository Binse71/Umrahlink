import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.staff;

export default function StaffPortalLayout({ children }: { children: ReactNode }) {
  return children;
}
