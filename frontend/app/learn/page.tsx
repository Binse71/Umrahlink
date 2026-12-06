"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Minus, Plus, Search } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getStoredUser } from "@/lib/auth-client";
import { ENABLE_LINK_LEARN } from "@/lib/feature-flags";
import {
  LearnCategory,
  LearnTeacherSummary,
  fetchLearnCategories,
  fetchLearnTeachers,
} from "@/lib/learn-api";
import { withLocale } from "@/lib/i18n";
import styles from "./learn.module.css";

const FALLBACK_CATEGORIES: LearnCategory[] = [
  {
    id: 1,
    slug: "quran",
    name_en: "Qur'an",
    name_ar: "القرآن الكريم",
    description_en: "Hifdh, Tajweed and recitation",
    description_ar: "الحفظ والتجويد والتلاوة",
    image_path: "/images/learn/cat-quran.jpg",
    sort_order: 1,
  },
  {
    id: 2,
    slug: "arabic",
    name_en: "Arabic",
    name_ar: "اللغة العربية",
    description_en: "Speaking, reading, writing and grammar",
    description_ar: "المحادثة والقراءة والكتابة والنحو",
    image_path: "/images/learn/cat-arabic.jpg",
    sort_order: 2,
  },
  {
    id: 3,
    slug: "english",
    name_en: "English",
    name_ar: "اللغة الإنجليزية",
    description_en: "Conversation, grammar and fluency",
    description_ar: "المحادثة والقواعد والطلاقة",
    image_path: "/images/learn/cat-english.jpg",
    sort_order: 3,
  },
  {
    id: 4,
    slug: "islamic-studies",
    name_en: "Islamic Studies",
    name_ar: "الدراسات الإسلامية",
    description_en: "Fiqh, Hadith, Aqeedah and Tafsir",
    description_ar: "الفقه والحديث والعقيدة والتفسير",
    image_path: "/images/learn/cat-islamic-studies.jpg",
    sort_order: 4,
  },
  {
    id: 5,
    slug: "kids-learning",
    name_en: "Kids Learning",
    name_ar: "تعلّم الأطفال",
    description_en: "Age-appropriate personalised education",
    description_ar: "تعليم مخصص ومناسب لأعمار الأطفال",
    image_path: "/images/learn/cat-kids.jpg",
    sort_order: 5,
  },
  {
    id: 6,
    slug: "other-languages",
    name_en: "Other Languages",
    name_ar: "لغات أخرى",
    description_en: "International language learning",
    description_ar: "تعلّم لغات عالمية متعددة",
    image_path: "/images/learn/cat-languages.jpg",
    sort_order: 6,
  },
];

