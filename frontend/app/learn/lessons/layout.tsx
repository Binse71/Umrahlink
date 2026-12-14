import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.lesson;

export default function LearnLessonsLayout({ children }: { children: ReactNode }) {
  return children;
}
