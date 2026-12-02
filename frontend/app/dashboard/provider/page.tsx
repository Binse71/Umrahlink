"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import {
  Booking,
  CityScope,
  PayoutLedger,
  ProviderPayoutProfile,
  AdminProviderProfile,
  Service,
  ServiceType,
  createService,
  getErrorMessage,
  getMe,
  getMyProviderProfile,
  getMyPayoutProfile,
  listMyBookings,
  listPayoutLedger,
  listServices,
  logout,
  updateBookingStatus,
  upsertMyPayoutProfile,
} from "@/lib/api";
import { clearAuth, getAuthToken, setStoredUser } from "@/lib/auth-client";
import { resolveBookingDisplayReference } from "@/lib/booking-reference";
import { withLocale } from "@/lib/i18n";
import { INTERNATIONAL_LANGUAGES } from "@/lib/languages";
import { ZIYARAH_PLACES_BY_CITY } from "@/lib/ziyarah-places";

const STATUS_TRANSITIONS: Record<string, string[]> = {
  REQUESTED: ["ACCEPTED", "REJECTED", "CANCELLED"],
  ACCEPTED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
};

const AUTO_SERVICE_TITLE_BY_TYPE: Partial<Record<ServiceType, string>> = {
  UMRAH_BADAL: "Umrah Badal",
  UMRAH_ASSISTANT: "Umrah Assistant",
};
const PROVIDER_ONBOARDING_SEEN_KEY = "umrah_link_onboarding_seen_provider_v1";

function pretty(value: string) {
  return value.replaceAll("_", " ");
}

type ProviderTab = "BOOKINGS" | "PAYOUT_SETTINGS" | "PAYOUT_HISTORY";
type BookingFilter = "ALL" | "COMPLETED" | "REFUNDED" | "CANCELLED" | "IN_PROGRESS";