export default function LinkLearnLandingPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const isArabic = locale === "ar";

  const [categories, setCategories] = useState<LearnCategory[]>(FALLBACK_CATEGORIES);
  const [teachers, setTeachers] = useState<LearnTeacherSummary[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [subjectMenuOpen, setSubjectMenuOpen] = useState(false);
  const [showTeacherNotice, setShowTeacherNotice] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    let active = true;
    fetchLearnCategories()
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setCategories(data);
        }
      })
      .catch(() => {});

    fetchLearnTeachers()
      .then((res) => {
        if (active) {
          setTeachers(res.results.slice(0, 3));
        }
      })
      .catch(() => {
        if (active) setTeachers([]);
      })
      .finally(() => {
        if (active) setLoadingTeachers(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (!ENABLE_LINK_LEARN) {
    return (
      <div className={styles.page}>
        <AppTopNav />
        <main className={styles.section}>
          <div className="ul-container">
            <div className={styles.emptyBox}>
              <span className={styles.eyebrow}>{t("Link Learn, by Umrah Link", "لينك للتعلّم من عمرة لينك")}</span>
              <h1 className={styles.heroTitle}>{t("Knowledge without borders", "معرفة بلا حدود")}</h1>
              <p className={styles.sectionLead}>
                {t("Link Learn is opening soon", "قسم لينك للتعلّم سيُفتَح قريباً")}
              </p>
            </div>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (selectedSubject) params.set("category", selectedSubject);
    router.push(`/learn/teachers${params.toString() ? `?${params.toString()}` : ""}`);
  }

  const faqs = [
    {
      q: t("How do I find a teacher?", "كيف أجد معلماً مناسباً؟"),
      a: t(
        "Browse the teacher marketplace and filter approved teachers by subject, price range, country, spoken language and rating.",
        "تصفح سوق المعلمين وصفِّ المعلمين المعتمدين حسب المادة ونطاق السعر والبلد واللغة المحكية والتقييم."
      ),
    },
    {
      q: t("How are lesson prices set?", "كيف تُحدَّد أسعار الدروس؟"),
      a: t(
        "Teachers set their own lesson and package prices in USD with 0% platform commission. Students and teachers arrange payment directly.",
        "يحدّد المعلمون أسعار الدروس والباقات بالدولار الأمريكي بعمولة منصة 0%، ويتم ترتيب الدفع مباشرة بين الطالب والمعلم."
      ),
    },
    {
      q: t("How are teachers verified?", "كيف يتم توثيق المعلمين؟"),
      a: t(
        "Every teacher completes a dedicated Link Learn verification review before appearing publicly. Existing Umrah Services providers must apply separately for Link Learn.",
        "يمر كل معلم بمراجعة توثيق مخصصة لقسم لينك للتعلّم قبل ظهوره للطلاب، ولا يُعد اعتماد خدمات العمرة اعتماداً تلقائياً للتدريس."
      ),
    },
    {
      q: t("When will online lesson bookings open?", "متى تُفتَح حجوزات الدروس عبر الإنترنت؟"),
      a: t(
        "Teacher discovery is available now. Online lesson bookings, scheduling and live classroom sessions are coming soon.",
        "استكشاف المعلمين متاح الآن، وستتوفر حجوزات الدروس وجدولة المواعيد والجلسات المباشرة قريباً."
      ),
    },
    {
      q: t("How can I become a teacher?", "كيف يمكنني الانضمام كمعلم؟"),
      a: t(
        "Teacher applications are opening soon for both new educators and existing Umrah Link providers wishing to teach.",
        "تُفتَح طلبات الانضمام للمعلمين قريباً للمعلمين الجدد ولمزودي خدمات العمرة الراغبين في التدريس."
      ),
    },
    {
      q: t("How does learning for children work?", "كيف يعمل تعليم الأطفال؟"),
      a: t(
        "Parent-managed learning profiles, supervised communications and additional teacher screening for children are coming soon.",
        "ستتوفر قريباً ملفات تعلّم يديرها أولياء الأمور مع إشراف كامل على التواصل وفحص إضافي للمعلمين."
      ),
    },
  ];

  const storedUser = getStoredUser();
  const activeMode = storedUser?.active_workspace_mode;
  const learnMembership = storedUser?.capabilities?.memberships?.find((m) => m.division === "LEARN");
  const isApprovedTeacher = learnMembership?.status === "APPROVED";
  const isApplicant =
    learnMembership &&
    (learnMembership.status === "PENDING_REVIEW" || learnMembership.status === "DRAFT" || learnMembership.status === "ACTION_REQUIRED");

  return (
    <div className={styles.page}>
      <AppTopNav />

      <main>
        {/* Section A — Hero & Unified Search Bar */}
        <section className={styles.hero} aria-labelledby="learn-hero-heading">
          <div className="ul-container">
            <div className={styles.heroGrid}>
              <div>
                <span className={styles.eyebrow}>
                  {t("Link Learn, by Umrah Link", "لينك للتعلّم من عمرة لينك")}
                </span>
                <h1 id="learn-hero-heading" className={styles.heroTitle}>
                  {t("Knowledge without borders", "معرفة بلا حدود")}
                </h1>
                <p className={styles.heroLead}>
                  {t(
                    "Learn from verified teachers around the world. Personalised online lessons, at your pace.",
                    "تعلّم مع معلمين معتمدين حول العالم. دروس خصوصية عبر الإنترنت تناسب وتيرتك."
                  )}
                </p>
                <div className={styles.heroActions}>
                  {isApprovedTeacher && activeMode === "PROVIDER" ? (
                    <>
                      <Link href="/dashboard/learn/teacher" className={styles.btnPrimary}>
                        {t("Teacher workspace", "مساحة عمل المعلم")}
                      </Link>
                      <Link href="/learn/teachers" className={styles.btnSecondary}>
                        {t("Browse teachers", "تصفح المعلمين")}
                      </Link>
                    </>
                  ) : isApprovedTeacher ? (
                    <>
                      <Link href="/learn/teachers" className={styles.btnPrimary}>
                        {t("Find a teacher", "ابحث عن معلم")}
                      </Link>
                      <Link href="/dashboard/learn/teacher" className={styles.btnSecondary}>
                        {t("Teacher workspace", "مساحة عمل المعلم")}
                      </Link>
                    </>
                  ) : isApplicant ? (
                    <>
                      <Link href="/learn/teachers" className={styles.btnPrimary}>
                        {t("Find a teacher", "ابحث عن معلم")}
                      </Link>
                      <Link href="/learn/apply?returnTo=/learn" className={styles.btnSecondary}>
                        {t("View teacher application", "متابعة طلب التدريس")}
                      </Link>
                    </>
                  ) : storedUser ? (
                    <>
                      <Link href="/learn/teachers" className={styles.btnPrimary}>
                        {t("Find a teacher", "ابحث عن معلم")}
                      </Link>
                      <Link href="/dashboard/learn/student" className={styles.btnSecondary}>
                        {t("My learning", "تعلّمي")}
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link href="/learn/teachers" className={styles.btnPrimary}>
                        {t("Find a teacher", "ابحث عن معلم")}
                      </Link>
                      <Link href="/learn/teach" className={styles.btnSecondary}>
                        {t("Become a teacher", "انضم كمعلم")}
                      </Link>
                    </>
                  )}
                </div>
              </div>
              <div className={styles.heroMedia}>
                <Image
                  src="/images/learn/hero-learn.jpg"
                  alt={t(
                    "Verified online tutor teaching a live lesson from a bright study desk",
                    "معلمة معتمدة تقدم درساً مباشراً عبر الإنترنت من مكتب هادئ"
                  )}
                  width={1200}
                  height={900}
                  priority
                  className={styles.heroImg}
                />
              </div>
            </div>

            {/* Unified Airbnb-inspired Search Component */}
            <form
              className={styles.unifiedSearch}
              onSubmit={handleSearchSubmit}
              role="search"
              aria-label={t("Search teachers", "البحث عن معلمين")}
            >
              <div className={styles.searchFieldWrap}>
                <Search size={18} className={styles.searchIcon} aria-hidden="true" />
                <input
                  type="search"
                  className={styles.searchInputPlain}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("Teacher name, subject or keyword", "اسم المعلم أو المادة أو كلمة مفتاحية")}
                  aria-label={t("Teacher name, subject or keyword", "اسم المعلم أو المادة أو كلمة مفتاحية")}
                />
              </div>
              <span className={styles.searchDivider} aria-hidden="true" />
              <div className={styles.selectWrap}>
                <button
                  type="button"
                  className={styles.customSelectTrigger}
                  aria-haspopup="listbox"
                  aria-expanded={subjectMenuOpen}
                  aria-label={t("Select subject", "اختر المادة")}
                  onClick={() => setSubjectMenuOpen((v) => !v)}
                >
                  <span>
                    {selectedSubject
                      ? (() => {
                          const match = categories.find((c) => c.slug === selectedSubject);
                          return match ? (isArabic ? match.name_ar : match.name_en) : t("All subjects", "جميع المواد");
                        })()
                      : t("All subjects", "جميع المواد")}
                  </span>
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
                {subjectMenuOpen && (
                  <div className={styles.customSelectMenu} role="listbox" aria-label={t("Subjects", "المواد")}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selectedSubject === ""}
                      className={`${styles.customSelectOption} ${selectedSubject === "" ? styles.customSelectOptionActive : ""}`}
                      onClick={() => {
                        setSelectedSubject("");
                        setSubjectMenuOpen(false);
                      }}
                    >
                      {t("All subjects", "جميع المواد")}
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.slug}
                        type="button"
                        role="option"
                        aria-selected={selectedSubject === cat.slug}
                        className={`${styles.customSelectOption} ${selectedSubject === cat.slug ? styles.customSelectOptionActive : ""}`}
                        onClick={() => {
                          setSelectedSubject(cat.slug);
                          setSubjectMenuOpen(false);
                        }}
                      >
                        {isArabic ? cat.name_ar : cat.name_en}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button type="submit" className={styles.btnPrimary}>
                {t("Search teachers", "ابحث عن معلم")}
              </button>
            </form>
          </div>
        </section>

        {/* Section C — Explore Subjects */}
        <section className={styles.sectionSoft} aria-labelledby="explore-subjects-heading">
          <div className="ul-container">
            <div className={styles.sectionHeader}>
              <h2 id="explore-subjects-heading" className={styles.sectionTitle}>
                {t("Explore subjects", "استكشف المواد التعليمية")}
              </h2>
              <p className={styles.sectionLead}>
                {t(
                  "Six focused learning tracks designed for adults, youth and families",
                  "ستة مسارات تعليمية مركّزة مصممة للكبار والشباب والعائلات"
                )}
              </p>
            </div>

            <div className={styles.categoryGrid}>
              {categories.map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/learn/teachers?category=${encodeURIComponent(cat.slug)}`}
                  className={styles.categoryCard}
                >
                  <div className={styles.categoryMedia}>
                    <Image
                      src={cat.image_path || "/images/learn/cat-quran.jpg"}
                      alt={isArabic ? cat.name_ar : cat.name_en}
                      width={800}
                      height={500}
                      className={styles.categoryImg}
                    />
                  </div>
                  <div className={styles.categoryBody}>
                    <h3 className={styles.categoryTitle}>{isArabic ? cat.name_ar : cat.name_en}</h3>
                    <p className={styles.categoryDesc}>{isArabic ? cat.description_ar : cat.description_en}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Section D — Discover Teachers */}
        <section className={styles.section} aria-labelledby="discover-teachers-heading">
          <div className="ul-container">
            <div className={styles.resultsHeader}>
              <div>
                <h2 id="discover-teachers-heading" className={styles.sectionTitle}>
                  {t("Discover teachers", "تعرّف على المعلمين")}
                </h2>
                <p className={styles.sectionLead}>
                  {t(
                    "Verified teachers with transparent lesson pricing and public credentials",
                    "معلمون معتمدون بأسعار واضحة ومؤهلات موثقة"
                  )}
                </p>
              </div>
              <Link href="/learn/teachers" className={styles.btnSecondary}>
                {t("Browse all teachers", "عرض جميع المعلمين")}
              </Link>
            </div>

            {loadingTeachers ? (
              <div className={styles.compactEmpty}>
                <p className={styles.metaText} style={{ margin: 0 }}>
                  {t("Loading verified teachers", "جاري تحميل قائمة المعلمين")}
                </p>
              </div>
            ) : teachers.length === 0 ? (
              <div className={styles.compactEmpty}>
                <div>
                  <h3 className={styles.categoryTitle} style={{ marginBottom: 4 }}>
                    {t("Our teacher community is growing", "مجتمع المعلمين في نمو مستمر")}
                  </h3>
                  <p className={styles.categoryDesc}>
                    {t(
                      "New teachers will appear here once their profiles have been reviewed and approved",
                      "سيظهر المعلمون الجدد هنا فور مراجعة ملفاتهم واعتمادها"
                    )}
                  </p>
                </div>
                <a
                  href="#become-a-teacher"
                  className={styles.btnSecondary}
                  onClick={() => setShowTeacherNotice(true)}
                >
                  {t("Teacher information", "معلومات المعلمين")}
                </a>
              </div>
            ) : (
              <div className={styles.discoveryGrid}>
                {teachers.map((teacher) => (
                  <Link
                    key={teacher.id}
                    href={`/learn/teachers/${teacher.id}`}
                    className={styles.teacherMiniCard}
                  >
                    <div className={styles.teacherMiniTop}>
                      <Image
                        src={teacher.photo_url || "/images/learn/hero-learn.jpg"}
                        alt={teacher.display_name}
                        width={128}
                        height={128}
                        className={styles.avatarSmall}
                      />
                      <div>
                        <h3 className={styles.categoryTitle}>{teacher.display_name}</h3>
                        <p className={styles.metaText}>{teacher.country || t("International", "دولي")}</p>
                      </div>
                    </div>
                    <p className={styles.categoryDesc}>{teacher.headline || teacher.bio}</p>
                    <div className={styles.tagRow}>
                      {teacher.subjects.slice(0, 2).map((s) => (
                        <span key={s.slug} className={styles.subjectTag}>
                          {isArabic ? s.name_ar : s.name_en}
                        </span>
                      ))}
                    </div>
                    <div className={styles.metaText}>
                      {teacher.starting_price_usd
                        ? `${t("From", "ابتداءً من")} $${teacher.starting_price_usd} / ${teacher.starting_duration_minutes || 60} ${t("min", "دقيقة")}`
                        : t("View profile for lesson options", "اعرض الملف الشخصي لخيارات الدروس")}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Section E — How Link Learn Works */}
        <section className={styles.sectionSoft} aria-labelledby="how-learn-works-heading">
          <div className="ul-container">
            <div className={styles.sectionHeader}>
              <span className={styles.eyebrow}>{t("Online lesson bookings coming soon", "حجز الدروس عبر الإنترنت قريباً")}</span>
              <h2 id="how-learn-works-heading" className={styles.sectionTitle}>
                {t("How Link Learn works", "كيف يعمل لينك للتعلّم")}
              </h2>
            </div>
            <div className={styles.stepsGrid}>
              <div className={styles.stepCard}>
                <div className={styles.stepNum}>01</div>
                <h3 className={styles.stepTitle}>{t("Find your teacher", "اختر معلمك")}</h3>
                <p className={styles.stepBody}>
                  {t(
                    "Explore teachers by subject, language, experience and lesson price.",
                    "استكشف المعلمين حسب المادة واللغة والخبرة وسعر الدرس."
                  )}
                </p>
              </div>
              <div className={styles.stepCard}>
                <div className={styles.stepNum}>02</div>
                <h3 className={styles.stepTitle}>{t("Request a lesson", "اطلب درساً")}</h3>
                <p className={styles.stepBody}>
                  {t(
                    "Choose a suitable lesson and request a time that works for you.",
                    "اختر الدرس المناسب واطلب الموعد الذي يناسب جدولك."
                  )}
                </p>
              </div>
              <div className={styles.stepCard}>
                <div className={styles.stepNum}>03</div>
                <h3 className={styles.stepTitle}>{t("Start learning", "ابدأ التعلّم")}</h3>
                <p className={styles.stepBody}>
                  {t(
                    "Connect with your teacher online and learn at your own pace.",
                    "تواصل مع معلمك عبر الإنترنت وتعلّم بالوتيرة التي تناسبك."
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section F — Learning for Families */}
        <section className={styles.section} aria-labelledby="families-heading">
          <div className="ul-container">
            <div className={styles.splitGrid}>
              <div>
                <span className={styles.eyebrow}>{t("Coming soon for families", "قريباً للعائلات")}</span>
                <h2 id="families-heading" className={styles.sectionTitle}>
                  {t("Learning for the whole family", "تعلّم يناسب جميع أفراد العائلة")}
                </h2>
                <p className={styles.sectionLead}>
                  {t(
                    "A personalised learning experience designed around your children's educational journey",
                    "تجربة تعليمية مخصصة مصممة لتناسب المسار التعليمي لأطفالك"
                  )}
                </p>
                <ul className={styles.bulletList}>
                  <li className={styles.bulletItem}>
                    {t("Parent-managed learning profiles", "ملفات تعلّم يديرها أولياء الأمور")}
                  </li>
                  <li className={styles.bulletItem}>
                    {t("Supervised communication", "تواصل بإشراف ولي الأمر")}
                  </li>
                  <li className={styles.bulletItem}>
                    {t("Additional teacher screening", "فحص إضافي للمعلمين")}
                  </li>
                  <li className={styles.bulletItem}>
                    {t("Learning progress visibility", "متابعة واضحة لتقدم الطالب")}
                  </li>
                </ul>
              </div>
              <div>
                <Image
                  src="/images/learn/learn-families.jpg"
                  alt={t(
                    "Mother wearing a modest hijab supervising her son's online learning at a bright home table",
                    "أم محتشمة تتابع تعلّم ابنها عبر الإنترنت في بيئة منزلية هادئة"
                  )}
                  width={960}
                  height={660}
                  className={styles.splitImg}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section G — Become a Teacher */}
        <section id="become-a-teacher" className={styles.sectionSoft} aria-labelledby="become-teacher-heading">
          <div className="ul-container">
            <div className={styles.splitGrid}>
              <div>
                <Image
                  src="/images/learn/learn-recruit.jpg"
                  alt={t(
                    "Professional online teacher preparing lesson notes in a sunlit home study",
                    "معلم محترف عبر الإنترنت يحضّر خطة الدرس في مكتب منزلي مشرق"
                  )}
                  width={960}
                  height={660}
                  className={styles.splitImg}
                />
              </div>
              <div>
                <span className={styles.eyebrow}>{t("Teacher applications opening soon", "تفتح طلبات المعلمين قريباً")}</span>
                <h2 id="become-teacher-heading" className={styles.sectionTitle}>
                  {t("Share your knowledge with students worldwide", "شارك علمك مع الطلاب حول العالم")}
                </h2>
                <ul className={styles.bulletList}>
                  <li className={styles.bulletItem}>{t("Teach the subjects you love", "درّس المواد التي تتقنها وتحبها")}</li>
                  <li className={styles.bulletItem}>{t("Set your own lesson prices", "حدّد أسعار دروسك بنفسك")}</li>
                  <li className={styles.bulletItem}>{t("Choose your own schedule", "اختر جدولك وأوقاتك المناسبة")}</li>
                  <li className={styles.bulletItem}>{t("Connect with learners internationally, subject to supported countries", "تواصل مع طلاب حول العالم وفق الدول المدعومة")}</li>
                  <li className={styles.bulletItem}>{t("Keep 92% of your service price before other applicable deductions", "احتفظ بنسبة 92% من سعر الدرس قبل أي استقطاعات أخرى مطبّقة")}</li>
                </ul>
                <Link
                  href={isApprovedTeacher ? "/dashboard/learn/teacher" : isApplicant ? "/learn/apply?returnTo=/learn" : "/learn/teach"}
                  className={styles.btnPrimary}
                >
                  {isApprovedTeacher
                    ? t("Open teacher workspace", "فتح مساحة عمل المعلم")
                    : isApplicant
                    ? t("View teacher application", "متابعة طلب التدريس")
                    : t("Become a teacher", "انضم كمعلم")}
                </Link>
                {showTeacherNotice && (
                  <p className={styles.noticeBanner} style={{ marginTop: 14 }}>
                    {t(
                      "Teacher applications are opening soon. Approved Umrah Services providers will also be able to apply separately for Link Learn.",
                      "تُفتَح طلبات المعلمين قريباً، كما سيتمكن مزودو خدمات العمرة المعتمدون من التقديم بشكل مستقل لقسم لينك للتعلّم."
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Section H — Minimalist FAQ Accordion */}
        <section className={styles.section} aria-labelledby="learn-faq-heading">
          <div className="ul-container">
            <div className={styles.sectionHeader}>
              <h2 id="learn-faq-heading" className={styles.sectionTitle}>
                {t("Frequently asked questions", "الأسئلة الشائعة")}
              </h2>
            </div>

            <div className={styles.accordion}>
              {faqs.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={idx} className={styles.accordionItem}>
                    <button
                      type="button"
                      className={styles.accordionTrigger}
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${idx}`}
                      id={`faq-trigger-${idx}`}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    >
                      <span>{item.q}</span>
                      {isOpen ? (
                        <Minus size={18} aria-hidden="true" />
                      ) : (
                        <Plus size={18} aria-hidden="true" />
                      )}
                    </button>
                    {isOpen && (
                      <div
                        id={`faq-panel-${idx}`}
                        role="region"
                        aria-labelledby={`faq-trigger-${idx}`}
                        className={styles.accordionPanel}
                      >
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
