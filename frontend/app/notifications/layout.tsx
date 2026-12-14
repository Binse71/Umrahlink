import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.notifications;

export default function NotificationsLayout({ children }: { children: ReactNode }) {
  return children;
}
