"use client";

import {
  Briefcase,
  Globe,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sliders,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken, getStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { withReturnTo } from "@/lib/navigation";
import {
  acceptQuotationOffer,
  createDirectRequestOrder,
  fetchCustomerQuotations,
  fetchCustomerRequestOrders,
  fetchProviderRequestsProfile,
  fetchRequestCategories,
  fetchRequestServices,
  submitQuotationRequest,
} from "@/lib/requests-api";
import FilterDropdown from "./FilterDropdown";
import styles from "./requests.module.css";

const FALLBACK_CATEGORIES = [
  { slug: "technology-development", name_en: "Technology & Development", name_ar: "التقنية والتطوير" },
  { slug: "graphics-design", name_en: "Graphics & Design", name_ar: "التصميم والجرافيك" },
  { slug: "writing-translation", name_en: "Writing & Translation", name_ar: "الكتابة والترجمة" },
  { slug: "digital-marketing", name_en: "Digital Marketing", name_ar: "التسويق الرقمي" },
];

function LinkRequestsMarketplaceInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);
  const isArabic = locale === "ar";

  const [authRole, setAuthRole] = useState<"GUEST" | "CUSTOMER" | "PROVIDER">("GUEST");
  const [providerApproved, setProviderApproved] = useState<boolean | null>(null);

  const [categories, setCategories] = useState<any[]>(FALLBACK_CATEGORIES);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Search & filters
  const [selectedCat, setSelectedCat] = useState(searchParams?.get("category") || "");
  const [query, setQuery] = useState(searchParams?.get("q") || "");

  const currentRequestsUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedCat) params.set("category", selectedCat);
    if (query.trim()) params.set("q", query.trim());
    const qs = params.toString();
    return `/requests${qs ? `?${qs}` : ""}`;
  }, [selectedCat, query]);

  useEffect(() => {
    router.replace(currentRequestsUrl, { scroll: false });
  }, [currentRequestsUrl, router]);
  const [pricePreset, setPricePreset] = useState("");
  const [maxDays, setMaxDays] = useState("");
  const [serviceMode, setServiceMode] = useState("");
  const [providerType, setProviderType] = useState("");
  const [minRating, setMinRating] = useState("");
  const [languageFilter, setLanguageFilter] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  // Customer custom quotations & recent orders
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [quoteServiceId, setQuoteServiceId] = useState<string>("");
  const [quoteTitle, setQuoteTitle] = useState("");
  const [quoteDesc, setQuoteDesc] = useState("");
  const [quoteBudget, setQuoteBudget] = useState("150");
  const [myQuotes, setMyQuotes] = useState<any[]>([]);
  const [myOrders, setMyOrders] = useState<any[]>([]);

  useEffect(() => {
    fetchRequestCategories()
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) setCategories(rows);
      })
      .catch(() => {});

    const tk = getAuthToken();
    const user = getStoredUser();
    if (!tk || !user) {
      setAuthRole("GUEST");
      return;
    }

    if (user.is_staff || user.role === "ADMIN") {
      setAuthRole("GUEST");
      return;
    }

    const isProviderMode = user.active_workspace_mode === "PROVIDER";
    const hasReqProvider = Boolean(
      isProviderMode &&
        user.capabilities?.memberships?.some((m) => m.division === "REQUESTS")
    );
    if (hasReqProvider) {
      setAuthRole("PROVIDER");
      fetchProviderRequestsProfile(tk)
        .then((prof) => setProviderApproved(Boolean(prof?.exists && prof?.application_status === "APPROVED")))
        .catch(() => setProviderApproved(false));
    } else {
      setAuthRole("CUSTOMER");
      fetchCustomerQuotations(tk)
        .then((rows) => setMyQuotes(Array.isArray(rows) ? rows : []))
        .catch(() => setMyQuotes([]));
      fetchCustomerRequestOrders(tk)
        .then((rows) => setMyOrders(Array.isArray(rows) ? rows : []))
        .catch(() => setMyOrders([]));
    }
  }, []);

  const priceRange = useMemo(() => {
    if (pricePreset === "under-100") return { min_price: "", max_price: "100" };
    if (pricePreset === "100-500") return { min_price: "100", max_price: "500" };
    if (pricePreset === "500-plus") return { min_price: "500", max_price: "" };
    return { min_price: "", max_price: "" };
  }, [pricePreset]);

  const loadServices = useCallback(() => {
    setLoading(true);
    setLoadError("");
    fetchRequestServices({
      category: selectedCat,
      q: query.trim(),
      min_price: priceRange.min_price,
      max_price: priceRange.max_price,
      max_days: maxDays,
      service_mode: serviceMode,
      provider_type: providerType,
      min_rating: minRating,
      language: languageFilter.trim(),
      country: countryFilter.trim(),
    })
      .then((rows) => setServices(Array.isArray(rows) ? rows : []))
      .catch((err) => {
        setServices([]);
        setLoadError(err instanceof Error ? err.message : t("Unable to load services", "تعذر تحميل الخدمات"));
      })
      .finally(() => setLoading(false));
  }, [selectedCat, query, priceRange, maxDays, serviceMode, providerType, minRating, languageFilter, countryFilter, t]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const hasActiveFilters = Boolean(
    selectedCat ||
      query.trim() ||
      pricePreset ||
      maxDays ||
      serviceMode ||
      providerType ||
      minRating ||
      languageFilter.trim() ||
      countryFilter.trim()
  );

  function resetAllFilters() {
    setSelectedCat("");
    setQuery("");
    setPricePreset("");
    setMaxDays("");
    setServiceMode("");
    setProviderType("");
    setMinRating("");
    setLanguageFilter("");
    setCountryFilter("");
  }

  async function handleQuickOrder(svc: any) {
    const token = getAuthToken();
    if (!token) {
      router.push(`/signin?next=/requests/services/${svc.id}`);
      return;
    }
    setFeedback("");
    try {
      const order = await createDirectRequestOrder(token, {
        service_id: svc.id,
        requirements: `Standard fixed-price order for ${svc.title}`,
      });
      router.push(`/requests/orders/${order.id}`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t("Unable to create order", "تعذر إنشاء الطلب"));
    }
  }

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) {
      router.push("/signin?next=/requests");
      return;
    }
    setFeedback("");
    try {
      const created = await submitQuotationRequest(token, {
        service_id: Number(quoteServiceId || services[0]?.id),
        title: quoteTitle.trim(),
        description: quoteDesc.trim(),
        budget_usd: quoteBudget,
      });
      setMyQuotes((prev) => [created, ...prev]);
      setShowQuoteForm(false);
      setQuoteTitle("");
      setQuoteDesc("");
      setFeedback(t("Custom quotation request sent to provider", "تم إرسال طلب عرض السعر المخصص"));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t("Unable to submit quotation request", "تعذر إرسال طلب عرض السعر"));
    }
  }

  async function handleAcceptOffer(offerId: number) {
    const token = getAuthToken();
    if (!token) {
      router.push("/signin?next=/requests");
      return;
    }
    setFeedback("");
    try {
      const order = await acceptQuotationOffer(token, offerId);
      router.push(`/requests/orders/${order.id}`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t("Unable to accept quotation offer", "تعذر قبول عرض السعر"));
    }
  }

  return (
    <div className={styles.page} dir={isArabic ? "rtl" : "ltr"}>
      <AppTopNav />

      {/* Editorial Hero */}
      <section className={styles.heroSection}>
        <div className={styles.container}>
          <div className={styles.heroGrid}>
            <div>
              <span className={styles.eyebrow}>
                <span className={styles.goldDot} aria-hidden="true" />
                {t("Link Requests, by Umrah Link", "لينك ريكويستس، من عمرة لينك")}
              </span>
              <h1 className={styles.heroTitle}>
                {t("One request.", "طلب واحد.")}{" "}
                <br className={styles.heroBreak} />
                {t("Endless possibilities", "إمكانات لا محدودة")}
              </h1>
              <p className={styles.heroDesc}>
                {t(
                  "Find verified professionals worldwide in technology, design, writing and digital marketing",
                  "تواصل مع محترفين معتمدين حول العالم في التقنية والتصميم والكتابة والتسويق الرقمي"
                )}
              </p>

              <form
                className={styles.searchShell}
                onSubmit={(e) => {
                  e.preventDefault();
                  loadServices();
                }}
              >
                <Search size={18} aria-hidden="true" className={styles.searchIcon} />
                <input
                  type="search"
                  className={styles.searchInput}
                  aria-label={t("What service are you looking for?", "ما الخدمة التي تبحث عنها؟")}
                  placeholder={t("What service are you looking for?", "ما الخدمة التي تبحث عنها؟")}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button type="submit" className={styles.searchSubmitBtn}>
                  {t("Search services", "ابحث عن خدمة")}
                </button>
              </form>

              <div className={styles.heroTrustRow}>
                <span className={styles.heroTrustItem}>
                  <ShieldCheck size={15} aria-hidden="true" className={styles.heroTrustIcon} />
                  {t("Verified professionals", "محترفون معتمدون")}
                </span>
                <span className={styles.heroTrustItem}>
                  <Globe size={15} aria-hidden="true" className={styles.heroTrustIcon} />
                  {t("Worldwide remote services", "خدمات عن بُعد عالمياً")}
                </span>
                <span className={styles.heroTrustItem}>
                  <MapPin size={15} aria-hidden="true" className={styles.heroTrustIcon} />
                  {t("Saudi on-site services", "خدمات حضورية بالسعودية")}
                </span>
                <span className={styles.heroTrustItem}>
                  <Lock size={15} aria-hidden="true" className={styles.heroTrustIcon} />
                  {t("Protected deliverables", "تسليمات محمية")}
                </span>
              </div>

              <div style={{ marginTop: 18, display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
                <Link
                  href={providerApproved ? "/dashboard/requests/provider" : "/requests/apply?returnTo=/requests"}
                  className={styles.btnSecondary}
                >
                  {providerApproved
                    ? t("Manage services", "إدارة خدماتي")
                    : t("Start selling", "ابدأ البيع")}
                </Link>
              </div>

              {/* Authenticated Role-Aware Actions Only */}
              {authRole !== "GUEST" && (
                <div className={styles.actionStrip}>
                  {services.length > 0 && (
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={() => {
                        if (!quoteServiceId && services[0]?.id) setQuoteServiceId(String(services[0].id));
                        setShowQuoteForm((v) => !v);
                      }}
                    >
                      {t("Request Custom Quote", "طلب عرض سعر مخصص")}
                    </button>
                  )}
                  {myOrders.length > 0 && (
                    <Link href={`/requests/orders/${myOrders[0].id}`} className={styles.btnGhost}>
                      {t("View Latest Order", "عرض أحدث طلب")}
                    </Link>
                  )}
                  {providerApproved && (
                    <Link href="/dashboard/requests/provider" className={styles.btnSecondary}>
                      {t("Provider Workspace", "مساحة مقدم الخدمة")}
                    </Link>
                  )}
                </div>
              )}
            </div>

            <div className={styles.heroMediaWrap}>
              <Image
                src="/images/requests-collab.jpg"
                alt={t("Verified professionals collaborating remotely", "محترفون معتمدون يتعاونون على المشاريع الرقمية")}
                width={960}
                height={720}
                priority
                className={styles.heroMediaImg}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Horizontal Category Navigation */}
      <nav className={styles.categoryNavWrap} aria-label={t("Service categories", "تصنيفات الخدمات")}>
        <div className={styles.container}>
          <div className={styles.categoryNav} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCat === ""}
              onClick={() => setSelectedCat("")}
              className={`${styles.categoryTab} ${selectedCat === "" ? styles.categoryTabActive : ""}`}
            >
              {t("All Categories", "جميع التصنيفات")}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                role="tab"
                aria-selected={selectedCat === cat.slug}
                onClick={() => setSelectedCat(cat.slug)}
                className={`${styles.categoryTab} ${selectedCat === cat.slug ? styles.categoryTabActive : ""}`}
              >
                {isArabic ? cat.name_ar : cat.name_en}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Marketplace Section */}
      <main className={styles.mainSection}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>
                {selectedCat
                  ? categories.find((c) => c.slug === selectedCat)?.[isArabic ? "name_ar" : "name_en"] ||
                    t("Explore verified services", "استكشف الخدمات المعتمدة")
                  : t("Explore verified services", "استكشف الخدمات المعتمدة")}
              </h2>
              <p className={styles.supportingText}>
                {loading
                  ? t("Updating results", "جارٍ تحديث النتائج")
                  : t(`${services.length} service${services.length === 1 ? "" : "s"} available`, `${services.length} خدمة متاحة`)}
              </p>
            </div>
          </div>

          {/* Custom Accessible Filter Toolbar */}
          <div className={styles.filterToolbar}>
            <div className={styles.filterPrimaryRow}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="lr-budget-filter">
                  {t("Budget", "الميزانية")}
                </label>
                <FilterDropdown
                  id="lr-budget-filter"
                  label={t("Budget", "الميزانية")}
                  value={pricePreset}
                  onChange={setPricePreset}
                  options={[
                    { value: "", label: t("Any budget", "أي ميزانية") },
                    { value: "under-100", label: t("Under $100", "أقل من 100$") },
                    { value: "100-500", label: t("$100 – $500", "100$ – 500$") },
                    { value: "500-plus", label: t("$500+", "500$ فأكثر") },
                  ]}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="lr-days-filter">
                  {t("Delivery time", "مدة التسليم")}
                </label>
                <FilterDropdown
                  id="lr-days-filter"
                  label={t("Delivery time", "مدة التسليم")}
                  value={maxDays}
                  onChange={setMaxDays}
                  options={[
                    { value: "", label: t("Any timeline", "أي مدة") },
                    { value: "3", label: t("Up to 3 days", "حتى 3 أيام") },
                    { value: "7", label: t("Up to 7 days", "حتى 7 أيام") },
                    { value: "14", label: t("Up to 14 days", "حتى 14 يوماً") },
                  ]}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="lr-mode-filter">
                  {t("Delivery mode", "طريقة التنفيذ")}
                </label>
                <FilterDropdown
                  id="lr-mode-filter"
                  label={t("Delivery mode", "طريقة التنفيذ")}
                  value={serviceMode}
                  onChange={setServiceMode}
                  options={[
                    { value: "", label: t("All locations", "جميع المواقع") },
                    { value: "remote", label: t("Worldwide remote", "عن بُعد عالمياً") },
                    { value: "onsite_saudi", label: t("Saudi on-site", "حضوري بالسعودية") },
                  ]}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="lr-type-filter">
                  {t("Provider type", "نوع مقدم الخدمة")}
                </label>
                <FilterDropdown
                  id="lr-type-filter"
                  label={t("Provider type", "نوع مقدم الخدمة")}
                  value={providerType}
                  onChange={setProviderType}
                  options={[
                    { value: "", label: t("All providers", "جميع المقدمين") },
                    { value: "INDIVIDUAL", label: t("Individual specialist", "مستقل") },
                    { value: "BUSINESS", label: t("Registered business", "شركة") },
                  ]}
                />
              </div>

              <div className={styles.fieldGroup}>
                <button
                  type="button"
                  className={styles.moreFiltersBtn}
                  aria-expanded={showMoreFilters}
                  onClick={() => setShowMoreFilters((v) => !v)}
                >
                  <SlidersHorizontal size={15} aria-hidden="true" />
                  {t("More filters", "المزيد من الفلاتر")}
                </button>
              </div>
            </div>

            {showMoreFilters && (
              <div className={styles.filterSecondaryPanel}>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="lr-rating-filter">
                    {t("Rating", "التقييم")}
                  </label>
                  <FilterDropdown
                    id="lr-rating-filter"
                    label={t("Rating", "التقييم")}
                    value={minRating}
                    onChange={setMinRating}
                    options={[
                      { value: "", label: t("Any rating", "أي تقييم") },
                      { value: "4.5", label: t("4.5★ & up", "4.5★ فأعلى") },
                      { value: "4.0", label: t("4.0★ & up", "4.0★ فأعلى") },
                    ]}
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="lr-lang-filter">
                    {t("Language", "اللغة")}
                  </label>
                  <input
                    id="lr-lang-filter"
                    type="text"
                    className={styles.input}
                    placeholder={t("e.g. English, Arabic", "مثال: العربية، الإنجليزية")}
                    value={languageFilter}
                    onChange={(e) => setLanguageFilter(e.target.value)}
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel} htmlFor="lr-country-filter">
                    {t("Country", "الدولة")}
                  </label>
                  <input
                    id="lr-country-filter"
                    type="text"
                    className={styles.input}
                    placeholder={t("e.g. Saudi Arabia", "مثال: السعودية")}
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value)}
                  />
                </div>

                <div className={styles.fieldGroup} style={{ alignSelf: "end" }}>
                  <button type="button" className={styles.btnGhost} onClick={resetAllFilters}>
                    {t("Reset filters", "إعادة ضبط الفلاتر")}
                  </button>
                </div>
              </div>
            )}

            {hasActiveFilters && (
              <div className={styles.activeFiltersRow}>
                <span className={styles.supportingText}>{t("Active:", "النشط:")}</span>
                {selectedCat && <span className={styles.filterPill}>{selectedCat}</span>}
                {query.trim() && <span className={styles.filterPill}>&ldquo;{query.trim()}&rdquo;</span>}
                {pricePreset && <span className={styles.filterPill}>{pricePreset}</span>}
                {maxDays && <span className={styles.filterPill}>{t(`≤ ${maxDays} days`, `≤ ${maxDays} أيام`)}</span>}
                {serviceMode && <span className={styles.filterPill}>{serviceMode}</span>}
                {providerType && <span className={styles.filterPill}>{providerType}</span>}
                {minRating && <span className={styles.filterPill}>{minRating}★+</span>}
                {languageFilter.trim() && <span className={styles.filterPill}>{languageFilter.trim()}</span>}
                {countryFilter.trim() && <span className={styles.filterPill}>{countryFilter.trim()}</span>}
                <button type="button" className={styles.btnGhost} onClick={resetAllFilters}>
                  {t("Reset filters", "إعادة ضبط الفلاتر")}
                </button>
              </div>
            )}
          </div>

          {feedback && <div className={styles.noticeBanner}>{feedback}</div>}

          {showQuoteForm && services.length > 0 && (
            <form onSubmit={handleSubmitQuote} className={`${styles.surfaceCard} ${styles.stackSm}`} style={{ marginBottom: 24 }}>
              <h3 className={styles.cardTitle}>{t("Request a custom quotation", "طلب عرض سعر مخصص")}</h3>
              <select
                className={styles.select}
                value={quoteServiceId || String(services[0]?.id || "")}
                onChange={(e) => setQuoteServiceId(e.target.value)}
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} — {s.provider_name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                className={styles.input}
                placeholder={t("Project title", "عنوان المشروع")}
                value={quoteTitle}
                onChange={(e) => setQuoteTitle(e.target.value)}
              />
              <textarea
                required
                rows={3}
                className={styles.textarea}
                placeholder={t("Describe scope, deliverables and timeline", "اشرح نطاق العمل والمخرجات والجدول الزمني")}
                value={quoteDesc}
                onChange={(e) => setQuoteDesc(e.target.value)}
              />
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <input
                  type="number"
                  min="1"
                  required
                  className={styles.input}
                  style={{ maxWidth: 180 }}
                  placeholder={t("Budget (USD)", "الميزانية (دولار)")}
                  value={quoteBudget}
                  onChange={(e) => setQuoteBudget(e.target.value)}
                />
                <button type="submit" className={styles.btnPrimary}>
                  {t("Submit quote request", "إرسال طلب التسعير")}
                </button>
                <button type="button" className={styles.btnSecondary} onClick={() => setShowQuoteForm(false)}>
                  {t("Cancel", "إلغاء")}
                </button>
              </div>
            </form>
          )}

          {myQuotes.length > 0 && (
            <div className={styles.surfaceCard} style={{ marginBottom: 24 }}>
              <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
                {t("Your custom quotation requests", "طلبات التسعير المخصصة الخاصة بك")}
              </h3>
              <div className={styles.stackSm}>
                {myQuotes.map((q) => (
                  <div key={q.id} style={{ borderTop: "1px solid #E4E4E7", paddingTop: 12 }}>
                    <strong>{q.title}</strong> · ${q.budget_usd} ·{" "}
                    <span className={styles.statusBadge}>{q.status}</span>
                    {Array.isArray(q.offers) &&
                      q.offers.map((off: any) => (
                        <div
                          key={off.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginTop: 8,
                            gap: 12,
                            flexWrap: "wrap",
                          }}
                        >
                          <span className={styles.supportingText}>
                            {t("Offer", "عرض")}: ${off.amount_usd} · {off.delivery_days}d · {off.scope_summary} ({off.status})
                          </span>
                          {off.status === "SENT" && (
                            <button type="button" className={styles.btnPrimary} onClick={() => handleAcceptOffer(off.id)}>
                              {t("Accept & create order", "قبول وإنشاء طلب")}
                            </button>
                          )}
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* States: Network Error / Loading / Empty / Populated Grid */}
          {loadError ? (
            <div className={styles.errorBanner} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span>{loadError}</span>
              <button type="button" className={styles.btnSecondary} onClick={loadServices}>
                {t("Retry", "إعادة المحاولة")}
              </button>
            </div>
          ) : loading ? (
            <div className={styles.emptyState}>
              <h3 className={styles.cardTitle}>{t("Loading services", "جارٍ تحميل الخدمات")}</h3>
              <p className={styles.supportingText} style={{ marginTop: 6 }}>
                {t("Fetching verified professionals", "نستعرض المحترفين المعتمدين")}
              </p>
            </div>
          ) : services.length === 0 ? (
            <div className={styles.emptyState}>
              <h3 className={styles.cardTitle}>
                {hasActiveFilters
                  ? t("No matching services found", "لا توجد خدمات مطابقة")
                  : t("No services available yet", "لا توجد خدمات متاحة حالياً")}
              </h3>
              <p className={styles.supportingText} style={{ marginTop: 8, maxWidth: "48ch", marginInline: "auto" }}>
                {hasActiveFilters
                  ? t("Try adjusting your search or filters to see more professionals", "جرّب تعديل البحث أو الفلاتر لعرض مزيد من النتائج")
                  : t("Verified professionals will appear here as their services are approved and published", "سيظهر المحترفون المعتمدون هنا فور اعتماد خدماتهم ونشرها")}
              </p>
              {hasActiveFilters && (
                <div style={{ marginTop: 16 }}>
                  <button type="button" className={styles.btnPrimary} onClick={resetAllFilters}>
                    {t("Reset filters", "إعادة ضبط الفلاتر")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className={styles.servicesGrid}>
              {services.map((svc) => (
                <article key={svc.id} className={styles.serviceCard}>
                  <Link href={withReturnTo(`/requests/services/${svc.id}`, currentRequestsUrl)} className={styles.serviceCardThumb}>
                    <Image
                      src="/images/division-requests.jpg"
                      alt={svc.title}
                      width={640}
                      height={400}
                      className={styles.serviceCardImg}
                    />
                  </Link>
                  <div className={styles.serviceCardBody}>
                    <div className={styles.serviceCardMeta}>
                      <span>{isArabic ? svc.category_name_ar : svc.category_name_en}</span>
                      <span className={styles.verifiedTag}>
                        <ShieldCheck size={14} aria-hidden="true" />
                        {t("Verified", "معتمد")}
                      </span>
                    </div>

                    <h3 className={styles.cardTitle}>
                      <Link href={withReturnTo(`/requests/services/${svc.id}`, currentRequestsUrl)} className={styles.cardLink}>
                        {svc.title}
                      </Link>
                    </h3>

                    <div className={styles.providerRow}>
                      <div className={styles.providerAvatar} aria-hidden="true">
                        {String(svc.provider_name || "P").slice(0, 1).toUpperCase()}
                      </div>
                      <div className={styles.providerMeta}>
                        <Link href={withReturnTo(`/requests/providers/${svc.provider_id}`, currentRequestsUrl)} className={styles.providerNameLink}>
                          {svc.provider_name}
                        </Link>
                        <div className={styles.providerSub}>
                          {Number(svc.provider_total_reviews || 0) > 0
                            ? `${svc.provider_rating}★ (${svc.provider_total_reviews})`
                            : svc.provider_type === "BUSINESS"
                              ? t("Registered business", "شركة معتمدة")
                              : t("Individual specialist", "مستقل")}{" "}
                          · {svc.supports_onsite_saudi ? t("Saudi on-site", "حضوري بالسعودية") : t("Remote", "عن بُعد")}
                        </div>
                      </div>
                    </div>

                    <div className={styles.cardFooter}>
                      <div>
                        <div className={styles.priceValue}>${svc.base_price_usd}</div>
                        <div className={styles.priceSub}>
                          {svc.delivery_days}d · {svc.included_revisions} {t("revisions", "تعديلات")}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <Link href={withReturnTo(`/requests/services/${svc.id}`, currentRequestsUrl)} className={styles.btnSecondary}>
                          {t("View", "التفاصيل")}
                        </Link>
                        <button type="button" className={styles.btnPrimary} onClick={() => handleQuickOrder(svc)}>
                          {t("Order", "اطلب")}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Customer-Facing Trust Feature Section + Clean Footer Transition */}
      <section className={styles.trustSection} aria-label={t("Why choose Link Requests", "لماذا لينك ريكويستس")}>
        <div className={styles.container}>
          <div className={styles.trustFeatureGrid}>
            <div className={styles.trustFeatureItem}>
              <div className={styles.trustFeatureIcon}>
                <ShieldCheck size={20} aria-hidden="true" />
              </div>
              <h3 className={styles.cardTitle}>{t("Verified professionals", "محترفون معتمدون")}</h3>
              <p className={styles.supportingText}>
                {t(
                  "Work with specialists and businesses whose identities and qualifications have been reviewed",
                  "تعاون مع مختصين وشركات تمت مراجعة هوياتهم ومؤهلاتهم"
                )}
              </p>
            </div>

            <div className={styles.trustFeatureItem}>
              <div className={styles.trustFeatureIcon}>
                <Briefcase size={20} aria-hidden="true" />
              </div>
              <h3 className={styles.cardTitle}>{t("Flexible service packages", "باقات خدمات مرنة")}</h3>
              <p className={styles.supportingText}>
                {t(
                  "Choose a ready-made service or request a quotation tailored to your project",
                  "اختر خدمة جاهزة أو اطلب عرض سعر مخصصاً لمشروعك"
                )}
              </p>
            </div>

            <div className={styles.trustFeatureItem}>
              <div className={styles.trustFeatureIcon}>
                <Sliders size={20} aria-hidden="true" />
              </div>
              <h3 className={styles.cardTitle}>{t("You're in control", "تحكم كامل بمشروعك")}</h3>
              <p className={styles.supportingText}>
                {t(
                  "Track progress, review deliverables and request included revisions before approving completion",
                  "تابع التقدم وراجع التسليمات واطلب التعديلات المشمولة قبل اعتماد الاكتمال"
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

export default function LinkRequestsMarketplacePage() {
  return (
    <Suspense fallback={<div className={styles.page} />}>
      <LinkRequestsMarketplaceInner />
    </Suspense>
  );
}
