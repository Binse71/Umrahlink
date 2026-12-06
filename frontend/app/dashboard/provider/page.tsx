"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CalendarCheck, HeartHandshake, MessageSquare, Settings } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import { FinancesPanel } from "@/components/workspace/FinancesPanel";
import {
  DivisionIcon,
  EmptyStateBox,
  MembershipStatusBadge,
  WorkspaceHeader,
  WorkspaceTabs,
  type DivisionKey,
} from "@/components/workspace/WorkspacePrimitives";
import ws from "@/components/workspace/workspace.module.css";
import { fetchProviderOverview, getErrorMessage, getMe } from "@/lib/api";
import { getAuthToken, setStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";

type ProviderTab = "overview" | "finances" | "activity";

export default function UnifiedProviderDashboardPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  const [tab, setTab] = useState<ProviderTab>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof fetchProviderOverview>> | null>(null);

  const load = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      router.replace("/signin?next=/dashboard/provider");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const me = await getMe(token);
      setStoredUser(me);
      if (me.is_staff || me.role === "ADMIN") {
        router.replace("/staff-portal");
        return;
      }
      const data = await fetchProviderOverview(token);
      setOverview(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  const allBal = overview?.balances?.ALL ?? { available: "0.00", pending: "0.00", paid: "0.00" };
  const totalEarnings = (
    Number(allBal.available || 0) +
    Number(allBal.pending || 0) +
    Number(allBal.reserved || 0) +
    Number(allBal.paid || 0)
  ).toFixed(2);
  const availableBal = Number(allBal.available || 0).toFixed(2);
  const activeOrders = overview?.counts?.active_orders ?? 0;
  const approvedDivisions = overview?.counts?.approved_divisions ?? 0;

  const divisionsMeta: Array<{
    key: DivisionKey;
    titleEn: string;
    titleAr: string;
    descEn: string;
    descAr: string;
    workspaceHref: string;
    applyHref: string;
    openEn: string;
    openAr: string;
  }> = [
    {
      key: "UMRAH",
      titleEn: "Umrah Services",
      titleAr: "خدمات العمرة",
      descEn: "Umrah Badal, Ziyarah and pilgrimage assistance",
      descAr: "عمرة البدل والزيارة والمساعدة في الحرمين",
      workspaceHref: "/dashboard/provider/manage",
      applyHref: "/umrah/apply?returnTo=/dashboard/provider",
      openEn: "Open Umrah workspace →",
      openAr: "فتح مساحة خدمات العمرة ←",
    },
    {
      key: "LEARN",
      titleEn: "Link Learn",
      titleAr: "لينك للتعلّم",
      descEn: "Teach students and manage your lessons",
      descAr: "تدريس الطلاب وإدارة الدروس والباقات",
      workspaceHref: "/dashboard/learn/teacher",
      applyHref: "/learn/apply?returnTo=/dashboard/provider",
      openEn: "Open Learn workspace →",
      openAr: "فتح مساحة لينك للتعلّم ←",
    },
    {
      key: "REQUESTS",
      titleEn: "Link Requests",
      titleAr: "لينك للطلبات",
      descEn: "Sell professional services and manage projects",
      descAr: "تقديم الخدمات الاحترافية وإدارة المشاريع",
      workspaceHref: "/dashboard/requests/provider",
      applyHref: "/requests/apply?returnTo=/dashboard/provider",
      openEn: "Open Requests workspace →",
      openAr: "فتح مساحة لينك للطلبات ←",
    },
  ];

  function renderDivisionAction(div: (typeof divisionsMeta)[number], status: string) {
    const s = (status || "NOT_APPLIED").toUpperCase();
    if (s === "APPROVED") {
      return (
        <Link href={div.workspaceHref} className={`${ws.wsBtnPrimary} ${ws.wsBtnFull}`}>
          {withLocale(locale, div.openEn, div.openAr)}
        </Link>
      );
    }
    if (s === "NOT_APPLIED") {
      return (
        <Link href={div.applyHref} className={`${ws.wsBtnSecondary} ${ws.wsBtnFull}`}>
          {t("Apply to join →", "تقديم طلب الانضمام ←")}
        </Link>
      );
    }
    if (s === "DRAFT") {
      return (
        <Link href={div.applyHref} className={`${ws.wsBtnSecondary} ${ws.wsBtnFull}`}>
          {t("Continue application →", "إكمال الطلب ←")}
        </Link>
      );
    }
    if (s === "INFO_REQUIRED") {
      return (
        <Link href={div.applyHref} className={`${ws.wsBtnSecondary} ${ws.wsBtnFull}`}>
          {t("Update application →", "تحديث الطلب ←")}
        </Link>
      );
    }
    if (s === "PENDING" || s === "UNDER_REVIEW") {
      return (
        <Link href={div.applyHref} className={`${ws.wsBtnSecondary} ${ws.wsBtnFull}`}>
          {t("View application status", "عرض حالة الطلب")}
        </Link>
      );
    }
    if (s === "REJECTED") {
      return (
        <Link href={div.applyHref} className={`${ws.wsBtnSecondary} ${ws.wsBtnFull}`}>
          {t("View decision and next steps", "عرض القرار والخطوات التالية")}
        </Link>
      );
    }
    return (
      <Link href="/guide" className={`${ws.wsBtnSecondary} ${ws.wsBtnFull}`}>
        {t("View restriction and support", "عرض التقييد والدعم")}
      </Link>
    );
  }

  function renderStatusNote(status: string, customNote?: string) {
    const s = (status || "NOT_APPLIED").toUpperCase();
    if (customNote && (s === "INFO_REQUIRED" || s === "REJECTED" || s === "SUSPENDED")) {
      return customNote;
    }
    if (s === "APPROVED") return t("Your provider application has been approved. You can manage and publish eligible services", "تمت الموافقة على طلبك ويمكنك الآن إدارة ونشر خدماتك");
    if (s === "PENDING" || s === "UNDER_REVIEW") return t("Your application is being reviewed by our verification team", "طلبك قيد المراجعة من قبل فريق التحقق");
    if (s === "DRAFT") return t("Your draft application is saved and ready to complete", "مسودة طلبك محفوظة وجاهزة للإكمال");
    if (s === "INFO_REQUIRED") return t("Additional information is required before review can continue", "مطلوب معلومات إضافية لاستكمال مراجعة طلبك");
    if (s === "REJECTED") return t("This application was not approved. Review feedback before reapplying", "لم تتم الموافقة على هذا الطلب، راجع الملاحظات قبل إعادة التقديم");
    if (s === "SUSPENDED") return t("This division membership is currently suspended", "عضوية هذا القسم موقوفة حالياً");
    return "";
  }

  return (
    <div className="app-shell">
      <AppTopNav />
      <main className={ws.wsNarrow}>
        <WorkspaceHeader
          title={t("Provider workspace", "مساحة عمل المزود")}
          subtitle={t("Manage your business across Umrah Link", "أدر أعمالك عبر عمرة لينك")}
        />

        <WorkspaceTabs<ProviderTab>
          active={tab}
          onChange={setTab}
          tabs={[
            { id: "overview", label: t("Overview", "نظرة عامة") },
            { id: "activity", label: t("Bookings & activity", "الحجوزات والنشاط") },
            ...(overview?.has_historical_finances
              ? [{ id: "finances" as const, label: t("Historical finances", "المالية السابقة") }]
              : []),
          ]}
        />

        {error ? <div className={ws.wsAlertError}>{error}</div> : null}

        {tab === "overview" ? (
          <>
            {/* 4 KPIs */}
            <section className={ws.wsKpiGrid4}>
              <div className={ws.wsKpiCard}>
                <div className={ws.wsKpiLabel}>{t("Active bookings", "الحجوزات النشطة")}</div>
                <div className={ws.wsKpiValue}>{loading ? "—" : activeOrders}</div>
              </div>
              <div className={ws.wsKpiCard}>
                <div className={ws.wsKpiLabel}>{t("Upcoming bookings", "الحجوزات القادمة")}</div>
                <div className={ws.wsKpiValue}>{loading ? "—" : (overview?.counts?.upcoming_bookings ?? 0)}</div>
              </div>
              <div className={ws.wsKpiCard}>
                <div className={ws.wsKpiLabel}>{t("Completed services", "الخدمات المكتملة")}</div>
                <div className={ws.wsKpiValue}>{loading ? "—" : (overview?.counts?.completed_services ?? 0)}</div>
              </div>
              <div className={ws.wsKpiCard}>
                <div className={ws.wsKpiLabel}>{t("Approved divisions", "الأقسام المعتمدة")}</div>
                <div className={ws.wsKpiValue}>
                  {loading ? "—" : t(`${approvedDivisions} of 3`, `${approvedDivisions} من 3`)}
                </div>
              </div>
            </section>

            {/* Actions requiring attention */}
            {overview?.actions_requiring_attention && overview.actions_requiring_attention.length > 0 ? (
              <section className={ws.wsAlertWarn} style={{ marginBottom: 24 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, marginBottom: 6 }}>
                  <AlertCircle size={16} />
                  <span>{t("Actions requiring attention", "إجراءات تتطلب انتباهك")}</span>
                </div>
                <ul style={{ margin: 0, paddingInlineStart: 18 }}>
                  {overview.actions_requiring_attention.map((item, idx) => (
                    <li key={`${item.division}-${idx}`} style={{ fontSize: 13 }}>
                      <strong>{item.division}:</strong> {item.message}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* Your divisions */}
            <section>
              <h2 className={ws.wsSectionTitle}>{t("Your divisions", "أقسامك")}</h2>
              <div className={ws.wsStack}>
                {divisionsMeta.map((div) => {
                  const detail = overview?.division_details?.[div.key];
                  const status = detail?.status ?? overview?.memberships?.[div.key] ?? "NOT_APPLIED";
                  const statusNote = renderStatusNote(status, detail?.notes);

                  return (
                    <div key={div.key} className={ws.wsCard}>
                      <div className={ws.wsCardRow} style={{ alignItems: "flex-start", marginBottom: 14 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <span className={ws.wsIconBox}>
                            <DivisionIcon division={div.key} size={20} />
                          </span>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 16 }}>
                              {withLocale(locale, div.titleEn, div.titleAr)}
                            </div>
                            <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                              {withLocale(locale, div.descEn, div.descAr)}
                            </div>
                          </div>
                        </div>
                        <MembershipStatusBadge status={status} locale={locale} />
                      </div>

                      {statusNote ? (
                        <p style={{ fontSize: 13, color: "#4b5563", margin: "0 0 14px", lineHeight: 1.45 }}>
                          {statusNote}
                        </p>
                      ) : null}

                      {renderDivisionAction(div, status)}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Bottom shortcuts */}
            <div className={ws.wsShortcutGrid4}>
              <Link href="/messages" className={ws.wsShortcutCard}>
                <MessageSquare size={18} />
                <span>{t("Messages", "الرسائل")}</span>
              </Link>
              <Link href="/bookings" className={ws.wsShortcutCard}>
                <CalendarCheck size={18} />
                <span>{t("Bookings", "الحجوزات")}</span>
              </Link>
              <Link href="/support-us?returnTo=/dashboard/provider" className={ws.wsShortcutCard}>
                <HeartHandshake size={18} />
                <span>{t("Support Umrah Link", "ادعم عمرة لينك")}</span>
              </Link>
              <Link href="/settings" className={ws.wsShortcutCard}>
                <Settings size={18} />
                <span>{t("Settings", "الإعدادات")}</span>
              </Link>
            </div>
          </>
        ) : null}

        {tab === "finances" ? <FinancesPanel locale={locale} /> : null}

        {tab === "activity" ? (
          <div className={ws.wsCard}>
            <h2 className={ws.wsSectionTitle}>{t("Recent activity", "النشاط الأخير")}</h2>
            {!overview?.recent_activity || overview.recent_activity.length === 0 ? (
              <EmptyStateBox
                title={t("No provider activity yet", "لا يوجد نشاط كمزود خدمة حتى الآن")}
                description={t(
                  "Incoming bookings, lessons, and project orders across your approved divisions will appear here",
                  "ستظهر هنا الحجوزات والدروس وطلبات المشاريع الواردة عبر أقسامك المعتمدة"
                )}
              />
            ) : (
              <div className={ws.wsStack}>
                {overview.recent_activity.map((item, idx) => (
                  <div key={`${item.division}-${item.id}-${idx}`} className={ws.wsCardCompact}>
                    <div className={ws.wsCardRow}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <span className={ws.wsIconBox}>
                          <DivisionIcon division={item.division as DivisionKey} size={18} />
                        </span>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{item.title}</div>
                          <div style={{ fontSize: 12, color: "#6b7280" }}>
                            {item.division} · {item.status}
                          </div>
                        </div>
                      </div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>
                        ${item.amount} {item.currency}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