export default function ProviderDashboardPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = (enText: string, arText: string) => withLocale(locale, enText, arText);

  const [name, setName] = useState(withLocale(locale, "Provider", "مزود الخدمة"));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [payoutHistory, setPayoutHistory] = useState<PayoutLedger[]>([]);
  const [payoutProfile, setPayoutProfile] = useState<ProviderPayoutProfile | null>(null);
  const [providerProfile, setProviderProfile] = useState<AdminProviderProfile | null>(null);

  const [activeTab, setActiveTab] = useState<ProviderTab>("BOOKINGS");
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>("ALL");

  const [serviceType, setServiceType] = useState<ServiceType>("UMRAH_BADAL");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cityScope, setCityScope] = useState<CityScope>("MAKKAH");
  const [ziyarahPlaces, setZiyarahPlaces] = useState<string[]>([]);
  const [serviceLanguages, setServiceLanguages] = useState<string[]>([]);
  const [price, setPrice] = useState("250");

  const [payoutMethod, setPayoutMethod] = useState<"SAUDI_BANK" | "MPESA" | "USDT">("SAUDI_BANK");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankName, setBankName] = useState("");
  const [saudiIban, setSaudiIban] = useState("");
  const [mpesaFullName, setMpesaFullName] = useState("");
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [usdtNetwork, setUsdtNetwork] = useState<"TRC20" | "ERC20">("TRC20");
  const [usdtWalletAddress, setUsdtWalletAddress] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusLoading, setStatusLoading] = useState<number | null>(null);
  const [payoutSaving, setPayoutSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const activeBookings = useMemo(
    () => bookings.filter((booking) => !["COMPLETED", "CANCELLED", "REJECTED"].includes(booking.status)).length,
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    if (bookingFilter === "ALL") {
      return bookings;
    }
    if (bookingFilter === "REFUNDED") {
      return bookings.filter((booking) => booking.escrow_status === "REFUNDED");
    }
    if (bookingFilter === "IN_PROGRESS") {
      return bookings.filter((booking) => ["REQUESTED", "ACCEPTED", "IN_PROGRESS"].includes(booking.status));
    }
    return bookings.filter((booking) => booking.status === bookingFilter);
  }, [bookingFilter, bookings]);

  const profileLanguageOptions = useMemo(
    () =>
      (providerProfile?.supported_languages || []).map((value) => {
        const known = INTERNATIONAL_LANGUAGES.find((item) => item.value === value);
        return {
          value,
          en: known?.en || value,
          ar: known?.ar || value,
        };
      }),
    [providerProfile]
  );
  const ziyarahPlaceOptions = useMemo(() => ZIYARAH_PLACES_BY_CITY[cityScope] || [], [cityScope]);

  useEffect(() => {
    const autoTitle = AUTO_SERVICE_TITLE_BY_TYPE[serviceType];
    if (autoTitle) {
      setTitle(autoTitle);
      return;
    }
    setTitle((previous) => (Object.values(AUTO_SERVICE_TITLE_BY_TYPE).includes(previous) ? "" : previous));
  }, [serviceType]);

  const isAutoServiceTitle = Boolean(AUTO_SERVICE_TITLE_BY_TYPE[serviceType]);
  const resolvedServiceTitle = AUTO_SERVICE_TITLE_BY_TYPE[serviceType] || title;

  useEffect(() => {
    if (serviceType !== "ZIYARAH_GUIDE") {
      if (ziyarahPlaces.length > 0) {
        setZiyarahPlaces([]);
      }
      return;
    }
    const allowed = new Set(ziyarahPlaceOptions);
    const filtered = ziyarahPlaces.filter((place) => allowed.has(place));
    if (filtered.length !== ziyarahPlaces.length) {
      setZiyarahPlaces(filtered);
    }
  }, [serviceType, cityScope, ziyarahPlaceOptions, ziyarahPlaces]);

  function hydratePayoutForm(profile: ProviderPayoutProfile | null) {
    if (!profile) {
      return;
    }

    setPayoutMethod(profile.method);
    setBankAccountName(profile.bank_account_name || "");
    setBankName(profile.bank_name || "");
    setSaudiIban(profile.saudi_iban || "");
    setMpesaFullName(profile.mpesa_full_name || "");
    setMpesaPhone(profile.mpesa_phone || "");
    setUsdtNetwork((profile.usdt_network as "TRC20" | "ERC20") || "TRC20");
    setUsdtWalletAddress(profile.usdt_wallet_address || "");
  }

  async function loadDashboard() {
    setLoading(true);
    setError(null);

    try {
      const token = getAuthToken();
      if (!token) {
        router.replace("/signin");
        return;
      }

      const [me, bookingResponse, serviceResponse, payoutResponse] = await Promise.all([
        getMe(token),
        listMyBookings(token),
        listServices({ mine: 1 }, token),
        listPayoutLedger(token),
      ]);

      if (me.role !== "PROVIDER") {
        router.replace("/dashboard/customer");
        return;
      }

      setStoredUser(me);
      setName(me.first_name || me.username);
      setBookings(bookingResponse.results);
      setServices(serviceResponse.results);
      setPayoutHistory(payoutResponse.results);
      try {
        const profile = await getMyProviderProfile(token);
        setProviderProfile(profile);
      } catch {
        setProviderProfile(null);
      }

      try {
        const profile = await getMyPayoutProfile(token);
        setPayoutProfile(profile);
        hydratePayoutForm(profile);
      } catch {
        setPayoutProfile(null);
      }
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
    setShowOnboarding(window.localStorage.getItem(PROVIDER_ONBOARDING_SEEN_KEY) !== "1");
  }, []);

  function dismissOnboarding() {
    setShowOnboarding(false);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(PROVIDER_ONBOARDING_SEEN_KEY, "1");
    }
  }

  async function handleCreateService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error(t("Please sign in first.", "يرجى تسجيل الدخول أولاً."));
      }

      const parsedPrice = Number.parseFloat(price);
      if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
        throw new Error(t("Enter a valid USD price.", "أدخل سعراً صحيحاً بالدولار الأمريكي."));
      }
      if (profileLanguageOptions.length === 0) {
        throw new Error(
          t(
            "Please set your supported languages in profile first.",
            "يرجى تحديد اللغات المدعومة في الملف الشخصي أولاً."
          )
        );
      }
      if (serviceLanguages.length === 0) {
        throw new Error(
          t(
            "Choose at least one service language from your profile languages.",
            "اختر لغة خدمة واحدة على الأقل من لغات ملفك الشخصي."
          )
        );
      }
      if (serviceType === "ZIYARAH_GUIDE" && ziyarahPlaces.length === 0) {
        throw new Error(
          t(
            "Choose at least one Ziyarah place for this listing.",
            "اختر موقع زيارة واحداً على الأقل لهذه الخدمة."
          )
        );
      }
      if (/(https?:\/\/|www\.)/i.test(description) || /\d/.test(description)) {
        throw new Error(
          t(
            "Description must be normal text only (no links or numbers).",
            "الوصف يجب أن يكون نصاً عادياً فقط (بدون روابط أو أرقام)."
          )
        );
      }

      const created = await createService(token, {
        service_type: serviceType,
        title: AUTO_SERVICE_TITLE_BY_TYPE[serviceType] || title,
        description,
        city_scope: cityScope,
        ziyarah_places: serviceType === "ZIYARAH_GUIDE" ? ziyarahPlaces : [],
        languages: serviceLanguages,
        price_amount: parsedPrice,
        currency: "USD",
      });

      setMessage(t(`Service created: ${created.title}`, `تم إنشاء الخدمة: ${created.title}`));
      setTitle("");
      setDescription("");
      setServiceLanguages([]);
      setZiyarahPlaces([]);
      await loadDashboard();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(bookingId: number, nextStatus: string) {
    setStatusLoading(bookingId);
    setError(null);

    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error(t("Please sign in first.", "يرجى تسجيل الدخول أولاً."));
      }
      await updateBookingStatus(token, bookingId, nextStatus);
      await loadDashboard();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setStatusLoading(null);
    }
  }

  async function handleSavePayoutSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPayoutSaving(true);
    setError(null);
    setMessage(null);

    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error(t("Please sign in first.", "يرجى تسجيل الدخول أولاً."));
      }

      const payload: Record<string, string> = { method: payoutMethod };
      if (payoutMethod === "SAUDI_BANK") {
        payload.bank_account_name = bankAccountName;
        payload.bank_name = bankName;
        payload.saudi_iban = saudiIban;
      } else if (payoutMethod === "MPESA") {
        payload.mpesa_full_name = mpesaFullName;
        payload.mpesa_phone = mpesaPhone;
      } else {
        payload.usdt_network = usdtNetwork;
        payload.usdt_wallet_address = usdtWalletAddress;
      }

      const updated = await upsertMyPayoutProfile(token, payload);
      setPayoutProfile(updated);
      setMessage(t("Payout settings saved.", "تم حفظ إعدادات السحب."));
      await loadDashboard();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPayoutSaving(false);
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
          { href: "/notifications", label: "Notifications" },
        ]}
        actions={
          <button className="btn btn-ghost" onClick={handleSignOut}>
            {t("Sign Out", "تسجيل الخروج")}
          </button>
        }
      />

      <main className="container page-container provider-flow provider-dashboard">
        {showOnboarding ? (
          <section className="panel onboarding-panel">
            <h2 className="section-title">{t("Provider Onboarding", "تهيئة حساب المزود")}</h2>
            <p className="page-sub">{t("Complete these steps once to start receiving quality bookings.", "أكمل هذه الخطوات مرة واحدة لبدء استقبال حجوزات ذات جودة.")}</p>
            <ul className="checklist">
              <li>{t("Step 1: Complete profile details and upload your photo.", "الخطوة 1: أكمل بيانات الملف وارفع صورتك.")}</li>
              <li>{t("Step 2: Publish at least one service with clear pricing.", "الخطوة 2: انشر خدمة واحدة على الأقل بسعر واضح.")}</li>
              <li>{t("Step 3: Add availability slots and payout settings.", "الخطوة 3: أضف مواعيد التوفر وإعدادات السحب.")}</li>
            </ul>
            <div className="quick-links">
              <Link href="/dashboard/provider/manage" className="btn btn-primary">
                {t("Open Provider Setup", "افتح إعدادات المزود")}
              </Link>
              <button className="btn btn-outline" onClick={dismissOnboarding}>
                {t("Got it", "فهمت")}
              </button>
            </div>
          </section>
        ) : null}

        <section className="panel provider-hero-panel provider-dashboard-hero fade-up" style={{ animationDelay: "0.08s" }}>
          <div className="provider-hero-grid">
            <div>
              <p className="eyebrow">{t("Provider Command Center", "مركز تحكم المزود")}</p>
              <h1 className="page-title">{t("Provider Dashboard", "لوحة تحكم المزود")}</h1>
              <p className="page-sub">
                {t("Welcome,", "مرحباً،")} {name}. {t("Manage services, bookings, and payouts.", "أدر خدماتك وحجوزاتك وعمليات السحب.")}
              </p>
              <div className="quick-links provider-hero-actions">
                <Link href="/dashboard/provider/manage" className="btn btn-primary">
                  {t("Manage Profile & Services", "إدارة الملف والخدمات")}
                </Link>
                <Link href="/notifications" className="btn btn-outline">
                  {t("Notifications", "الإشعارات")}
                </Link>
              </div>
            </div>
            <aside className="provider-focus-card">
              <p className="eyebrow">{t("Today's Focus", "تركيز اليوم")}</p>
              <h3 className="section-title">{t("Keep your operations clean", "حافظ على تنظيم عملياتك")}</h3>
              <div className="provider-focus-list">
                <article>
                  <strong>{activeBookings}</strong>
                  <span>{t("Active Requests", "طلبات نشطة")}</span>
                </article>
                <article>
                  <strong>{services.length}</strong>
                  <span>{t("Live Services", "خدمات منشورة")}</span>
                </article>
                <article>
                  <strong>{payoutHistory.length}</strong>
                  <span>{t("Payout Records", "سجلات السحب")}</span>
                </article>
              </div>
            </aside>
          </div>
        </section>

        <section className="panel tip-panel">
          <h2 className="section-title">{t("How It Works (Provider)", "كيف تعمل المنصة (للمزود)")}</h2>
          <ul className="checklist">
            <li>{t("Keep profile, languages, and city scope accurate so customers can find you.", "حافظ على دقة الملف واللغات ونطاق المدينة ليتمكن العملاء من العثور عليك.")}</li>
            <li>{t("Respond to requests quickly and keep booking statuses updated.", "استجب للطلبات بسرعة وحدث حالة الحجز أولاً بأول.")}</li>
            <li>{t("Track payout records and resolve any dispute evidence promptly.", "تابع سجلات السحب وتعامل سريعاً مع أدلة النزاعات.")}</li>
          </ul>
        </section>

        <section className="panel provider-section-card fade-up" style={{ animationDelay: "0.14s" }}>
          <div className="toolbar">
            <button className={`btn ${activeTab === "BOOKINGS" ? "btn-primary" : "btn-ghost"}`} onClick={() => setActiveTab("BOOKINGS")}>
              {t("Bookings", "الحجوزات")}
            </button>
            <button className={`btn ${activeTab === "PAYOUT_SETTINGS" ? "btn-primary" : "btn-ghost"}`} onClick={() => setActiveTab("PAYOUT_SETTINGS")}>
              {t("Payout Settings", "إعدادات السحب")}
            </button>
            <button className={`btn ${activeTab === "PAYOUT_HISTORY" ? "btn-primary" : "btn-ghost"}`} onClick={() => setActiveTab("PAYOUT_HISTORY")}>
              {t("Payout History", "سجل السحوبات")}
            </button>
          </div>
        </section>

        <section className="panel provider-section-card fade-up" style={{ animationDelay: "0.16s" }}>
          <div className="section-head-inline">
            <h2 className="section-title">{t("Create Service Listing", "إنشاء خدمة جديدة")}</h2>
          </div>
          <form className="form-grid provider-form" onSubmit={handleCreateService}>
            <div className="field-grid">
              <label className="field">
                {t("Service Type", "نوع الخدمة")}
                <select className="select" value={serviceType} onChange={(event) => setServiceType(event.target.value as ServiceType)}>
                  <option value="UMRAH_BADAL">{t("Umrah Badal", "عمرة بدل")}</option>
                  <option value="ZIYARAH_GUIDE">{t("Ziyarah Guide", "مرشد زيارة")}</option>
                  <option value="UMRAH_ASSISTANT">{t("Umrah Assistant", "مساعد عمرة")}</option>
                </select>
              </label>

              <label className="field">
                {t("City Scope", "نطاق المدينة")}
                <select className="select" value={cityScope} onChange={(event) => setCityScope(event.target.value as CityScope)}>
                  <option value="MAKKAH">{t("Makkah", "مكة")}</option>
                  <option value="MADINAH">{t("Madinah", "المدينة")}</option>
                </select>
              </label>

              <label className="field">
                {t("Title", "العنوان")}
                <input
                  className="input"
                  value={resolvedServiceTitle}
                  onChange={(event) => setTitle(event.target.value)}
                  required
                  disabled={isAutoServiceTitle}
                />
                {isAutoServiceTitle ? (
                  <p className="page-sub mini">
                    {t("Title is automatic for this service type.", "العنوان تلقائي لهذا النوع من الخدمة.")}
                  </p>
                ) : null}
              </label>

              <label className="field">
                {t("Price (USD)", "السعر (USD)")}
                <input className="input" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} required />
              </label>
            </div>

            {serviceType === "ZIYARAH_GUIDE" ? (
              <div className="field">
                {t("Ziyarah Places", "أماكن الزيارة")}
                <div className="language-check-grid">
                  {ziyarahPlaceOptions.map((place) => (
                    <label key={place} className="check-item">
                      <input
                        type="checkbox"
                        checked={ziyarahPlaces.includes(place)}
                        onChange={(event) => {
                          const checked = event.target.checked;
                          setZiyarahPlaces((prev) =>
                            checked ? (prev.includes(place) ? prev : [...prev, place]) : prev.filter((item) => item !== place)
                          );
                        }}
                      />
                      <span>{place}</span>
                    </label>
                  ))}
                </div>
                <p className="page-sub mini">
                  {t("Select all places you can guide in this city.", "اختر جميع الأماكن التي يمكنك الإرشاد فيها داخل هذه المدينة.")}
                </p>
              </div>
            ) : null}

            <div className="field">
              {t("Service Languages (from profile)", "لغات الخدمة (من الملف الشخصي)")}
              <div className="language-check-grid">
                {profileLanguageOptions.length === 0 ? (
                  <p className="page-sub mini">
                    {t(
                      "No supported languages in profile yet. Add them in Manage Profile first.",
                      "لا توجد لغات مدعومة في الملف الشخصي بعد. أضفها أولاً في إدارة الملف."
                    )}
                  </p>
                ) : null}
                {profileLanguageOptions.map((languageOption) => (
                  <label key={languageOption.value} className="check-item">
                    <input
                      type="checkbox"
                      checked={serviceLanguages.includes(languageOption.value)}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setServiceLanguages((prev) =>
                          checked ? (prev.includes(languageOption.value) ? prev : [...prev, languageOption.value]) : prev.filter((item) => item !== languageOption.value)
                        );
                      }}
                    />
                    <span>{locale === "ar" ? languageOption.ar : languageOption.en}</span>
                  </label>
                ))}
              </div>
            </div>

            <label className="field">
              {t("Description", "الوصف")}
              <textarea className="textarea" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} required />
              <p className="page-sub mini">
                {t("Use normal text only. Links and numbers are not allowed.", "استخدم نصاً عادياً فقط. الروابط والأرقام غير مسموحة.")}
              </p>
            </label>

            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? t("Saving...", "جارٍ الحفظ...") : t("Create Service", "إنشاء الخدمة")}
            </button>
          </form>
        </section>

        {loading ? <section className="panel">{t("Loading provider data...", "جاري تحميل بيانات المزود...")}</section> : null}
        {message ? <p className="notice success">{message}</p> : null}
        {error ? <p className="notice error">{error}</p> : null}

        {!loading && activeTab === "BOOKINGS" ? (
          <section className="panel provider-section-card fade-up" style={{ animationDelay: "0.24s" }}>
            <div className="section-head-inline">
              <h2 className="section-title">{t("Incoming Bookings", "الحجوزات الواردة")}</h2>
              <label className="field" style={{ maxWidth: 240 }}>
                {t("Filter", "فلتر")}
                <select className="select" value={bookingFilter} onChange={(event) => setBookingFilter(event.target.value as BookingFilter)}>
                  <option value="ALL">{t("All", "الكل")}</option>
                  <option value="IN_PROGRESS">{t("In Progress", "قيد التنفيذ")}</option>
                  <option value="COMPLETED">{t("Completed", "مكتمل")}</option>
                  <option value="CANCELLED">{t("Cancelled", "ملغي")}</option>
                  <option value="REFUNDED">{t("Refunded", "مسترد")}</option>
                </select>
              </label>
            </div>
            {filteredBookings.length === 0 ? (
              <p className="page-sub">{t("No bookings for this filter.", "لا توجد حجوزات لهذا الفلتر.")}</p>
            ) : (
              <div className="cards-grid bookings-grid provider-bookings-grid">
                {filteredBookings.map((booking) => {
                  const availableTransitions = STATUS_TRANSITIONS[booking.status] ?? [];
                  return (
                    <article key={booking.id} className="panel booking-card-ui compact-card provider-booking-card">
                      <h3 className="section-title">{booking.service_title}</h3>
                      <p className="page-sub mini">{t("Ref", "المرجع")}: {resolveBookingDisplayReference(booking)}</p>
                      <div className="meta-row">
                        <span className={`status-pill status-${booking.status.toLowerCase()}`}>{pretty(booking.status)}</span>
                        <span className={`status-pill status-${booking.escrow_status.toLowerCase()}`}>{pretty(booking.escrow_status)}</span>
                      </div>
                      <p className="page-sub mini">{booking.total_amount} {booking.service_currency}</p>
                      <div className="inline-actions-wrap">
                        <Link href={`/bookings/${booking.id}`} className="inline-link">
                          {t("Details", "التفاصيل")}
                        </Link>
                        {availableTransitions.map((statusValue) => (
                          <button
                            key={statusValue}
                            className="mini-btn"
                            onClick={() => void handleStatusChange(booking.id, statusValue)}
                            disabled={statusLoading === booking.id}
                          >
                            {pretty(statusValue)}
                          </button>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {!loading && activeTab === "PAYOUT_SETTINGS" ? (
          <section className="panel provider-section-card fade-up" style={{ animationDelay: "0.24s" }}>
            <h2 className="section-title">{t("Payout Settings", "إعدادات السحب")}</h2>
            <p className="page-sub mini">
              {t("Admins can view this information to process manual payouts.", "يمكن للإدارة رؤية هذه البيانات لمعالجة السحوبات اليدوية.")}
            </p>
            <form className="form-grid" onSubmit={handleSavePayoutSettings}>
              <label className="field">
                {t("Payout Method", "طريقة السحب")}
                <select className="select" value={payoutMethod} onChange={(event) => setPayoutMethod(event.target.value as "SAUDI_BANK" | "MPESA" | "USDT")}>
                  <option value="SAUDI_BANK">{t("Saudi Bank", "تحويل بنكي سعودي")}</option>
                  <option value="MPESA">{t("M-Pesa", "M-Pesa")}</option>
                  <option value="USDT">USDT</option>
                </select>
              </label>

              {payoutMethod === "SAUDI_BANK" ? (
                <div className="field-grid">
                  <label className="field">
                    {t("Account Name", "اسم الحساب")}
                    <input className="input" value={bankAccountName} onChange={(event) => setBankAccountName(event.target.value)} required />
                  </label>
                  <label className="field">
                    {t("Bank Name", "اسم البنك")}
                    <input className="input" value={bankName} onChange={(event) => setBankName(event.target.value)} required />
                  </label>
                  <label className="field">
                    {t("Saudi IBAN (SA...)", "الآيبان السعودي (SA...)")}
                    <input className="input" value={saudiIban} onChange={(event) => setSaudiIban(event.target.value)} required />
                  </label>
                </div>
              ) : null}

              {payoutMethod === "MPESA" ? (
                <div className="field-grid">
                  <label className="field">
                    {t("Full Name", "الاسم الكامل")}
                    <input className="input" value={mpesaFullName} onChange={(event) => setMpesaFullName(event.target.value)} required />
                  </label>
                  <label className="field">
                    {t("Kenya Number (+254...)", "رقم كينيا (+254...)")}
                    <input className="input" value={mpesaPhone} onChange={(event) => setMpesaPhone(event.target.value)} required />
                  </label>
                </div>
              ) : null}

              {payoutMethod === "USDT" ? (
                <div className="field-grid">
                  <label className="field">
                    {t("Network", "الشبكة")}
                    <select className="select" value={usdtNetwork} onChange={(event) => setUsdtNetwork(event.target.value as "TRC20" | "ERC20")}>
                      <option value="TRC20">TRC20</option>
                      <option value="ERC20">ERC20</option>
                    </select>
                  </label>
                  <label className="field">
                    {t("Wallet Address", "عنوان المحفظة")}
                    <input className="input" value={usdtWalletAddress} onChange={(event) => setUsdtWalletAddress(event.target.value)} required />
                  </label>
                </div>
              ) : null}

              <button className="btn btn-primary" type="submit" disabled={payoutSaving}>
                {payoutSaving ? t("Saving...", "جارٍ الحفظ...") : t("Save Payout Settings", "حفظ إعدادات السحب")}
              </button>
            </form>
            {payoutProfile ? (
              <p className="page-sub mini">
                {t("Last updated", "آخر تحديث")}: {new Date(payoutProfile.updated_at).toLocaleString()}
              </p>
            ) : null}
          </section>
        ) : null}

        {!loading && activeTab === "PAYOUT_HISTORY" ? (
          <section className="panel provider-section-card fade-up" style={{ animationDelay: "0.24s" }}>
            <h2 className="section-title">{t("Payout History", "سجل السحوبات")}</h2>
            <p className="page-sub mini">
              {t(
                "Anti-fraud policy: provider payouts are processed within 24-48 hours after admin approval.",
                "سياسة مكافحة الاحتيال: تتم معالجة سحوبات المزود خلال 24-48 ساعة بعد موافقة الإدارة."
              )}
            </p>
            {payoutHistory.length === 0 ? (
              <p className="page-sub">{t("No payout records yet.", "لا توجد سجلات سحب بعد.")}</p>
            ) : (
              <div className="cards-grid bookings-grid provider-bookings-grid">
                {payoutHistory.map((payout) => (
                  <article key={payout.id} className="panel compact-card">
                    <h3 className="section-title">{t("Booking", "الحجز")} #{payout.booking}</h3>
                    <p className="page-sub mini">{t("Reference", "المرجع")}: {payout.booking_reference}</p>
                    <div className="meta-row">
                      <span className={`status-pill status-${payout.status.toLowerCase()}`}>{pretty(payout.status)}</span>
                      <span className="status-pill">{payout.payout_method || t("Not set", "غير محدد")}</span>
                    </div>
                    <p className="page-sub mini">{t("Gross Service Amount", "إجمالي مبلغ الخدمة")}: ${payout.gross_amount} USD</p>
                    <p className="page-sub mini">{t("Platform Commission", "عمولة المنصة")}: -${payout.platform_fee} USD</p>
                    <p className="page-sub mini"><strong>{t("Net Earnings", "صافي الأرباح")}: ${payout.net_amount} USD</strong></p>
                    {payout.payout_window_start_at ? (
                      <p className="page-sub mini">
                        {t("Payout Window", "نافذة السحب")}:{" "}
                        {new Date(payout.payout_window_start_at).toLocaleString()} -{" "}
                        {payout.payout_window_end_at ? new Date(payout.payout_window_end_at).toLocaleString() : "-"}
                      </p>
                    ) : null}
                    {payout.status === "APPROVED" ? (
                      <p className="page-sub mini">
                        {payout.payout_window_state === "EARLY_HOLD"
                          ? t("Status: in anti-fraud hold (waiting for 24h).", "الحالة: تحت فترة حماية الاحتيال (انتظار 24 ساعة).")
                          : payout.payout_window_state === "IN_WINDOW"
                            ? t("Status: in 24-48h payout window.", "الحالة: ضمن نافذة السحب 24-48 ساعة.")
                            : payout.payout_window_state === "OVERDUE"
                              ? t("Status: payout is overdue beyond 48h window.", "الحالة: السحب متأخر بعد نافذة 48 ساعة.")
                              : ""}
                      </p>
                    ) : null}
                    {payout.payout_date ? <p className="page-sub mini">{t("Payout Date", "تاريخ السحب")}: {new Date(payout.payout_date).toLocaleString()}</p> : null}
                    {payout.admin_note ? <p className="page-sub mini">{t("Admin Note", "ملاحظة الإدارة")}: {payout.admin_note}</p> : null}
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
