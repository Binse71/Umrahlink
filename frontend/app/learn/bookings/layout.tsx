import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.learnBookings;

export default function LearnBookingsLayout({ children }: { children: ReactNode }) {
  return children;
}
