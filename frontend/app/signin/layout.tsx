import type { ReactNode } from "react";

import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata.signIn;

export default function SignInLayout({ children }: { children: ReactNode }) {
  return children;
}
