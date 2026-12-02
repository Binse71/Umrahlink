"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import { Booking, Dispute, getErrorMessage, getMe, listDisputes, listMyBookings, logout } from "@/lib/api";
import { clearAuth, getAuthToken, setStoredUser } from "@/lib/auth-client";
import { resolveBookingDisplayReference } from "@/lib/booking-reference";
import { withLocale } from "@/lib/i18n";

const CUSTOMER_ONBOARDING_SEEN_KEY = "umrah_link_onboarding_seen_customer_v1";

function pretty(value: string) {
  return value.replaceAll("_", " ");
}

export default function CustomerDashboardPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [name, setName] = useState(withLocale(locale, "Customer", "العميل"));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const t = (enText: string, arText: string) => withLocale(locale, enText, arText);
  const openBookings = useMemo(() => bookings.filter((item) => !["COMPLETED", "CANCELLED", "REJECTED"].includes(item.status)).length, [bookings]);

  async function loadDashboard() {
    setLoading(true);
    setError(null);

    try {
      const token = getAuthToken();
      if (!token) {
        router.replace("/signin");
        return;
      }

      const [me, bookingResponse, disputeResponse] = await Promise.all([
        getMe(token),
        listMyBookings(token),
        listDisputes(token)
      ]);

      if (me.role !== "CUSTOMER") {
        router.replace("/dashboard/provider");
        return;
      }

      setStoredUser(me);
      setName(me.first_name || me.username);
      setBookings(bookingResponse.results);
      setDisputes(disputeResponse.results);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    setShowOnboarding(window.localStorage.getItem(CUSTOMER_ONBOARDING_SEEN_KEY) !== "1");
  }, []);

  function dismissOnboarding() {
    setShowOnboarding(false);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(CUSTOMER_ONBOARDING_SEEN_KEY, "1");
    }
  }

  async function handleSignOut() {
    try {
      const token = getAuthToken();
      if (token) {
        await logout(token);
      }
    } finally {
      clearAuth();
      router.replace("/signin");
    }
  }

  return (
    <div className="app-shell">
      <AppTopNav
        links={[
          { href: "/", label: "Home" },
          { href: "/marketplace", label: "Marketplace" },
          { href: "/bookings", label: "Bookings" },
          { href: "/messages", label: "Messages" },
          { href: "/disputes", label: "Disputes" },
          { href: "/notifications", label: "Notifications" }
        ]}
        actions={
          <button className="btn btn-ghost" onClick={handleSignOut}>
            {t("Sign Out", "تسجيل الخروج")}
          </button>
        }
      />

      <main className="container page-container">
        {showOnboarding ? (
          <section className="panel onboarding-panel">
            <h2 className="section-title">{t("Welcome to Umrah Link", "مرحباً بك في عمرة لينك")}</h2>
            <p className="page-sub">{t("Start here once, then manage everything from your dashboard.", "ابدأ من هنا مرة واحدة، ثم أدر كل شيء من لوحة التحكم.")}</p>
            <ul className="checklist">
              <li>{t("Step 1: Open Marketplace and choose a verified service.", "الخطوة 1: افتح السوق واختر خدمة موثقة.")}</li>
              <li>{t("Step 2: Confirm booking details and complete payment securely.", "الخطوة 2: أكد تفاصيل الحجز وأكمل الدفع بأمان.")}</li>
              <li>{t("Step 3: Use Messages and Booking Details for updates and proof.", "الخطوة 3: استخدم الرسائل وتفاصيل الحجز للتحديثات والإثبات.")}</li>
            </ul>
            <div className="quick-links">
              <Link href="/guide" className="btn btn-primary">{t("Open Full Guide", "افتح الدليل الكامل")}</Link>
              <button className="btn btn-outline" onClick={dismissOnboarding}>
                {t("Got it", "فهمت")}
              </button>
            </div>
          </section>
        ) : null}

        <section className="panel">
          <h1 className="page-title">{t("Customer Dashboard", "لوحة تحكم العميل")}</h1>
          <p className="page-sub">{t("Welcome back,", "مرحباً بعودتك،")} {name}. {t("Track your bookings, chat with providers, and manage disputes.", "تابع حجوزاتك وتواصل مع المزودين وأدِر النزاعات.")}</p>

          <div className="kpi-grid">
            <article>
              <strong>{bookings.length}</strong>
              <span>{t("Total Bookings", "إجمالي الحجوزات")}</span>
            </article>
            <article>
              <strong>{openBookings}</strong>
              <span>{t("Active Bookings", "الحجوزات النشطة")}</span>
            </article>
            <article>
              <strong>{disputes.length}</strong>
              <span>{t("Disputes", "النزاعات")}</span>
            </article>
          </div>

          <div className="quick-links">
            <Link href="/marketplace" className="btn btn-primary">
              {t("Find a Provider", "ابحث عن مزود خدمة")}
            </Link>
            <Link href="/bookings" className="btn btn-outline">
              {t("View All Bookings", "عرض كل الحجوزات")}
            </Link>
            <Link href="/messages" className="btn btn-ghost">
              {t("Open Messages", "فتح الرسائل")}
            </Link>
            <Link href="/notifications" className="btn btn-ghost">
              {t("Notifications", "الإشعارات")}
            </Link>
          </div>
        </section>

        <section className="panel tip-panel">
          <h2 className="section-title">{t("How It Works (Customer)", "كيف تعمل المنصة (للعميل)")}</h2>
          <ul className="checklist">
            <li>{t("Discover providers by city, language, and service type.", "اكتشف المزودين حسب المدينة واللغة ونوع الخدمة.")}</li>
            <li>{t("Create booking and follow status updates from one place.", "أنشئ حجزاً وتابع تحديثات الحالة من مكان واحد.")}</li>
            <li>{t("Open dispute only when needed and attach clear evidence.", "افتح نزاعاً عند الحاجة فقط وأرفق أدلة واضحة.")}</li>
          </ul>
        </section>

        {loading ? <section className="panel">{t("Loading dashboard data...", "جاري تحميل بيانات لوحة التحكم...")}</section> : null}
        {error ? <p className="notice error">{error}</p> : null}

        {!loading && !error ? (
          <section className="panel">
            <h2 className="section-title">{t("Recent Bookings", "أحدث الحجوزات")}</h2>
            {bookings.length === 0 ? (
              <p className="page-sub">{t("No bookings yet. Browse services in the marketplace.", "لا توجد حجوزات بعد. تصفح الخدمات في السوق.")}</p>
            ) : (
              <div className="cards-grid bookings-grid">
                {bookings.slice(0, 6).map((booking) => (
                  <article key={booking.id} className="panel booking-card-ui compact-card">
                    <h3 className="section-title">{booking.service_title}</h3>
                    <p className="page-sub mini">{t("Ref", "المرجع")}: {resolveBookingDisplayReference(booking)}</p>
                    <div className="meta-row">
                      <span className={`status-pill status-${booking.status.toLowerCase()}`}>{pretty(booking.status)}</span>
                      <span className={`status-pill status-${booking.escrow_status.toLowerCase()}`}>{pretty(booking.escrow_status)}</span>
                    </div>
                    <p className="page-sub mini">
                      {booking.total_amount} {booking.service_currency} • {booking.provider_name}
                    </p>
                    <Link href={`/bookings/${booking.id}`} className="inline-link">
                      {t("View Details", "عرض التفاصيل")}
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}
