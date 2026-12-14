import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.password;

export default function PasswordLayout({ children }: { children: ReactNode }) {
  return children;
}
