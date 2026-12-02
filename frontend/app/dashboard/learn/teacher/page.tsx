"use client";

import Link from "next/link";
import {
  BookOpen,
  Calendar,
  Clock,
  DollarSign,
  LayoutDashboard,
  Package,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import {
  LearnBooking,
  LearnCategory,
  completeTeacherBooking,
  connectTeacherGoogle,
  createAvailabilityRule,
  createBlockedDate,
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
  fetchTeacherWithdrawals,
  requestTeacherWithdrawal,
  respondTeacherBooking,
  triggerTeacherOfferAction,
  updateTeacherProfileManage,
} from "@/lib/learn-api";
import styles from "../../../learn/learn.module.css";

type TabId = "overview" | "bookings" | "profile" | "lessons" | "packages" | "availability" | "earnings";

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
  const [withdrawals, setWithdrawals] = useState<any>(null);
  const [withdrawAmt, setWithdrawAmt] = useState("25.00");
  const [googleStatus, setGoogleStatus] = useState<any>(null);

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
        const [offs, rls, blks, bkgs, wds, gStat] = await Promise.all([
          fetchTeacherOffers(authToken),
          fetchAvailabilityRules(authToken),
          fetchBlockedDates(authToken),
          fetchTeacherBookings(authToken).catch(() => []),
          fetchTeacherWithdrawals(authToken).catch(() => null),
          fetchTeacherGoogleStatus(authToken).catch(() => null),
        ]);
        setOffers(offs);
        setRules(rls);
        setBlockedDates(blks);
        setBookings(bkgs);
        setWithdrawals(wds);
        setGoogleStatus(gStat);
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

  const navItems: { id: TabId; label: string; icon: any }[] = [
    { id: "overview", label: t("Overview", "نظرة عامة"), icon: LayoutDashboard },
    { id: "bookings", label: t("Bookings", "الحجوزات"), icon: Calendar },
    { id: "profile", label: t("My profile", "ملفي الشخصي"), icon: UserIcon },
    { id: "lessons", label: t("Lessons & trials", "الدروس والتجريبية"), icon: BookOpen },
    { id: "packages", label: t("Packages", "الباقات"), icon: Package },
    { id: "availability", label: t("Availability", "الأوقات المتاحة"), icon: Calendar },
    { id: "earnings", label: t("Earnings", "الأرباح"), icon: DollarSign },
  ];

  return (
    <div className={styles.page}>
      <AppTopNav />
      <main className={styles.sectionCompact}>
        <div className="ul-container">
          <div className={styles.marketplaceHeader}>
            <div>
              <span className={styles.eyebrow}>{t("LINK LEARN TEACHER WORKSPACE", "مساحة المعلم في لينك للتعلّم")}</span>
              <h1 className={styles.marketplaceTitle}>{teacher?.display_name || t("Teacher dashboard", "لوحة المعلم")}</h1>
            </div>
            <div className={styles.heroActions}>
              <Link href="/dashboard/provider" className={styles.btnSecondary}>
                {t("Switch to Umrah Provider", "التبديل إلى خدمات العمرة")}
              </Link>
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
                      style={{ display: "flex", alignItems: "center", gap: 10 }}
                      onClick={() => setTab(item.id)}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <div style={{ borderTop: "1px solid #d2d2d7", margin: "8px 0", paddingTop: 8, fontSize: 12, color: "#6e6e73", paddingInline: 12 }}>
                  {t("Coming soon: Students, Reviews", "قريباً: الطلاب، التقييمات")}
                </div>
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
                  <div className={styles.stepsGrid}>
                    <div className={styles.stepCard}>
                      <div className={styles.stepNum}>{t("PROFILE COMPLETION", "اكتمال الملف")}</div>
                      <div className={styles.priceMain}>{`${overview?.profile_completion_percent ?? 0}%`}</div>
                      <p className={styles.priceSub}>{`${t("Status", "الحالة")}: ${teacher?.membership_status || "PENDING"}`}</p>
                    </div>
                    <div className={styles.stepCard}>
                      <div className={styles.stepNum}>{t("ACTIVE OFFERINGS", "العروض النشطة")}</div>
                      <div className={styles.priceMain}>{overview?.stats?.active_offers ?? 0}</div>
                      <p className={styles.priceSub}>{`${t("Upcoming lessons", "الدروس القادمة")}: ${overview?.stats?.upcoming_lessons ?? 0}`}</p>
                    </div>
                    <div className={styles.stepCard}>
                      <div className={styles.stepNum}>{t("AVAILABLE BALANCE", "الرصيد المتاح")}</div>
                      <div className={styles.priceMain}>{`$${overview?.balances?.available || "0.00"}`}</div>
                      <p className={styles.priceSub}>{`${t("Pending", "قيد التسوية")}: $${overview?.balances?.pending || "0.00"}`}</p>
                    </div>
                  </div>
                )}

                {tab === "profile" && (
                  <div className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr" }}>
                    <h2 className={styles.categoryTitle}>{t("Public profile & safeguarding status", "الملف العام وحالة الأهلية")}</h2>
                    <p className={styles.metaText}>{`${t("Timezone", "المنطقة الزمنية")}: ${teacher?.timezone}`}</p>
                    <p className={styles.metaText}>
                      <ShieldCheck size={15} style={{ verticalAlign: "middle" }} />{" "}
                      {teacher?.child_teaching_approved
                        ? t("Child-teaching safeguarding approved", "مؤهل لتدريس الأطفال")
                        : t("Child-specific offerings remain disabled until child safeguarding approval", "تبقى عروض الأطفال معطلة حتى اعتماد فحص حماية الطفل")}
                    </p>
                    {teacher?.is_discoverable && (
                      <Link href={`/learn/teachers/${teacher.id}`} className={styles.btnSecondary} style={{ width: "fit-content" }}>
                        {t("View public profile", "معاينة الملف العام")}
                      </Link>
                    )}
                  </div>
                )}

                {tab === "lessons" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <form onSubmit={(e) => handleCreateLesson(e, false)} className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <h2 className={styles.categoryTitle}>{t("Create lesson or trial offering", "إنشاء درس أو درس تجريبي")}</h2>
                      <div className={styles.priceRow}>
                        <input type="text" className={styles.input} placeholder={t("Lesson title", "عنوان الدرس")} value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} required />
                        <select className={styles.select} value={offerCategory} onChange={(e) => setOfferCategory(e.target.value)}>
                          {categories.map((c) => (
                            <option key={c.slug} value={c.slug}>{c.name_en}</option>
                          ))}
                        </select>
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
                    <form onSubmit={(e) => handleCreateLesson(e, true)} className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <h2 className={styles.categoryTitle}>{t("Create lesson package", "إنشاء باقة دروس")}</h2>
                      <div className={styles.priceRow}>
                        <input type="text" className={styles.input} placeholder={t("Package title", "عنوان الباقة")} value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} required />
                        <select className={styles.select} value={offerCategory} onChange={(e) => setOfferCategory(e.target.value)}>
                          {categories.map((c) => (
                            <option key={c.slug} value={c.slug}>{c.name_en}</option>
                          ))}
                        </select>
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

                {tab === "availability" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <form onSubmit={handleAddRule} className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 12 }}>
                      <h2 className={styles.categoryTitle}>
                        <Clock size={18} style={{ verticalAlign: "middle" }} />{" "}
                        {t(`Weekly working hours (${teacher?.timezone || "UTC"})`, `ساعات العمل الأسبوعية (${teacher?.timezone || "UTC"})`)}
                      </h2>
                      <div className={styles.formGridRule}>
                        <select className={styles.select} value={ruleDay} onChange={(e) => setRuleDay(e.target.value)}>
                          {DAYS.map((d, idx) => (
                            <option key={d} value={idx}>{d}</option>
                          ))}
                        </select>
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
                    <div className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 10 }}>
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

                    <h3 className={styles.categoryTitle}>{t("Lesson Bookings", "حجوزات الدروس")} ({bookings.length})</h3>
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

                {tab === "earnings" && (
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
                      {t("Link Learn deducts an 8% platform commission from provider earnings (92% net before other applicable deductions).", "تستقطع المنصة عمولة 8% من أرباح المعلم (صافي 92% قبل أي استقطاعات أخرى).")}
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
