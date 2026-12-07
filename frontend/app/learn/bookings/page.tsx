"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import {
  LearnBooking,
  LearnPackagePurchase,
  cancelLearnBooking,
  fetchStudentBookings,
  fetchStudentPackages,
  initiateLearnBookingCheckout,
  initiateLearnPackageCheckout,
  respondLearnReschedule,
} from "@/lib/learn-api";
import styles from "../learn.module.css";

export default function StudentLearnBookingsPage() {
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const isArabic = locale === "ar";

  const [bookings, setBookings] = useState<LearnBooking[]>([]);
  const [packages, setPackages] = useState<LearnPackagePurchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setErrorMsg(t("Please sign in to view your Link Learn bookings.", "يرجى تسجيل الدخول لعرض حجوزات لينك للتعلّم."));
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const [bData, pData] = await Promise.all([
        fetchStudentBookings(token),
        fetchStudentPackages(token),
      ]);
      setBookings(bData);
      setPackages(pData);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load bookings.");
    } finally {
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handlePayBooking(bookingId: number) {
    const token = getAuthToken();
    if (!token) return;
    setBusyId(bookingId);
    setErrorMsg("");
    try {
      const res = await initiateLearnBookingCheckout(token, bookingId, "CARD");
      if (res.checkout_url) {
        window.location.href = res.checkout_url;
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to start checkout.");
      setBusyId(null);
    }
  }

  async function handlePayPackage(pkgId: number) {
    const token = getAuthToken();
    if (!token) return;
    setBusyId(pkgId);
    setErrorMsg("");
    try {
      const res = await initiateLearnPackageCheckout(token, pkgId, "CARD");
      if (res.checkout_url) {
        window.location.href = res.checkout_url;
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to start package checkout.");
      setBusyId(null);
    }
  }

  async function handleCancelBooking(bookingId: number) {
    const token = getAuthToken();
    if (!token) return;
    setBusyId(bookingId);
    setErrorMsg("");
    setActionMsg("");
    try {
      await cancelLearnBooking(token, bookingId, "Cancelled by student");
      setActionMsg(t("Booking cancelled.", "تم إلغاء الحجز."));
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to cancel booking.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRescheduleResponse(rescheduleId: number, accept: boolean) {
    const token = getAuthToken();
    if (!token) return;
    setErrorMsg("");
    try {
      await respondLearnReschedule(token, rescheduleId, accept);
      setActionMsg(accept ? t("Reschedule accepted.", "تم قبول إعادة الجدولة.") : t("Reschedule declined.", "تم رفض إعادة الجدولة."));
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to respond to reschedule.");
    }
  }

  return (
    <div className={styles.learnShell} dir={isArabic ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={styles.sectionCompact}>
        <div style={{ padding: "36px 0 64px", maxWidth: 980, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
            <div>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#06452F", textTransform: "uppercase" }}>
                {t("Link Learn", "لينك للتعلّم")}
              </p>
              <h1 style={{ margin: "6px 0 4px", fontSize: 30, color: "#1D1D1F" }}>
                {t("My Lessons & Packages", "دروسي وباقاتي")}
              </h1>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/dashboard/learn/student" className={styles.btnSecondary}>
                {t("Student Workspace", "مساحة الطالب")}
              </Link>
              <Link href="/learn/teachers" className={styles.btnPrimary}>
                {t("Find a Teacher", "ابحث عن معلم")}
              </Link>
            </div>
          </div>

          {errorMsg ? (
            <div className={styles.stepCard} style={{ marginBottom: 16, borderColor: "#FCA5A5" }}>
              <p style={{ margin: 0, color: "#991B1B" }}>{errorMsg}</p>
            </div>
          ) : null}
          {actionMsg ? (
            <div className={styles.stepCard} style={{ marginBottom: 16, borderColor: "#86EFAC" }}>
              <p style={{ margin: 0, color: "#06452F", fontWeight: 600 }}>{actionMsg}</p>
            </div>
          ) : null}

          {loading ? (
            <div className={styles.stepCard}>{t("Loading your lessons...", "جارٍ تحميل دروسك...")}</div>
          ) : (
            <div style={{ display: "grid", gap: 28 }}>
              <section>
                <h2 style={{ fontSize: 20, color: "#1D1D1F", marginBottom: 12 }}>
                  {t("Lesson Bookings", "حجوزات الدروس")} ({bookings.length})
                </h2>
                {bookings.length === 0 ? (
                  <div className={styles.stepCard}>
                    <p style={{ margin: 0, color: "#52525B" }}>
                      {t("You have no Link Learn lesson bookings yet.", "لا توجد لديك حجوزات دروس في لينك للتعلّم حتى الآن.")}
                    </p>
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 14 }}>
                    {bookings.map((b) => {
                      const pendingReschedule = (b.reschedule_requests || []).find(
                        (r) => r.status === "PENDING" && r.requested_by_role === "TEACHER"
                      );
                      return (
                        <div key={b.id} className={styles.stepCard}>
                          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                            <div>
                              <h3 style={{ margin: "0 0 4px", fontSize: 18, color: "#1D1D1F" }}>
                                {b.offer_title_snapshot}
                              </h3>
                              <p style={{ margin: 0, fontSize: 14, color: "#52525B" }}>
                                {t("Teacher:", "المعلم:")} <strong>{b.teacher_name}</strong> ·{" "}
                                {new Date(b.start_utc).toLocaleString()} ({b.duration_minutes} {t("min", "دقيقة")})
                              </p>
                              <p style={{ margin: "6px 0 0", fontSize: 13, color: "#6B7280" }}>
                                {b.is_trial && Number(b.gross_amount_usd) === 0
                                  ? t("Free Trial", "درس تجريبي مجاني")
                                  : b.is_trial
                                    ? `${t("Trial Lesson", "درس تجريبي")} · $${b.gross_amount_usd} USD`
                                    : `$${b.gross_amount_usd} USD`}{" "}
                                ·{" "}
                                {b.booking_status === "REQUESTED"
                                  ? t("Requested", "تم إرسال الطلب")
                                  : b.booking_status === "ACCEPTED_AWAITING_PAYMENT"
                                    ? t("Accepted", "مقبول")
                                    : b.booking_status === "CONFIRMED"
                                      ? t("Confirmed", "مؤكد")
                                      : b.booking_status === "COMPLETED"
                                        ? t("Completed", "مكتمل")
                                        : b.booking_status === "CANCELLED"
                                          ? t("Cancelled", "ملغى")
                                          : b.booking_status}
                                {b.payment_status === "DIRECT_PAYMENT"
                                  ? ` · ${t("Direct payment", "دفع مباشر")}`
                                  : ""}
                              </p>
                            </div>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                              {b.booking_status === "ACCEPTED_AWAITING_PAYMENT" && b.payment_status !== "DIRECT_PAYMENT" ? (
                                <button
                                  type="button"
                                  onClick={() => handlePayBooking(b.id)}
                                  disabled={busyId === b.id}
                                  className={styles.btnPrimary}
                                >
                                  {t("Pay Now", "ادفع الآن")}
                                </button>
                              ) : null}
                              {(b.booking_status === "CONFIRMED" || b.booking_status === "COMPLETED") ? (
                                <Link href={`/learn/lessons/${b.id}`} className={styles.btnPrimary}>
                                  {t("Open Classroom", "فتح الفصل")}
                                </Link>
                              ) : null}
                              {["REQUESTED", "ACCEPTED_AWAITING_PAYMENT", "CONFIRMED"].includes(b.booking_status) ? (
                                <button
                                  type="button"
                                  onClick={() => handleCancelBooking(b.id)}
                                  disabled={busyId === b.id}
                                  style={{
                                    padding: "8px 14px",
                                    borderRadius: 10,
                                    border: "1px solid #D1D5DB",
                                    background: "#FFFFFF",
                                    color: "#1D1D1F",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                  }}
                                >
                                  {t("Cancel", "إلغاء")}
                                </button>
                              ) : null}
                            </div>
                          </div>
                          {pendingReschedule ? (
                            <div
                              style={{
                                marginTop: 12,
                                padding: 12,
                                borderRadius: 10,
                                background: "#F5F5F7",
                                display: "flex",
                                justifyContent: "space-between",
                                flexWrap: "wrap",
                                gap: 10,
                                alignItems: "center",
                              }}
                            >
                              <span style={{ fontSize: 13 }}>
                                {t("Teacher proposed new time:", "اقترح المعلم وقتاً جديداً:")}{" "}
                                <strong>{new Date(pendingReschedule.proposed_start_utc).toLocaleString()}</strong>
                              </span>
                              <div style={{ display: "flex", gap: 8 }}>
                                <button
                                  type="button"
                                  onClick={() => handleRescheduleResponse(pendingReschedule.id, true)}
                                  className={styles.btnPrimary}
                                >
                                  {t("Accept", "قبول")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRescheduleResponse(pendingReschedule.id, false)}
                                  style={{
                                    padding: "8px 12px",
                                    borderRadius: 10,
                                    border: "1px solid #D1D5DB",
                                    background: "#FFFFFF",
                                    cursor: "pointer",
                                  }}
                                >
                                  {t("Decline", "رفض")}
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section>
                <h2 style={{ fontSize: 20, color: "#1D1D1F", marginBottom: 12 }}>
                  {t("Lesson Packages (No Fixed Expiration)", "باقات الدروس (بدون انتهاء صلاحية محدد)")} ({packages.length})
                </h2>
                {packages.length === 0 ? (
                  <div className={styles.stepCard}>
                    <p style={{ margin: 0, color: "#52525B" }}>
                      {t("No lesson packages purchased yet.", "لم تقم بشراء أي باقات دروس بعد.")}
                    </p>
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 14 }}>
                    {packages.map((p) => (
                      <div key={p.id} className={styles.stepCard}>
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                          <div>
                            <h3 style={{ margin: "0 0 4px", fontSize: 18, color: "#1D1D1F" }}>
                              {p.offer_title_snapshot}
                            </h3>
                            <p style={{ margin: 0, fontSize: 14, color: "#52525B" }}>
                              {t("Teacher:", "المعلم:")} <strong>{p.teacher_name}</strong> · ${p.original_package_price_usd} USD ·{" "}
                              {p.status === "ACTIVE"
                                ? t("Active", "نشطة")
                                : p.status === "PENDING_PAYMENT"
                                  ? t("Pending arrangement", "بانتظار الترتيب")
                                  : p.status}
                            </p>
                            <p style={{ margin: "6px 0 0", fontSize: 13, color: "#06452F", fontWeight: 600 }}>
                              {t("Available:", "المتاح:")} {p.balances?.available ?? 0} ·{" "}
                              {t("Reserved:", "المحجوز:")} {p.balances?.reserved ?? 0} ·{" "}
                              {t("Completed:", "المكتمل:")} {p.balances?.redeemed ?? 0} ·{" "}
                              {t("No fixed expiration", "بدون انتهاء صلاحية محدد")}
                            </p>
                          </div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            {p.status === "PENDING_PAYMENT" && p.payment_status !== "DIRECT_PAYMENT" ? (
                              <button
                                type="button"
                                onClick={() => handlePayPackage(p.id)}
                                disabled={busyId === p.id}
                                className={styles.btnPrimary}
                              >
                                {t("Pay for Package", "ادفع للباقة")}
                              </button>
                            ) : p.status === "PENDING_PAYMENT" ? (
                              <span style={{ fontSize: 12, color: "#6b7280", fontWeight: 600 }}>
                                {t("Arrange payment directly with teacher to activate", "رتّب الدفع مباشرة مع المعلم لتفعيل الباقة")}
                              </span>
                            ) : null}
                            {p.status === "ACTIVE" && (p.balances?.available ?? 0) > 0 ? (
                              <Link href={`/learn/teachers/${p.teacher_id}?package_id=${p.id}`} className={styles.btnPrimary}>
                                {t("Schedule from Package", "جدولة درس من الباقة")}
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
