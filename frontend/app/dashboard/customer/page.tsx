"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, CreditCard, HeartHandshake, MessageSquare, Settings, ShoppingBag } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import { DivisionIcon, WorkspaceHeader } from "@/components/workspace/WorkspacePrimitives";
import ws from "@/components/workspace/workspace.module.css";
import { ApiUser, fetchCustomerOverview, getErrorMessage, getMe, updateWorkspaceMode } from "@/lib/api";
import { getAuthToken, setStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";

export default function CustomerDashboardPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<ApiUser | null>(null);
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof fetchCustomerOverview>> | null>(null);
  const [switching, setSwitching] = useState(false);

  const load = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      router.replace("/signin?next=/dashboard/customer");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const me = await getMe(token);
      setStoredUser(me);
      setUser(me);
      if (me.is_staff || me.role === "ADMIN") {
        router.replace("/staff-portal");
        return;
      }
      const data = await fetchCustomerOverview(token);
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

  async function handleSwitchToProvider() {
    const token = getAuthToken();
    if (!token || switching) return;
    setSwitching(true);
    try {
      const updated = await updateWorkspaceMode(token, "PROVIDER");
      setStoredUser(updated);
      router.push("/dashboard/provider");
    } catch (err) {
      setError(getErrorMessage(err));
      setSwitching(false);
    }
  }

  const upcomingBookingsCount = overview?.counts?.upcoming_bookings ?? overview?.umrah_bookings?.length ?? 0;
  const activeLessonsCount = overview?.counts?.active_lessons ?? overview?.learn_bookings?.length ?? 0;
  const activeProjectsCount = overview?.counts?.active_projects ?? overview?.request_orders?.length ?? 0;

  const firstName = user?.first_name?.trim() || "";

  return (
    <div className="app-shell">
      <AppTopNav />
      <main className={ws.wsNarrow}>
        <WorkspaceHeader
          title={firstName ? t(`Welcome back, ${firstName}`, `مرحباً بعودتك، ${firstName}`) : t("Welcome back", "مرحباً بعودتك")}
          subtitle={t("Everything you need, in one place", "كل ما تحتاجه في مكان واحد")}
        />

        {error ? <div className={ws.wsAlertError}>{error}</div> : null}

        {/* 3 KPIs */}
        <section className={ws.wsKpiGrid3} aria-label={t("Activity summary", "ملخص النشاط")}>
          <div className={ws.wsKpiCard}>
            <div className={ws.wsKpiLabel}>{t("Upcoming bookings", "الحجوزات القادمة")}</div>
            <div className={ws.wsKpiValue}>{loading ? "—" : upcomingBookingsCount}</div>
          </div>
          <div className={ws.wsKpiCard}>
            <div className={ws.wsKpiLabel}>{t("Active lessons", "الدروس النشطة")}</div>
            <div className={ws.wsKpiValue}>{loading ? "—" : activeLessonsCount}</div>
          </div>
          <div className={ws.wsKpiCard}>
            <div className={ws.wsKpiLabel}>{t("Active projects", "المشاريع النشطة")}</div>
            <div className={ws.wsKpiValue}>{loading ? "—" : activeProjectsCount}</div>
          </div>
        </section>

        {/* Your activities */}
        <section>
          <h2 className={ws.wsSectionTitle}>{t("Your activities", "أنشطتك")}</h2>
          <div className={ws.wsStack}>
            {/* Umrah Services */}
            <div className={ws.wsCard}>
              <div className={ws.wsCardRow} style={{ alignItems: "flex-start" }}>
                <div style={{ display: "flex", gap: 14, flex: 1, minWidth: 220 }}>
                  <span className={ws.wsIconBox}>
                    <DivisionIcon division="UMRAH" size={20} />
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 16 }}>{t("Umrah Services", "خدمات العمرة")}</div>
                    <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                      {t("Manage your pilgrimage bookings", "إدارة حجوزات العمرة والزيارة")}
                    </div>
                    {overview && overview.umrah_bookings.length > 0 ? (
                      <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                        {overview.umrah_bookings.slice(0, 3).map((b: any) => (
                          <Link
                            key={b.id}
                            href={`/bookings/${b.id}`}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              padding: "8px 12px",
                              borderRadius: 10,
                              background: "#f9fafb",
                              textDecoration: "none",
                              color: "#1d1d1f",
                              fontSize: 13,
                            }}
                          >
                            <span style={{ fontWeight: 500 }}>{b.service_title || b.reference}</span>
                            <span style={{ color: "#06452f", fontWeight: 600 }}>{b.status}</span>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div style={{ fontSize: 13, color: "#9ca3af", marginTop: 12 }}>
                        {t("No active activity yet", "لا يوجد نشاط حالي بعد")}
                      </div>
                    )}
                    <div style={{ marginTop: 12, display: "flex", gap: 16, flexWrap: "wrap" }}>
                      <Link href="/marketplace" style={{ fontSize: 13, fontWeight: 600, color: "#06452f", textDecoration: "none" }}>
                        {t("Explore Umrah Services →", "استكشف خدمات العمرة ←")}
                      </Link>
                      <Link href="/bookings" style={{ fontSize: 13, fontWeight: 500, color: "#6b7280", textDecoration: "none" }}>
                        {t("All bookings", "كل الحجوزات")}
                      </Link>
                    </div>
                  </div>
                </div>
                <Link href="/bookings" aria-label={t("Open Umrah bookings", "فتح حجوزات العمرة")} style={{ color: "#9ca3af" }}>
                  <ChevronRight size={18} />
                </Link>
              </div>
            </div>

            {/* Link Learn */}
            <div className={ws.wsCard}>
              <div className={ws.wsCardRow} style={{ alignItems: "flex-start" }}>
                <div style={{ display: "flex", gap: 14, flex: 1, minWidth: 220 }}>
                  <span className={ws.wsIconBox}>
                    <DivisionIcon division="LEARN" size={20} />
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 16 }}>{t("Link Learn", "لينك للتعلّم")}</div>
                    <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                      {t("Your lessons, packages and learning progress", "دروسك وباقاتك وتقدمك التعليمي")}
                    </div>
                    {overview && overview.learn_bookings.length > 0 ? (
                      <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                        {overview.learn_bookings.slice(0, 3).map((lb: any) => (
                          <Link
                            key={lb.id}
                            href={`/learn/lessons/${lb.id}`}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              padding: "8px 12px",
                              borderRadius: 10,
                              background: "#f9fafb",
                              textDecoration: "none",
                              color: "#1d1d1f",
                              fontSize: 13,
                            }}
                          >
                            <span style={{ fontWeight: 500 }}>{lb.offer_title}</span>
                            <span style={{ color: "#06452f", fontWeight: 600 }}>{lb.booking_status}</span>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div style={{ fontSize: 13, color: "#9ca3af", marginTop: 12 }}>
                        {t("No active activity yet", "لا يوجد نشاط حالي بعد")}
                      </div>
                    )}
                    <div style={{ marginTop: 12, display: "flex", gap: 16, flexWrap: "wrap" }}>
                      <Link href="/learn" style={{ fontSize: 13, fontWeight: 600, color: "#06452f", textDecoration: "none" }}>
                        {t("Find a teacher →", "ابحث عن معلم ←")}
                      </Link>
                      <Link href="/dashboard/learn/student" style={{ fontSize: 13, fontWeight: 500, color: "#6b7280", textDecoration: "none" }}>
                        {t("Learning workspace", "مساحة التعلّم")}
                      </Link>
                    </div>
                  </div>
                </div>
                <Link href="/dashboard/learn/student" aria-label={t("Open learning workspace", "فتح مساحة التعلّم")} style={{ color: "#9ca3af" }}>
                  <ChevronRight size={18} />
                </Link>
              </div>
            </div>

            {/* Link Requests */}
            <div className={ws.wsCard}>
              <div className={ws.wsCardRow} style={{ alignItems: "flex-start" }}>
                <div style={{ display: "flex", gap: 14, flex: 1, minWidth: 220 }}>
                  <span className={ws.wsIconBox}>
                    <DivisionIcon division="REQUESTS" size={20} />
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 16 }}>{t("Link Requests", "لينك للطلبات")}</div>
                    <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                      {t("Your professional orders and projects", "طلباتك ومشاريعك الاحترافية")}
                    </div>
                    {overview && overview.request_orders.length > 0 ? (
                      <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                        {overview.request_orders.slice(0, 3).map((ro: any) => (
                          <Link
                            key={ro.id}
                            href={`/requests/orders/${ro.id}`}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              padding: "8px 12px",
                              borderRadius: 10,
                              background: "#f9fafb",
                              textDecoration: "none",
                              color: "#1d1d1f",
                              fontSize: 13,
                            }}
                          >
                            <span style={{ fontWeight: 500 }}>{ro.title}</span>
                            <span style={{ color: "#06452f", fontWeight: 600 }}>{ro.order_status}</span>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div style={{ fontSize: 13, color: "#9ca3af", marginTop: 12 }}>
                        {t("No active activity yet", "لا يوجد نشاط حالي بعد")}
                      </div>
                    )}
                    <div style={{ marginTop: 12, display: "flex", gap: 16, flexWrap: "wrap" }}>
                      <Link href="/requests" style={{ fontSize: 13, fontWeight: 600, color: "#06452f", textDecoration: "none" }}>
                        {t("Explore professional services →", "استكشف الخدمات الاحترافية ←")}
                      </Link>
                    </div>
                  </div>
                </div>
                <Link href="/requests" aria-label={t("Open Link Requests", "فتح لينك للطلبات")} style={{ color: "#9ca3af" }}>
                  <ChevronRight size={18} />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Account shortcuts */}
        <section style={{ marginTop: 28 }}>
          <h2 className={ws.wsSectionTitle}>{t("Account shortcuts", "اختصارات الحساب")}</h2>
          <div className={ws.wsShortcutGrid4} style={{ marginTop: 0 }}>
            <Link href="/messages" className={ws.wsShortcutCard}>
              <MessageSquare size={18} />
              <span>{t("Messages", "الرسائل")}</span>
            </Link>
            <Link href="/bookings" className={ws.wsShortcutCard}>
              <CreditCard size={18} />
              <span>{t("My bookings", "حجوزاتي")}</span>
            </Link>
            <Link href="/bookings?division=REQUESTS" className={ws.wsShortcutCard}>
              <ShoppingBag size={18} />
              <span>{t("My projects", "مشاريعي")}</span>
            </Link>
            <Link href="/support-us?returnTo=/dashboard/customer" className={ws.wsShortcutCard}>
              <HeartHandshake size={18} />
              <span>{t("Support Umrah Link", "ادعم عمرة لينك")}</span>
            </Link>
          </div>
        </section>

        {/* Dark green CTA */}
        <section className={ws.wsHeroCta}>
          <h2 className={ws.wsHeroCtaTitle}>{t("Share your expertise on Umrah Link", "شارك خبرتك على عمرة لينك")}</h2>
          <p className={ws.wsHeroCtaSub}>
            {t(
              "Open your Provider workspace to apply for divisions or manage your active services",
              "افتح مساحة عمل المزود للتقديم في الأقسام أو إدارة خدماتك المعتمدة"
            )}
          </p>
          <button type="button" onClick={handleSwitchToProvider} disabled={switching} className={ws.wsHeroCtaBtn}>
            {switching ? t("Switching...", "جاري التبديل...") : t("Switch to Provider mode", "التبديل إلى وضع المزود")}
          </button>
        </section>
      </main>
    </div>
  );
}
