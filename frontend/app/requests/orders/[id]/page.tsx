"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { DirectPaymentNotice } from "@/components/DirectPaymentNotice";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken, getStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath } from "@/lib/navigation";
import {
  approveRequestOrder,
  createOrderMilestone,
  deliverProviderOrder,
  fetchOrderMessages,
  fetchRequestOrderDetail,
  initiateRequestOrderCheckout,
  requestOrderRevision,
  sendOrderMessage,
  submitOrderReview,
  toggleOrderMilestone,
} from "@/lib/requests-api";
import styles from "../../requests.module.css";

function RequestOrderWorkspaceInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);
  const isArabic = locale === "ar";

  const [order, setOrder] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [revisionReason, setRevisionReason] = useState("");
  const [deliverSummary, setDeliverSummary] = useState("");
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [reviewRating, setReviewRating] = useState("5");
  const [reviewComment, setReviewComment] = useState("");
  const [msgText, setMsgText] = useState("");

  const currentUser = getStoredUser();

  const loadOrder = useCallback(async () => {
    const token = getAuthToken();
    if (!token || !params?.id) {
      setErrorMsg(t("Please sign in to access this project workspace", "يرجى تسجيل الدخول للوصول إلى مساحة المشروع"));
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const ord = await fetchRequestOrderDetail(token, params.id);
      setOrder(ord);
      if (ord.payment_status === "PAID") {
        const msgs = await fetchOrderMessages(token, params.id).catch(() => []);
        setMessages(msgs);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Unable to load order", "تعذر تحميل الطلب"));
    } finally {
      setLoading(false);
    }
  }, [params?.id, t]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const isCustomer = Boolean(order && currentUser && Number(currentUser.id) === Number(order.customer_id));
  const isProvider = Boolean(
    order &&
      currentUser &&
      !isCustomer &&
      (order.provider_user_id
        ? Number(currentUser.id) === Number(order.provider_user_id)
        : currentUser.active_workspace_mode === "PROVIDER")
  );
  const messagingUnlocked = Boolean(
    order &&
      (order.payment_status === "PAID" ||
        (order.payment_status === "DIRECT_PAYMENT" && !["REQUESTED", "REJECTED", "CANCELLED"].includes(order.order_status)))
  );

  async function handleCheckout() {
    const token = getAuthToken();
    if (!token || !order) return;
    try {
      const res = await initiateRequestOrderCheckout(token, order.id);
      if (res.checkout_url) window.location.href = res.checkout_url;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Checkout failed", "تعذر بدء الدفع"));
    }
  }

  async function handleApprove() {
    const token = getAuthToken();
    if (!token || !order) return;
    try {
      await approveRequestOrder(token, order.id);
      setStatusMsg(t("Project completion approved.", "تم اعتماد اكتمال المشروع."));
      await loadOrder();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Approval failed", "تعذر اعتماد الطلب"));
    }
  }

  async function handleRevision(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token || !order || !revisionReason.trim()) return;
    try {
      await requestOrderRevision(token, order.id, revisionReason.trim());
      setRevisionReason("");
      setStatusMsg(t("Revision requested", "تم إرسال طلب التعديل"));
      await loadOrder();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Revision request failed", "تعذر إرسال طلب التعديل"));
    }
  }

  async function handleDeliver(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token || !order || !deliverSummary.trim()) return;
    try {
      await deliverProviderOrder(token, order.id, deliverSummary.trim());
      setDeliverSummary("");
      setStatusMsg(t("Deliverable submitted for customer approval", "تم تسليم العمل بانتظار موافقة العميل"));
      await loadOrder();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Delivery failed", "تعذر تسليم العمل"));
    }
  }

  async function handleSendMsg(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token || !order || !msgText.trim()) return;
    try {
      await sendOrderMessage(token, order.id, msgText.trim());
      setMsgText("");
      await loadOrder();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Failed to send message", "تعذر إرسال الرسالة"));
    }
  }

  return (
    <div className={styles.page} dir={isArabic ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={styles.mainSection}>
        <div className={styles.container} style={{ maxWidth: 1000 }}>
          <div style={{ marginBottom: 20 }}>
            <Link
              href={resolveReturnPath(
                searchParams,
                isProvider ? "/dashboard/requests/provider" : "/requests",
                "/requests",
                `/requests/orders/${params?.id || ""}`
              )}
              className={styles.btnGhost}
            >
              {isArabic ? "→" : "←"} {isProvider ? t("Back to Provider Workspace", "العودة لمساحة مقدم الخدمة") : t("Back to Link Requests", "العودة إلى لينك للطلبات")}
            </Link>
          </div>

          {loading ? (
            <div className={styles.emptyState}>
              <h1 className={styles.cardTitle}>{t("Loading project workspace", "جارٍ تحميل مساحة المشروع")}</h1>
            </div>
          ) : !order ? (
            <div className={styles.errorBanner}>{errorMsg || t("Order not found", "الطلب غير موجود")}</div>
          ) : (
            <div className={styles.stackMd}>
              {/* Header & Role-Aware Primary Action */}
              <div className={styles.surfaceCard}>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
                  <div>
                    <span className={styles.eyebrow}>
                      <span className={styles.goldDot} aria-hidden="true" />
                      {t("Project Workspace", "مساحة المشروع")} · #{order.id}
                    </span>
                    <h1 className={styles.pageTitle}>{order.title_snapshot}</h1>
                    <p className={styles.supportingText}>
                      {t("Provider:", "مقدم الخدمة:")} <strong>{order.provider_name}</strong> · ${order.gross_amount_usd} USD ·{" "}
                      {t("Revisions:", "التعديلات:")} {order.revisions_used}/{order.included_revisions}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "start", flexWrap: "wrap" }}>
                    <span className={`${styles.statusBadge} ${styles.statusBadgeGreen}`}>{order.order_status}</span>
                    <span className={styles.statusBadge}>{order.payment_status}</span>
                  </div>
                </div>

                {order.requirements && (
                  <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid #E4E4E7" }}>
                    <div className={styles.fieldLabel}>{t("Agreed Scope & Requirements", "النطاق والمتطلبات المتفق عليها")}</div>
                    <p className={styles.supportingText} style={{ marginTop: 4 }}>{order.requirements}</p>
                  </div>
                )}

                {errorMsg && <div className={styles.errorBanner} style={{ marginTop: 16, marginBottom: 0 }}>{errorMsg}</div>}
                {statusMsg && <div className={styles.noticeBanner} style={{ marginTop: 16, marginBottom: 0 }}>{statusMsg}</div>}

                {/* Role & State-Specific Primary Controls */}
                <div className={styles.actionStrip}>
                  {isCustomer &&
                    order.order_status === "ACCEPTED_AWAITING_PAYMENT" &&
                    order.payment_status !== "DIRECT_PAYMENT" && (
                      <button type="button" className={styles.btnPrimary} onClick={handleCheckout}>
                        {t("Pay via Stripe", "الدفع عبر Stripe")}
                      </button>
                    )}
                  {isCustomer && order.order_status === "DELIVERED" && (
                    <button type="button" className={styles.btnPrimary} onClick={handleApprove}>
                      {t("Approve Completion", "اعتماد اكتمال العمل")}
                    </button>
                  )}
                  {order.order_status === "COMPLETED" && (
                    <Link href="/support-us" className={styles.btnSecondary}>
                      {t("Support Umrah Link", "ادعم عمرة لينك")}
                    </Link>
                  )}
                </div>
                {order.payment_status === "DIRECT_PAYMENT" && (
                  <div style={{ marginTop: 12 }}>
                    <DirectPaymentNotice locale={locale} compact />
                  </div>
                )}

                {order.order_status === "DELIVERED" && (
                  <p className={styles.supportingText} style={{ marginTop: 12 }}>
                    {t(
                      "Completion requires explicit customer approval. If a delivered order has no customer response for 7 days, the provider may request a staff status review.",
                      "يتطلب الاكتمال موافقة العميل الصريحة. بعد مرور 7 أيام دون رد، يمكن لمقدم الخدمة طلب مراجعة الحالة من فريق الدعم."
                    )}
                  </p>
                )}
              </div>

              <div className={styles.detailLayout}>
                <div className={styles.stackMd}>
                  {/* Deliverables */}
                  <div className={styles.surfaceCard}>
                    <h2 className={styles.sectionTitle} style={{ marginBottom: 12 }}>{t("Deliverables", "التسليمات")}</h2>
                    {Array.isArray(order.deliverables) && order.deliverables.length > 0 ? (
                      <div className={styles.stackSm}>
                        {order.deliverables.map((d: any) => (
                          <div key={d.id} style={{ borderTop: "1px solid #E4E4E7", paddingTop: 10 }}>
                            <strong>v{d.version}</strong> · {d.summary}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className={styles.supportingText}>{t("No deliverables uploaded yet.", "لم يتم رفع أي تسليمات بعد.")}</p>
                    )}

                    {isProvider && (order.order_status === "IN_PROGRESS" || order.order_status === "REVISION_REQUESTED") && (
                      <form onSubmit={handleDeliver} className={styles.stackSm} style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid #E4E4E7" }}>
                        <textarea
                          required
                          className={styles.textarea}
                          placeholder={t("Summarize the deliverable for customer review", "لخّص مخرجات التسليم لمراجعة العميل")}
                          value={deliverSummary}
                          onChange={(e) => setDeliverSummary(e.target.value)}
                        />
                        <button type="submit" className={styles.btnPrimary}>
                          {t("Submit Deliverable", "تسليم العمل")}
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Customer Revision Form */}
                  {isCustomer && order.order_status === "DELIVERED" && (
                    <form onSubmit={handleRevision} className={`${styles.surfaceCard} ${styles.stackSm}`}>
                      <h2 className={styles.sectionTitle}>{t("Request Revision", "طلب تعديل")}</h2>
                      <textarea
                        required
                        className={styles.textarea}
                        placeholder={t("Describe the adjustments needed within your agreed scope", "صف التعديلات المطلوبة ضمن نطاق العمل المتفق عليه")}
                        value={revisionReason}
                        onChange={(e) => setRevisionReason(e.target.value)}
                      />
                      <button type="submit" className={styles.btnSecondary}>
                        {t("Submit Revision Request", "إرسال طلب التعديل")}
                      </button>
                    </form>
                  )}

                  {/* Progress Milestones (Non-Payment) */}
                  <div className={styles.surfaceCard}>
                    <h2 className={styles.sectionTitle} style={{ marginBottom: 4 }}>{t("Project Milestones", "مراحل التقدم")}</h2>
                    <p className={styles.supportingText} style={{ marginBottom: 12 }}>
                      {t("Progress tracking only — milestones help both parties follow delivery stages.", "لمتابعة التقدم فقط — تساعد المراحل الطرفين على متابعة سير التسليم.")}
                    </p>
                    {Array.isArray(order.milestones) && order.milestones.length > 0 ? (
                      <div className={styles.stackSm}>
                        {order.milestones.map((m: any) => (
                          <div key={m.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, borderTop: "1px solid #E4E4E7", paddingTop: 10 }}>
                            <span style={{ textDecoration: m.is_completed ? "line-through" : "none" }}>
                              {m.is_completed ? "✓ " : "○ "}
                              {m.title}
                            </span>
                            {isProvider && (
                              <button
                                type="button"
                                className={styles.btnGhost}
                                onClick={async () => {
                                  const token = getAuthToken();
                                  if (!token) return;
                                  await toggleOrderMilestone(token, order.id, m.id);
                                  await loadOrder();
                                }}
                              >
                                {m.is_completed ? t("Reopen", "إعادة فتح") : t("Mark Done", "تم الإنجاز")}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className={styles.supportingText}>{t("No milestones added yet.", "لا توجد مراحل مضافة بعد.")}</p>
                    )}

                    {isProvider && (order.order_status === "IN_PROGRESS" || order.order_status === "REVISION_REQUESTED") && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const token = getAuthToken();
                          if (!token || !milestoneTitle.trim()) return;
                          await createOrderMilestone(token, order.id, milestoneTitle.trim());
                          setMilestoneTitle("");
                          await loadOrder();
                        }}
                        style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}
                      >
                        <input
                          type="text"
                          required
                          className={styles.input}
                          style={{ flex: "1 1 200px" }}
                          placeholder={t("Add progress milestone", "إضافة مرحلة تقدم")}
                          value={milestoneTitle}
                          onChange={(e) => setMilestoneTitle(e.target.value)}
                        />
                        <button type="submit" className={styles.btnSecondary}>
                          {t("Add", "إضافة")}
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                {/* Right Column: Messages & Review */}
                <div className={styles.stackMd}>
                  <div className={styles.surfaceCard}>
                    <h2 className={styles.sectionTitle} style={{ marginBottom: 12 }}>{t("Project Communication", "المراسلات")}</h2>
                    {!messagingUnlocked ? (
                      <p className={styles.supportingText}>
                        {t("Messaging unlocks once the provider accepts the order.", "تُفتح المراسلة بعد قبول مقدم الخدمة للطلب.")}
                      </p>
                    ) : (
                      <>
                        <div className={styles.stackSm} style={{ maxHeight: 300, overflowY: "auto", marginBottom: 12 }}>
                          {messages.length === 0 ? (
                            <p className={styles.supportingText}>{t("No messages yet.", "لا توجد رسائل بعد.")}</p>
                          ) : (
                            messages.map((m) => (
                              <div key={m.id} style={{ background: "#F5F5F7", padding: 12, borderRadius: 10 }}>
                                <strong style={{ fontSize: 13 }}>{m.sender_name}</strong>
                                <div style={{ fontSize: 14, marginTop: 4 }}>{m.body}</div>
                              </div>
                            ))
                          )}
                        </div>
                        <form onSubmit={handleSendMsg} style={{ display: "flex", gap: 8 }}>
                          <input
                            type="text"
                            required
                            className={styles.input}
                            placeholder={t("Write a project message", "اكتب رسالة ضمن المشروع")}
                            value={msgText}
                            onChange={(e) => setMsgText(e.target.value)}
                          />
                          <button type="submit" className={styles.btnPrimary}>
                            {t("Send", "إرسال")}
                          </button>
                        </form>
                      </>
                    )}
                  </div>

                  {isCustomer && order.order_status === "COMPLETED" && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const token = getAuthToken();
                        if (!token) return;
                        try {
                          await submitOrderReview(token, order.id, Number(reviewRating), reviewComment.trim());
                          setStatusMsg(t("Verified review submitted", "تم إرسال التقييم الموثق"));
                          setReviewComment("");
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : t("Review failed", "تعذر إرسال التقييم"));
                        }
                      }}
                      className={`${styles.surfaceCard} ${styles.stackSm}`}
                    >
                      <h2 className={styles.sectionTitle}>{t("Rate Completed Project", "تقييم المشروع المكتمل")}</h2>
                      <select className={styles.select} value={reviewRating} onChange={(e) => setReviewRating(e.target.value)}>
                        <option value="5">5 ★</option>
                        <option value="4">4 ★</option>
                        <option value="3">3 ★</option>
                        <option value="2">2 ★</option>
                        <option value="1">1 ★</option>
                      </select>
                      <textarea
                        className={styles.textarea}
                        placeholder={t("Share verified feedback on quality and timeliness", "شارك تقييمك حول الجودة والالتزام بالوقت")}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                      />
                      <button type="submit" className={styles.btnPrimary}>
                        {t("Submit Review", "إرسال التقييم")}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function RequestOrderWorkspacePage() {
  return (
    <Suspense fallback={<div className={styles.page} />}>
      <RequestOrderWorkspaceInner />
    </Suspense>
  );
}
