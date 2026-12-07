"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath } from "@/lib/navigation";
import {
  LearnClassroomData,
  checkInLearnBooking,
  completeTeacherBooking,
  fetchLearnClassroom,
  openLearnBookingDispute,
  reportLearnNoShow,
  setTeacherBookingMeetLink,
} from "@/lib/learn-api";
import styles from "../../learn.module.css";

function LearnClassroomInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const isArabic = locale === "ar";
  const backHref = resolveReturnPath(searchParams, "/learn/bookings", "/dashboard/learn/student", `/learn/lessons/${params?.id || ""}`);

  const [classroom, setClassroom] = useState<LearnClassroomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [meetInput, setMeetInput] = useState("");
  const [noShowReason, setNoShowReason] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [busy, setBusy] = useState(false);

  const loadClassroom = useCallback(async () => {
    const token = getAuthToken();
    if (!token || !params?.id) {
      setErrorMsg(t("Please sign in to enter this lesson classroom.", "يرجى تسجيل الدخول لدخول الفصل الدراسي."));
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await fetchLearnClassroom(token, params.id);
      setClassroom(data);
      if (data.meeting?.meet_url) setMeetInput(data.meeting.meet_url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Unable to load classroom.", "تعذر تحميل الفصل الدراسي."));
    } finally {
      setLoading(false);
    }
  }, [params?.id, locale]);

  useEffect(() => {
    loadClassroom();
  }, [loadClassroom]);

  async function handleJoinMeet() {
    if (!classroom) return;
    const token = getAuthToken();
    if (!token) return;
    setBusy(true);
    setErrorMsg("");
    try {
      await checkInLearnBooking(token, classroom.booking_id);
      await loadClassroom();
      if (classroom.meeting.meet_url) {
        window.open(classroom.meeting.meet_url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to check in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveMeetLink(e: FormEvent) {
    e.preventDefault();
    if (!classroom) return;
    const token = getAuthToken();
    if (!token) return;
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      await setTeacherBookingMeetLink(token, classroom.booking_id, { meet_url: meetInput.trim() });
      setStatusMsg(t("Google Meet link saved and shared with student.", "تم حفظ رابط Google Meet ومشاركته مع الطالب."));
      await loadClassroom();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save Meet link.");
    } finally {
      setBusy(false);
    }
  }

  async function handleProvisionGoogleCalendar() {
    if (!classroom) return;
    const token = getAuthToken();
    if (!token) return;
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      await setTeacherBookingMeetLink(token, classroom.booking_id, { use_google_calendar: true });
      setStatusMsg(t("Google Meet provisioned via Google Calendar.", "تم إنشاء رابط Google Meet عبر تقويم Google."));
      await loadClassroom();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to provision via Google Calendar.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmComplete() {
    if (!classroom) return;
    const token = getAuthToken();
    if (!token) return;
    setBusy(true);
    setErrorMsg("");
    try {
      await completeTeacherBooking(token, classroom.booking_id);
      setStatusMsg(t("Lesson marked as completed.", "تم تأكيد إتمام الدرس."));
      await loadClassroom();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to mark lesson complete.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReportNoShow(e: FormEvent) {
    e.preventDefault();
    if (!classroom) return;
    const token = getAuthToken();
    if (!token) return;
    setBusy(true);
    setErrorMsg("");
    try {
      await reportLearnNoShow(token, classroom.booking_id, noShowReason.trim());
      setStatusMsg(t("No-show report recorded.", "تم تسجيل بلاغ عدم الحضور."));
      await loadClassroom();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to report no-show.");
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenDispute(e: FormEvent) {
    e.preventDefault();
    if (!classroom) return;
    const token = getAuthToken();
    if (!token) return;
    setBusy(true);
    setErrorMsg("");
    try {
      await openLearnBookingDispute(token, classroom.booking_id, disputeReason.trim());
      setStatusMsg(t("Dispute opened and submitted for staff review.", "تم فتح النزاع وإحالته لمراجعة الفريق."));
      await loadClassroom();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to open dispute.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.learnShell} dir={isArabic ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={styles.sectionCompact}>
        <div style={{ padding: "36px 0 64px", maxWidth: 880, margin: "0 auto" }}>
          <div style={{ marginBottom: 20 }}>
            <Link href={backHref} style={{ color: "#06452F", fontWeight: 600, fontSize: 14 }}>
              {isArabic ? "→" : "←"} {t("Back to Link Learn Bookings", "العودة إلى حجوزات لينك للتعلّم")}
            </Link>
          </div>

          {loading ? (
            <div className={styles.stepCard}>{t("Loading classroom...", "جارٍ تحميل الفصل الدراسي...")}</div>
          ) : errorMsg && !classroom ? (
            <div className={styles.stepCard}>
              <p style={{ color: "#991B1B", margin: 0 }}>{errorMsg}</p>
            </div>
          ) : classroom ? (
            <div style={{ display: "grid", gap: 20 }}>
              <section className={styles.stepCard}>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#06452F", textTransform: "uppercase" }}>
                      {t("Link Learn Classroom", "فصل لينك للتعلّم الدراسي")}
                    </p>
                    <h1 style={{ margin: "6px 0 4px", fontSize: 28, color: "#1D1D1F" }}>{classroom.offer_title}</h1>
                    <p style={{ margin: 0, color: "#52525B", fontSize: 14 }}>
                      {t("Teacher:", "المعلم:")} <strong>{classroom.teacher_name}</strong> · {t("Student:", "الطالب:")}{" "}
                      <strong>{classroom.student_name}</strong>
                    </p>
                  </div>
                  <div style={{ textAlign: isArabic ? "left" : "right" }}>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "6px 12px",
                        borderRadius: 999,
                        background: "#F5F5F7",
                        color: "#1D1D1F",
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {classroom.booking_status === "CONFIRMED"
                        ? t("Confirmed", "مؤكد")
                        : classroom.booking_status === "COMPLETED"
                          ? t("Completed", "مكتمل")
                          : classroom.booking_status}{" "}
                      ·{" "}
                      {classroom.delivery_status === "SCHEDULED"
                        ? t("Scheduled", "مجدول")
                        : classroom.delivery_status === "COMPLETED"
                          ? t("Completed", "مكتمل")
                          : classroom.delivery_status}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 18,
                    padding: 16,
                    borderRadius: 12,
                    background: "#F5F5F7",
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, color: "#6B7280" }}>{t("Your Local Time", "توقيتك المحلي")}</div>
                    <div style={{ fontWeight: 600, color: "#1D1D1F", marginTop: 4 }}>
                      {new Date(classroom.start_utc).toLocaleString()} ({classroom.duration_minutes} {t("min", "دقيقة")})
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: "#6B7280" }}>{t("Scheduled UTC", "التوقيت العالمي الموحد")}</div>
                    <div style={{ fontWeight: 600, color: "#1D1D1F", marginTop: 4 }}>
                      {new Date(classroom.start_utc).toISOString().replace("T", " ").slice(0, 16)} UTC
                    </div>
                  </div>
                </div>

                {errorMsg ? <p style={{ color: "#991B1B", marginTop: 12 }}>{errorMsg}</p> : null}
                {statusMsg ? <p style={{ color: "#06452F", marginTop: 12, fontWeight: 600 }}>{statusMsg}</p> : null}

                <div style={{ marginTop: 20, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
                  {classroom.meeting?.meet_url ? (
                    <button
                      type="button"
                      onClick={handleJoinMeet}
                      disabled={busy}
                      className={styles.btnPrimary}
                    >
                      {t("Join Google Meet Classroom", "انضم إلى فصل Google Meet")}
                    </button>
                  ) : (
                    <span style={{ color: "#52525B", fontSize: 14 }}>
                      {t(
                        "Google Meet link has not been attached yet.",
                        "لم يتم إرفاق رابط Google Meet بعد."
                      )}
                    </span>
                  )}

                  {classroom.viewer_role === "TEACHER" && classroom.booking_status === "CONFIRMED" ? (
                    <button
                      type="button"
                      onClick={handleConfirmComplete}
                      disabled={busy}
                      style={{
                        padding: "10px 18px",
                        borderRadius: 10,
                        border: "1px solid #06452F",
                        background: "#FFFFFF",
                        color: "#06452F",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {t("Confirm Lesson Completed", "تأكيد إتمام الدرس")}
                    </button>
                  ) : null}
                </div>
              </section>

              {classroom.viewer_role === "TEACHER" && classroom.booking_status === "CONFIRMED" ? (
                <section className={styles.stepCard}>
                  <h2 style={{ margin: "0 0 10px", fontSize: 18, color: "#1D1D1F" }}>
                    {t("Attach or Provision Google Meet Link", "إرفاق أو إنشاء رابط Google Meet")}
                  </h2>
                  <form onSubmit={handleSaveMeetLink} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <input
                      type="url"
                      required
                      placeholder="https://meet.google.com/abc-defg-hij"
                      value={meetInput}
                      onChange={(e) => setMeetInput(e.target.value)}
                      style={{
                        flex: "1 1 280px",
                        padding: "10px 12px",
                        borderRadius: 10,
                        border: "1px solid #D1D5DB",
                      }}
                    />
                    <button type="submit" disabled={busy} className={styles.btnPrimary}>
                      {t("Save Meet Link", "حفظ الرابط")}
                    </button>
                    <button
                      type="button"
                      onClick={handleProvisionGoogleCalendar}
                      disabled={busy}
                      style={{
                        padding: "10px 16px",
                        borderRadius: 10,
                        border: "1px solid #D1D5DB",
                        background: "#F5F5F7",
                        color: "#1D1D1F",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {t("Auto-Create via Google Calendar", "إنشاء تلقائي عبر تقويم Google")}
                    </button>
                  </form>
                </section>
              ) : null}

              {classroom.can_report_noshow ? (
                <section className={styles.stepCard}>
                  <h2 style={{ margin: "0 0 8px", fontSize: 18, color: "#1D1D1F" }}>
                    {t("Report No-Show (20-Minute Wait Elapsed)", "الإبلاغ عن عدم الحضور (بعد مضي ٢٠ دقيقة)")}
                  </h2>
                  <form onSubmit={handleReportNoShow} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <input
                      type="text"
                      placeholder={t("Briefly describe what happened", "صف باختصار ما حدث")}
                      value={noShowReason}
                      onChange={(e) => setNoShowReason(e.target.value)}
                      style={{
                        flex: "1 1 260px",
                        padding: "10px 12px",
                        borderRadius: 10,
                        border: "1px solid #D1D5DB",
                      }}
                    />
                    <button type="submit" disabled={busy} className={styles.btnPrimary}>
                      {t("Submit No-Show Report", "إرسال بلاغ عدم الحضور")}
                    </button>
                  </form>
                </section>
              ) : null}

              {classroom.can_open_dispute ? (
                <section className={styles.stepCard}>
                  <h2 style={{ margin: "0 0 8px", fontSize: 18, color: "#1D1D1F" }}>
                    {t("Open Lesson Dispute (48h Window)", "فتح نزاع على الدرس (خلال ٤٨ ساعة)")}
                  </h2>
                  <form onSubmit={handleOpenDispute} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <input
                      type="text"
                      required
                      minLength={5}
                      placeholder={t("Describe the issue with this lesson", "صف المشكلة المتعلقة بهذا الدرس")}
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      style={{
                        flex: "1 1 260px",
                        padding: "10px 12px",
                        borderRadius: 10,
                        border: "1px solid #D1D5DB",
                      }}
                    />
                    <button type="submit" disabled={busy} className={styles.btnPrimary}>
                      {t("Open Dispute", "فتح النزاع")}
                    </button>
                  </form>
                </section>
              ) : null}
            </div>
          ) : null}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function LearnClassroomPage() {
  return (
    <Suspense fallback={<div className={styles.learnShell} />}>
      <LearnClassroomInner />
    </Suspense>
  );
}
