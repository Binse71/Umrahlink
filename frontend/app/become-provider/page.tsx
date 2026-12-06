"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { MembershipStatusBadge } from "@/components/workspace/WorkspacePrimitives";
import { fetchUnifiedProviderApplyStatus } from "@/lib/api";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";

const DIVISIONS = [
  {
    key: "UMRAH",
    en: "Umrah Services",
    ar: "خدمات العمرة",
    descEn: "Umrah Badal, Ziyarah guides and Umrah Assistants in Makkah & Madinah",
    descAr: "العمرة بالبدل، الإرشاد للزيارات ومساعدو العمرة في مكة والمدينة",
    workspace: "/dashboard/provider/manage",
  },
  {
    key: "LEARN",
    en: "Link Learn",
    ar: "لينك للتعلّم",
    descEn: "Verified online teachers & tutors for Quran, Arabic and Islamic studies",
    descAr: "معلمون وموجهون معتمدون عبر الإنترنت للقرآن واللغة العربية والدراسات الإسلامية",
    workspace: "/dashboard/learn/teacher",
  },
  {
    key: "REQUESTS",
    en: "Link Requests",
    ar: "لينك للطلبات",
    descEn: "Individual specialists & businesses in technology, design, writing & marketing",
    descAr: "مستقلون وشركات معتمدة في التقنية والتصميم والكتابة والتسويق الرقمي",
    workspace: "/dashboard/requests/provider",
  },
];

export default function BecomeProviderPage() {
  const { locale } = useLanguage();
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);
  const isArabic = locale === "ar";

  const [token, setToken] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<Record<string, { status: string; notes?: string }>>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const loadStatus = useCallback(async (tk: string) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await fetchUnifiedProviderApplyStatus(tk);
      setStatuses(data.divisions || {});
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Unable to load provider status", "تعذر تحميل حالة مقدم الخدمة"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const tk = getAuthToken();
    setToken(tk);
    if (tk) {
      loadStatus(tk);
    } else {
      setLoading(false);
    }
  }, [loadStatus]);

  return (
    <div style={{ minHeight: "100vh", background: "#F5F5F7", color: "#1D1D1F" }} dir={isArabic ? "rtl" : "ltr"}>
      <AppTopNav />
      <main style={{ padding: "40px 20px 64px" }}>
        <div style={{ maxWidth: 1020, margin: "0 auto", display: "grid", gap: 24 }}>
          {errorMsg ? (
            <div style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", borderRadius: 12, padding: 14 }}>
              {errorMsg}
            </div>
          ) : null}
          <div style={{ background: "#FFFFFF", border: "1px solid #E4E4E7", borderRadius: 16, padding: 28 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#06452F", letterSpacing: "0.08em", textTransform: "uppercase" }}>
              {t("UNIFIED MULTI-DIVISION ONBOARDING", "التسجيل الموحد لمقدمي الخدمات")}
            </div>
            <h1 style={{ margin: "8px 0 10px", fontSize: 32 }}>
              {t("Become a Provider on Umrah Link", "قدّم خدماتك عبر عمرة لينك")}
            </h1>
            <p style={{ margin: 0, color: "#52525B", fontSize: 15, lineHeight: 1.6, maxWidth: "62ch" }}>
              {t(
                "Use one Umrah Link account to apply across any combination of Umrah Services, Link Learn and Link Requests. Each division is reviewed independently while keeping your customer capabilities intact.",
                "استخدم حساباً واحداً للتقديم في أي من أقسام خدمات العمرة أو لينك للتعلّم أو لينك للطلبات. تتم مراجعة كل قسم بشكل مستقل مع احتفاظك بكامل صلاحيات العميل."
              )}
            </p>
          </div>

          {!token ? (
            <div style={{ background: "#FFFFFF", border: "1px solid #E4E4E7", borderRadius: 16, padding: 28, display: "grid", gap: 14 }}>
              <h2 style={{ margin: 0, fontSize: 22 }}>
                {t("Create one standard account or sign in to continue", "أنشئ حساباً موحداً أو سجّل الدخول للمتابعة")}
              </h2>
              <p style={{ margin: 0, color: "#52525B", fontSize: 14 }}>
                {t(
                  "Already a customer? Sign in with your existing account — you never need a separate provider account.",
                  "هل لديك حساب عميل بالفعل؟ سجّل الدخول بنفس الحساب دون الحاجة لإنشاء حساب جديد."
                )}
              </p>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <Link href="/signup?next=/become-provider" className="ul-btn ul-btn-primary">
                  {t("Create account and apply", "إنشاء حساب والتقديم")}
                </Link>
                <Link href="/signin?next=/become-provider" className="ul-btn ul-btn-outline">
                  {t("Sign in to existing account", "تسجيل الدخول بحسابي الحالي")}
                </Link>
              </div>
            </div>
          ) : loading ? (
            <div style={{ background: "#FFFFFF", border: "1px solid #E4E4E7", borderRadius: 16, padding: 28 }}>
              {t("Loading division memberships...", "جارٍ تحميل حالة الأقسام...")}
            </div>
          ) : (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
                {DIVISIONS.map((div) => {
                  const st = statuses?.[div.key]?.status || "NOT_APPLIED";
                  return (
                    <div key={div.key} style={{ background: "#FFFFFF", border: "1px solid #E4E4E7", borderRadius: 14, padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <strong style={{ fontSize: 17 }}>{isArabic ? div.ar : div.en}</strong>
                        <MembershipStatusBadge status={st} locale={locale} />
                      </div>
                      <p style={{ margin: 0, fontSize: 13, color: "#52525B", lineHeight: 1.5 }}>
                        {isArabic ? div.descAr : div.descEn}
                      </p>
                      <div style={{ marginTop: "auto", paddingTop: 12 }}>
                        {st === "APPROVED" ? (
                          <Link href={div.workspace} className="ul-btn ul-btn-primary ul-btn-sm">
                            {t("Open Workspace", "فتح مساحة العمل")}
                          </Link>
                        ) : (
                          <Link
                            href={
                              div.key === "UMRAH"
                                ? "/umrah/apply?returnTo=/become-provider"
                                : div.key === "LEARN"
                                ? "/learn/apply?returnTo=/become-provider"
                                : "/requests/apply?returnTo=/become-provider"
                            }
                            className="ul-btn ul-btn-outline ul-btn-sm"
                          >
                            {st === "DRAFT"
                              ? t("Continue application", "متابعة الطلب")
                              : st === "PENDING" || st === "UNDER_REVIEW" || st === "INFO_REQUIRED"
                              ? t("View application status", "عرض حالة الطلب")
                              : st === "REJECTED"
                              ? t("Review decision", "مراجعة القرار")
                              : t("Apply to join", "تقديم طلب الانضمام")}
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
