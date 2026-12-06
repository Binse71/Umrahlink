"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import { FinancesPanel } from "@/components/workspace/FinancesPanel";
import { WorkspaceHeader } from "@/components/workspace/WorkspacePrimitives";
import ws from "@/components/workspace/workspace.module.css";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";

export default function UnifiedFinancesPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  useEffect(() => {
    if (!getAuthToken()) {
      router.replace("/signin?next=/finances");
    }
  }, [router]);

  return (
    <div className="app-shell">
      <AppTopNav />
      <main className={ws.wsNarrow}>
        <WorkspaceHeader
          backHref="/dashboard/provider"
          backLabel={t("Provider workspace", "مساحة عمل المزود")}
          title={t("Financial overview", "الملخص المالي")}
          subtitle={t("Track earnings, settlement holds and withdrawals across all three divisions", "تتبع الأرباح والمبالغ قيد التسوية وطلبات السحب عبر الأقسام الثلاثة")}
        />
        <FinancesPanel locale={locale} />
      </main>
    </div>
  );
}
