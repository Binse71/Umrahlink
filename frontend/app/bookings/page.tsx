"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import {
  DivisionIcon,
  EmptyStateBox,
  WorkspaceHeader,
  WorkspaceTabs,
  type DivisionKey,
} from "@/components/workspace/WorkspacePrimitives";
import ws from "@/components/workspace/workspace.module.css";
import {
  Booking,
  fetchCustomerOverview,
  fetchProviderOverview,
  getErrorMessage,
  getMe,
  initializeStripePayment,
  listMyBookings,
  verifyStripePayment,
} from "@/lib/api";
import { getAuthToken, setStoredUser } from "@/lib/auth-client";
import { resolveBookingDisplayReference } from "@/lib/booking-reference";
import { withLocale } from "@/lib/i18n";

type DivisionTab = "ALL" | DivisionKey;

function formatStatusLabel(value: string): string {
  const cleaned = (value || "").replaceAll("_", " ").toLowerCase();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function formatPaymentStatus(value: string, locale: "en" | "ar"): string {
  const s = (value || "").toUpperCase();
  if (s === "DIRECT_ARRANGEMENT" || s === "DIRECT_PAYMENT") {
    return withLocale(locale, "Direct payment", "دفع مباشر");
  }
  if (s === "PAID" || s === "HELD" || s === "RELEASED") {
    return withLocale(locale, "Paid", "مدفوع");
  }
  if (s === "REFUNDED") {
    return withLocale(locale, "Refunded", "مسترد");
  }
  if (s === "FAILED") {
    return withLocale(locale, "Payment failed", "فشل الدفع");
  }
  return withLocale(locale, "Awaiting payment", "بانتظار الدفع");
}

export default function UnifiedBookingsPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);

  const [divisionTab, setDivisionTab] = useState<DivisionTab>("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [workspaceMode, setWorkspaceMode] = useState<"CUSTOMER" | "PROVIDER">("CUSTOMER");
  const [userId, setUserId] = useState<number | null>(null);

  const [umrahBookings, setUmrahBookings] = useState<Booking[]>([]);
  const [learnLessons, setLearnLessons] = useState<any[]>([]);
  const [requestOrders, setRequestOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      router.replace("/signin?next=/bookings");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const me = await getMe(token);
      setStoredUser(me);
      setUserId(me.id);
      const mode: "CUSTOMER" | "PROVIDER" =
        me.active_workspace_mode === "PROVIDER" ? "PROVIDER" : "CUSTOMER";
      setWorkspaceMode(mode);

      const bookingResp = await listMyBookings(token);
      const allUmrah = bookingResp.results || [];
      setUmrahBookings(
        mode === "PROVIDER"
          ? allUmrah.filter((b) => b.provider_user_id === me.id)
          : allUmrah.filter((b) => b.customer === me.id)
      );

      if (mode === "CUSTOMER") {
        const custOv = await fetchCustomerOverview(token).catch(() => null);
        setLearnLessons(custOv?.learn_bookings || []);
        setRequestOrders(custOv?.request_orders || []);
      } else {
        const provOv = await fetchProviderOverview(token).catch(() => null);
        const recent = provOv?.recent_activity || [];
        setLearnLessons(recent.filter((r) => r.division === "LEARN"));
        setRequestOrders(recent.filter((r) => r.division === "REQUESTS"));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const filteredUmrah = useMemo(() => {
    if (statusFilter === "ALL") return umrahBookings;
    return umrahBookings.filter((b) => b.status === statusFilter);
  }, [umrahBookings, statusFilter]);

  async function handleQuickPay(booking: Booking) {
    const token = getAuthToken();
    if (!token) return;
    setActionLoading(`pay-${booking.id}`);
    setError(null);
    setMessage(null);
    try {
      const res = await initializeStripePayment(token, booking.id, { payment_method: "CARD" });
      if (res.redirect_url) {
        window.location.href = res.redirect_url;
        return;
      }
      setMessage(t("Payment session initialized", "تم تجهيز جلسة الدفع"));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(null);
    }
  }

  async function handleQuickVerify(booking: Booking) {
    const token = getAuthToken();
    if (!token || !booking.payment_reference) return;
    setActionLoading(`verify-${booking.id}`);
    setError(null);
    setMessage(null);
    try {
      await verifyStripePayment(token, booking.id, { order_tracking_id: booking.payment_reference });
      setMessage(t("Payment verified", "تم التحقق من الدفع"));
      await loadBookings();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(null);
    }
  }

  const showUmrah = divisionTab === "ALL" || divisionTab === "UMRAH";
  const showLearn = divisionTab === "ALL" || divisionTab === "LEARN";
  const showRequests = divisionTab === "ALL" || divisionTab === "REQUESTS";
  const isEmptyAll =
    (!showUmrah || filteredUmrah.length === 0) &&
    (!showLearn || learnLessons.length === 0) &&
    (!showRequests || requestOrders.length === 0);

  return (
    <div className="app-shell">
      <AppTopNav />
      <main className={ws.wsNarrow}>
        <WorkspaceHeader
          backHref={workspaceMode === "PROVIDER" ? "/dashboard/provider" : "/dashboard/customer"}
          backLabel={
            workspaceMode === "PROVIDER"
              ? t("Provider workspace", "مساحة عمل المزود")
              : t("Customer workspace", "مساحة العميل")
          }
          title={
            workspaceMode === "PROVIDER"
              ? t("Incoming bookings and orders", "الحجوزات والطلبات الواردة")
              : t("Your bookings and orders", "حجوزاتك وطلباتك")
          }
          subtitle={
            workspaceMode === "PROVIDER"
              ? t("Manage bookings, lessons and client orders across your divisions", "إدارة الحجوزات والدروس وطلبات العملاء عبر أقسامك")
              : t("Track your Umrah services, lessons and professional orders in one place", "تتبع خدمات العمرة ودروسك وطلباتك الاحترافية في مكان واحد")
          }
          actions={
            workspaceMode === "CUSTOMER" ? (
              <Link href="/marketplace" className={ws.wsBtnPrimary}>
                {t("Explore services", "استكشف الخدمات")}
              </Link>
            ) : undefined
          }
        />

        <WorkspaceTabs<DivisionTab>
          active={divisionTab}
          onChange={setDivisionTab}
          tabs={[
            { id: "ALL", label: t("All divisions", "جميع الأقسام") },
            { id: "UMRAH", label: t("Umrah Services", "خدمات العمرة") },
            { id: "LEARN", label: t("Link Learn", "لينك للتعلّم") },
            { id: "REQUESTS", label: t("Link Requests", "لينك للطلبات") },
          ]}
        />

        {showUmrah ? (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
            {[
              { id: "ALL", en: "All statuses", ar: "كل الحالات" },
              { id: "REQUESTED", en: "Requested", ar: "قيد الطلب" },
              { id: "ACCEPTED", en: "Accepted", ar: "مقبول" },
              { id: "IN_PROGRESS", en: "In progress", ar: "قيد التنفيذ" },
              { id: "COMPLETED", en: "Completed", ar: "مكتمل" },
              { id: "CANCELLED", en: "Cancelled", ar: "ملغى" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatusFilter(item.id)}
                className={`${ws.wsChip} ${statusFilter === item.id ? ws.wsChipSelected : ""}`}
              >
                {withLocale(locale, item.en, item.ar)}
              </button>
            ))}
          </div>
        ) : null}

        {message ? <div className={ws.wsAlertSuccess}>{message}</div> : null}
        {error ? <div className={ws.wsAlertError}>{error}</div> : null}

        {loading ? (
          <div className={ws.wsCard}>{t("Loading your activity...", "جاري تحميل نشاطك...")}</div>
        ) : isEmptyAll ? (
          <EmptyStateBox
            title={
              workspaceMode === "PROVIDER"
                ? t("No incoming bookings or orders yet", "لا توجد حجوزات أو طلبات واردة حتى الآن")
                : t("No bookings or orders yet", "لا توجد حجوزات أو طلبات حتى الآن")
            }
            description={
              workspaceMode === "PROVIDER"
                ? t("Approved services and lessons will appear here once customers book with you", "ستظهر هنا الحجوزات والدروس بمجرد حجز العملاء لخدماتك")
                : t("Browse Umrah Services, Link Learn or Link Requests to get started", "تصفح خدمات العمرة أو لينك للتعلّم أو لينك للطلبات للبدء")
            }
            action={
              workspaceMode === "CUSTOMER" ? (
                <Link href="/marketplace" className={ws.wsBtnPrimary}>
                  {t("Browse marketplace", "تصفح السوق")}
                </Link>
              ) : (
                <Link href="/dashboard/provider" className={ws.wsBtnSecondary}>
                  {t("Open Provider workspace", "فتح مساحة عمل المزود")}
                </Link>
              )
            }
          />
        ) : (
          <div className={ws.wsStack}>
            {showUmrah &&
              filteredUmrah.map((booking) => (
                <article key={`umrah-${booking.id}`} className={ws.wsCard}>
                  <div className={ws.wsCardRow} style={{ alignItems: "flex-start" }}>
                    <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                      <span className={ws.wsIconBox}>
                        <DivisionIcon division="UMRAH" size={18} />
                      </span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 15 }}>{booking.service_title}</div>
                        <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                          {t("Umrah Services", "خدمات العمرة")} · {resolveBookingDisplayReference(booking)} · {booking.total_amount} {booking.service_currency}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <span className={`${ws.wsBadge} ${ws.wsBadgeDraft}`}>{formatStatusLabel(booking.status)}</span>
                      <span className={`${ws.wsBadge} ${ws.wsBadgeApproved}`}>{formatPaymentStatus(booking.escrow_status, locale)}</span>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
                    <Link href={`/bookings/${booking.id}`} className={ws.wsBtnSecondary}>
                      {t("View details", "عرض التفاصيل")}
                    </Link>
                    {workspaceMode === "CUSTOMER" &&
                    booking.customer === userId &&
                    booking.pricing_policy_version !== "v3_free_direct" &&
                    !["CANCELLED", "REJECTED", "COMPLETED"].includes(booking.status) &&
                    ["UNPAID", "FAILED"].includes(booking.escrow_status) ? (
                      <button
                        type="button"
                        className={ws.wsBtnPrimary}
                        onClick={() => void handleQuickPay(booking)}
                        disabled={actionLoading === `pay-${booking.id}`}
                      >
                        {actionLoading === `pay-${booking.id}` ? t("Opening...", "جاري الفتح...") : t("Pay now", "ادفع الآن")}
                      </button>
                    ) : null}
                    {workspaceMode === "CUSTOMER" &&
                    booking.customer === userId &&
                    booking.payment_reference &&
                    ["UNPAID", "FAILED"].includes(booking.escrow_status) ? (
                      <button
                        type="button"
                        className={ws.wsBtnSecondary}
                        onClick={() => void handleQuickVerify(booking)}
                        disabled={actionLoading === `verify-${booking.id}`}
                      >
                        {actionLoading === `verify-${booking.id}` ? t("Checking...", "جاري التحقق...") : t("Verify payment", "تحقق من الدفع")}
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}

            {showLearn &&
              learnLessons.map((item, idx) => (
                <article key={`learn-${item.id}-${idx}`} className={ws.wsCard}>
                  <div className={ws.wsCardRow}>
                    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                      <span className={ws.wsIconBox}>
                        <DivisionIcon division="LEARN" size={18} />
                      </span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 15 }}>{item.offer_title || item.title}</div>
                        <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                          {t("Link Learn", "لينك للتعلّم")} · ${item.gross_amount_usd || item.amount} USD
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      <span className={`${ws.wsBadge} ${ws.wsBadgeDraft}`}>
                        {formatStatusLabel(item.booking_status || item.status)}
                      </span>
                      <Link href={`/learn/lessons/${item.id}`} className={ws.wsBtnSecondary}>
                        {t("Open", "فتح")}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}

            {showRequests &&
              requestOrders.map((item, idx) => (
                <article key={`req-${item.id}-${idx}`} className={ws.wsCard}>
                  <div className={ws.wsCardRow}>
                    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                      <span className={ws.wsIconBox}>
                        <DivisionIcon division="REQUESTS" size={18} />
                      </span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 15 }}>{item.title}</div>
                        <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                          {t("Link Requests", "لينك للطلبات")} · ${item.gross_amount_usd || item.amount} USD
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      <span className={`${ws.wsBadge} ${ws.wsBadgeDraft}`}>
                        {formatStatusLabel(item.order_status || item.status)}
                      </span>
                      <Link href={`/requests/orders/${item.id}`} className={ws.wsBtnSecondary}>
                        {t("Open order", "فتح الطلب")}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
          </div>
        )}
      </main>
    </div>
  );
}
