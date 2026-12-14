import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.signUp;

export default function SignUpLayout({ children }: { children: ReactNode }) {
  return children;
}
