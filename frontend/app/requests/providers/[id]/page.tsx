"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath, withReturnTo } from "@/lib/navigation";
import { fetchPublicProviderDetail, submitQuotationRequest } from "@/lib/requests-api";
import styles from "../../requests.module.css";

function RequestProviderPublicProfileInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const isArabic = locale === "ar";
  const currentProviderPath = `/requests/providers/${id}`;
  const backHref = resolveReturnPath(searchParams, "/requests", "/requests", currentProviderPath);

  const [provider, setProvider] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [quoteTitle, setQuoteTitle] = useState("");
  const [quoteDesc, setQuoteDesc] = useState("");
  const [quoteBudget, setQuoteBudget] = useState("200");
  const [quoteServiceId, setQuoteServiceId] = useState<string>("");
  const [quoteFeedback, setQuoteFeedback] = useState("");

  useEffect(() => {
    setLoading(true);
    setErrorMsg("");
    fetchPublicProviderDetail(id)
      .then((data) => {
        setProvider(data);
        if (Array.isArray(data?.services) && data.services.length > 0) {
          setQuoteServiceId(String(data.services[0].id));
        }
      })
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : t("Provider profile unavailable", "ملف مقدم الخدمة غير متاح")))
      .finally(() => setLoading(false));
  }, [id, locale]);

  async function handleSendQuote(e: React.FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) {
      router.push(`/signin?next=/requests/providers/${id}`);
      return;
    }
    setQuoteFeedback("");
    try {
      await submitQuotationRequest(token, {
        service_id: Number(quoteServiceId),
        title: quoteTitle.trim(),
        description: quoteDesc.trim(),
        budget_usd: quoteBudget,
      });
      setQuoteTitle("");
      setQuoteDesc("");
      setQuoteFeedback(t("Custom quotation request sent", "تم إرسال طلب عرض السعر المخصص"));
    } catch (err) {
      setQuoteFeedback(err instanceof Error ? err.message : t("Unable to send quotation request", "تعذر إرسال طلب التسعير"));
    }
  }

  return (
    <div className={styles.page} dir={isArabic ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={styles.mainSection}>
        <div className={styles.container}>
          <div style={{ marginBottom: 20 }}>
            <Link href={backHref} className={styles.btnGhost}>
              {isArabic ? "→" : "←"} {t("Back to Link Requests", "العودة إلى لينك ريكويستس")}
            </Link>
          </div>

          {loading ? (
            <div className={styles.emptyState}>
              <h1 className={styles.cardTitle}>{t("Loading professional profile", "جارٍ تحميل الملف الاحترافي")}</h1>
            </div>
          ) : errorMsg || !provider ? (
            <div className={styles.errorBanner}>{errorMsg || t("Profile not found", "الملف غير موجود")}</div>
          ) : (
            <div className={styles.detailLayout}>
              <div className={styles.stackMd}>
                {/* Identity Header */}
                <div className={styles.surfaceCard}>
                  <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                    <div className={styles.providerAvatar} style={{ width: 56, height: 56, fontSize: 20 }} aria-hidden="true">
                      {String(provider.display_name || "P").slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        <span className={`${styles.statusBadge} ${styles.statusBadgeGreen}`}>
                          {t("Verified Professional", "محترف معتمد")}
                        </span>
                        <span className={styles.statusBadge}>
                          {provider.provider_type === "BUSINESS"
                            ? t("Registered Business", "شركة معتمدة")
                            : t("Individual Specialist", "مستقل")}
                        </span>
                      </div>
                      <h1 className={styles.pageTitle} style={{ marginTop: 8 }}>{provider.display_name}</h1>
                      {provider.business_name && provider.provider_type === "BUSINESS" && (
                        <div className={styles.supportingText}>{provider.business_name}</div>
                      )}
                      {provider.headline && (
                        <p style={{ fontSize: 15, color: "#1D1D1F", marginTop: 6, marginBottom: 0 }}>{provider.headline}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Biography, Skills, Languages & Availability */}
                <div className={styles.surfaceCard}>
                  <h2 className={styles.sectionTitle} style={{ marginBottom: 12 }}>{t("Overview", "نبذة مهنية")}</h2>
                  <p style={{ fontSize: 15, lineHeight: 1.7, color: "#1D1D1F", margin: 0 }}>
                    {provider.bio || t("Verified Link Requests specialist.", "مقدم خدمة معتمد في لينك ريكويستس.")}
                  </p>

                  <div className={styles.twoColGrid} style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #E4E4E7" }}>
                    <div>
                      <div className={styles.fieldLabel}>{t("Country & Availability", "الدولة وطريقة العمل")}</div>
                      <div className={styles.supportingText} style={{ marginTop: 4 }}>
                        {provider.country || t("International", "دولي")} ·{" "}
                        {provider.supports_remote ? t("Worldwide Remote", "عن بُعد عالمياً") : ""}{" "}
                        {provider.supports_onsite_saudi ? `· ${t("Saudi On-Site", "حضوري بالسعودية")}` : ""}
                      </div>
                    </div>
                    <div>
                      <div className={styles.fieldLabel}>{t("Experience & Rating", "الخبرة والتقييم")}</div>
                      <div className={styles.supportingText} style={{ marginTop: 4 }}>
                        {provider.years_experience || 0} {t("years experience", "سنوات خبرة")} ·{" "}
                        {Number(provider.total_reviews || 0) > 0
                          ? `${provider.rating_average}★ (${provider.total_reviews} ${t("reviews", "تقييمات")})`
                          : t("No reviews yet", "لا توجد تقييمات بعد")}
                      </div>
                    </div>
                  </div>

                  {Array.isArray(provider.skills) && provider.skills.length > 0 && (
                    <div style={{ marginTop: 16 }}>
                      <div className={styles.fieldLabel} style={{ marginBottom: 8 }}>{t("Skills & Capabilities", "المهارات والتخصصات")}</div>
                      <div className={styles.chipList}>
                        {provider.skills.map((sk: string) => (
                          <span key={sk} className={styles.chip}>{sk}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {Array.isArray(provider.languages) && provider.languages.length > 0 && (
                    <div style={{ marginTop: 16 }}>
                      <div className={styles.fieldLabel} style={{ marginBottom: 8 }}>{t("Languages", "اللغات")}</div>
                      <div className={styles.chipList}>
                        {provider.languages.map((lang: string) => (
                          <span key={lang} className={styles.chip}>{lang}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Published Services */}
                <div className={styles.surfaceCard}>
                  <h2 className={styles.sectionTitle} style={{ marginBottom: 16 }}>{t("Published Services", "الخدمات المنشورة")}</h2>
                  {Array.isArray(provider.services) && provider.services.length > 0 ? (
                    <div className={styles.twoColGrid}>
                      {provider.services.map((svc: any) => (
                        <div key={svc.id} className={styles.surfaceCard} style={{ padding: 16 }}>
                          <div className={styles.serviceCardMeta}>
                            <span>{isArabic ? svc.category_name_ar : svc.category_name_en}</span>
                            <span>{svc.delivery_days}d</span>
                          </div>
                          <h3 className={styles.cardTitle} style={{ marginTop: 6 }}>{svc.title}</h3>
                          <p className={styles.supportingText} style={{ marginTop: 6 }}>{svc.description}</p>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
                            <strong>${svc.base_price_usd}</strong>
                            <Link href={withReturnTo(`/requests/services/${svc.id}`, currentProviderPath)} className={styles.btnPrimary}>
                              {t("View Service", "عرض الخدمة")}
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={styles.supportingText}>{t("No active services published yet.", "لا توجد خدمات منشورة حالياً.")}</p>
                  )}
                </div>

                {/* Portfolio */}
                {Array.isArray(provider.portfolio_images) && provider.portfolio_images.length > 0 && (
                  <div className={styles.surfaceCard}>
                    <h2 className={styles.sectionTitle} style={{ marginBottom: 12 }}>{t("Portfolio", "معرض الأعمال")}</h2>
                    <div className={styles.twoColGrid}>
                      {provider.portfolio_images.map((item: string, idx: number) => (
                        <Image
                          key={`${item}-${idx}`}
                          src={item}
                          alt={`${provider.display_name} portfolio ${idx + 1}`}
                          width={640}
                          height={400}
                          className={styles.serviceCardImg}
                          style={{ borderRadius: 10 }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Genuine Reviews */}
                <div className={styles.surfaceCard}>
                  <h2 className={styles.sectionTitle} style={{ marginBottom: 12 }}>{t("Customer Reviews", "تقييمات العملاء")}</h2>
                  {Array.isArray(provider.reviews) && provider.reviews.length > 0 ? (
                    <div className={styles.stackSm}>
                      {provider.reviews.map((rev: any) => (
                        <div key={rev.id} style={{ borderTop: "1px solid #E4E4E7", paddingTop: 12 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                            <strong>{rev.reviewer_name}</strong>
                            <span>{rev.rating}★</span>
                          </div>
                          {rev.comment && <p className={styles.supportingText} style={{ marginTop: 4 }}>{rev.comment}</p>}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={styles.supportingText}>{t("No verified reviews yet.", "لا توجد تقييمات موثقة بعد.")}</p>
                  )}
                </div>
              </div>

              {/* Right Column: Custom Quotation Action */}
              <aside className={`${styles.surfaceCard} ${styles.stickyAside}`}>
                <h2 className={styles.cardTitle} style={{ marginBottom: 8 }}>
                  {t("Request Custom Quotation", "اطلب عرض سعر مخصص")}
                </h2>
                <p className={styles.supportingText} style={{ marginBottom: 16 }}>
                  {t(
                    "Send a structured project brief directly to this verified professional.",
                    "أرسل تفاصيل مشروعك مباشرةً إلى هذا المحترف المعتمد."
                  )}
                </p>
                {quoteFeedback && <div className={styles.noticeBanner}>{quoteFeedback}</div>}
                {Array.isArray(provider.services) && provider.services.length > 0 ? (
                  <form onSubmit={handleSendQuote} className={styles.stackSm}>
                    <select
                      className={styles.select}
                      value={quoteServiceId}
                      onChange={(e) => setQuoteServiceId(e.target.value)}
                    >
                      {provider.services.map((s: any) => (
                        <option key={s.id} value={s.id}>{s.title}</option>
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
                      className={styles.textarea}
                      placeholder={t("Scope, deliverables and timeline", "النطاق والمخرجات والجدول الزمني")}
                      value={quoteDesc}
                      onChange={(e) => setQuoteDesc(e.target.value)}
                    />
                    <input
                      type="number"
                      min="1"
                      required
                      className={styles.input}
                      placeholder={t("Budget (USD)", "الميزانية (دولار)")}
                      value={quoteBudget}
                      onChange={(e) => setQuoteBudget(e.target.value)}
                    />
                    <button type="submit" className={styles.btnPrimary}>
                      {t("Send Quotation Request", "إرسال طلب التسعير")}
                    </button>
                  </form>
                ) : (
                  <p className={styles.supportingText}>
                    {t("This professional has no active service listings open for quotes yet.", "لا تتوفر خدمات نشطة لطلبات التسعير حالياً.")}
                  </p>
                )}
              </aside>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function RequestProviderPublicProfilePage() {
  return (
    <Suspense fallback={<div className={styles.page} />}>
      <RequestProviderPublicProfileInner />
    </Suspense>
  );
}
