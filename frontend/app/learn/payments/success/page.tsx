"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { buildSignInUrl, getAuthToken } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { verifyLearnPayment } from "@/lib/learn-api";
import styles from "../../learn.module.css";

function LearnPaymentSuccessInner() {
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  const sessionId = searchParams.get("session_id") || "";
  const bookingId = searchParams.get("booking_id");
  const [statusText, setStatusText] = useState(
    t("Verifying your Stripe payment...", "جارٍ التحقق من عملية الدفع عبر Stripe...")
  );
  const [verified, setVerified] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setNeedsSignIn(true);
      setStatusText(t("Please sign in to verify your Stripe payment.", "يرجى تسجيل الدخول للتحقق من عملية الدفع عبر Stripe."));
      return;
    }
    if (!sessionId) {
      setStatusText(t("Missing Stripe checkout session reference.", "مرجع جلسة الدفع غير موجود."));
      return;
    }
    verifyLearnPayment(token, sessionId)
      .then((res) => {
        if (res.paid) {
          setVerified(true);
          setStatusText(t("Payment confirmed! Your Link Learn booking is ready.", "تم تأكيد الدفع! حجزك في لينك للتعلّم جاهز الآن."));
        } else {
          setStatusText(t("Payment is still pending confirmation.", "لا يزال الدفع قيد التأكيد."));
        }
      })
      .catch((err) => {
        setStatusText(err instanceof Error ? err.message : t("Unable to verify payment.", "تعذر التحقق من الدفع."));
      });
  }, [sessionId]);

  return (
    <div style={{ maxWidth: 620, margin: "48px auto", padding: "0 16px" }}>
      <div className={styles.stepCard}>
        <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#06452F", textTransform: "uppercase" }}>
          {t("Link Learn Checkout", "الدفع في لينك للتعلّم")}
        </p>
        <h1 style={{ margin: "8px 0 12px", fontSize: 28, color: "#1D1D1F" }}>
          {verified ? t("Payment Confirmed", "تم تأكيد الدفع") : t("Payment Status", "حالة الدفع")}
        </h1>
        <p style={{ color: "#52525B", lineHeight: 1.6 }}>{statusText}</p>
        <div style={{ marginTop: 20, display: "flex", gap: 12, flexWrap: "wrap" }}>
          {needsSignIn ? (
            <Link href={buildSignInUrl()} className={styles.btnPrimary}>
              {t("Sign in to verify payment", "تسجيل الدخول للتحقق من الدفع")}
            </Link>
          ) : null}
          {bookingId ? (
            <Link href={`/learn/lessons/${bookingId}`} className={styles.btnPrimary}>
              {t("Open Lesson Classroom", "فتح الفصل الدراسي")}
            </Link>
          ) : null}
          <Link href="/learn/bookings" className={styles.btnSecondary}>
            {t("View My Bookings & Packages", "عرض حجوزاتي وباقاتي")}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LearnPaymentSuccessPage() {
  const { locale } = useLanguage();
  return (
    <div className={styles.learnShell} dir={locale === "ar" ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={styles.pageContainer}>
        <Suspense fallback={<div style={{ padding: 40 }}>Loading...</div>}>
          <LearnPaymentSuccessInner />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
