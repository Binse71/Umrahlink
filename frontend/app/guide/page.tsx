"use client";

import Link from "next/link";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import { withLocale } from "@/lib/i18n";

export default function GuidePage() {
  const { locale } = useLanguage();
  const t = (enText: string, arText: string) => withLocale(locale, enText, arText);

  return (
    <div className="app-shell">
      <AppTopNav
        links={[
          { href: "/", label: "Home" },
          { href: "/dashboard", label: "Dashboard" },
          { href: "/marketplace", label: "Marketplace" },
          { href: "/bookings", label: "Bookings" }
        ]}
      />

      <main className="container page-container">
        <section className="panel">
          <h1 className="page-title">{t("Help & Guide", "المساعدة والدليل")}</h1>
          <p className="page-sub">
            {t(
              "Quick role-based walkthroughs for customers and providers.",
              "شرح سريع حسب الدور للعملاء ومزودي الخدمة."
            )}
          </p>
        </section>

        <section className="panel">
          <h2 className="section-title">{t("Customer Guide", "دليل العميل")}</h2>
          <ul className="checklist">
            <li>{t("Browse providers in Marketplace and compare ratings, language, and city.", "تصفح المزودين في السوق وقارن التقييمات واللغة والمدينة.")}</li>
            <li>{t("Open a booking, review the total with platform fee, then confirm.", "افتح حجزاً وراجع الإجمالي مع رسوم المنصة ثم أكد الطلب.")}</li>
            <li>{t("Use Messages after payment confirmation for secure communication.", "استخدم الرسائل بعد تأكيد الدفع للتواصل الآمن.")}</li>
            <li>{t("Track status in Bookings and open disputes only when needed.", "تابع الحالة في الحجوزات وافتح نزاعاً عند الحاجة فقط.")}</li>
          </ul>
          <div className="quick-links">
            <Link href="/marketplace" className="btn btn-primary">{t("Go to Marketplace", "الذهاب إلى السوق")}</Link>
            <Link href="/dashboard/customer" className="btn btn-outline">{t("Customer Dashboard", "لوحة العميل")}</Link>
          </div>
        </section>

        <section className="panel">
          <h2 className="section-title">{t("Provider Guide", "دليل المزود")}</h2>
          <ul className="checklist">
            <li>{t("Complete profile settings first: name, location, bio options, credentials, and photo.", "أكمل إعدادات الملف أولاً: الاسم والموقع وخيارات النبذة والمؤهلات والصورة.")}</li>
            <li>{t("Publish service listings with clear price, language, and city scope.", "انشر الخدمات بسعر واضح ولغة ونطاق مدينة مناسب.")}</li>
            <li>{t("Maintain availability slots to improve booking acceptance speed.", "حافظ على مواعيد التوفر لتحسين سرعة قبول الحجوزات.")}</li>
            <li>{t("Update payout settings so approved payouts can be processed without delays.", "حدّث إعدادات السحب ليتم صرف المستحقات المعتمدة بدون تأخير.")}</li>
          </ul>
          <div className="quick-links">
            <Link href="/dashboard/provider/manage" className="btn btn-primary">{t("Manage Provider Profile", "إدارة ملف المزود")}</Link>
            <Link href="/dashboard/provider" className="btn btn-outline">{t("Provider Dashboard", "لوحة المزود")}</Link>
          </div>
        </section>

        <section className="panel tip-panel">
          <h2 className="section-title">{t("Safety Warnings", "تنبيهات الأمان")}</h2>
          <ul className="checklist">
            <li>{t("Never share OTP codes, card details, or passport data in chat.", "لا تشارك رموز التحقق أو بيانات البطاقة أو بيانات الجواز في المحادثة.")}</li>
            <li>{t("Never move payment outside Umrah Link.", "لا تنقل عملية الدفع خارج عمرة لينك.")}</li>
            <li>{t("Keep communication in-platform for traceability and support.", "أبقِ التواصل داخل المنصة لضمان التتبع والدعم.")}</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
