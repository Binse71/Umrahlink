"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { withReturnTo } from "@/lib/navigation";

function ThreadRedirectInner() {
  const params = useParams<{ threadId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const rawId = params?.threadId || "";
    const parsed = Number.parseInt(rawId, 10);
    const returnTo = searchParams?.get("returnTo") || searchParams?.get("from");
    const target = Number.isNaN(parsed)
      ? "/messages"
      : withReturnTo(`/messages?thread=${parsed}`, returnTo);
    router.replace(target);
  }, [params, router, searchParams]);

  return null;
}

export default function ThreadRedirectPage() {
  return (
    <Suspense fallback={null}>
      <ThreadRedirectInner />
    </Suspense>
  );
}
