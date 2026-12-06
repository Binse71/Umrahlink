"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, BadgeCheck, SlidersHorizontal, Star } from "lucide-react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import {
  CityScope,
  ProviderProfile,
  Service,
  ServiceType,
  listProviders,
  listServices,
} from "@/lib/api";
import { buildSignInUrl, getStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { INTERNATIONAL_LANGUAGES } from "@/lib/languages";
import { withReturnTo } from "@/lib/navigation";
import styles from "./marketplace.module.css";

type SortOption = "RECOMMENDED" | "PRICE_ASC" | "PRICE_DESC" | "RATING_DESC";

function serviceTypeLabel(type: ServiceType, t: (en: string, ar: string) => string) {
  if (type === "UMRAH_BADAL") return t("Umrah Badal", "عمرة بدل");
  if (type === "ZIYARAH_GUIDE") return t("Ziyarah Guide", "مرشد زيارة");
  return t("Umrah Assistant", "مساعد عمرة");
}

function serviceTypeImage(type: ServiceType) {
  if (type === "UMRAH_BADAL") return "/images/division-umrah.jpg";
  if (type === "ZIYARAH_GUIDE") return "/images/division-madinah.jpg";
  return "/images/service-assistant.jpg";
}

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function MarketplaceContent() {
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialType = (searchParams.get("service_type") || "") as ServiceType | "";
  const [serviceType, setServiceType] = useState<ServiceType | "">(initialType);
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");
  const [cityScope, setCityScope] = useState<CityScope | "">((searchParams.get("city_scope") || "") as CityScope | "");
  const [language, setLanguage] = useState(searchParams.get("language") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("max_price") || "");
  const [sortBy, setSortBy] = useState<SortOption>((searchParams.get("sort") as SortOption) || "RECOMMENDED");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const currentMarketplaceUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (serviceType) params.set("service_type", serviceType);
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (cityScope) params.set("city_scope", cityScope);
    if (language) params.set("language", language);
    if (maxPrice) params.set("max_price", maxPrice);
    if (sortBy !== "RECOMMENDED") params.set("sort", sortBy);
    const qs = params.toString();
    return `/marketplace${qs ? `?${qs}` : ""}`;
  }, [serviceType, searchQuery, cityScope, language, maxPrice, sortBy]);

  useEffect(() => {
    router.replace(currentMarketplaceUrl, { scroll: false });
  }, [currentMarketplaceUrl, router]);

  const [services, setServices] = useState<Service[]>([]);
  const [providersById, setProvidersById] = useState<Record<number, ProviderProfile>>({});
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState(false);

  const storedUser = getStoredUser();

  const loadMarketplace = useCallback(async () => {
    setLoading(true);
    setApiError(false);
    try {
      const parsedMaxPrice = maxPrice ? Number(maxPrice) : undefined;
      const [svcRes, provRes] = await Promise.all([
        listServices({
          service_type: serviceType || undefined,
          city_scope: cityScope || undefined,
          language: language || undefined,
          max_price: parsedMaxPrice && Number.isFinite(parsedMaxPrice) ? parsedMaxPrice : undefined,
        }),
        listProviders(),
      ]);
      setServices(svcRes.results || []);
      const map: Record<number, ProviderProfile> = {};
      for (const p of provRes.results || []) {
        map[p.id] = p;
      }
      setProvidersById(map);
    } catch {
      setApiError(true);
    } finally {
      setLoading(false);
    }
  }, [serviceType, cityScope, language, maxPrice]);

  useEffect(() => {
    loadMarketplace();
  }, [loadMarketplace]);

  const filteredAndSortedServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? services.filter(
          (svc) =>
            svc.title.toLowerCase().includes(q) ||
            svc.description.toLowerCase().includes(q) ||
            svc.provider_name.toLowerCase().includes(q)
        )
      : [...services];

    if (sortBy === "PRICE_ASC") {
      list.sort((a, b) => Number.parseFloat(a.price_amount) - Number.parseFloat(b.price_amount));
    } else if (sortBy === "PRICE_DESC") {
      list.sort((a, b) => Number.parseFloat(b.price_amount) - Number.parseFloat(a.price_amount));
    } else if (sortBy === "RATING_DESC") {
      list.sort((a, b) => {
        const ra = Number.parseFloat(providersById[a.provider]?.rating_average || "0");
        const rb = Number.parseFloat(providersById[b.provider]?.rating_average || "0");
        return rb - ra;
      });
    }
    return list;
  }, [services, searchQuery, sortBy, providersById]);

  const activeSecondaryFilterCount = [language, maxPrice, sortBy !== "RECOMMENDED" ? sortBy : ""].filter(Boolean).length;
  const hasAnyFilter = Boolean(serviceType || searchQuery || cityScope || language || maxPrice || sortBy !== "RECOMMENDED");

  function resetFilters() {
    setServiceType("");
    setSearchQuery("");
    setCityScope("");
    setLanguage("");
    setMaxPrice("");
    setSortBy("RECOMMENDED");
  }

  const editorialCategories: Array<{
    type: ServiceType;
    title: string;
    desc: string;
    image: string;
    alt: string;
  }> = [
    {
      type: "UMRAH_BADAL",
      title: t("Umrah Badal", "عمرة بدل"),
      desc: t("Pilgrimage performed on behalf of a loved one", "أداء العمرة نيابةً عن من تعذر عليه السفر"),
      image: "/images/division-umrah.jpg",
      alt: t("Masjid al-Haram in Makkah", "المسجد الحرام في مكة المكرمة"),
    },
    {
      type: "ZIYARAH_GUIDE",
      title: t("Ziyarah Guide", "مرشد زيارة"),
      desc: t("Guided visits to historical sites in Makkah and Madinah", "جولات إرشادية للمواقع التاريخية في مكة والمدينة"),
      image: "/images/division-madinah.jpg",
      alt: t("Masjid an-Nabawi in Madinah", "المسجد النبوي في المدينة المنورة"),
    },
    {
      type: "UMRAH_ASSISTANT",
      title: t("Umrah Assistant", "مساعد عمرة"),
      desc: t("Dedicated on-ground personal assistance", "مساعدة شخصية ميدانية مخصصة لاحتياجاتك"),
      image: "/images/service-assistant.jpg",
      alt: t("Umrah assistant guiding a pilgrim", "مساعد عمرة يرافق معتمراً"),
    },
  ];

  return (
    <div className={styles.page}>
      <AppTopNav />

      <main>
        {/* Section A: Introduction */}
        <section className={styles.introSection}>
          <div className="ul-container">
            <h1 className={styles.introTitle}>{t("Find the right support for your journey", "ابحث عن الدعم المناسب لرحلتك")}</h1>
            <p className={styles.introSub}>{t("Connect with trusted providers in Makkah and Madinah", "تواصل مع مزودين موثوقين في مكة المكرمة والمدينة المنورة")}</p>
          </div>
        </section>

        {/* Section B: Three Editorial Service Categories */}
        <section className={styles.categoriesSection} aria-label={t("Umrah service categories", "فئات خدمات العمرة")}>
          <div className="ul-container">
            <div className={styles.categoriesGrid}>
              {editorialCategories.map((cat) => {
                const isActive = serviceType === cat.type;
                return (
                  <button
                    key={cat.type}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setServiceType(isActive ? "" : cat.type)}
                    className={`${styles.categoryCard} ${isActive ? styles.categoryCardActive : ""}`}
                  >
                    <div className={styles.categoryMedia}>
                      <Image
                        src={cat.image}
                        alt={cat.alt}
                        width={960}
                        height={600}
                        className={styles.categoryImg}
                      />
                    </div>
                    <div className={styles.categoryBody}>
                      <div>
                        <h2 className={styles.categoryTitle}>{cat.title}</h2>
                        <p className={styles.categoryDesc}>{cat.desc}</p>
                      </div>
                      <ArrowRight size={17} className={`${styles.categoryArrow} icon-directional`} aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section C: Compact Airbnb-Inspired Search Bar & Popover */}
        <section className={styles.searchSection} aria-label={t("Marketplace search", "بحث السوق")}>
          <div className="ul-container">
            <div className={styles.searchBarWrap}>
              <div className={styles.searchBar}>
                <div className={styles.searchSegment}>
                  <label htmlFor="mp-search" className={styles.searchLabel}>
                    {t("Search", "ابحث")}
                  </label>
                  <input
                    id="mp-search"
                    type="search"
                    className={styles.searchInput}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("Services or providers", "الخدمات أو المزودون")}
                  />
                </div>

                <div className={styles.searchSegment}>
                  <label htmlFor="mp-city" className={styles.searchLabel}>
                    {t("Location", "الموقع")}
                  </label>
                  <select
                    id="mp-city"
                    className={styles.searchSelect}
                    value={cityScope}
                    onChange={(e) => setCityScope(e.target.value as CityScope | "")}
                  >
                    <option value="">{t("Makkah & Madinah", "مكة والمدينة")}</option>
                    <option value="MAKKAH">{t("Makkah", "مكة المكرمة")}</option>
                    <option value="MADINAH">{t("Madinah", "المدينة المنورة")}</option>
                  </select>
                </div>

                <div className={styles.searchSegment}>
                  <label htmlFor="mp-category" className={styles.searchLabel}>
                    {t("Category", "الفئة")}
                  </label>
                  <select
                    id="mp-category"
                    className={styles.searchSelect}
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value as ServiceType | "")}
                  >
                    <option value="">{t("All services", "جميع الخدمات")}</option>
                    <option value="UMRAH_BADAL">{t("Umrah Badal", "عمرة بدل")}</option>
                    <option value="ZIYARAH_GUIDE">{t("Ziyarah Guide", "مرشد زيارة")}</option>
                    <option value="UMRAH_ASSISTANT">{t("Umrah Assistant", "مساعد عمرة")}</option>
                  </select>
                </div>

                <div className={styles.searchActions}>
                  <button
                    type="button"
                    className={styles.filterToggleBtn}
                    aria-expanded={filtersOpen}
                    onClick={() => setFiltersOpen(!filtersOpen)}
                  >
                    <SlidersHorizontal size={15} aria-hidden="true" />
                    <span>{t("Filters", "فلاتر")}</span>
                    {activeSecondaryFilterCount > 0 && (
                      <span className={styles.filterCountDot}>{activeSecondaryFilterCount}</span>
                    )}
                  </button>
                  <button type="button" onClick={loadMarketplace} className="ul-btn ul-btn-primary ul-btn-sm" style={{ minHeight: "42px" }}>
                    {t("Search", "بحث")}
                  </button>
                </div>
              </div>

              {filtersOpen && (
                <div className={styles.filterPopover} role="region" aria-label={t("Additional filters", "فلاتر إضافية")}>
                  <div className={styles.filterPopoverGrid}>
                    <div className="field">
                      <label htmlFor="mp-lang" className={styles.searchLabel}>
                        {t("Language", "اللغة")}
                      </label>
                      <SelectDropdown
                        id="mp-lang"
                        value={language}
                        onChange={(val) => setLanguage(val)}
                        options={[
                          { value: "", label: t("Any language", "أي لغة") },
                          ...INTERNATIONAL_LANGUAGES.map((lang) => ({
                            value: lang.value,
                            label: locale === "ar" ? lang.ar : lang.en,
                          })),
                        ]}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="mp-budget" className={styles.searchLabel}>
                        {t("Max budget (USD)", "الحد الأقصى للميزانية (USD)")}
                      </label>
                      <input
                        id="mp-budget"
                        type="number"
                        min="1"
                        step="1"
                        className="input"
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value)}
                        placeholder={t("Any price", "أي سعر")}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="mp-sort" className={styles.searchLabel}>
                        {t("Sort by", "الترتيب حسب")}
                      </label>
                      <SelectDropdown
                        id="mp-sort"
                        value={sortBy}
                        onChange={(val) => setSortBy(val as SortOption)}
                        options={[
                          { value: "RECOMMENDED", label: t("Recommended", "الموصى به") },
                          { value: "PRICE_ASC", label: t("Price: Low to High", "السعر: من الأقل إلى الأعلى") },
                          { value: "PRICE_DESC", label: t("Price: High to Low", "السعر: من الأعلى إلى الأقل") },
                          { value: "RATING_DESC", label: t("Top Rated", "الأعلى تقييماً") },
                        ]}
                      />
                    </div>
                  </div>

                  <div className={styles.filterPopoverFooter}>
                    <button type="button" onClick={resetFilters} className={styles.clearInlineBtn}>
                      {t("Clear all filters", "مسح جميع الفلاتر")}
                    </button>
                    <button type="button" onClick={() => setFiltersOpen(false)} className="ul-btn ul-btn-primary ul-btn-sm">
                      {t("Done", "تم")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section D: Listings Grid */}
        <section className={styles.resultsSection}>
          <div className="ul-container">
            {loading ? (
              <div className={styles.stateCard}>
                <h2>{t("Loading available services", "جاري تحميل الخدمات المتاحة")}</h2>
                <p>{t("Fetching verified listings from the marketplace", "جاري جلب القوائم المعتمدة من السوق")}</p>
              </div>
            ) : apiError ? (
              <div className={styles.stateCard} role="alert">
                <h2>{t("Connection issue", "مشكلة في الاتصال")}</h2>
                <p>
                  {t(
                    "Unable to reach the service directory right now. Please try again",
                    "تعذر الوصول إلى دليل الخدمات في الوقت الحالي. يرجى المحاولة مرة أخرى"
                  )}
                </p>
                <div className={styles.stateAction}>
                  <button type="button" onClick={loadMarketplace} className="ul-btn ul-btn-primary ul-btn-sm">
                    {t("Retry", "إعادة المحاولة")}
                  </button>
                </div>
              </div>
            ) : filteredAndSortedServices.length === 0 ? (
              <div className={styles.stateCard}>
                <h2>
                  {hasAnyFilter
                    ? t("No matching results", "لا توجد نتائج مطابقة")
                    : t("No available services yet", "لا توجد خدمات متاحة حالياً")}
                </h2>
                <p>
                  {hasAnyFilter
                    ? t("Try adjusting your search, location, language, or budget filters", "جرّب تعديل البحث أو الموقع أو اللغة أو الميزانية")
                    : t("Verified providers will appear here once listings are published", "سيظهر المزودون المعتمدون هنا بمجرد نشر الخدمات")}
                </p>
                {hasAnyFilter && (
                  <div className={styles.stateAction}>
                    <button type="button" onClick={resetFilters} className="ul-btn ul-btn-outline ul-btn-sm">
                      {t("Reset Filters", "إعادة ضبط الفلاتر")}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className={styles.resultsHeader}>
                  <span className={styles.resultsCount}>
                    {filteredAndSortedServices.length} {t("services available", "خدمة متاحة")}
                  </span>
                  {hasAnyFilter && (
                    <button type="button" onClick={resetFilters} className={styles.clearInlineBtn}>
                      {t("Clear filters", "مسح الفلاتر")}
                    </button>
                  )}
                </div>

                <div className={styles.listingsGrid}>
                  {filteredAndSortedServices.map((service) => {
                    const provider = providersById[service.provider];
                    const photoUrl = provider?.profile_photo_url;
                    const rating = provider ? Number.parseFloat(provider.rating_average || "0") : 0;
                    const reviewsCount = provider?.total_reviews || 0;

                    return (
                      <article key={service.id} className={styles.listingCard}>
                        <Link href={withReturnTo(`/services/${service.id}`, currentMarketplaceUrl)} className={styles.listingMedia}>
                          <Image
                            src={serviceTypeImage(service.service_type)}
                            alt={service.title}
                            width={800}
                            height={500}
                            className={styles.listingImg}
                          />
                        </Link>

                        <div className={styles.listingTopRow}>
                          <span className={styles.listingCategory}>{serviceTypeLabel(service.service_type, t)}</span>
                          {reviewsCount > 0 && (
                            <span className={styles.listingRating}>
                              <Star size={13} fill="currentColor" style={{ color: "var(--ul-gold)" }} aria-hidden="true" />
                              {rating.toFixed(1)} ({reviewsCount})
                            </span>
                          )}
                        </div>

                        <h2 className={styles.listingTitle}>
                          <Link href={withReturnTo(`/services/${service.id}`, currentMarketplaceUrl)}>{service.title}</Link>
                        </h2>

                        <div className={styles.listingProviderRow}>
                          <div className={styles.providerAvatar}>
                            {photoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={photoUrl} alt={service.provider_name} className={styles.providerAvatarImg} />
                            ) : (
                              <span>{getInitials(service.provider_name)}</span>
                            )}
                          </div>
                          <Link href={withReturnTo(`/providers/${service.provider}`, currentMarketplaceUrl)} className={styles.providerName}>
                            {service.provider_name}
                          </Link>
                          <BadgeCheck size={15} className={styles.verifiedIcon} aria-label={t("Verified provider", "مزود معتمد")} />
                        </div>

                        <p className={styles.listingMeta}>
                          {service.city_scope === "MAKKAH" ? t("Makkah", "مكة") : t("Madinah", "المدينة")} • {service.duration_hours}h
                          {service.languages.length > 0 ? ` • ${service.languages.slice(0, 3).join(", ")}` : ""}
                        </p>

                        <div className={styles.listingBottom}>
                          <div>
                            <span className={styles.listingPrice}>${service.price_amount}</span>
                            <span className={styles.listingPriceUnit}>{service.currency}</span>
                          </div>
                          <div className={styles.listingLinks}>
                            <Link href={withReturnTo(`/services/${service.id}`, currentMarketplaceUrl)} className={styles.detailLink}>
                              {t("Details", "التفاصيل")}
                            </Link>
                            <Link
                              href={
                                storedUser
                                  ? withReturnTo(`/bookings/new?service=${service.id}`, currentMarketplaceUrl)
                                  : buildSignInUrl(`/bookings/new?service=${service.id}`)
                              }
                              className="ul-btn ul-btn-primary ul-btn-sm"
                            >
                              {t("Book", "احجز")}
                            </Link>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

export default function MarketplacePage() {
  return (
    <Suspense fallback={<div className="ul-container" style={{ paddingBlock: "4rem" }}>Loading</div>}>
      <MarketplaceContent />
    </Suspense>
  );
}
