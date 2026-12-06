"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { ENABLE_LINK_LEARN } from "@/lib/feature-flags";
import { withLocale } from "@/lib/i18n";
import { buildCurrentPath, withReturnTo } from "@/lib/navigation";
import { findCountryByValue, getAllCountries } from "@/lib/intl-data";
import { INTERNATIONAL_LANGUAGES } from "@/lib/languages";
import {
  LearnCategory,
  LearnTeacherSummary,
  fetchLearnCategories,
  fetchLearnTeachers,
} from "@/lib/learn-api";
import styles from "../learn.module.css";

const FALLBACK_SUBJECTS: LearnCategory[] = [
  { id: 1, slug: "quran", name_en: "Qur'an", name_ar: "القرآن الكريم", description_en: "", description_ar: "", image_path: "", sort_order: 1 },
  { id: 2, slug: "arabic", name_en: "Arabic", name_ar: "اللغة العربية", description_en: "", description_ar: "", image_path: "", sort_order: 2 },
  { id: 3, slug: "english", name_en: "English", name_ar: "اللغة الإنجليزية", description_en: "", description_ar: "", image_path: "", sort_order: 3 },
  { id: 4, slug: "islamic-studies", name_en: "Islamic Studies", name_ar: "الدراسات الإسلامية", description_en: "", description_ar: "", image_path: "", sort_order: 4 },
  { id: 5, slug: "kids-learning", name_en: "Kids Learning", name_ar: "تعلّم الأطفال", description_en: "", description_ar: "", image_path: "", sort_order: 5 },
  { id: 6, slug: "other-languages", name_en: "Other Languages", name_ar: "لغات أخرى", description_en: "", description_ar: "", image_path: "", sort_order: 6 },
];

const ALL_COUNTRIES = getAllCountries();

function TeacherMarketplaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);
  const isArabic = locale === "ar";

  const [categories, setCategories] = useState<LearnCategory[]>(FALLBACK_SUBJECTS);
  const [teachers, setTeachers] = useState<LearnTeacherSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);

  const q = searchParams.get("q") || "";
  const category = searchParams.get("category") || "";
  const minPrice = searchParams.get("min_price") || "";
  const maxPrice = searchParams.get("max_price") || "";
  const gender = searchParams.get("gender") || "";
  const language = searchParams.get("language") || "";
  const country = searchParams.get("country") || "";
  const minRating = searchParams.get("min_rating") || "";
  const ordering = searchParams.get("ordering") || "";
  const page = Number(searchParams.get("page") || "1") || 1;

  const [searchInput, setSearchInput] = useState(q);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const filterBarRef = useRef<HTMLDivElement>(null);
  const sortBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      const target = event.target as Node;
      const inFilters = filterBarRef.current?.contains(target);
      const inSort = sortBarRef.current?.contains(target);
      if (!inFilters && !inSort) {
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hasActiveFilters = Boolean(
    q || category || minPrice || maxPrice || gender || language || country || minRating
  );

  const updateFilter = useCallback(
    (updates: Record<string, string>) => {
      const next = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([k, v]) => {
        if (v.trim()) {
          next.set(k, v.trim());
        } else {
          next.delete(k);
        }
      });
      if (!("page" in updates)) {
        next.delete("page");
      }
      const qs = next.toString();
      router.replace(`/learn/teachers${qs ? `?${qs}` : ""}`);
    },
    [router, searchParams]
  );

  const clearFilters = useCallback(() => {
    setSearchInput("");
    setOpenMenu(null);
    router.replace("/learn/teachers");
  }, [router]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateFilter({ q: searchInput });
  };

  useEffect(() => {
    fetchLearnCategories()
      .then((cats) => {
        if (Array.isArray(cats) && cats.length > 0) setCategories(cats);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!ENABLE_LINK_LEARN) return;
    let active = true;
    setLoading(true);
    setErrorMsg("");

    fetchLearnTeachers({
      q,
      category,
      min_price: minPrice,
      max_price: maxPrice,
      gender,
      language,
      country,
      min_rating: minRating,
      ordering,
      page,
    })
      .then((data) => {
        if (!active) return;
        setTeachers(data.results);
        setTotalCount(data.count);
        setHasNext(Boolean(data.next));
        setHasPrev(Boolean(data.previous));
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : "Failed to load teachers");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, category, minPrice, maxPrice, gender, language, country, minRating, ordering, page, reloadNonce]);

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; clear: () => void }[] = [];
    if (q) chips.push({ key: "q", label: `"${q}"`, clear: () => updateFilter({ q: "" }) });
    if (category) {
      const match = categories.find((c) => c.slug === category);
      chips.push({
        key: "category",
        label: match ? (isArabic ? match.name_ar : match.name_en) : category,
        clear: () => updateFilter({ category: "" }),
      });
    }
    if (minPrice || maxPrice) {
      chips.push({
        key: "price",
        label: `$${minPrice || "0"} – ${maxPrice ? `$${maxPrice}` : "∞"}`,
        clear: () => updateFilter({ min_price: "", max_price: "" }),
      });
    }
    if (gender) {
      chips.push({
        key: "gender",
        label: gender === "MALE" ? t("Male", "معلم") : t("Female", "معلمة"),
        clear: () => updateFilter({ gender: "" }),
      });
    }
    if (language) {
      chips.push({ key: "language", label: language, clear: () => updateFilter({ language: "" }) });
    }
    if (country) {
      chips.push({ key: "country", label: country, clear: () => updateFilter({ country: "" }) });
    }
    if (minRating) {
      chips.push({ key: "min_rating", label: `${minRating}+ ★`, clear: () => updateFilter({ min_rating: "" }) });
    }
    return chips;
  }, [q, category, categories, isArabic, minPrice, maxPrice, gender, language, country, minRating, updateFilter, t]);

  const sortLabel = useMemo(() => {
    if (ordering === "price_asc") return t("Price: low to high", "السعر: من الأقل للأعلى");
    if (ordering === "price_desc") return t("Price: high to low", "السعر: من الأعلى للأقل");
    if (ordering === "rating") return t("Highest rated", "الأعلى تقييماً");
    if (ordering === "experience") return t("Teaching experience", "سنوات الخبرة");
    return t("Relevance", "الأكثر صلة");
  }, [ordering, t]);

  if (!ENABLE_LINK_LEARN) {
    return (
      <main className={styles.sectionCompact}>
        <div className="ul-container">
          <div className={styles.emptyEditorial}>
            <h1 className={styles.sectionTitle}>{t("Link Learn is opening soon", "قسم لينك للتعلّم سيُفتَح قريباً")}</h1>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.sectionCompact}>
      <div className="ul-container">
        {/* Marketplace Header */}
        <header className={styles.marketplaceHeader}>
          <div>
            <span className={styles.eyebrow}>{t("LINK LEARN MARKETPLACE", "سوق لينك للتعلّم")}</span>
            <h1 className={styles.marketplaceTitle}>{t("Find the right teacher for you.", "ابحث عن المعلم المناسب لك.")}</h1>
            <p className={styles.marketplaceSub}>
              {t("Personalised learning. Real teachers. Your pace.", "تعلّم مخصص. معلمون حقيقيون. بالوتيرة التي تناسبك.")}
            </p>
          </div>
          <span className={styles.inlineNotice}>
            {t("Verified 1-on-1 & package bookings open", "حجز الدروس الفردية والباقات متاح الآن")}
          </span>
        </header>

        {/* Rounded Search Bar */}
        <form
          className={styles.marketplaceSearchBar}
          onSubmit={handleSearchSubmit}
          role="search"
          aria-label={t("Search teachers", "البحث عن معلمين")}
        >
          <div className={styles.searchFieldWrap}>
            <Search size={18} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              className={styles.searchInputPlain}
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (e.target.value === "" && q !== "") {
                  updateFilter({ q: "" });
                }
              }}
              placeholder={t("What would you like to learn?", "ماذا تود أن تتعلّم؟")}
              aria-label={t("What would you like to learn?", "ماذا تود أن تتعلّم؟")}
            />
          </div>
          <button type="submit" className={styles.btnPrimary}>
            {t("Search", "بحث")}
          </button>
        </form>

        {/* Horizontal Subject Pills */}
        <div className={styles.subjectPillsRow} role="tablist" aria-label={t("Subjects", "المواد")}>
          <button
            type="button"
            role="tab"
            aria-selected={category === ""}
            className={`${styles.subjectPill} ${category === "" ? styles.subjectPillActive : ""}`}
            onClick={() => updateFilter({ category: "" })}
          >
            {t("All subjects", "جميع المواد")}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              role="tab"
              aria-selected={category === cat.slug}
              className={`${styles.subjectPill} ${category === cat.slug ? styles.subjectPillActive : ""}`}
              onClick={() => updateFilter({ category: cat.slug })}
            >
              {isArabic ? cat.name_ar : cat.name_en}
            </button>
          ))}
        </div>

        {/* Custom Accessible Filter Bar */}
        <div ref={filterBarRef} className={styles.filterToolbar}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div className={`${styles.filterBarRow} ${styles.horizontalFiltersDesktop}`} style={{ marginBottom: 0 }}>
              {/* Price Range Popover */}
              <div className={styles.dropdownWrap}>
                <button
                  type="button"
                  className={`${styles.dropdownTrigger} ${minPrice || maxPrice ? styles.dropdownTriggerActive : ""}`}
                  aria-expanded={openMenu === "price"}
                  onClick={() => setOpenMenu(openMenu === "price" ? null : "price")}
                >
                  <span>
                    {minPrice || maxPrice
                      ? `$${minPrice || "0"} – ${maxPrice ? `$${maxPrice}` : "∞"}`
                      : t("Price range", "نطاق السعر")}
                  </span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
                {openMenu === "price" && (
                  <div className={styles.dropdownPopover} style={{ minWidth: 250 }}>
                    <span className={styles.filterLabel}>{t("Lesson price (USD)", "سعر الدرس (دولار)")}</span>
                    <div className={styles.priceRow} style={{ marginTop: 6 }}>
                      <input
                        type="number"
                        min={0}
                        className={styles.input}
                        value={minPrice}
                        onChange={(e) => updateFilter({ min_price: e.target.value })}
                        placeholder={t("Min", "الأدنى")}
                        aria-label={t("Minimum price USD", "الحد الأدنى للسعر")}
                      />
                      <input
                        type="number"
                        min={0}
                        className={styles.input}
                        value={maxPrice}
                        onChange={(e) => updateFilter({ max_price: e.target.value })}
                        placeholder={t("Max", "الأعلى")}
                        aria-label={t("Maximum price USD", "الحد الأعلى للسعر")}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Teacher Gender Popover */}
              <div className={styles.dropdownWrap}>
                <button
                  type="button"
                  className={`${styles.dropdownTrigger} ${gender ? styles.dropdownTriggerActive : ""}`}
                  aria-expanded={openMenu === "gender"}
                  onClick={() => setOpenMenu(openMenu === "gender" ? null : "gender")}
                >
                  <span>
                    {gender === "MALE"
                      ? t("Male", "معلم")
                      : gender === "FEMALE"
                      ? t("Female", "معلمة")
                      : t("Teacher gender", "جنس المعلم")}
                  </span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
                {openMenu === "gender" && (
                  <div className={styles.dropdownPopover}>
                    {[
                      { val: "", label: t("Any", "الكل") },
                      { val: "MALE", label: t("Male", "معلم") },
                      { val: "FEMALE", label: t("Female", "معلمة") },
                    ].map((opt) => (
                      <button
                        key={opt.val || "any"}
                        type="button"
                        className={`${styles.customSelectOption} ${gender === opt.val ? styles.customSelectOptionActive : ""}`}
                        onClick={() => {
                          updateFilter({ gender: opt.val });
                          setOpenMenu(null);
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Spoken Language Popover */}
              {/* Spoken Language Popover */}
              <div className={styles.dropdownWrap}>
                <button
                  type="button"
                  className={`${styles.dropdownTrigger} ${language ? styles.dropdownTriggerActive : ""}`}
                  aria-expanded={openMenu === "language"}
                  onClick={() => setOpenMenu(openMenu === "language" ? null : "language")}
                >
                  <span>{language || t("Spoken language", "اللغة المحكية")}</span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
                {openMenu === "language" && (
                  <div className={styles.dropdownPopover} style={{ maxHeight: 320, overflowY: "auto" }}>
                    <input
                      type="text"
                      className={styles.input}
                      value={language}
                      onChange={(e) => updateFilter({ language: e.target.value })}
                      placeholder={t("Search 70+ languages...", "ابحث في أكثر من 70 لغة...")}
                      aria-label={t("Spoken language", "اللغة المحكية")}
                    />
                    {language ? (
                      <button
                        type="button"
                        className={styles.customSelectOption}
                        onClick={() => {
                          updateFilter({ language: "" });
                          setOpenMenu(null);
                        }}
                      >
                        {t("All languages", "جميع اللغات")}
                      </button>
                    ) : null}
                    {INTERNATIONAL_LANGUAGES.filter((l) => {
                      const q = language.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        l.en.toLowerCase().includes(q) ||
                        l.ar.toLowerCase().includes(q) ||
                        l.native.toLowerCase().includes(q)
                      );
                    }).map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        className={`${styles.customSelectOption} ${language.toLowerCase() === lang.value.toLowerCase() ? styles.customSelectOptionActive : ""}`}
                        onClick={() => {
                          updateFilter({ language: lang.value });
                          setOpenMenu(null);
                        }}
                      >
                        {isArabic ? lang.ar : lang.en}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Country Popover */}
              <div className={styles.dropdownWrap}>
                <button
                  type="button"
                  className={`${styles.dropdownTrigger} ${country ? styles.dropdownTriggerActive : ""}`}
                  aria-expanded={openMenu === "country"}
                  onClick={() => setOpenMenu(openMenu === "country" ? null : "country")}
                >
                  <span>
                    {country
                      ? (() => {
                          const found = findCountryByValue(country);
                          return found ? `${found.flag} ${isArabic ? found.nameAr : found.nameEn}` : country;
                        })()
                      : t("Country", "البلد")}
                  </span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
                {openMenu === "country" && (
                  <div className={styles.dropdownPopover} style={{ maxHeight: 320, overflowY: "auto" }}>
                    <input
                      type="text"
                      className={styles.input}
                      value={country}
                      onChange={(e) => updateFilter({ country: e.target.value })}
                      placeholder={t("Search 249 countries...", "ابحث في 249 دولة...")}
                      aria-label={t("Country", "البلد")}
                    />
                    {country ? (
                      <button
                        type="button"
                        className={styles.customSelectOption}
                        onClick={() => {
                          updateFilter({ country: "" });
                          setOpenMenu(null);
                        }}
                      >
                        {t("All countries", "جميع الدول")}
                      </button>
                    ) : null}
                    {ALL_COUNTRIES.filter((c) => {
                      const q = country.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        c.nameEn.toLowerCase().includes(q) ||
                        c.nameAr.toLowerCase().includes(q) ||
                        c.code.toLowerCase().includes(q) ||
                        c.aliases.some((a) => a.toLowerCase().includes(q))
                      );
                    }).map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        className={`${styles.customSelectOption} ${
                          country.toLowerCase() === c.code.toLowerCase() || country.toLowerCase() === c.nameEn.toLowerCase()
                            ? styles.customSelectOptionActive
                            : ""
                        }`}
                        onClick={() => {
                          updateFilter({ country: c.code });
                          setOpenMenu(null);
                        }}
                      >
                        {c.flag} {isArabic ? c.nameAr : c.nameEn}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Rating Popover */}
              <div className={styles.dropdownWrap}>
                <button
                  type="button"
                  className={`${styles.dropdownTrigger} ${minRating ? styles.dropdownTriggerActive : ""}`}
                  aria-expanded={openMenu === "rating"}
                  onClick={() => setOpenMenu(openMenu === "rating" ? null : "rating")}
                >
                  <span>{minRating ? `${minRating}+ ★` : t("Rating", "التقييم")}</span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
                {openMenu === "rating" && (
                  <div className={styles.dropdownPopover}>
                    {[
                      { val: "", label: t("Any rating", "أي تقييم") },
                      { val: "4.5", label: "4.5+" },
                      { val: "4.0", label: "4.0+" },
                    ].map((opt) => (
                      <button
                        key={opt.val || "any"}
                        type="button"
                        className={`${styles.customSelectOption} ${minRating === opt.val ? styles.customSelectOptionActive : ""}`}
                        onClick={() => {
                          updateFilter({ min_rating: opt.val });
                          setOpenMenu(null);
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {hasActiveFilters && (
                <button type="button" className={styles.clearAllBtn} onClick={clearFilters}>
                  {t("Clear filters", "مسح الفلاتر")}
                </button>
              )}
            </div>

            <button
              type="button"
              className={`${styles.dropdownTrigger} ${styles.mobileFilterToggle}`}
              onClick={() => setMobileDrawerOpen(true)}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>{t("Filters", "الفلاتر")}</span>
            </button>
          </div>

          {activeChips.length > 0 && (
            <div className={styles.chipsRow}>
              {activeChips.map((chip) => (
                <button key={chip.key} type="button" className={styles.filterChip} onClick={chip.clear}>
                  <span>{chip.label}</span>
                  <X size={13} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Mobile Filter Drawer */}
        {mobileDrawerOpen && (
          <div className={styles.mobileDrawerBackdrop} role="dialog" aria-modal="true" aria-label={t("Filters", "الفلاتر")}>
            <div className={styles.mobileDrawerPanel}>
              <div className={styles.resultsHeader} style={{ marginBottom: 4 }}>
                <h2 className={styles.categoryTitle} style={{ margin: 0 }}>{t("Filter teachers", "تصفية المعلمين")}</h2>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  style={{ minHeight: 36, padding: "6px 12px" }}
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label={t("Close filters", "إغلاق الفلاتر")}
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.filterGroup}>
                <label className={styles.filterLabel}>{t("Teacher gender", "جنس المعلم")}</label>
                <div className={styles.chipsRow}>
                  {[
                    { val: "", label: t("Any", "الكل") },
                    { val: "MALE", label: t("Male", "معلم") },
                    { val: "FEMALE", label: t("Female", "معلمة") },
                  ].map((opt) => (
                    <button
                      key={opt.val || "any"}
                      type="button"
                      className={`${styles.subjectPill} ${gender === opt.val ? styles.subjectPillActive : ""}`}
                      onClick={() => updateFilter({ gender: opt.val })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.filterGroup}>
                <label className={styles.filterLabel}>{t("Spoken language", "اللغة المحكية")}</label>
                <input
                  type="text"
                  className={styles.input}
                  value={language}
                  onChange={(e) => updateFilter({ language: e.target.value })}
                  placeholder="Arabic, English"
                />
              </div>

              <div className={styles.filterGroup}>
                <label className={styles.filterLabel}>{t("Country", "البلد")}</label>
                <input
                  type="text"
                  className={styles.input}
                  value={country}
                  onChange={(e) => updateFilter({ country: e.target.value })}
                  placeholder="Egypt, United Kingdom"
                />
              </div>

              <div className={styles.filterGroup}>
                <span className={styles.filterLabel}>{t("Price range (USD)", "نطاق السعر")}</span>
                <div className={styles.priceRow}>
                  <input
                    type="number"
                    min={0}
                    className={styles.input}
                    value={minPrice}
                    onChange={(e) => updateFilter({ min_price: e.target.value })}
                    placeholder={t("Min", "الأدنى")}
                  />
                  <input
                    type="number"
                    min={0}
                    className={styles.input}
                    value={maxPrice}
                    onChange={(e) => updateFilter({ max_price: e.target.value })}
                    placeholder={t("Max", "الأعلى")}
                  />
                </div>
              </div>

              <div className={styles.filterGroup}>
                <label className={styles.filterLabel}>{t("Minimum rating", "الحد الأدنى للتقييم")}</label>
                <div className={styles.chipsRow}>
                  {[
                    { val: "", label: t("Any", "الكل") },
                    { val: "4.5", label: "4.5+" },
                    { val: "4.0", label: "4.0+" },
                  ].map((opt) => (
                    <button
                      key={opt.val || "any"}
                      type="button"
                      className={`${styles.subjectPill} ${minRating === opt.val ? styles.subjectPillActive : ""}`}
                      onClick={() => updateFilter({ min_rating: opt.val })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: "auto" }}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  style={{ flex: 1 }}
                  onClick={() => {
                    clearFilters();
                    setMobileDrawerOpen(false);
                  }}
                >
                  {t("Clear", "مسح")}
                </button>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  style={{ flex: 1 }}
                  onClick={() => setMobileDrawerOpen(false)}
                >
                  {t("Show results", "عرض النتائج")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Results Count & Custom Sort Control */}
        <section aria-live="polite">
          <div className={styles.resultsHeader}>
            <p className={styles.metaText} style={{ margin: 0 }}>
              {loading
                ? t("Searching teachers...", "جاري البحث عن المعلمين...")
                : `${totalCount} ${t(totalCount === 1 ? "teacher available" : "teachers available", "معلم متاح")}`}
            </p>

            <div ref={sortBarRef} className={styles.dropdownWrap}>
              <button
                type="button"
                className={styles.dropdownTrigger}
                aria-expanded={openMenu === "sort"}
                aria-label={t("Sort teachers", "ترتيب المعلمين")}
                onClick={() => setOpenMenu(openMenu === "sort" ? null : "sort")}
              >
                <span>{`${t("Sort", "ترتيب")}: ${sortLabel}`}</span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              {openMenu === "sort" && (
                <div className={styles.dropdownPopover} style={{ insetInlineStart: "auto", insetInlineEnd: 0 }}>
                  {[
                    { val: "", label: t("Relevance", "الأكثر صلة") },
                    { val: "price_asc", label: t("Price: low to high", "السعر: من الأقل للأعلى") },
                    { val: "price_desc", label: t("Price: high to low", "السعر: من الأعلى للأقل") },
                    { val: "rating", label: t("Highest rated", "الأعلى تقييماً") },
                    { val: "experience", label: t("Teaching experience", "سنوات الخبرة") },
                  ].map((opt) => (
                    <button
                      key={opt.val || "rel"}
                      type="button"
                      className={`${styles.customSelectOption} ${ordering === opt.val ? styles.customSelectOptionActive : ""}`}
                      onClick={() => {
                        updateFilter({ ordering: opt.val });
                        setOpenMenu(null);
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {errorMsg ? (
            <div className={styles.emptyEditorial}>
              <div className={styles.emptyIconWrap} aria-hidden="true">
                <AlertCircle size={22} />
              </div>
              <h2 className={styles.categoryTitle}>{t("Unable to load teachers right now", "تعذّر تحميل قائمة المعلمين حالياً")}</h2>
              <p className={styles.sectionLead}>{errorMsg}</p>
              <div className={styles.emptyActions}>
                <button type="button" className={styles.btnSecondary} onClick={() => setReloadNonce((n) => n + 1)}>
                  {t("Try again", "إعادة المحاولة")}
                </button>
              </div>
            </div>
          ) : loading ? (
            <div className={styles.teacherList}>
              <div className={styles.skeletonCard} />
              <div className={styles.skeletonCard} />
            </div>
          ) : teachers.length === 0 ? (
            hasActiveFilters ? (
              <div className={styles.emptyEditorial}>
                <div className={styles.emptyIconWrap} aria-hidden="true">
                  <Search size={22} />
                </div>
                <h2 className={styles.categoryTitle}>
                  {t("No teachers match your search.", "لا يوجد معلمون يطابقون بحثك.")}
                </h2>
                <p className={styles.sectionLead}>
                  {t("Try adjusting your filters to explore more teachers.", "جرّب تعديل الفلاتر لاستكشاف المزيد من المعلمين.")}
                </p>
                <div className={styles.emptyActions}>
                  <button type="button" className={styles.btnSecondary} onClick={clearFilters}>
                    {t("Clear filters", "مسح الفلاتر")}
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.emptyEditorial}>
                <div className={styles.emptyIconWrap} aria-hidden="true">
                  <BookOpen size={22} />
                </div>
                <h2 className={styles.categoryTitle}>
                  {t("Our teacher community is growing.", "مجتمع المعلمين في نمو مستمر.")}
                </h2>
                <p className={styles.sectionLead}>
                  {t(
                    "We're welcoming qualified teachers to Link Learn. Approved teachers will appear here soon.",
                    "نرحب بالمعلمين المؤهلين في لينك للتعلّم. سيظهر المعلمون المعتمدون هنا قريباً."
                  )}
                </p>
                <div className={styles.emptyActions}>
                  <Link href="/learn" className={styles.btnPrimary}>
                    {t("Return to Link Learn", "العودة إلى لينك للتعلّم")}
                  </Link>
                  <Link href="/learn#become-a-teacher" className={styles.btnSecondary}>
                    {t("Teacher information", "معلومات المعلمين")}
                  </Link>
                </div>
              </div>
            )
          ) : (
            <>
              <div className={styles.teacherList}>
                {teachers.map((teacher) => (
                  <article key={teacher.id} className={styles.horizontalCard}>
                    <Image
                      src={teacher.photo_url || "/images/learn/hero-learn.jpg"}
                      alt={teacher.display_name}
                      width={336}
                      height={336}
                      className={styles.cardPhoto}
                    />

                    <div>
                      <div className={styles.cardTitleRow}>
                        <h2 className={styles.cardName}>{teacher.display_name}</h2>
                        {teacher.is_verified && (
                          <span className={styles.verifiedTag}>{t("Verified", "موثّق")}</span>
                        )}
                      </div>

                      <p className={styles.metaText}>
                        {[
                          teacher.country,
                          teacher.years_experience
                            ? `${teacher.years_experience} ${t("years experience", "سنوات خبرة")}`
                            : null,
                          teacher.spoken_languages.length > 0
                            ? `${t("Speaks", "يتحدث")}: ${teacher.spoken_languages.join(", ")}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>

                      <div className={styles.tagRow}>
                        {teacher.subjects.map((subj) => (
                          <span key={subj.slug} className={styles.subjectTag}>
                            {isArabic ? subj.name_ar : subj.name_en}
                          </span>
                        ))}
                      </div>

                      <p className={styles.categoryDesc}>{teacher.bio || teacher.headline}</p>
                    </div>

                    <div className={styles.cardActionCol}>
                      <div>
                        <div className={styles.priceMain}>
                          {teacher.starting_price_usd ? `$${teacher.starting_price_usd}` : t("Custom", "مخصص")}
                        </div>
                        <div className={styles.priceSub}>
                          {teacher.starting_duration_minutes
                            ? `${teacher.starting_duration_minutes} ${t("min lesson", "دقيقة للدرس")}`
                            : t("Lesson options inside", "التفاصيل بالداخل")}
                        </div>
                        <div className={styles.priceSub} style={{ marginTop: 6 }}>
                          {teacher.total_reviews > 0 && teacher.rating_average
                            ? `${teacher.rating_average} (${teacher.total_reviews} ${t("reviews", "تقييم")})`
                            : t("New teacher — no reviews yet", "معلم جديد — لا توجد تقييمات بعد")}
                        </div>
                      </div>

                      <Link href={withReturnTo(`/learn/teachers/${teacher.id}`, buildCurrentPath("/learn/teachers", searchParams))} className={styles.btnPrimary}>
                        {t("View profile", "عرض الملف")}
                      </Link>
                    </div>
                  </article>
                ))}
              </div>

              {(hasPrev || hasNext) && (
                <div className={styles.resultsHeader} style={{ marginTop: 24 }}>
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    disabled={!hasPrev}
                    onClick={() => updateFilter({ page: String(Math.max(1, page - 1)) })}
                  >
                    {t("Previous", "السابق")}
                  </button>
                  <span className={styles.metaText}>{`${t("Page", "صفحة")} ${page}`}</span>
                  <button
                    type="button"
                    className={styles.btnSecondary}
                    disabled={!hasNext}
                    onClick={() => updateFilter({ page: String(page + 1) })}
                  >
                    {t("Next", "التالي")}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

export default function LearnTeachersPage() {
  return (
    <div className={styles.page}>
      <AppTopNav />
      <Suspense fallback={<div className="ul-container" style={{ padding: "48px 0" }}>Loading...</div>}>
        <TeacherMarketplaceContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
