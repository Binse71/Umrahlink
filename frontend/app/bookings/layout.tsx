import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.bookings;

export default function BookingsLayout({ children }: { children: ReactNode }) {
  return children;
}
