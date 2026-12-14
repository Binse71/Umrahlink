import { publicMetadata } from "@/lib/seo";

import LinkRequestsMarketplacePage from "./requests-page";

export const metadata = publicMetadata.requests;

export default function Page() {
  return <LinkRequestsMarketplacePage />;
}
