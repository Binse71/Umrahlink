"use client";

import Link from "next/link";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  DollarSign,
  LayoutDashboard,
  Package,
  Settings,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import {
  LearnBooking,
  LearnCategory,
  activateTeacherPackage,
  completeTeacherBooking,
  connectTeacherGoogle,
  createAvailabilityRule,
  createBlockedDate,
  createBookingNote,
  createHomework,
  createLearningGoal,
  createTeacherOffer,
  deleteAvailabilityRule,
  deleteBlockedDate,
  disconnectTeacherGoogle,
  fetchAvailabilityRules,
  fetchBlockedDates,
  fetchLearnCategories,
  fetchTeacherBookings,
  fetchTeacherEarnings,
  fetchTeacherGoogleStatus,
  fetchTeacherOffers,
  fetchTeacherOverview,
  fetchTeacherPackages,
  fetchTeacherWithdrawals,
  requestTeacherWithdrawal,
  respondTeacherBooking,
  reviewHomework,
  triggerTeacherOfferAction,
  updateTeacherProfileManage,
} from "@/lib/learn-api";
import styles from "../../../learn/learn.module.css";

type TabId = "overview" | "calendar" | "bookings" | "learning" | "profile" | "lessons" | "packages" | "settings" | "earnings";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function TeacherDashboardPage() {
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  const [token, setToken] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const [overview, setOverview] = useState<any>(null);
  const [categories, setCategories] = useState<LearnCategory[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [blockedDates, setBlockedDates] = useState<any[]>([]);
  const [earnings, setEarnings] = useState<any>(null);
  const [bookings, setBookings] = useState<LearnBooking[]>([]);
  const [teacherPackages, setTeacherPackages] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any>(null);
  const [withdrawAmt, setWithdrawAmt] = useState("25.00");
  const [googleStatus, setGoogleStatus] = useState<any>(null);
  const [goals, setGoals] = useState<any[]>([]);
  const [homeworkList, setHomeworkList] = useState<any[]>([]);
  const [learnStudentId, setLearnStudentId] = useState("");
  const [goalTitle, setGoalTitle] = useState("");
  const [hwTitle, setHwTitle] = useState("");
  const [hwInstructions, setHwInstructions] = useState("");
  const [noteBookingId, setNoteBookingId] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [notePrivate, setNotePrivate] = useState(false);

  // Lesson / Package Form
  const [offerTitle, setOfferTitle] = useState("");
  const [offerCategory, setOfferCategory] = useState("quran");
  const [offerDuration, setOfferDuration] = useState("60");
  const [offerPrice, setOfferPrice] = useState("25.00");
  const [offerIsTrial, setOfferIsTrial] = useState(false);
  const [pkgCount, setPkgCount] = useState("5");
  const [pkgRegularUnit, setPkgRegularUnit] = useState("25.00");

  // Availability Form
  const [ruleDay, setRuleDay] = useState("0");
  const [ruleStart, setRuleStart] = useState("09:00");
  const [ruleEnd, setRuleEnd] = useState("12:00");
  const [blockDate, setBlockDate] = useState("");
  const [blockReason, setBlockReason] = useState("");

  async function loadAll(authToken: string) {
    setLoading(true);
    setErrorMsg("");
    try {
      const [ov, cats, earn] = await Promise.all([
        fetchTeacherOverview(authToken),
        fetchLearnCategories(),
        fetchTeacherEarnings(authToken),
      ]);
      setOverview(ov);
      setCategories(cats);
      setEarnings(earn);

      if (ov?.teacher?.membership_status === "APPROVED" && ov?.two_factor_enabled) {
        const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");
        const [offs, rls, blks, bkgs, tPkgs, wds, gStat, gls, hws] = await Promise.all([
          fetchTeacherOffers(authToken),
          fetchAvailabilityRules(authToken),
          fetchBlockedDates(authToken),
          fetchTeacherBookings(authToken).catch(() => []),
          fetchTeacherPackages(authToken).catch(() => []),
          fetchTeacherWithdrawals(authToken).catch(() => null),
          fetchTeacherGoogleStatus(authToken).catch(() => null),
          fetch(`${apiBase}/v2/learn/goals/`, { headers: { Authorization: `Token ${authToken}` } }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
          fetch(`${apiBase}/v2/learn/homework/`, { headers: { Authorization: `Token ${authToken}` } }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        ]);
        setOffers(offs);
        setRules(rls);
        setBlockedDates(blks);
        setBookings(bkgs);
        setTeacherPackages(Array.isArray(tPkgs) ? tPkgs : []);
        setWithdrawals(wds);
        setGoogleStatus(gStat);
        setGoals(Array.isArray(gls) ? gls : []);
        setHomeworkList(Array.isArray(hws) ? hws : []);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to load teacher dashboard");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const tk = getAuthToken();
    setToken(tk);
    if (tk) {
      const params = new URLSearchParams(window.location.search);
      if (params.get("google_oauth") === "callback") {
        const oauthError = params.get("error");
        const code = params.get("code") || "";
        const state = params.get("state") || "";
        window.history.replaceState({}, "", window.location.pathname);
        if (oauthError) {
          setErrorMsg(t(`Google Calendar authorization cancelled: ${oauthError}`, `تم إلغاء ربط تقويم Google: ${oauthError}`));
          loadAll(tk);
          return;
        }
        if (code) {
          connectTeacherGoogle(tk, code, state)
            .then((res) => {
              setGoogleStatus(res);
              setStatusMsg(t("Google Calendar connected for automatic Meet links.", "تم ربط تقويم Google لإنشاء روابط Meet تلقائياً."));
            })
            .catch((err) => {
              setErrorMsg(err instanceof Error ? err.message : t("Failed to connect Google Calendar.", "تعذر ربط تقويم Google."));
            })
            .finally(() => loadAll(tk));
          return;
        }
      }
      loadAll(tk);
    } else {
      setLoading(false);
    }
  }, []);

  if (!token) {
    return (
      <div className={styles.page}>
        <AppTopNav />
        <main className={styles.section}>
          <div className="ul-container">
            <div className={styles.emptyEditorial}>
              <h1 className={styles.sectionTitle}>{t("Sign in to access your Teacher Dashboard", "سجّل الدخول للوصول إلى لوحة المعلم")}</h1>
              <div className={styles.emptyActions}>
                <Link href="/signin?next=/dashboard/learn/teacher" className={styles.btnPrimary}>
                  {t("Sign In", "تسجيل الدخول")}
                </Link>
              </div>
            </div>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const teacher = overview?.teacher;
  const isApproved = teacher?.membership_status === "APPROVED" && overview?.two_factor_enabled;

  async function handleTogglePublish() {
    if (!token || !teacher) return;
    setErrorMsg("");
    try {
      const updated = await updateTeacherProfileManage(token, {
        is_discoverable: !teacher.is_discoverable,
      });
      setOverview((prev: any) => ({ ...prev, teacher: updated }));
      setStatusMsg(
        updated.is_discoverable
          ? t("Teacher profile published to Link Learn marketplace.", "تم نشر ملف المعلم في السوق.")
          : t("Teacher profile unpublished.", "تم إخفاء ملف المعلم من السوق.")
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update publish status");
    }
  }

  async function handleCreateLesson(e: FormEvent, isPackage: boolean) {
    e.preventDefault();
    if (!token) return;
    setErrorMsg("");
    setStatusMsg("");
    try {
      const created = await createTeacherOffer(token, {
        category_slug: offerCategory,
        title: offerTitle,
        duration_minutes: Number(offerDuration) || 60,
        price_usd: offerPrice,
        is_trial: isPackage ? false : offerIsTrial,
        package_lessons_count: isPackage ? Number(pkgCount) : null,
        regular_unit_price_usd: isPackage ? pkgRegularUnit : null,
        package_expiry_days: null,
        is_active: true,
      });
      setOffers((prev) => [...prev, created]);
      setOfferTitle("");
      setStatusMsg(isPackage ? t("Package created.", "تم إنشاء الباقة.") : t("Lesson offering created.", "تم إنشاء الدرس."));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create offering");
    }
  }

  async function handleAddRule(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setErrorMsg("");
    try {
      const r = await createAvailabilityRule(token, {
        day_of_week: Number(ruleDay),
        start_time: `${ruleStart}:00`,
        end_time: `${ruleEnd}:00`,
      });
      setRules((prev) => [...prev, r]);
      setStatusMsg(t("Weekly availability window added.", "تمت إضافة فترة العمل الأسبوعية."));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add rule");
    }
  }

  async function handleAddBlock(e: FormEvent) {
    e.preventDefault();
    if (!token || !blockDate) return;
    setErrorMsg("");
    try {
      const b = await createBlockedDate(token, { date: blockDate, reason: blockReason });
      setBlockedDates((prev) => [...prev, b]);
      setBlockDate("");
      setBlockReason("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to block date");
    }
  }

  const hasLegacyFinances =
    Number(earnings?.balances?.available || 0) > 0 ||
    Number(earnings?.balances?.pending || 0) > 0 ||
    Number(earnings?.balances?.frozen || 0) > 0 ||
    Number(earnings?.balances?.paid || 0) > 0 ||
    (withdrawals?.results?.length || 0) > 0;

  const incomingRequestsCount = bookings.filter((b) => b.booking_status === "REQUESTED").length;
  const upcomingLessonsCount = bookings.filter((b) => b.booking_status === "CONFIRMED").length;
  const completedLessonsCount = bookings.filter((b) => b.booking_status === "COMPLETED").length;
  const activeStudentsCount = new Set(
    bookings
      .filter((b) => b.booking_status === "CONFIRMED" || b.booking_status === "COMPLETED")
      .map((b) => b.student_id)
  ).size;

  const readinessChecklist = [
    {
      id: "profile",
      label: t("Display name & teaching profile", "الاسم الظاهر وملف التدريس"),
      done: Boolean(teacher?.display_name),
      actionLabel: t("Review profile", "مراجعة الملف"),
      onAction: () => setTab("profile"),
    },
    {
      id: "photo",
      label: t("Profile photo added", "إضافة الصورة الشخصية"),
      done: Boolean(teacher?.photo_url),
      actionLabel: t("Update application", "تحديث الملف"),
      href: "/learn/apply",
    },
    {
      id: "subjects",
      label: t("Subjects & languages configured", "تحديد المواد واللغات"),
      done: (teacher?.categories?.length || 0) > 0 || offers.length > 0,
      actionLabel: t("Manage lessons", "إدارة الدروس"),
      onAction: () => setTab("lessons"),
    },
    {
      id: "offer",
      label: t("At least one active lesson offering", "إضافة عرض درس نشط واحد على الأقل"),
      done: offers.some((o) => !o.package_lessons_count && o.is_active),
      actionLabel: t("Create lesson", "إنشاء درس"),
      onAction: () => setTab("lessons"),
    },
    {
      id: "availability",
      label: t("Weekly availability schedule set", "تحديد جدول التوفر الأسبوعي"),
      done: rules.length > 0,
      actionLabel: t("Set availability", "تحديد الأوقات"),
      onAction: () => setTab("calendar"),
    },
    {
      id: "2fa",
      label: t("Two-factor authentication (2FA) enabled", "تفعيل المصادقة الثنائية (2FA)"),
      done: Boolean(overview?.two_factor_enabled),
      actionLabel: t("Security settings", "إعدادات الأمان"),
      href: "/settings",
    },
    {
      id: "approval",
      label: t("Link Learn division approved", "اعتماد قسم لينك للتعلّم"),
      done: teacher?.membership_status === "APPROVED",
      actionLabel: t("View application", "عرض الطلب"),
      href: "/learn/apply",
    },
    {
      id: "google",
      label: t("Google Calendar connected (recommended)", "ربط تقويم Google (موصى به)"),
      done: Boolean(googleStatus?.is_connected),
      actionLabel: t("Open settings", "فتح الإعدادات"),
      onAction: () => setTab("settings"),
    },
  ];

  const navItems: { id: TabId; label: string; icon: any; badge?: number }[] = [
    { id: "overview", label: t("Overview", "نظرة عامة"), icon: LayoutDashboard },
    { id: "calendar", label: t("Calendar & availability", "التقويم والتوفر"), icon: Calendar },
    { id: "bookings", label: t("Bookings", "الحجوزات"), icon: Clock, badge: incomingRequestsCount },
    { id: "learning", label: t("Students", "الطلاب"), icon: BookOpen },
    { id: "profile", label: t("My profile", "ملفي الشخصي"), icon: UserIcon },
    { id: "lessons", label: t("Lessons & trials", "الدروس والتجريبية"), icon: BookOpen },
    { id: "packages", label: t("Packages", "الباقات"), icon: Package },
    { id: "settings", label: t("Settings", "الإعدادات"), icon: Settings },
    ...(hasLegacyFinances
      ? [{ id: "earnings" as TabId, label: t("Historical finances", "السجل المالي السابق"), icon: DollarSign }]
      : []),
  ];

  return (
    <div className={styles.page}>
      <AppTopNav />
      <main className={styles.sectionCompact}>
        <div className="ul-container">
          <div className={styles.marketplaceHeader}>
            <div>
              <div style={{ marginBottom: 8 }}>
                <Link href="/dashboard/provider" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "#6b7280", textDecoration: "none" }}>
                  <span aria-hidden="true">‹</span>
                  <span>{t("Provider workspace", "مساحة عمل المزود")}</span>
                </Link>
              </div>
              <span className={styles.eyebrow}>{t("LINK LEARN TEACHER WORKSPACE", "مساحة المعلم في لينك للتعلّم")}</span>
              <h1 className={styles.marketplaceTitle}>{teacher?.display_name || t("Link Learn", "لينك للتعلّم")}</h1>
            </div>
            <div className={styles.heroActions}>
              {hasLegacyFinances && (
                <Link href="/finances" className={styles.btnSecondary}>
                  {t("Historical finances", "السجل المالي السابق")}
                </Link>
              )}
              {isApproved && (
                <button type="button" className={styles.btnPrimary} onClick={handleTogglePublish}>
                  {teacher?.is_discoverable ? t("Published in marketplace", "منشور في السوق") : t("Publish profile", "نشر الملف في السوق")}
                </button>
              )}
            </div>
          </div>

          {errorMsg && <div className={styles.noticeBanner}>{errorMsg}</div>}
          {statusMsg && (
            <div className={styles.noticeBanner} style={{ borderInlineStartColor: "#06452F" }}>
              {statusMsg}
            </div>
          )}

          {loading ? (
            <div className={styles.skeletonCard} />
          ) : (
            <div className={styles.dashboardLayout}>
              <aside className={styles.dashboardSidebar}>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`${styles.customSelectOption} ${tab === item.id ? styles.customSelectOptionActive : ""}`}
                      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}
                      onClick={() => setTab(item.id)}
                    >
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                        <Icon size={16} aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badge === "number" && item.badge > 0 && (
                        <span
                          style={{
                            minWidth: 20,
                            height: 20,
                            padding: "0 6px",
                            borderRadius: 999,
                            background: "#06452f",
                            color: "#fff",
                            fontSize: 11,
                            fontWeight: 700,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </aside>

              <section style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {!isApproved && (
                  <div className={styles.noticeBanner}>
                    <strong>{t(`Verification status: ${teacher?.application_status || "DRAFT"}`, `حالة التوثيق: ${teacher?.application_status || "DRAFT"}`)}</strong>
                    {" — "}
                    {t(
                      "Publishing lessons, packages and availability requires Link Learn approval and verified 2FA.",
                      "يتطلب نشر الدروس والباقات والأوقات موافقة قسم لينك للتعلّم وتفعيل المصادقة الثنائية."
                    )}{" "}
                    <Link href="/learn/apply" style={{ color: "#06452F", fontWeight: 600 }}>
                      {t("Continue application", "متابعة الطلب")}
                    </Link>
                  </div>
                )}

                {tab === "overview" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                        gap: 14,
                      }}
                    >
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("UPCOMING LESSONS", "الدروس القادمة")}</div>
                        <div className={styles.priceMain}>{upcomingLessonsCount || overview?.stats?.upcoming_lessons || 0}</div>
                        <p className={styles.priceSub}>{t("Confirmed sessions", "الجلسات المؤكدة")}</p>
                      </div>
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("INCOMING REQUESTS", "الطلبات الواردة")}</div>
                        <div className={styles.priceMain}>{incomingRequestsCount}</div>
                        <p className={styles.priceSub}>{t("Awaiting your response", "بانتظار ردك")}</p>
                      </div>
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("ACTIVE STUDENTS", "الطلاب النشطون")}</div>
                        <div className={styles.priceMain}>{activeStudentsCount}</div>
                        <p className={styles.priceSub}>{t("Confirmed & ongoing", "الطلاب الحاليون")}</p>
                      </div>
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("COMPLETED LESSONS", "الدروس المكتملة")}</div>
                        <div className={styles.priceMain}>{completedLessonsCount}</div>
                        <p className={styles.priceSub}>{t("Total delivered", "إجمالي الدروس المنجزة")}</p>
                      </div>
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("PUBLICATION STATUS", "حالة النشر")}</div>
                        <div className={styles.priceMain} style={{ fontSize: 22 }}>
                          {teacher?.is_discoverable ? t("Published", "منشور") : t("Draft", "مسودة")}
                        </div>
                        <p className={styles.priceSub}>
                          {teacher?.is_discoverable
                            ? t("Visible in marketplace", "ظاهر في السوق")
                            : t("Hidden until published", "مخفي حتى النشر")}
                        </p>
                      </div>
                    </div>

                    <div className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                        <div>
                          <h2 className={styles.categoryTitle} style={{ margin: 0 }}>
                            {t("Teaching Readiness Checklist", "قائمة جاهزية التدريس")}
                          </h2>
                          <p className={styles.priceSub} style={{ margin: "4px 0 0" }}>
                            {t(
                              "Complete these steps to publish your profile and start teaching on Link Learn.",
                              "أكمل هذه الخطوات لنشر ملفك والبدء في التدريس على لينك للتعلّم."
                            )}
                          </p>
                        </div>
                        <span style={{ fontSize: 13, fontWeight: 700, color: "#06452f" }}>
                          {readinessChecklist.filter((c) => c.done).length} / {readinessChecklist.length} {t("complete", "مكتمل")}
                        </span>
                      </div>
                      <div style={{ display: "grid", gap: 8 }}>
                        {readinessChecklist.map((item) => (
                          <div
                            key={item.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 12,
                              padding: "10px 14px",
                              borderRadius: 10,
                              border: "1px solid #e5e7eb",
                              background: item.done ? "#f0fdf4" : "#ffffff",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              {item.done ? (
                                <CheckCircle2 size={18} color="#15803d" aria-hidden="true" />
                              ) : (
                                <Circle size={18} color="#9ca3af" aria-hidden="true" />
                              )}
                              <span style={{ fontSize: 14, fontWeight: 500, color: "#111827" }}>{item.label}</span>
                            </div>
                            {!item.done &&
                              (item.href ? (
                                <Link href={item.href} className={styles.btnSecondary} style={{ minHeight: 36, padding: "6px 12px", fontSize: 13 }}>
                                  {item.actionLabel}
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  className={styles.btnSecondary}
                                  style={{ minHeight: 36, padding: "6px 12px", fontSize: 13 }}
                                  onClick={item.onAction}
                                >
                                  {item.actionLabel}
                                </button>
                              ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {tab === "profile" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    {!teacher?.is_discoverable && (
                      <div className={styles.noticeBanner}>
                        <strong>{t("Profile not yet published", "الملف غير منشور بعد")}</strong>
                        {" — "}
                        {t(
                          "Ensure your division is approved, 2FA is enabled, and you have at least one active lesson and availability rule before publishing.",
                          "تأكد من اعتماد القسم وتفعيل المصادقة الثنائية وإضافة درس نشط وجدول توفر قبل النشر."
                        )}
                      </div>
                    )}

                    <div className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
                        <div>
                          <span className={styles.eyebrow}>{t("PUBLIC PROFILE PREVIEW", "معاينة الملف العام")}</span>
                          <h2 className={styles.categoryTitle} style={{ marginTop: 4 }}>
                            {teacher?.display_name || t("Teacher profile", "ملف المعلم")}
                          </h2>
                          {teacher?.headline && <p className={styles.metaText}>{teacher.headline}</p>}
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {teacher?.is_discoverable && (
                            <Link href={`/learn/teachers/${teacher.id}`} className={styles.btnSecondary}>
                              {t("Open live public page", "فتح الصفحة العامة")}
                            </Link>
                          )}
                          <Link href="/learn/apply" className={styles.btnSecondary}>
                            {t("Edit application profile", "تعديل بيانات الطلب")}
                          </Link>
                        </div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, paddingTop: 8, borderTop: "1px solid #f3f4f6" }}>
                        <div>
                          <div className={styles.priceSub}>{t("Timezone", "المنطقة الزمنية")}</div>
                          <strong>{teacher?.timezone || "UTC"}</strong>
                        </div>
                        <div>
                          <div className={styles.priceSub}>{t("Active lesson offerings", "الدروس النشطة")}</div>
                          <strong>{offers.filter((o) => !o.package_lessons_count && o.is_active).length}</strong>
                        </div>
                        <div>
                          <div className={styles.priceSub}>{t("Safeguarding", "أهلية الأطفال")}</div>
                          <strong>
                            <ShieldCheck size={14} style={{ verticalAlign: "middle", marginInlineEnd: 4 }} />
                            {teacher?.child_teaching_approved
                              ? t("Child-teaching approved", "مؤهل لتدريس الأطفال")
                              : t("Adult learners only", "للبالغين فقط حالياً")}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {tab === "lessons" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <form onSubmit={(e) => handleCreateLesson(e, false)} className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <h2 className={styles.categoryTitle}>{t("Create lesson or trial offering", "إنشاء درس أو درس تجريبي")}</h2>
                      <div className={styles.priceRow}>
                        <input type="text" className={styles.input} placeholder={t("Lesson title", "عنوان الدرس")} value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} required />
                        <SelectDropdown
                          value={offerCategory}
                          onChange={(val) => setOfferCategory(val)}
                          options={categories.map((c) => ({ value: c.slug, label: c.name_en }))}
                        />
                      </div>
                      <div className={styles.priceRow}>
                        <input type="number" className={styles.input} placeholder={t("Duration (minutes)", "المدة بالدقائق")} value={offerDuration} onChange={(e) => setOfferDuration(e.target.value)} required />
                        <input type="number" step="0.01" min="0" className={styles.input} placeholder={t("Price (USD)", "السعر بالدولار")} value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} required />
                      </div>
                      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
                        <input type="checkbox" checked={offerIsTrial} onChange={(e) => setOfferIsTrial(e.target.checked)} />
                        <span>{t("Mark as trial lesson", "تحديد كدرس تجريبي")}</span>
                      </label>
                      <div>
                        <button type="submit" className={styles.btnPrimary} disabled={!isApproved}>{t("Create lesson", "إنشاء الدرس")}</button>
                      </div>
                    </form>

                    {offers.filter((o) => !o.package_lessons_count).map((o) => (
                      <div key={o.id} className={styles.offerRow}>
                        <div>
                          <strong>{o.title}</strong> {o.is_trial ? `(${t("Trial", "تجريبي")})` : ""}
                          <div className={styles.priceSub}>{`${o.category_name_en} · ${o.duration_minutes} min · $${o.price_usd} · ${o.is_active ? "Active" : "Draft"}`}</div>
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button type="button" className={styles.btnSecondary} onClick={async () => {
                            if (!token) return;
                            const updated = await triggerTeacherOfferAction(token, o.id, o.is_active ? "unpublish" : "publish");
                            setOffers((prev) => prev.map((x) => (x.id === o.id ? updated : x)));
                          }}>
                            {o.is_active ? t("Unpublish", "إلغاء النشر") : t("Publish", "نشر")}
                          </button>
                          <button type="button" className={styles.clearAllBtn} onClick={async () => {
                            if (!token) return;
                            await triggerTeacherOfferAction(token, o.id, "archive");
                            setOffers((prev) => prev.filter((x) => x.id !== o.id));
                          }}>
                            {t("Archive", "أرشفة")}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "packages" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    {teacherPackages.length > 0 && (
                      <div className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                        <h2 className={styles.categoryTitle} style={{ margin: 0 }}>
                          {t("Student package requests (Direct payment)", "طلبات باقات الطلاب (دفع مباشر)")}
                        </h2>
                        <p className={styles.priceSub} style={{ margin: 0 }}>
                          {t(
                            "Activate a student's package once you have arranged direct payment with them.",
                            "فعّل باقة الطالب بعد ترتيب الدفع المباشر معه."
                          )}
                        </p>
                        {teacherPackages.map((pkg) => (
                          <div key={pkg.id} className={styles.offerRow} style={{ flexWrap: "wrap", gap: 10 }}>
                            <div>
                              <strong>{pkg.title || pkg.offer_title || `Package #${pkg.id}`}</strong>
                              <div className={styles.priceSub}>
                                {pkg.student_name || `Student #${pkg.student_id || ""}`} · {pkg.total_lessons ?? pkg.lessons_count ?? ""} {t("lessons", "دروس")} · ${pkg.total_price_usd || pkg.price_usd || "0.00"} · <strong>{pkg.status}</strong>
                              </div>
                            </div>
                            {(pkg.status === "PENDING_DIRECT_PAYMENT" || pkg.status === "PENDING") && (
                              <button
                                type="button"
                                className={styles.btnPrimary}
                                onClick={async () => {
                                  if (!token) return;
                                  setErrorMsg("");
                                  try {
                                    await activateTeacherPackage(token, pkg.id);
                                    setStatusMsg(t("Package activated for student.", "تم تفعيل الباقة للطالب."));
                                    setTeacherPackages(await fetchTeacherPackages(token));
                                  } catch (err) {
                                    setErrorMsg(err instanceof Error ? err.message : t("Could not activate package.", "تعذر تفعيل الباقة."));
                                  }
                                }}
                              >
                                {t("Activate package", "تفعيل الباقة")}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={(e) => handleCreateLesson(e, true)} className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <h2 className={styles.categoryTitle}>{t("Create lesson package", "إنشاء باقة دروس")}</h2>
                      <div className={styles.priceRow}>
                        <input type="text" className={styles.input} placeholder={t("Package title", "عنوان الباقة")} value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} required />
                        <SelectDropdown
                          value={offerCategory}
                          onChange={(val) => setOfferCategory(val)}
                          options={categories.map((c) => ({ value: c.slug, label: c.name_en }))}
                        />
                      </div>
                      <div className={styles.formGrid4}>
                        <input type="number" min="2" className={styles.input} placeholder="Lessons" value={pkgCount} onChange={(e) => setPkgCount(e.target.value)} required />
                        <input type="number" step="0.01" className={styles.input} placeholder="Regular unit $" value={pkgRegularUnit} onChange={(e) => setPkgRegularUnit(e.target.value)} required />
                        <input type="number" step="0.01" className={styles.input} placeholder="Package total $" value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} required />
                        <div className={styles.input} style={{ display: "flex", alignItems: "center", color: "#4a4a4f", background: "#f5f5f7" }}>
                          {t("No fixed expiration", "بدون انتهاء صلاحية")}
                        </div>
                      </div>
                      <div>
                        <button type="submit" className={styles.btnPrimary} disabled={!isApproved}>{t("Create package", "إنشاء الباقة")}</button>
                      </div>
                    </form>

                    {offers.filter((o) => o.package_lessons_count).map((o) => (
                      <div key={o.id} className={styles.offerRow}>
                        <div>
                          <strong>{o.title}</strong>
                          <div className={styles.priceSub}>
                            {`${o.package_lessons_count} lessons · $${o.price_usd} · No fixed expiration${o.discount_percent ? ` · ${o.discount_percent}% off` : ""}`}
                          </div>
                        </div>
                        <button type="button" className={styles.clearAllBtn} onClick={async () => {
                          if (!token) return;
                          await triggerTeacherOfferAction(token, o.id, "archive");
                          setOffers((prev) => prev.filter((x) => x.id !== o.id));
                        }}>
                          {t("Archive", "أرشفة")}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "calendar" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                        <div>
                          <h2 className={styles.categoryTitle} style={{ margin: 0 }}>
                            {t("Weekly teaching calendar", "تقويم التدريس الأسبوعي")}
                          </h2>
                          <p className={styles.priceSub} style={{ margin: "4px 0 0" }}>
                            {t(
                              `Your recurring availability and upcoming confirmed lessons (${teacher?.timezone || "UTC"}).`,
                              `ساعات التوفر الأسبوعية والدروس المؤكدة القادمة (${teacher?.timezone || "UTC"}).`
                            )}
                          </p>
                        </div>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                          gap: 10,
                        }}
                      >
                        {DAYS.map((dayName, dayIdx) => {
                          const dayRules = rules.filter((r) => Number(r.day_of_week) === dayIdx);
                          const dayBookings = bookings.filter((b) => {
                            if (b.booking_status !== "CONFIRMED" && b.booking_status !== "REQUESTED") return false;
                            const jsDay = new Date(b.start_utc).getDay();
                            const mondayZeroIdx = (jsDay + 6) % 7;
                            return mondayZeroIdx === dayIdx;
                          });
                          return (
                            <div
                              key={dayName}
                              style={{
                                border: "1px solid #e5e7eb",
                                borderRadius: 12,
                                padding: 12,
                                background: "#fafafa",
                                display: "flex",
                                flexDirection: "column",
                                gap: 8,
                                minHeight: 130,
                              }}
                            >
                              <div style={{ fontSize: 13, fontWeight: 700, color: "#111827", borderBottom: "1px solid #e5e7eb", paddingBottom: 6 }}>
                                {dayName}
                              </div>
                              {dayRules.length === 0 && dayBookings.length === 0 ? (
                                <span style={{ fontSize: 12, color: "#9ca3af" }}>{t("No slots", "غير متاح")}</span>
                              ) : (
                                <>
                                  {dayRules.map((r) => (
                                    <div
                                      key={r.id}
                                      style={{
                                        fontSize: 12,
                                        padding: "4px 8px",
                                        borderRadius: 6,
                                        background: "#ecfdf5",
                                        color: "#065f46",
                                        fontWeight: 600,
                                      }}
                                    >
                                      {r.start_time.slice(0, 5)} – {r.end_time.slice(0, 5)}
                                    </div>
                                  ))}
                                  {dayBookings.map((b) => (
                                    <div
                                      key={b.id}
                                      style={{
                                        fontSize: 12,
                                        padding: "5px 8px",
                                        borderRadius: 6,
                                        background: b.booking_status === "CONFIRMED" ? "#eff6ff" : "#fffbeb",
                                        color: b.booking_status === "CONFIRMED" ? "#1d4ed8" : "#b45309",
                                        border: "1px solid currentColor",
                                      }}
                                    >
                                      <div style={{ fontWeight: 600 }}>{new Date(b.start_utc).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
                                      <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{b.student_name}</div>
                                    </div>
                                  ))}
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <form onSubmit={handleAddRule} className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <h2 className={styles.categoryTitle}>
                        <Clock size={18} style={{ verticalAlign: "middle" }} />{" "}
                        {t(`Weekly working hours (${teacher?.timezone || "UTC"})`, `ساعات العمل الأسبوعية (${teacher?.timezone || "UTC"})`)}
                      </h2>
                      <div className={styles.formGridRule}>
                        <SelectDropdown
                          value={ruleDay}
                          onChange={(val) => setRuleDay(val)}
                          options={DAYS.map((d, idx) => ({ value: String(idx), label: d }))}
                        />
                        <input type="time" className={styles.input} value={ruleStart} onChange={(e) => setRuleStart(e.target.value)} required />
                        <input type="time" className={styles.input} value={ruleEnd} onChange={(e) => setRuleEnd(e.target.value)} required />
                        <button type="submit" className={styles.btnPrimary} disabled={!isApproved}>{t("Add", "إضافة")}</button>
                      </div>
                    </form>

                    {rules.map((r) => (
                      <div key={r.id} className={styles.offerRow}>
                        <span>{`${DAYS[r.day_of_week]} · ${r.start_time.slice(0, 5)} – ${r.end_time.slice(0, 5)}`}</span>
                        <button type="button" className={styles.clearAllBtn} onClick={async () => {
                          if (!token) return;
                          await deleteAvailabilityRule(token, r.id);
                          setRules((prev) => prev.filter((x) => x.id !== r.id));
                        }}>
                          {t("Remove", "حذف")}
                        </button>
                      </div>
                    ))}

                    <form onSubmit={handleAddBlock} className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <h3 className={styles.categoryTitle}>{t("Block specific date / holiday", "إغلاق تاريخ محدد / إجازة")}</h3>
                      <div className={styles.formGridBlock}>
                        <input type="date" className={styles.input} value={blockDate} onChange={(e) => setBlockDate(e.target.value)} required />
                        <input type="text" className={styles.input} placeholder={t("Reason (optional)", "السبب (اختياري)")} value={blockReason} onChange={(e) => setBlockReason(e.target.value)} />
                        <button type="submit" className={styles.btnSecondary} disabled={!isApproved}>{t("Block date", "إغلاق")}</button>
                      </div>
                    </form>

                    {blockedDates.map((b) => (
                      <div key={b.id} className={styles.offerRow}>
                        <span>{`${b.date}${b.reason ? ` — ${b.reason}` : ""}`}</span>
                        <button type="button" className={styles.clearAllBtn} onClick={async () => {
                          if (!token) return;
                          await deleteBlockedDate(token, b.id);
                          setBlockedDates((prev) => prev.filter((x) => x.id !== b.id));
                        }}>
                          {t("Remove", "حذف")}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "bookings" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                      <h2 className={styles.categoryTitle} style={{ margin: 0 }}>{t("Lesson Bookings", "حجوزات الدروس")} ({bookings.length})</h2>
                      {!googleStatus?.is_connected && (
                        <button type="button" className={styles.btnSecondary} onClick={() => setTab("settings")} style={{ minHeight: 38, fontSize: 13 }}>
                          {t("Connect Google Calendar in Settings", "ربط تقويم Google من الإعدادات")}
                        </button>
                      )}
                    </div>
                    {bookings.length === 0 ? (
                      <p className={styles.metaText}>{t("No lesson bookings yet.", "لا توجد حجوزات دروس بعد.")}</p>
                    ) : (
                      bookings.map((b) => (
                        <div key={b.id} className={styles.offerRow} style={{ flexWrap: "wrap", gap: 12 }}>
                          <div>
                            <div className={styles.filterLabel}>{b.offer_title_snapshot}</div>
                            <div className={styles.priceSub}>
                              {b.student_name} · {new Date(b.start_utc).toLocaleString()} ({b.duration_minutes} min) ·{" "}
                              <strong>{b.booking_status}</strong> · {b.payment_status}
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            {b.booking_status === "REQUESTED" && (
                              <>
                                <button
                                  type="button"
                                  className={styles.btnPrimary}
                                  onClick={async () => {
                                    if (!token) return;
                                    await respondTeacherBooking(token, b.id, true);
                                    setBookings(await fetchTeacherBookings(token));
                                  }}
                                >
                                  {t("Accept", "قبول")}
                                </button>
                                <button
                                  type="button"
                                  className={styles.btnSecondary}
                                  onClick={async () => {
                                    if (!token) return;
                                    await respondTeacherBooking(token, b.id, false, "Unavailable");
                                    setBookings(await fetchTeacherBookings(token));
                                  }}
                                >
                                  {t("Decline", "رفض")}
                                </button>
                              </>
                            )}
                            {(b.booking_status === "CONFIRMED" || b.booking_status === "COMPLETED") && (
                              <Link href={`/learn/lessons/${b.id}`} className={styles.btnPrimary}>
                                {t("Open Classroom", "فتح الفصل")}
                              </Link>
                            )}
                            {b.booking_status === "CONFIRMED" && (
                              <button
                                type="button"
                                className={styles.btnSecondary}
                                onClick={async () => {
                                  if (!token) return;
                                  setErrorMsg("");
                                  try {
                                    await completeTeacherBooking(token, b.id);
                                    setBookings(await fetchTeacherBookings(token));
                                  } catch (err) {
                                    setErrorMsg(err instanceof Error ? err.message : "Cannot complete yet.");
                                  }
                                }}
                              >
                                {t("Confirm Completed", "تأكيد الإتمام")}
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {tab === "learning" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <h2 className={styles.categoryTitle}>{t("Students, Goals, Homework & Lesson Notes", "الطلاب والأهداف والواجبات وملاحظات الدروس")}</h2>
                    {(() => {
                      const eligibleBookings = bookings.filter((b) => b.booking_status === "CONFIRMED" || b.booking_status === "COMPLETED");
                      const uniqueStudents = Array.from(new Map(eligibleBookings.map((b) => [b.student_id, b.student_name])).entries());
                      const targetSid = Number(learnStudentId || uniqueStudents[0]?.[0] || 0);
                      const targetBid = Number(noteBookingId || eligibleBookings[0]?.id || 0);
                      return (
                        <>
                          <div className={styles.stepCard} style={{ display: "grid", gap: 10 }}>
                            <strong>{t("Assign Learning Goal", "تعيين هدف تعلم")}</strong>
                            <select className={styles.select} value={targetSid || ""} onChange={(e) => setLearnStudentId(e.target.value)}>
                              {uniqueStudents.length === 0 ? (
                                <option value="">{t("No confirmed/completed students yet", "لا يوجد طلاب مؤكدون بعد")}</option>
                              ) : (
                                uniqueStudents.map(([sid, sname]) => <option key={sid} value={sid}>{sname}</option>)
                              )}
                            </select>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                              <input type="text" className={styles.input} style={{ flex: 1 }} placeholder={t("Goal title", "عنوان الهدف")} value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} />
                              <button
                                type="button"
                                className={styles.btnPrimary}
                                disabled={!targetSid || !goalTitle.trim()}
                                onClick={async () => {
                                  if (!token) return;
                                  await createLearningGoal(token, { student_id: targetSid, title: goalTitle.trim() });
                                  setGoalTitle("");
                                  setStatusMsg(t("Goal assigned.", "تم تعيين الهدف."));
                                  await loadAll(token);
                                }}
                              >
                                {t("Add Goal", "إضافة هدف")}
                              </button>
                            </div>
                          </div>

                          <div className={styles.stepCard} style={{ display: "grid", gap: 10 }}>
                            <strong>{t("Assign & Review Homework", "تعيين ومراجعة الواجبات")}</strong>
                            <input type="text" className={styles.input} placeholder={t("Homework title", "عنوان الواجب")} value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} />
                            <input type="text" className={styles.input} placeholder={t("Instructions", "التعليمات")} value={hwInstructions} onChange={(e) => setHwInstructions(e.target.value)} />
                            <button
                              type="button"
                              className={styles.btnPrimary}
                              disabled={!targetSid || !hwTitle.trim() || !hwInstructions.trim()}
                              onClick={async () => {
                                if (!token) return;
                                await createHomework(token, { student_id: targetSid, title: hwTitle.trim(), instructions: hwInstructions.trim() });
                                setHwTitle("");
                                setHwInstructions("");
                                setStatusMsg(t("Homework assigned.", "تم تعيين الواجب."));
                                await loadAll(token);
                              }}
                            >
                              {t("Assign Homework", "تعيين الواجب")}
                            </button>
                            {homeworkList.map((hw) => (
                              <div key={hw.id} className={styles.offerRow} style={{ flexWrap: "wrap", gap: 8 }}>
                                <div>
                                  <div className={styles.filterLabel}>{hw.title} ({hw.status})</div>
                                  {hw.submissions?.[0] && <div className={styles.priceSub}>{t("Submission:", "التسليم:")} {hw.submissions[0].submission_text}</div>}
                                </div>
                                {hw.status === "SUBMITTED" && (
                                  <div style={{ display: "flex", gap: 6 }}>
                                    <button type="button" className={styles.btnPrimary} onClick={async () => { if (!token) return; await reviewHomework(token, hw.id, "APPROVED", "Approved"); await loadAll(token); }}>{t("Approve", "اعتماد")}</button>
                                    <button type="button" className={styles.btnSecondary} onClick={async () => { if (!token) return; await reviewHomework(token, hw.id, "REVISION_REQUESTED", "Please revise"); await loadAll(token); }}>{t("Request Revision", "طلب تعديل")}</button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>

                          <div className={styles.stepCard} style={{ display: "grid", gap: 10 }}>
                            <strong>{t("Add Lesson Note (Visible Feedback or Private Teacher Note)", "إضافة ملاحظة درس (ظاهرة للطالب أو خاصة بالمعلم)")}</strong>
                            <select className={styles.select} value={targetBid || ""} onChange={(e) => setNoteBookingId(e.target.value)}>
                              {eligibleBookings.map((b) => <option key={b.id} value={b.id}>{b.offer_title_snapshot} — {b.student_name}</option>)}
                            </select>
                            <input type="text" className={styles.input} placeholder={t("Lesson note content...", "محتوى الملاحظة...")} value={noteContent} onChange={(e) => setNoteContent(e.target.value)} />
                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                              <input type="checkbox" checked={notePrivate} onChange={(e) => setNotePrivate(e.target.checked)} />
                              {t("Private teacher note (hidden from student)", "ملاحظة خاصة بالمعلم (مخفية عن الطالب)")}
                            </label>
                            <button
                              type="button"
                              className={styles.btnPrimary}
                              disabled={!targetBid || !noteContent.trim()}
                              onClick={async () => {
                                if (!token) return;
                                await createBookingNote(token, targetBid, noteContent.trim(), notePrivate);
                                setNoteContent("");
                                setStatusMsg(t("Lesson note saved.", "تم حفظ الملاحظة."));
                              }}
                            >
                              {t("Save Note", "حفظ الملاحظة")}
                            </button>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}

                {tab === "settings" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                        <div>
                          <h2 className={styles.categoryTitle} style={{ margin: 0 }}>
                            {t("Google Calendar & Meet Integration", "ربط تقويم Google و Google Meet")}
                          </h2>
                          <p className={styles.priceSub} style={{ margin: "4px 0 0" }}>
                            {googleStatus?.is_connected
                              ? t("Google Calendar connected for automatic Meet links.", "تم ربط تقويم Google لإنشاء روابط Meet تلقائياً.")
                              : t("Connect Google Calendar or attach verified https://meet.google.com/... links inside each lesson classroom.", "اربط تقويم Google أو أضف روابط Google Meet موثقة داخل كل فصل دراسي.")}
                          </p>
                        </div>
                        {googleStatus?.is_connected ? (
                          <button
                            type="button"
                            className={styles.btnSecondary}
                            onClick={async () => {
                              if (!token) return;
                              await disconnectTeacherGoogle(token);
                              setGoogleStatus({ ...googleStatus, is_connected: false });
                            }}
                          >
                            {t("Disconnect Google", "فصل Google")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={styles.btnPrimary}
                            onClick={async () => {
                              if (!token) return;
                              setErrorMsg("");
                              try {
                                const res = await connectTeacherGoogle(token);
                                if (res.authorization_url) window.location.href = res.authorization_url;
                              } catch (err) {
                                setErrorMsg(err instanceof Error ? err.message : "Google Calendar OAuth not configured.");
                              }
                            }}
                          >
                            {t("Connect Google Calendar", "ربط تقويم Google")}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 8 }}>
                      <h3 className={styles.categoryTitle} style={{ margin: 0 }}>
                        {t("Direct student payments (0% commission)", "الدفع المباشر مع الطلاب (عمولة 0%)")}
                      </h3>
                      <p className={styles.metaText} style={{ margin: 0 }}>
                        {t(
                          "Umrah Link does not collect or hold fees for new lessons or packages. Arrange payment directly with your students, and activate pending packages in the Packages tab once confirmed.",
                          "لا تحصل منصة عمرة لينك رسوماً على الدروس أو الباقات الجديدة. اتفق على الدفع مباشرة مع طلابك، وفعّل الباقات المعلقة من تبويب الباقات بعد التأكيد."
                        )}
                      </p>
                      <div style={{ marginTop: 6 }}>
                        <Link href="/settings" className={styles.btnSecondary}>
                          {t("Account & security settings (2FA)", "إعدادات الحساب والأمان (2FA)")}
                        </Link>
                      </div>
                    </div>
                  </div>
                )}

                {tab === "earnings" && hasLegacyFinances && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div className={styles.stepsGrid}>
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("PENDING", "قيد التسوية")}</div>
                        <div className={styles.priceMain}>{`$${earnings?.balances?.pending || "0.00"}`}</div>
                      </div>
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("AVAILABLE", "متاح")}</div>
                        <div className={styles.priceMain}>{`$${earnings?.balances?.available || "0.00"}`}</div>
                      </div>
                      <div className={styles.stepCard}>
                        <div className={styles.stepNum}>{t("FROZEN / PAID", "مجمّد / مدفوع")}</div>
                        <div className={styles.priceMain}>{`$${earnings?.balances?.paid || "0.00"}`}</div>
                        <p className={styles.priceSub}>{`${t("Frozen", "مجمّد")}: $${earnings?.balances?.frozen || "0.00"}`}</p>
                      </div>
                    </div>
                    <p className={styles.metaText}>
                      {t(
                        "New Link Learn bookings use direct student-to-teacher payments with 0% platform commission. Legacy platform balances (if any) remain accessible below.",
                        "تستخدم الحجوزات الجديدة الدفع المباشر بين الطالب والمعلم بعمولة منصة 0%. تظل أي أرصدة تاريخية سابقة متاحة أدناه."
                      )}
                    </p>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!token) return;
                        setErrorMsg("");
                        setStatusMsg("");
                        try {
                          await requestTeacherWithdrawal(token, withdrawAmt);
                          setStatusMsg(t("Withdrawal request submitted (pending manual review; live payouts disabled).", "تم إرسال طلب السحب (قيد المراجعة؛ التحويل المباشر معطل حالياً)."));
                          setWithdrawals(await fetchTeacherWithdrawals(token));
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : "Unable to request withdrawal.");
                        }
                      }}
                      className={styles.horizontalCard}
                      style={{ gridTemplateColumns: "1fr", gap: 12 }}
                    >
                      <h3 className={styles.categoryTitle} style={{ margin: 0 }}>
                        {t("Request Withdrawal ($25.00 USD minimum)", "طلب سحب (الحد الأدنى ٢٥ دولاراً)")}
                      </h3>
                      <div className={styles.formGridBlock}>
                        <input
                          type="number"
                          step="0.01"
                          min="25"
                          className={styles.input}
                          value={withdrawAmt}
                          onChange={(e) => setWithdrawAmt(e.target.value)}
                          required
                        />
                        <button type="submit" className={styles.btnPrimary} disabled={!isApproved}>
                          {t("Request Withdrawal", "طلب السحب")}
                        </button>
                      </div>
                    </form>

                    {(withdrawals?.results || []).map((w: any) => (
                      <div key={w.id} className={styles.offerRow}>
                        <span>{`$${w.amount_usd} ${w.currency} · ${w.payout_method}`}</span>
                        <strong>{w.status}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
