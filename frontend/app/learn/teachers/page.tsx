import { publicMetadata } from "@/lib/seo";

import LearnTeachersPage from "./teachers-page";

export const metadata = publicMetadata.teachers;

export default function Page() {
  return <LearnTeachersPage />;
}
