import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.messages;

export default function MessagesLayout({ children }: { children: ReactNode }) {
  return children;
}
