"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath, withReturnTo } from "@/lib/navigation";
import {
  createDirectRequestOrder,
  fetchRequestServiceDetail,
  submitQuotationRequest,
} from "@/lib/requests-api";
import styles from "../../requests.module.css";

function RequestServiceDetailInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const isArabic = locale === "ar";
  const currentServicePath = `/requests/services/${id}`;
  const backHref = resolveReturnPath(searchParams, "/requests", "/requests", currentServicePath);

  const [service, setService] = useState<any>(null);
  const [selectedPkgId, setSelectedPkgId] = useState<number | null>(null);
  const [requirements, setRequirements] = useState("");
  const [onsiteSaudi, setOnsiteSaudi] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [showQuote, setShowQuote] = useState(false);
  const [quoteTitle, setQuoteTitle] = useState("");
  const [quoteDesc, setQuoteDesc] = useState("");
  const [quoteBudget, setQuoteBudget] = useState("150");
  const [quoteMsg, setQuoteMsg] = useState("");

  useEffect(() => {
    setLoading(true);
    setErrorMsg("");
    fetchRequestServiceDetail(id)
      .then((data) => {
        setService(data);
        if (Array.isArray(data?.packages) && data.packages.length > 0) {
          setSelectedPkgId(data.packages[0].id);
        }
      })
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : t("Service unavailable", "الخدمة غير متاحة")))
      .finally(() => setLoading(false));
  }, [id, locale]);

  const activePackage = useMemo(() => {
    if (!service || !Array.isArray(service.packages)) return null;
    return service.packages.find((p: any) => p.id === selectedPkgId) || null;
  }, [service, selectedPkgId]);

  const effectivePrice = activePackage ? activePackage.price_usd : service?.base_price_usd;
  const effectiveDays = activePackage ? activePackage.delivery_days : service?.delivery_days;
  const effectiveRevisions = activePackage ? activePackage.included_revisions : service?.included_revisions;

  async function handlePlaceOrder() {
    const token = getAuthToken();
    if (!token) {
      router.push(`/signin?next=/requests/services/${id}`);
      return;
    }
    setBusy(true);
    setErrorMsg("");
    try {
      const order = await createDirectRequestOrder(token, {
        service_id: service.id,
        package_id: activePackage ? activePackage.id : undefined,
        requirements: requirements.trim() || `Order for ${service.title}`,
        is_onsite_saudi: onsiteSaudi,
      });
      router.push(`/requests/orders/${order.id}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Unable to place order", "تعذر إرسال الطلب"));
    } finally {
      setBusy(false);
    }
  }

  async function handleCustomQuote(e: React.FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) {
      router.push(`/signin?next=/requests/services/${id}`);
      return;
    }
    setBusy(true);
    setErrorMsg("");
    setQuoteMsg("");
    try {
      await submitQuotationRequest(token, {
        service_id: service.id,
        title: quoteTitle.trim(),
        description: quoteDesc.trim(),
        budget_usd: quoteBudget,
      });
      setShowQuote(false);
      setQuoteTitle("");
      setQuoteDesc("");
      setQuoteMsg(t("Quotation request sent to provider", "تم إرسال طلب التسعير لمقدم الخدمة"));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Unable to submit quotation request", "تعذر إرسال طلب التسعير"));
    } finally {
      setBusy(false);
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
              <h1 className={styles.cardTitle}>{t("Loading service details", "جارٍ تحميل تفاصيل الخدمة")}</h1>
            </div>
          ) : errorMsg && !service ? (
            <div className={styles.errorBanner}>{errorMsg}</div>
          ) : service ? (
            <div className={styles.detailLayout}>
              {/* Left Column: Service Overview, Deliverables, Provider & Reviews */}
              <div className={styles.stackMd}>
                <div className={styles.surfaceCard}>
                  <span className={styles.eyebrow}>
                    <span className={styles.goldDot} aria-hidden="true" />
                    {isArabic ? service.category_name_ar : service.category_name_en}
                  </span>
                  <h1 className={styles.pageTitle}>{service.title}</h1>
                  <div className={styles.providerRow} style={{ marginTop: 12 }}>
                    <div className={styles.providerAvatar} aria-hidden="true">
                      {String(service.provider?.display_name || "P").slice(0, 1).toUpperCase()}
                    </div>
                    <div className={styles.providerMeta}>
                      <Link href={withReturnTo(`/requests/providers/${service.provider_id}`, currentServicePath)} className={styles.providerNameLink}>
                        {service.provider?.display_name} · {service.provider?.provider_type === "BUSINESS" ? t("Business", "شركة") : t("Individual", "مستقل")}
                      </Link>
                      <div className={styles.providerSub}>
                        {service.provider?.country || t("Remote Worldwide", "عن بُعد عالمياً")}
                        {Number(service.provider?.total_reviews || 0) > 0
                          ? ` · ${service.provider.rating_average}★ (${service.provider.total_reviews})`
                          : ""}
                      </div>
                    </div>
                  </div>
                </div>

                <div className={styles.surfaceCard}>
                  <Image
                    src="/images/division-requests.jpg"
                    alt={service.title}
                    width={960}
                    height={540}
                    className={styles.serviceCardImg}
                    style={{ borderRadius: 10, marginBottom: 20 }}
                  />
                  <h2 className={styles.sectionTitle} style={{ marginBottom: 12 }}>
                    {t("About This Service", "تفاصيل الخدمة")}
                  </h2>
                  <p style={{ fontSize: 15, lineHeight: 1.7, color: "#1D1D1F", margin: 0 }}>{service.description}</p>
                  {activePackage?.deliverables_summary && (
                    <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #E4E4E7" }}>
                      <h3 className={styles.cardTitle} style={{ marginBottom: 6 }}>
                        {t("Included Deliverables", "المخرجات المشمولة")}
                      </h3>
                      <p className={styles.supportingText}>{activePackage.deliverables_summary}</p>
                    </div>
                  )}
                </div>

                <div className={styles.surfaceCard}>
                  <h2 className={styles.sectionTitle} style={{ marginBottom: 12 }}>
                    {t("How Ordering Works", "خطوات تنفيذ الطلب")}
                  </h2>
                  <div className={styles.stackSm}>
                    <div className={styles.supportingText}>
                      1. {t("Submit your requirements for direct ordering. The professional reviews and manually accepts the order.", "أرسل متطلباتك للطلب المباشر، ويقوم مقدم الخدمة بمراجعتها وقبولها يدوياً.")}
                    </div>
                    <div className={styles.supportingText}>
                      2. {t("Complete secure Stripe checkout once accepted and track project milestones in your workspace.", "أتمم الدفع الآمن عبر Stripe بعد القبول وتابع مراحل المشروع في مساحتك.")}
                    </div>
                    <div className={styles.supportingText}>
                      3. {t("Review protected deliverables, request included revisions and explicitly approve completion.", "راجع التسليمات المحمية واطلب التعديلات المشمولة ثم اعتمد الاكتمال صراحةً.")}
                    </div>
                  </div>
                </div>

                {/* Genuine Customer Reviews */}
                <div className={styles.surfaceCard}>
                  <h2 className={styles.sectionTitle} style={{ marginBottom: 12 }}>
                    {t("Verified Customer Reviews", "تقييمات العملاء الموثقة")}
                  </h2>
                  {Array.isArray(service.reviews) && service.reviews.length > 0 ? (
                    <div className={styles.stackSm}>
                      {service.reviews.map((rev: any) => (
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
                    <p className={styles.supportingText}>
                      {t("No verified reviews yet for this service.", "لا توجد تقييمات موثقة لهذه الخدمة حتى الآن.")}
                    </p>
                  )}
                </div>
              </div>

              {/* Right Column: Sticky Package Selector & Order / Quote Actions */}
              <aside className={`${styles.surfaceCard} ${styles.stickyAside}`}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 16 }}>
                  <span className={styles.supportingText}>{t("Selected Total", "الإجمالي المحدد")}</span>
                  <span className={styles.priceValue} style={{ fontSize: 28 }}>${effectivePrice}</span>
                </div>

                <div className={styles.supportingText} style={{ marginBottom: 16 }}>
                  {effectiveDays} {t("days delivery", "أيام للتسليم")} · {effectiveRevisions} {t("included revisions", "تعديلات مشمولة")}
                </div>

                {Array.isArray(service.packages) && service.packages.length > 0 && (
                  <div className={styles.packageSelectorGrid} style={{ marginBottom: 16 }}>
                    {service.packages.map((pkg: any) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPkgId(pkg.id)}
                        className={`${styles.packageOption} ${selectedPkgId === pkg.id ? styles.packageOptionSelected : ""}`}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", width: "100%", fontWeight: 600 }}>
                          <span>{pkg.name}</span>
                          <span>${pkg.price_usd}</span>
                        </div>
                        <span className={styles.supportingText}>
                          {pkg.delivery_days}d · {pkg.included_revisions} {t("revisions", "تعديلات")}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <div className={styles.fieldGroup} style={{ marginBottom: 12 }}>
                  <label className={styles.fieldLabel} htmlFor="svc-req-notes">
                    {t("Project Brief & Requirements", "ملخص ومتطلبات المشروع")}
                  </label>
                  <textarea
                    id="svc-req-notes"
                    className={styles.textarea}
                    placeholder={t("Share goals, target audience, links or technical constraints", "شارك الأهداف أو الجمهور المستهدف أو المتطلبات الفنية")}
                    value={requirements}
                    onChange={(e) => setRequirements(e.target.value)}
                  />
                </div>

                {service.supports_onsite_saudi && (
                  <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginBottom: 16 }}>
                    <input type="checkbox" checked={onsiteSaudi} onChange={(e) => setOnsiteSaudi(e.target.checked)} />
                    {t("Request Saudi Arabia on-site delivery", "طلب التنفيذ حضورياً داخل السعودية")}
                  </label>
                )}

                {errorMsg && <div className={styles.errorBanner}>{errorMsg}</div>}
                {quoteMsg && <div className={styles.noticeBanner}>{quoteMsg}</div>}

                <div className={styles.stackSm}>
                  <button type="button" className={styles.btnPrimary} disabled={busy} onClick={handlePlaceOrder}>
                    {busy ? t("Submitting", "جارٍ الإرسال") : t("Request Direct Order", "إرسال طلب مباشر")}
                  </button>
                  <button type="button" className={styles.btnSecondary} onClick={() => setShowQuote((v) => !v)}>
                    {t("Request Custom Quote", "طلب عرض سعر مخصص")}
                  </button>
                  <Link href={`/requests/providers/${service.provider_id}`} className={styles.btnGhost}>
                    {t("View Provider Profile", "عرض ملف مقدم الخدمة")}
                  </Link>
                </div>

                {showQuote && (
                  <form onSubmit={handleCustomQuote} className={styles.stackSm} style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid #E4E4E7" }}>
                    <input
                      type="text"
                      required
                      className={styles.input}
                      placeholder={t("Custom project title", "عنوان المشروع المخصص")}
                      value={quoteTitle}
                      onChange={(e) => setQuoteTitle(e.target.value)}
                    />
                    <textarea
                      required
                      className={styles.textarea}
                      placeholder={t("Custom deliverables & deadline", "المخرجات المطلوبة والجدول الزمني")}
                      value={quoteDesc}
                      onChange={(e) => setQuoteDesc(e.target.value)}
                    />
                    <input
                      type="number"
                      min="1"
                      required
                      className={styles.input}
                      placeholder={t("Target budget (USD)", "الميزانية المستهدفة (دولار)")}
                      value={quoteBudget}
                      onChange={(e) => setQuoteBudget(e.target.value)}
                    />
                    <button type="submit" className={styles.btnPrimary} disabled={busy}>
                      {t("Send Quotation Request", "إرسال طلب التسعير")}
                    </button>
                  </form>
                )}
              </aside>
            </div>
          ) : null}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function RequestServiceDetailPage() {
  return (
    <Suspense fallback={<div className={styles.page} />}>
      <RequestServiceDetailInner />
    </Suspense>
  );
}
