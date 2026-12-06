"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import {
  createProviderRequestsPackage,
  createProviderRequestsService,
  fetchProviderQuotations,
  fetchProviderRequestsOrders,
  fetchProviderRequestsProfile,
  fetchProviderRequestsServices,
  fetchProviderRequestsWithdrawals,
  fetchRequestCategories,
  requestOrderIntervention,
  requestProviderRequestsWithdrawal,
  respondProviderOrder,
  saveProviderRequestsProfile,
  sendProviderQuotationOffer,
} from "@/lib/requests-api";
import styles from "../../../requests/requests.module.css";

type ReqTab = "orders" | "services" | "quotes" | "profile" | "earnings";

export default function ProviderRequestsDashboardPage() {
  const { locale } = useLanguage();
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);
  const isArabic = locale === "ar";

  const [hasToken, setHasToken] = useState<boolean>(true);
  const [tab, setTab] = useState<ReqTab>("orders");
  const [profile, setProfile] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(true);

  // Forms
  const [dispName, setDispName] = useState("");
  const [provType, setProvType] = useState("INDIVIDUAL");
  const [headline, setHeadline] = useState("");
  const [svcCat, setSvcCat] = useState("technology-development");
  const [svcTitle, setSvcTitle] = useState("");
  const [svcDesc, setSvcDesc] = useState("");
  const [svcPrice, setSvcPrice] = useState("150.00");
  const [svcDays, setSvcDays] = useState("7");
  const [pkgSvcId, setPkgSvcId] = useState("");
  const [pkgName, setPkgName] = useState("");
  const [pkgPrice, setPkgPrice] = useState("300.00");
  const [withdrawAmt, setWithdrawAmt] = useState("25.00");

  const loadAll = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setHasToken(false);
      setErrorMsg("");
      setLoading(false);
      return;
    }
    setHasToken(true);
    setLoading(true);
    setErrorMsg("");
    try {
      const [prof, cats, svcs, ords, qts, wd] = await Promise.all([
        fetchProviderRequestsProfile(token),
        fetchRequestCategories().catch(() => []),
        fetchProviderRequestsServices(token).catch(() => []),
        fetchProviderRequestsOrders(token).catch(() => []),
        fetchProviderQuotations(token).catch(() => []),
        fetchProviderRequestsWithdrawals(token).catch(() => null),
      ]);
      setProfile(prof);
      if (prof?.exists) {
        setDispName(prof.display_name || "");
        setProvType(prof.provider_type || "INDIVIDUAL");
        setHeadline(prof.headline || "");
      }
      setCategories(Array.isArray(cats) ? cats : []);
      setServices(Array.isArray(svcs) ? svcs : []);
      if (Array.isArray(svcs) && svcs[0] && !pkgSvcId) setPkgSvcId(String(svcs[0].id));
      setOrders(Array.isArray(ords) ? ords : []);
      setQuotes(Array.isArray(qts) ? qts : []);
      setWithdrawals(wd);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Unable to load provider workspace", "تعذر تحميل مساحة مقدم الخدمة"));
    } finally {
      setLoading(false);
    }
  }, [pkgSvcId, t]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) return;
    setErrorMsg("");
    setStatusMsg("");
    try {
      await saveProviderRequestsProfile(token, {
        display_name: dispName,
        provider_type: provType,
        headline,
      });
      setStatusMsg(t("Professional profile saved", "تم حفظ الملف الاحترافي"));
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Failed to save profile", "تعذر حفظ الملف"));
    }
  }

  async function handleCreateService(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) return;
    setErrorMsg("");
    setStatusMsg("");
    try {
      await createProviderRequestsService(token, {
        category_slug: svcCat,
        title: svcTitle,
        description: svcDesc,
        base_price_usd: svcPrice,
        delivery_days: Number(svcDays),
      });
      setSvcTitle("");
      setSvcDesc("");
      setStatusMsg(t("Service published to Link Requests", "تم نشر الخدمة في لينك ريكويستس"));
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Failed to create service", "تعذر إنشاء الخدمة"));
    }
  }

  async function handleCreatePackage(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token || !pkgSvcId) return;
    setErrorMsg("");
    setStatusMsg("");
    try {
      await createProviderRequestsPackage(token, Number(pkgSvcId), {
        name: pkgName,
        price_usd: pkgPrice,
        delivery_days: Number(svcDays),
      });
      setPkgName("");
      setStatusMsg(t("Package added to service", "تمت إضافة الباقة للخدمة"));
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Failed to create package", "تعذر إضافة الباقة"));
    }
  }

  async function handleWithdrawal(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) return;
    setErrorMsg("");
    setStatusMsg("");
    try {
      await requestProviderRequestsWithdrawal(token, withdrawAmt);
      setStatusMsg(t("Withdrawal request submitted", "تم تقديم طلب السحب"));
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Withdrawal failed", "تعذر تقديم طلب السحب"));
    }
  }

  const isPendingVerification = Boolean(profile?.exists && profile?.application_status && profile.application_status !== "APPROVED");

  return (
    <div className={styles.page} dir={isArabic ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={styles.mainSection}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <div>
              <Link href="/dashboard/provider" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "#6b7280", textDecoration: "none", marginBottom: 8 }}>
                <span aria-hidden="true">‹</span>
                <span>{t("Provider workspace", "مساحة عمل المزود")}</span>
              </Link>
              <span className={styles.eyebrow}>
                <span className={styles.goldDot} aria-hidden="true" />
                {t("Link Requests · Provider Workspace", "لينك للطلبات · مساحة مزود الخدمة")}
              </span>
              <h1 className={styles.pageTitle}>{t("Professional Operations", "إدارة الأعمال والخدمات")}</h1>
              <p className={styles.supportingText}>
                {t(
                  "Manage client orders, fixed-price services, custom quotations and earnings in one workspace.",
                  "إدارة طلبات العملاء والخدمات ذات السعر الثابت وعروض الأسعار والأرباح في مكان واحد."
                )}
              </p>
            </div>
            <Link href="/requests" className={styles.btnSecondary}>
              {t("Browse Marketplace", "تصفح السوق")}
            </Link>
          </div>

          {!hasToken ? (
            <div className={styles.emptyState}>
              <h2 className={styles.cardTitle}>{t("Sign in to access your Provider Workspace", "سجّل الدخول للوصول إلى مساحة مقدم الخدمة")}</h2>
              <p className={styles.supportingText} style={{ marginTop: 8 }}>
                {t(
                  "Verified Link Requests individuals and businesses manage services, quotations and payouts here.",
                  "يدير مقدمو الخدمات والشركات المعتمدة خدماتهم وعروض الأسعار والأرباح من هنا."
                )}
              </p>
              <div style={{ marginTop: 16, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
                <Link href="/signin?next=/dashboard/requests/provider" className={styles.btnPrimary}>
                  {t("Sign In", "تسجيل الدخول")}
                </Link>
                <Link href="/requests/apply" className={styles.btnSecondary}>
                  {t("Apply to Link Requests", "التقديم على لينك للطلبات")}
                </Link>
              </div>
            </div>
          ) : loading ? (
            <div className={styles.emptyState}>
              <h2 className={styles.cardTitle}>{t("Loading provider workspace", "جارٍ تحميل مساحة مقدم الخدمة")}</h2>
            </div>
          ) : (
            <>
              {errorMsg && <div className={styles.errorBanner}>{errorMsg}</div>}
              {statusMsg && <div className={styles.noticeBanner}>{statusMsg}</div>}
              {isPendingVerification && (
                <div className={styles.noticeBanner}>
                  {t(
                    `Verification status: ${profile.application_status}. Your services become discoverable once staff verification is approved.`,
                    `حالة التوثيق: ${profile.application_status}. ستظهر خدماتك للعملاء فور اعتماد فريق الإدارة.`
                  )}
                </div>
              )}

              {/* KPI Overview Strip */}
              <div className={styles.kpiGrid}>
                <div className={styles.kpiCard}>
                  <div className={styles.kpiLabel}>{t("Active Orders", "الطلبات")}</div>
                  <div className={styles.kpiValue}>{orders.length}</div>
                </div>
                <div className={styles.kpiCard}>
                  <div className={styles.kpiLabel}>{t("Published Services", "الخدمات")}</div>
                  <div className={styles.kpiValue}>{services.length}</div>
                </div>
                <div className={styles.kpiCard}>
                  <div className={styles.kpiLabel}>{t("Available Balance", "الرصيد المتاح")}</div>
                  <div className={styles.kpiValue}>${withdrawals?.balances?.available ?? "0.00"}</div>
                </div>
                <div className={styles.kpiCard}>
                  <div className={styles.kpiLabel}>{t("Pending Settlement", "قيد التسوية")}</div>
                  <div className={styles.kpiValue}>${withdrawals?.balances?.pending ?? "0.00"}</div>
                </div>
              </div>

              {/* Linear-style Tabs */}
              <div className={styles.workspaceTabs} role="tablist">
                {(
                  [
                    ["orders", t("Orders", "الطلبات")],
                    ["services", t("Services & Packages", "الخدمات والباقات")],
                    ["quotes", t("Quote Inbox", "طلبات التسعير")],
                    ["profile", t("Profile", "الملف الشخصي")],
                    ["earnings", t("Earnings & Payouts", "الأرباح والسحب")],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => setTab(k)}
                    className={`${styles.workspaceTab} ${tab === k ? styles.workspaceTabActive : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === "orders" && (
                <div className={styles.stackSm}>
                  {orders.length === 0 ? (
                    <div className={styles.emptyState}>
                      <h3 className={styles.cardTitle}>{t("No client orders yet", "لا توجد طلبات عملاء حتى الآن")}</h3>
                      <p className={styles.supportingText} style={{ marginTop: 8 }}>
                        {t("Incoming fixed-price orders and accepted custom quotations will appear here.", "ستظهر هنا الطلبات الواردة وعروض الأسعار المقبولة.")}
                      </p>
                    </div>
                  ) : (
                    orders.map((ord) => (
                      <div key={ord.id} className={styles.surfaceCard} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                        <div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                            <strong>{ord.title_snapshot}</strong>
                            <span className={`${styles.statusBadge} ${styles.statusBadgeGreen}`}>{ord.order_status}</span>
                          </div>
                          <div className={styles.supportingText} style={{ marginTop: 4 }}>
                            {ord.customer_name} · ${ord.gross_amount_usd} USD · {ord.payment_status}
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {ord.order_status === "REQUESTED" && (
                            <>
                              <button
                                type="button"
                                className={styles.btnPrimary}
                                onClick={async () => {
                                  const tk = getAuthToken();
                                  if (!tk) return;
                                  await respondProviderOrder(tk, ord.id, true);
                                  loadAll();
                                }}
                              >
                                {t("Accept", "قبول")}
                              </button>
                              <button
                                type="button"
                                className={styles.btnDanger}
                                onClick={async () => {
                                  const tk = getAuthToken();
                                  if (!tk) return;
                                  await respondProviderOrder(tk, ord.id, false);
                                  loadAll();
                                }}
                              >
                                {t("Decline", "رفض")}
                              </button>
                            </>
                          )}
                          {ord.order_status === "DELIVERED" && (
                            <button
                              type="button"
                              className={styles.btnSecondary}
                              onClick={async () => {
                                const tk = getAuthToken();
                                if (!tk) return;
                                try {
                                  await requestOrderIntervention(tk, ord.id, "7 days elapsed without customer response");
                                  setStatusMsg(t("Staff intervention requested", "تم إرسال طلب تدخل الإدارة"));
                                  loadAll();
                                } catch (err) {
                                  setErrorMsg(err instanceof Error ? err.message : t("Intervention request failed", "تعذر طلب التدخل"));
                                }
                              }}
                            >
                              {t("Request 7-Day Intervention", "طلب تدخل (٧ أيام)")}
                            </button>
                          )}
                          <Link href={`/requests/orders/${ord.id}`} className={styles.btnSecondary}>
                            {t("Open Workspace", "فتح مساحة المشروع")}
                          </Link>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === "services" && (
                <div className={styles.twoColGrid}>
                  <form onSubmit={handleCreateService} className={`${styles.surfaceCard} ${styles.stackSm}`}>
                    <h2 className={styles.sectionTitle}>{t("Publish Fixed-Price Service", "نشر خدمة بسعر ثابت")}</h2>
                    <select className={styles.select} value={svcCat} onChange={(e) => setSvcCat(e.target.value)}>
                      {categories.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {isArabic ? c.name_ar : c.name_en}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      className={styles.input}
                      placeholder={t("Service title", "عنوان الخدمة")}
                      value={svcTitle}
                      onChange={(e) => setSvcTitle(e.target.value)}
                    />
                    <textarea
                      required
                      className={styles.textarea}
                      placeholder={t("Scope & deliverables", "النطاق والمخرجات")}
                      value={svcDesc}
                      onChange={(e) => setSvcDesc(e.target.value)}
                    />
                    <div className={styles.twoColGrid}>
                      <input type="number" min="1" required className={styles.input} value={svcPrice} onChange={(e) => setSvcPrice(e.target.value)} placeholder="USD" />
                      <input type="number" min="1" required className={styles.input} value={svcDays} onChange={(e) => setSvcDays(e.target.value)} placeholder={t("Days", "الأيام")} />
                    </div>
                    <button type="submit" className={styles.btnPrimary}>
                      {t("Publish Service", "نشر الخدمة")}
                    </button>
                  </form>

                  <form onSubmit={handleCreatePackage} className={`${styles.surfaceCard} ${styles.stackSm}`}>
                    <h2 className={styles.sectionTitle}>{t("Add Tiered Package", "إضافة باقة خدمة")}</h2>
                    <select className={styles.select} value={pkgSvcId} onChange={(e) => setPkgSvcId(e.target.value)}>
                      {services.length === 0 ? (
                        <option value="">{t("Publish a service first", "انشر خدمة أولاً")}</option>
                      ) : (
                        services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))
                      )}
                    </select>
                    <input
                      type="text"
                      required
                      className={styles.input}
                      placeholder={t("Package name (e.g. Standard, Premium)", "اسم الباقة")}
                      value={pkgName}
                      onChange={(e) => setPkgName(e.target.value)}
                    />
                    <input
                      type="number"
                      min="1"
                      required
                      className={styles.input}
                      placeholder={t("Package price (USD)", "سعر الباقة (دولار)")}
                      value={pkgPrice}
                      onChange={(e) => setPkgPrice(e.target.value)}
                    />
                    <button type="submit" className={styles.btnSecondary} disabled={services.length === 0}>
                      {t("Add Package", "إضافة باقة")}
                    </button>
                  </form>
                </div>
              )}

              {tab === "quotes" && (
                <div className={styles.stackSm}>
                  {quotes.length === 0 ? (
                    <div className={styles.emptyState}>
                      <h3 className={styles.cardTitle}>{t("No custom quotation requests yet", "لا توجد طلبات تسعير مخصصة حالياً")}</h3>
                      <p className={styles.supportingText} style={{ marginTop: 8 }}>
                        {t("When customers request a custom scope for one of your services, it will appear here.", "عند إرسال عميل طلب تسعير مخصص لأحد خدماتك سيظهر هنا.")}
                      </p>
                    </div>
                  ) : (
                    quotes.map((q) => (
                      <div key={q.id} className={styles.surfaceCard} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                        <div>
                          <strong>{q.title}</strong> · ${q.budget_usd} · <span className={styles.statusBadge}>{q.status}</span>
                          <p className={styles.supportingText} style={{ marginTop: 6 }}>{q.description}</p>
                        </div>
                        <button
                          type="button"
                          className={styles.btnPrimary}
                          onClick={async () => {
                            const tk = getAuthToken();
                            if (!tk) return;
                            await sendProviderQuotationOffer(tk, q.id, {
                              amount_usd: q.budget_usd,
                              delivery_days: 7,
                              included_revisions: 2,
                              scope_summary: q.title,
                            });
                            setStatusMsg(t("Quotation offer sent to customer", "تم إرسال عرض السعر للعميل"));
                            loadAll();
                          }}
                        >
                          {t("Send Matching Offer", "إرسال عرض بالسعر المقترح")}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === "profile" && (
                <form onSubmit={handleSaveProfile} className={`${styles.surfaceCard} ${styles.stackSm}`} style={{ maxWidth: 640 }}>
                  <h2 className={styles.sectionTitle}>{t("Professional Profile", "الملف الاحترافي")}</h2>
                  <input type="text" required className={styles.input} placeholder={t("Display name", "الاسم المهني")} value={dispName} onChange={(e) => setDispName(e.target.value)} />
                  <select className={styles.select} value={provType} onChange={(e) => setProvType(e.target.value)}>
                    <option value="INDIVIDUAL">{t("Individual Specialist", "مستقل")}</option>
                    <option value="BUSINESS">{t("Registered Business", "شركة")}</option>
                  </select>
                  <input type="text" className={styles.input} placeholder={t("Professional headline", "العنوان المهني")} value={headline} onChange={(e) => setHeadline(e.target.value)} />
                  <button type="submit" className={styles.btnPrimary}>
                    {t("Save Profile", "حفظ الملف")}
                  </button>
                </form>
              )}

              {tab === "earnings" && (
                <div className={styles.twoColGrid}>
                  <div className={styles.surfaceCard}>
                    <h2 className={styles.sectionTitle} style={{ marginBottom: 12 }}>{t("Historical Ledger Balances (Legacy Orders)", "الأرصدة المالية السابقة (الطلبات القديمة)")}</h2>
                    <div className={styles.stackSm}>
                      <div>{t("Available for Withdrawal", "المتاح للسحب")}: <strong>${withdrawals?.balances?.available ?? "0.00"} USD</strong></div>
                      <div>{t("Pending (3-Day Settlement Hold)", "قيد التسوية (٣ أيام)")}: <strong>${withdrawals?.balances?.pending ?? "0.00"} USD</strong></div>
                      <div>{t("Reserved in Pending Withdrawals", "محجوز لطلبات السحب")}: <strong>${withdrawals?.balances?.reserved ?? "0.00"} USD</strong></div>
                    </div>
                  </div>
                  <form onSubmit={handleWithdrawal} className={`${styles.surfaceCard} ${styles.stackSm}`}>
                    <h2 className={styles.sectionTitle}>{t("Request Withdrawal ($25 Min)", "طلب سحب (الحد الأدنى ٢٥$)")}</h2>
                    <input type="number" min="25" step="0.01" required className={styles.input} value={withdrawAmt} onChange={(e) => setWithdrawAmt(e.target.value)} />
                    <button type="submit" className={styles.btnPrimary}>
                      {t("Submit Withdrawal", "تقديم طلب السحب")}
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
