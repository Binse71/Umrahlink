import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.settings;

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return children;
}
