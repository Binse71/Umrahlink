"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Globe,
  Headphones,
  Lock,
  Play,
  ShieldCheck,
} from "lucide-react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { Service, ServiceType, listServices } from "@/lib/api";
import { ENABLE_LINK_LEARN } from "@/lib/feature-flags";
import { withLocale } from "@/lib/i18n";
import styles from "./home.module.css";

function formatServiceType(type: ServiceType, t: (en: string, ar: string) => string) {
  if (type === "UMRAH_BADAL") return t("Umrah Badal", "عمرة بدل");
  if (type === "ZIYARAH_GUIDE") return t("Ziyarah Guide", "مرشد زيارة");
  return t("Umrah Assistant", "مساعد عمرة");
}

export default function HomePage() {
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  const [services, setServices] = useState<Service[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [servicesError, setServicesError] = useState(false);

  useEffect(() => {
    let active = true;
    listServices()
      .then((res) => {
        if (!active) return;
        setServices((res.results || []).slice(0, 3));
        setServicesError(false);
      })
      .catch(() => {
        if (!active) return;
        setServicesError(true);
      })
      .finally(() => {
        if (active) setLoadingServices(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const learnCategories = [
    t("Qur’an", "القرآن الكريم"),
    t("Arabic", "اللغة العربية"),
    t("English", "اللغة الإنجليزية"),
    t("Islamic Studies", "الدراسات الإسلامية"),
    t("Kids Learning", "تعليم الأطفال"),
    t("Other Languages", "لغات أخرى"),
  ];

  const requestCategories = [
    {
      title: t("Technology & Development", "التقنية والتطوير"),
      scope: t("Web, mobile & software delivery", "تطوير المواقع والتطبيقات والبرمجيات"),
    },
    {
      title: t("Graphics & Design", "التصميم والجرافيك"),
      scope: t("Brand identity, UI & visual assets", "الهوية البصرية وواجهات المستخدم"),
    },
    {
      title: t("Writing & Translation", "الكتابة والترجمة"),
      scope: t("Arabic and English editorial work", "التحرير والترجمة بين العربية والإنجليزية"),
    },
    {
      title: t("Digital Marketing", "التسويق الرقمي"),
      scope: t("Campaign strategy and content growth", "استراتيجيات الحملات ونمو المحتوى"),
    },
  ];

  return (
    <div className={styles.page}>
      <AppTopNav />

      <main>
        {/* Section 2: Main Editorial Hero */}
        <section className={styles.hero} aria-labelledby="hero-heading">
          <div className="ul-container">
            <div className={styles.heroContent}>
              <h1 id="hero-heading" className={styles.heroTitle}>
                {t("Connecting you to what matters", "نربطك بما يهمّك")}
              </h1>
              <p className={styles.heroCopy}>
                {t(
                  "Pilgrimage support, personal learning and professional expertise — free to join, 0% platform commission, direct payments",
                  "دعم العمرة والتعلّم الشخصي والخبرة المهنية — انضمام مجاني وعمولة منصة 0% ومدفوعات مباشرة"
                )}
              </p>
              <div className={styles.heroActions}>
                <Link href="/marketplace" className="ul-btn ul-btn-primary">
                  <span>{t("Explore Our Services", "استكشف خدماتنا")}</span>
                  <ArrowRight size={16} className="icon-directional" aria-hidden="true" />
                </Link>
                <Link href="#how-it-works" className="ul-btn ul-btn-ghost">
                  <Play size={14} aria-hidden="true" />
                  <span>{t("How It Works", "كيف تعمل المنصة")}</span>
                </Link>
              </div>
            </div>
          </div>

          <div className={styles.heroMedia} aria-hidden="true">
            <Image
              src="/images/hero-makkah.jpg"
              alt=""
              width={1600}
              height={900}
              priority
              className={styles.heroImage}
            />
            <div className={styles.heroFade} />
          </div>
        </section>

        {/* Section 3: Three-Division Discovery */}
        <section id="divisions" className={styles.divisionsSection} aria-label={t("Platform divisions", "أقسام المنصة")}>
          <div className="ul-container">
            <div className={styles.divisionsGrid}>
              <Link href="/umrah" className={styles.divisionCard}>
                <div className={styles.divisionMedia}>
                  <Image
                    src="/images/division-umrah.jpg"
                    alt={t("Masjid al-Haram in Makkah", "المسجد الحرام في مكة المكرمة")}
                    width={960}
                    height={600}
                    className={styles.divisionImg}
                  />
                </div>
                <div className={styles.divisionBody}>
                  <div>
                    <h2 className={styles.divisionTitle}>{t("Umrah Services", "خدمات العمرة")}</h2>
                    <p className={styles.divisionDesc}>
                      {t("Trusted support for your spiritual journey", "دعم موثوق لرحلتك الإيمانية")}
                    </p>
                  </div>
                  <span className={styles.divisionArrow} aria-hidden="true">
                    <ArrowRight size={18} className="icon-directional" />
                  </span>
                </div>
              </Link>

              <Link href={ENABLE_LINK_LEARN ? "/learn" : "#link-learn"} className={styles.divisionCard}>
                <div className={styles.divisionMedia}>
                  <Image
                    src="/images/division-learn.jpg"
                    alt={t("Private online tutoring session", "جلسة تعليمية خاصة عبر الإنترنت")}
                    width={960}
                    height={600}
                    className={styles.divisionImg}
                  />
                </div>
                <div className={styles.divisionBody}>
                  <div>
                    <h2 className={styles.divisionTitle}>{t("Link Learn", "لينك للتعلّم")}</h2>
                    <p className={styles.divisionDesc}>
                      {t("Knowledge without borders", "معرفة بلا حدود")}
                    </p>
                    {!ENABLE_LINK_LEARN && (
                      <span className={styles.divisionStatus}>{t("Coming soon", "قريباً")}</span>
                    )}
                  </div>
                  <span className={styles.divisionArrow} aria-hidden="true">
                    <ArrowRight size={18} className="icon-directional" />
                  </span>
                </div>
              </Link>

              <Link href="/requests" className={styles.divisionCard}>
                <div className={styles.divisionMedia}>
                  <Image
                    src="/images/division-requests.jpg"
                    alt={t("Professional workspace", "مساحة عمل احترافية")}
                    width={960}
                    height={600}
                    className={styles.divisionImg}
                  />
                </div>
                <div className={styles.divisionBody}>
                  <div>
                    <h2 className={styles.divisionTitle}>{t("Link Requests", "لينك للطلبات")}</h2>
                    <p className={styles.divisionDesc}>
                      {t("One request, endless possibilities", "طلب واحد، إمكانات لا محدودة")}
                    </p>
                    <span className={styles.divisionStatus}>{t("Live Marketplace", "السوق متاح الآن")}</span>
                  </div>
                  <span className={styles.divisionArrow} aria-hidden="true">
                    <ArrowRight size={18} className="icon-directional" />
                  </span>
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* Section 4: Trust & Service Principles */}
        <section id="about" className={styles.trustSection} aria-label={t("Platform principles", "مبادئ المنصة")}>
          <div className="ul-container">
            <div className={styles.trustGrid}>
              <div className={styles.trustItem}>
                <ShieldCheck size={20} strokeWidth={1.6} className={styles.trustIcon} aria-hidden="true" />
                <div>
                  <h3>{t("Verified Providers", "مزودون معتمدون")}</h3>
                  <p>{t("Reviewed manually before listing services", "تتم مراجعتهم يدوياً قبل نشر الخدمات")}</p>
                </div>
              </div>
              <div className={styles.trustItem}>
                <Lock size={20} strokeWidth={1.6} className={styles.trustIcon} aria-hidden="true" />
                <div>
                  <h3>{t("Secure Payments", "مدفوعات آمنة")}</h3>
                  <p>{t("Processed securely through Stripe checkout", "تُعالج بأمان عبر بوابة الدفع Stripe")}</p>
                </div>
              </div>
              <div className={styles.trustItem}>
                <Headphones size={20} strokeWidth={1.6} className={styles.trustIcon} aria-hidden="true" />
                <div>
                  <h3>{t("Dedicated Support", "دعم مخصص")}</h3>
                  <p>{t("Structured messaging and dispute assistance", "مراسلة منظمة ومساعدة في حل النزاعات")}</p>
                </div>
              </div>
              <div className={styles.trustItem}>
                <Globe size={20} strokeWidth={1.6} className={styles.trustIcon} aria-hidden="true" />
                <div>
                  <h3>{t("International Access", "وصول عالمي")}</h3>
                  <p>{t("Built in English and Arabic for global users", "مصممة بالعربية والإنجليزية للمستخدمين حول العالم")}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Existing Operational Umrah Services */}
        <section className={styles.section} aria-labelledby="umrah-section-title">
          <div className="ul-container">
            <div className={styles.sectionHeader}>
              <div>
                <h2 id="umrah-section-title" className={styles.sectionTitle}>
                  {t("Umrah Services", "خدمات العمرة")}
                </h2>
                <p className={styles.sectionLead}>
                  {t(
                    "Connect directly with verified providers in Makkah and Madinah, with provider-set pricing",
                    "تواصل مباشرة مع مزودين معتمدين في مكة والمدينة بأسعار يحددها المزودون"
                  )}
                </p>
              </div>
              <Link href="/marketplace" className="ul-btn ul-btn-outline">
                {t("Browse All Services", "تصفح جميع الخدمات")}
              </Link>
            </div>

            <div className={styles.umrahShowcase}>
              <div className={styles.umrahPhotoWrap}>
                <Image
                  src="/images/division-madinah.jpg"
                  alt={t("Masjid an-Nabawi in Madinah", "المسجد النبوي في المدينة المنورة")}
                  width={1200}
                  height={750}
                  className={styles.umrahPhoto}
                />
              </div>

              <div className={styles.umrahServiceList}>
                <div className={styles.umrahServiceItem}>
                  <h3>{t("Umrah Badal", "عمرة بدل")}</h3>
                  <p>
                    {t(
                      "Performed on behalf of a loved one with structured stage evidence and confirmation",
                      "تُؤدى نيابةً عن الغير مع توثيق منظم للمراحل وتأكيد الإتمام"
                    )}
                  </p>
                </div>
                <div className={styles.umrahServiceItem}>
                  <h3>{t("Ziyarah Guide", "مرشد زيارة")}</h3>
                  <p>
                    {t(
                      "Guided visits to significant historical sites in Makkah and Madinah",
                      "جولات إرشادية إلى المواقع التاريخية المهمة في مكة المكرمة والمدينة المنورة"
                    )}
                  </p>
                </div>
                <div className={styles.umrahServiceItem}>
                  <h3>{t("Umrah Assistant", "مساعد عمرة")}</h3>
                  <p>
                    {t(
                      "Dedicated on-ground personal assistance tailored to your needs and language",
                      "مساعدة شخصية ميدانية مخصصة وفق احتياجاتك ولغتك"
                    )}
                  </p>
                </div>
              </div>
            </div>

            {!loadingServices && !servicesError && services.length > 0 ? (
              <div className={styles.liveServicesGrid}>
                {services.map((service) => (
                  <article key={service.id} className={styles.serviceCard}>
                    <div>
                      <p className={styles.serviceTypeLabel}>{formatServiceType(service.service_type, t)}</p>
                      <h3 className={styles.serviceTitle}>{service.title}</h3>
                      <p className={styles.serviceMeta}>
                        {service.provider_name} • {service.city_scope}
                      </p>
                    </div>
                    <div className={styles.serviceFooter}>
                      <span className={styles.servicePrice}>${service.price_amount} USD</span>
                      <Link href={`/providers/${service.provider}`} className="ul-btn ul-btn-outline ul-btn-sm">
                        {t("View", "عرض")}
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : !loadingServices && (
              <p className={styles.emptyInline}>
                {t("View active provider listings and availability directly in the", "استعرض قوائم المزودين المتاحة مباشرة في")}
                <Link href="/marketplace" className={styles.emptyInlineLink}>
                  {t("Umrah Services marketplace", "سوق خدمات العمرة")}
                </Link>
              </p>
            )}
          </div>
        </section>

        {/* Section 6: Link Learn Introduction */}
        <section id="link-learn" className={styles.sectionSoft} aria-labelledby="learn-section-title">
          <div className="ul-container">
            <div className={styles.splitGrid}>
              <div>
                <span className={styles.comingSoonText}>{t("Coming soon", "قريباً")}</span>
                <h2 id="learn-section-title" className={styles.sectionTitle}>
                  {t("Knowledge without borders", "معرفة بلا حدود")}
                </h2>
                <p className={styles.sectionLead}>
                  {t(
                    "Link Learn will connect students and parents with verified private tutors for structured 1-on-1 online lessons",
                    "سيربط قسم لينك للتعلّم الطلاب وأولياء الأمور بمعلمين معتمدين لدروس خصوصية منظمة عبر الإنترنت"
                  )}
                </p>
                <ul className={styles.editorialCategoryGrid}>
                  {learnCategories.map((cat) => (
                    <li key={cat} className={styles.editorialCategoryItem}>
                      <span className={styles.editorialCategoryName}>{cat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className={styles.splitMedia}>
                <Image
                  src="/images/division-learn.jpg"
                  alt={t("Link Learn private tutoring", "دروس لينك للتعلّم")}
                  width={960}
                  height={600}
                  className={styles.splitImg}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 7: Link Requests Introduction */}
        <section id="link-requests" className={styles.section} aria-labelledby="requests-section-title">
          <div className="ul-container">
            <div className={styles.splitGrid}>
              <div className={styles.splitMedia}>
                <Image
                  src="/images/requests-collab.jpg"
                  alt={t("Professionals collaborating in a studio", "تعاون مهني في مساحة عمل")}
                  width={1200}
                  height={750}
                  className={styles.splitImg}
                />
              </div>
              <div>
                <span className={styles.comingSoonText}>{t("Coming soon", "قريباً")}</span>
                <h2 id="requests-section-title" className={styles.sectionTitle}>
                  {t("One request, endless possibilities", "طلب واحد، إمكانات لا محدودة")}
                </h2>
                <p className={styles.sectionLead}>
                  {t(
                    "Link Requests will bring fixed-price professional services and scoped custom quotations to one place — remote worldwide and eligible on-site work in Saudi Arabia",
                    "سيجمع قسم لينك للطلبات الخدمات المهنية بأسعار ثابتة وعروض الأسعار المخصصة في مكان واحد — عن بُعد عالمياً وللأعمال الميدانية المؤهلة في المملكة العربية السعودية"
                  )}
                </p>
                <ul className={styles.editorialCategoryGrid}>
                  {requestCategories.map((cat) => (
                    <li key={cat.title} className={styles.editorialCategoryItem}>
                      <span className={styles.editorialCategoryName}>{cat.title}</span>
                      <span className={styles.editorialCategorySub}>{cat.scope}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Section 8: Provider Recruitment */}
        <section id="how-it-works" className={styles.sectionSoft} aria-labelledby="recruit-title">
          <div className="ul-container">
            <div className={styles.recruitBox}>
              <div className={styles.recruitCopy}>
                <h2 id="recruit-title">
                  {t("Share your expertise with the world", "شارك خبرتك مع العالم")}
                </h2>
                <p>
                  {t(
                    "Provider registration is open now for verified Umrah Services providers. Teacher and professional service onboarding will open with Link Learn and Link Requests.",
                    "التسجيل متاح الآن لمزودي خدمات العمرة المعتمدين، وسيُفتح تسجيل المعلمين ومزودي الخدمات المهنية مع إطلاق قسمي لينك للتعلّم ولينك للطلبات."
                  )}
                </p>
              </div>
              <Link href="/become-provider" className={`ul-btn ${styles.recruitBtn}`}>
                <span>{t("Become a Provider", "انضم كمزود خدمة")}</span>
                <ArrowRight size={16} className="icon-directional" aria-hidden="true" />
              </Link>
            </div>

            <div
              style={{
                marginTop: 20,
                padding: "18px 24px",
                borderRadius: 12,
                border: "1px solid var(--ul-border)",
                background: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16,
                flexWrap: "wrap",
              }}
            >
              <div>
                <strong style={{ fontSize: 15, color: "#1d1d1f" }}>
                  {t("Help us keep Umrah Link free", "ساعدنا في إبقاء عمرة لينك مجانياً")}
                </strong>
                <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--ul-muted)" }}>
                  {t(
                    "0% commission marketplace — supported voluntarily by our community.",
                    "سوق بعمولة 0% — مدعوم طوعياً من مجتمعنا."
                  )}
                </p>
              </div>
              <Link href="/support-us?returnTo=/" className="ul-btn ul-btn-outline ul-btn-sm">
                {t("Support Umrah Link", "ادعم عمرة لينك")}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Section 9: Footer */}
      <SiteFooter />
    </div>
  );
}
