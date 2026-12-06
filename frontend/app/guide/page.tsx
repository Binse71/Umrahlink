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
              "Umrah Link is a free, zero-commission marketplace connecting customers directly with independent service providers.",
              "عمرة لينك سوق مجاني بدون عمولة يربط العملاء مباشرة بمقدمي الخدمات المستقلين."
            )}
          </p>
          <div className="quick-links" style={{ marginTop: 12 }}>
            <Link href="/support-us" className="btn btn-outline">{t("Support Umrah Link (Optional)", "ادعم عمرة لينك (اختياري)")}</Link>
          </div>
        </section>

        <section className="panel">
          <h2 className="section-title">{t("Customer Guide", "دليل العميل")}</h2>
          <ul className="checklist">
            <li>{t("Browse providers freely across Umrah Services, Link Learn, and Link Requests.", "تصفح المزودين مجاناً في خدمات العمرة ولينك للتعلّم ولينك للطلبات.")}</li>
            <li>{t("Submit a booking or order request; once accepted by the provider, your booking is confirmed with 0% platform commission.", "أرسل طلب الحجز؛ وبمجرد قبول المزود يتأكد الحجز بعمولة منصة 0%.")}</li>
            <li>{t("Use Messages after confirmation to arrange payment directly with the provider.", "استخدم الرسائل بعد التأكيد لترتيب الدفع مباشرة مع المزود.")}</li>
            <li>{t("Umrah Link does not collect, hold, or guarantee direct service payments; any external refund is arranged between you and the provider.", "لا تقوم عمرة لينك بتحصيل أو الاحتفاظ أو ضمان المدفوعات المباشرة؛ يتم ترتيب أي استرداد خارجي بينك وبين المزود.")}</li>
          </ul>
          <div className="quick-links">
            <Link href="/marketplace" className="btn btn-primary">{t("Go to Marketplace", "الذهاب إلى السوق")}</Link>
            <Link href="/dashboard/customer" className="btn btn-outline">{t("Customer Dashboard", "لوحة العميل")}</Link>
          </div>
        </section>

        <section className="panel">
          <h2 className="section-title">{t("Provider Guide", "دليل المزود")}</h2>
          <ul className="checklist">
            <li>{t("Join and list services for free across any approved division with 0% platform commission.", "انضم وانشر خدماتك مجاناً في أي قسم معتمد بعمولة منصة 0%.")}</li>
            <li>{t("Set your own prices, availability, and direct-payment preferences with your customers.", "حدد أسعارك وأوقات توافرك وطريقة الدفع المباشر المناسبة مع عملائك.")}</li>
            <li>{t("Complete mandatory verification and 2FA requirements before publishing.", "أكمل التوثيق الإلزامي ومتطلبات التحقق بخطوتين قبل النشر.")}</li>
            <li>{t("Legacy platform-paid balances (if any) remain accessible in Finances.", "تظل أرصدة المعاملات السابقة عبر المنصة (إن وجدت) متاحة في صفحة المالية.")}</li>
          </ul>
          <div className="quick-links">
            <Link href="/dashboard/provider/manage" className="btn btn-primary">{t("Manage Provider Profile", "إدارة ملف المزود")}</Link>
            <Link href="/dashboard/provider" className="btn btn-outline">{t("Provider Dashboard", "لوحة المزود")}</Link>
          </div>
        </section>

        <section id="legal" className="panel">
          <h2 className="section-title">{t("Platform Terms & Disclosures (Pending Qualified Legal Review)", "الشروط والإفصاحات القانونية (قيد المراجعة القانونية)")}</h2>
          <ul className="checklist">
            <li>{t("Independent providers: Service providers act independently and are not employees or agents of Umrah Link. Verification checks identity/documents but does not guarantee service quality.", "مقدمو خدمات مستقلون: يعمل مقدمو الخدمات بشكل مستقل ولا يعدون موظفين أو وكلاء لعمرة لينك. يتحقق التوثيق من الهوية والمستندات ولا يضمن جودة الخدمة.")}</li>
            <li>{t("Direct external payments: New bookings carry 0% platform commission. Payments are arranged directly between customer and provider; Umrah Link has no custody of new service funds and cannot issue automatic refunds for external payments.", "المدفوعات الخارجية المباشرة: الحجوزات الجديدة بعمولة منصة 0%. يتم الدفع مباشرة بين العميل والمزود ولا تحتفظ عمرة لينك بأموال الخدمات الجديدة.")}</li>
            <li>{t("Conduct & mediation: Platform disputes mediate conduct and evidence; historical integrated-payment transactions retain their original policy.", "السلوك والوساطة: تعالج النزاعات السلوك والأدلة، بينما تحتفظ المعاملات السابقة عبر المنصة بسياستها الأصلية.")}</li>
            <li>{t("Voluntary contributions: Optional contributions on /support-us support the commercial operation of Umrah Link, are not charitable or tax-deductible, and grant no account or ranking privileges.", "المساهمات الطوعية: المساهمات الاختيارية في صفحة الدعم تدعم تشغيل المنصة التجارية وليست تبرعاً خيرياً أو معفياً من الضرائب ولا تمنح أي امتيازات.")}</li>
            <li>{t("Child safeguarding & privacy: Real child bookings remain disabled pending safeguarding approval; personal data and verification documents are protected under strict access controls.", "حماية الطفل والخصوصية: تظل حجوزات الأطفال الفعلية معطلة لحين اعتماد سياسات الحماية، وتخضع المستندات لرقابة وصول صارمة.")}</li>
          </ul>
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
