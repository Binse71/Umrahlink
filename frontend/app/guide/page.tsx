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
          <h1 className="page-title">{t("Help & Platform Guide", "المساعدة ودليل المنصة")}</h1>
          <p className="page-sub">
            {t(
              "Umrah Link connects you directly with independent providers across Umrah Services, Link Learn, and Link Requests.",
              "تربطك عمرة لينك مباشرة بمقدمي الخدمات المستقلين عبر خدمات العمرة ولينك للتعلّم ولينك للطلبات."
            )}
          </p>
          <div className="quick-links" style={{ marginTop: 12 }}>
            <Link href="/support-us" className="btn btn-outline">{t("Support Umrah Link (Optional)", "ادعم عمرة لينك (اختياري)")}</Link>
          </div>
        </section>

        <section className="panel">
          <h2 className="section-title">{t("Customer Guide", "دليل العميل")}</h2>
          <ul className="checklist">
            <li>{t("Joining and browsing Umrah Link is free across Umrah Services, Link Learn, and Link Requests.", "الانضمام وتصفح المنصة مجاني عبر خدمات العمرة ولينك للتعلّم ولينك للطلبات.")}</li>
            <li>{t("Providers set their own service prices. Submit a booking or order request and wait for provider acceptance.", "يحدد مقدمو الخدمات أسعارهم بأنفسهم. أرسل طلب الحجز أو الخدمة وانتظر قبول المزود.")}</li>
            <li>{t("Use Messages after acceptance to coordinate details and arrange payment directly with your provider, with no platform commission.", "استخدم الرسائل بعد القبول لتنسيق التفاصيل وترتيب الدفع مباشرة مع مقدم الخدمة دون عمولة منصة.")}</li>
            <li>{t("Umrah Link does not collect, hold, or guarantee direct service payments; any refund is arranged directly between you and the provider.", "لا تقوم عمرة لينك بتحصيل أو الاحتفاظ أو ضمان المدفوعات المباشرة؛ ويتم ترتيب أي استرداد مباشرة بينك وبين مقدم الخدمة.")}</li>
          </ul>
          <div className="quick-links">
            <Link href="/marketplace" className="btn btn-primary">{t("Go to Marketplace", "الذهاب إلى السوق")}</Link>
            <Link href="/dashboard/customer" className="btn btn-outline">{t("Customer Dashboard", "لوحة العميل")}</Link>
          </div>
        </section>

        <section className="panel">
          <h2 className="section-title">{t("Provider Guide", "دليل المزود")}</h2>
          <ul className="checklist">
            <li>{t("Apply to offer services across any division that matches your experience.", "قدّم للانضمام وتقديم خدماتك في القسم الذي يناسب خبرتك.")}</li>
            <li>{t("Set your own prices, availability, and direct-payment arrangements with your customers.", "حدد أسعارك وأوقات توافرك وطريقة الدفع المباشر المناسبة مع عملائك.")}</li>
            <li>{t("Complete identity/qualification review and account security setup before publishing.", "أكمل مراجعة الهوية والمؤهلات وإعداد أمان الحساب قبل النشر.")}</li>
            <li>{t("Historical platform-paid records (if any) remain accessible in Finances.", "تظل السجلات المالية السابقة عبر المنصة (إن وجدت) متاحة في صفحة المالية.")}</li>
          </ul>
          <div className="quick-links">
            <Link href="/dashboard/provider/manage" className="btn btn-primary">{t("Manage Provider Profile", "إدارة ملف المزود")}</Link>
            <Link href="/dashboard/provider" className="btn btn-outline">{t("Provider Dashboard", "لوحة المزود")}</Link>
          </div>
        </section>

        <section id="legal" className="panel">
          <h2 className="section-title">{t("Platform Terms & Disclosures", "الشروط والإفصاحات القانونية")}</h2>
          <ul className="checklist">
            <li>{t("Independent providers: Service providers act independently and are not employees or agents of Umrah Link. Document review does not guarantee service quality.", "مقدمو خدمات مستقلون: يعمل مقدمو الخدمات بشكل مستقل ولا يعدون موظفين أو وكلاء لعمرة لينك. مراجعة المستندات لا تضمن جودة الخدمة.")}</li>
            <li>{t("Direct payments: Payments are arranged directly between customer and provider; Umrah Link has no custody of new service funds and cannot issue automatic refunds for direct payments.", "المدفوعات المباشرة: يتم الدفع مباشرة بين العميل ومقدم الخدمة؛ ولا تحتفظ عمرة لينك بأموال الخدمات الجديدة ولا يمكنها إصدار استردادات تلقائية للمدفوعات المباشرة.")}</li>
            <li>{t("Conduct & mediation: Platform disputes mediate conduct and evidence; historical integrated-payment records retain their original policy.", "السلوك والوساطة: تعالج النزاعات السلوك والأدلة، بينما تحتفظ السجلات السابقة عبر المنصة بسياستها الأصلية.")}</li>
            <li>{t("Voluntary contributions: Optional contributions on /support-us help maintain Umrah Link, are not charitable or tax-deductible, and grant no account or ranking privileges.", "المساهمات الطوعية: المساهمات الاختيارية في صفحة الدعم تساعد في صيانة عمرة لينك، وليست تبرعاً خيرياً أو معفياً من الضرائب، ولا تمنح أي امتيازات.")}</li>
            <li>{t("Child safeguarding & privacy: Bookings for minors are currently unavailable. Personal data and verification documents are protected under access controls.", "حماية الطفل والخصوصية: حجوزات الأطفال غير متاحة حالياً، وتخضع البيانات الشخصية ومستندات التحقق لضوابط وصول صارمة.")}</li>
          </ul>
        </section>

        <section className="panel tip-panel">
          <h2 className="section-title">{t("Safety Warnings", "تنبيهات الأمان")}</h2>
          <ul className="checklist">
            <li>{t("Never share OTP codes, card details, or passport data in chat.", "لا تشارك رموز التحقق أو بيانات البطاقة أو بيانات الجواز في المحادثة.")}</li>
            <li>{t("Confirm all service terms in Umrah Link Messages before making direct payment.", "وثّق جميع شروط الخدمة داخل رسائل عمرة لينك قبل إتمام الدفع المباشر.")}</li>
            <li>{t("Keep communication in-platform for traceability and support.", "أبقِ التواصل داخل المنصة لضمان التتبع والدعم.")}</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
