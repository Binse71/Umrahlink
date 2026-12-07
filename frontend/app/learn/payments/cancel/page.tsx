"use client";

import Link from "next/link";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { withLocale } from "@/lib/i18n";
import styles from "../../learn.module.css";

export default function LearnPaymentCancelPage() {
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  return (
    <div className={styles.learnShell} dir={locale === "ar" ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={styles.sectionCompact}>
        <div style={{ maxWidth: 620, margin: "48px auto", padding: "0 16px" }}>
          <div className={styles.stepCard}>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#92400E", textTransform: "uppercase" }}>
              {t("Checkout Cancelled", "تم إلغاء الدفع")}
            </p>
            <h1 style={{ margin: "8px 0 12px", fontSize: 28, color: "#1D1D1F" }}>
              {t("Payment was not completed", "لم يكتمل الدفع")}
            </h1>
            <p style={{ color: "#52525B", lineHeight: 1.6 }}>
              {t(
                "No charge was made. If your booking is still within its payment deadline, you can complete payment from your Link Learn bookings page.",
                "لم يتم خصم أي مبلغ. إذا كان حجزك لا يزال ضمن مهلة الدفع، يمكنك إتمام الدفع من صفحة حجوزات لينك للتعلّم."
              )}
            </p>
            <div style={{ marginTop: 20, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link href="/learn/bookings" className={styles.btnPrimary}>
                {t("Return to My Bookings", "العودة إلى حجوزاتي")}
              </Link>
              <Link href="/learn/teachers" className={styles.btnSecondary}>
                {t("Browse Teachers", "تصفح المعلمين")}
              </Link>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
