import { publicMetadata } from "@/lib/seo";

import HomePage from "./home-page";

export const metadata = publicMetadata.home;

export default function Page() {
  return <HomePage />;
}
