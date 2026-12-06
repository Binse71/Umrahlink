import { Suspense } from "react";
import AuthPortal from "@/components/AuthPortal";

export default function CustomerSignUpPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#f5f5f7" }} />}>
      <AuthPortal context="signup-customer" />
    </Suspense>
  );
}
