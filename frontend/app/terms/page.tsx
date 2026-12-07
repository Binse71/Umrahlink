"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import AppTopNav from "@/components/AppTopNav";
import SiteFooter from "@/components/SiteFooter";
import ws from "@/components/workspace/workspace.module.css";

const EFFECTIVE_DATE_EN = "7 December 2026";
const EFFECTIVE_DATE_AR = "7 ديسمبر 2026";

export default function TermsOfServicePage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const sections = [
    { id: "role", title: isAr ? "1. هوية المنصة ودورها" : "1. Platform Identity & Marketplace Role" },
    { id: "accounts", title: isAr ? "2. الأهلية والحساب الموحد" : "2. Account Eligibility & Unified Account" },
    { id: "divisions", title: isAr ? "3. أقسام المنصة الثلاثة" : "3. Marketplace Divisions" },
    { id: "pricing-payments", title: isAr ? "4. التسعير والدفع المباشر" : "4. Pricing & Direct Customer-Provider Payments" },
    { id: "bookings-delivery", title: isAr ? "5. الحجوزات والإلغاء وإتمام الخدمة" : "5. Bookings, Cancellations, Delivery & Umrah Proof" },
    { id: "disputes-reviews", title: isAr ? "6. الوساطة في النزاعات والتقييمات" : "6. Dispute Mediation, Reviews & Conduct" },
    { id: "safeguarding-ip", title: isAr ? "7. حماية الأطفال والملكية الفكرية" : "7. Child Safeguarding & Intellectual Property" },
    { id: "contributions", title: isAr ? "8. المساهمات الطوعية لدعم المنصة" : "8. Voluntary Platform Contributions" },
    { id: "liability-law", title: isAr ? "9. التعليق والمسؤولية والقانون الحاكم" : "9. Suspension, Liability, Consumer Rights & Governing Law" },
  ];

  return (
    <div className={ws.wsShell} dir={isAr ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={ws.wsNarrow} style={{ maxWidth: 840, paddingTop: 40, paddingBottom: 64 }}>
        <article className={ws.wsCard} style={{ padding: "36px 24px", display: "grid", gap: 28, minWidth: 0, overflowWrap: "anywhere" }}>
          <header style={{ borderBottom: "1px solid #e5e7eb", paddingBottom: 24, display: "grid", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Image
                src="/umrah-link-logo-transparent.png"
                alt={isAr ? "عمرة لينك" : "Umrah Link"}
                width={44}
                height={41}
                style={{ objectFit: "contain" }}
              />
              <span style={{ fontSize: 12, fontWeight: 700, color: "#06452f", letterSpacing: "0.06em" }}>
                {isAr ? "عمرة لينك · LINKUMRAH.COM" : "UMRAH LINK · LINKUMRAH.COM"}
              </span>
            </div>
            <h1 style={{ margin: 0, fontSize: "clamp(28px, 4vw, 36px)", fontWeight: 700, color: "#1d1d1f", letterSpacing: "-0.02em" }}>
              {isAr ? "شروط الخدمة" : "Terms of Service"}
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: "#6b7280" }}>
              {isAr
                ? `تاريخ السريان: ${EFFECTIVE_DATE_AR} · آخر تحديث: ${EFFECTIVE_DATE_AR}`
                : `Effective Date: ${EFFECTIVE_DATE_EN} · Last Updated: ${EFFECTIVE_DATE_EN}`}
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              {isAr
                ? "تحكم هذه الشروط استخدامك لمنصة عمرة لينك (linkumrah.com). باستخدامك للمنصة فإنك توافق على هذه الشروط وعلى سياسة الخصوصية."
                : "These Terms of Service govern your access to and use of Umrah Link (https://linkumrah.com). By creating an account or using the platform, you agree to these Terms and our Privacy Policy."}
            </p>
          </header>

          <nav aria-label={isAr ? "محتويات الشروط" : "Table of contents"} style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 12, padding: "18px 20px" }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#111827", marginBottom: 10 }}>
              {isAr ? "محتويات الشروط" : "Table of Contents"}
            </div>
            <ul style={{ margin: 0, paddingInlineStart: 18, display: "grid", gap: 6, fontSize: 14 }}>
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} style={{ color: "#06452f", textDecoration: "none", fontWeight: 500 }}>
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <section id="role" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[0].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr ? (
                <>
                  عمرة لينك (<strong dir="ltr">https://linkumrah.com</strong>) مبادرة إلكترونية تُدار شخصياً لمساعدة الناس على التواصل مع مقدمي خدمات مستقلين. لا تُدار المنصة حالياً عبر شركة مسجلة. <strong>عمرة لينك ليست جمعية خيرية، ولا خدمة ضمان مالي (Escrow)، ولا معالج مدفوعات، ولا بنكاً، ولا وكالة سفر، ولا ضامناً لمدفوعات مقدمي الخدمات المستقلين أو جودة تنفيذ خدماتهم.</strong>
                </>
              ) : (
                <>
                  Umrah Link (<strong>https://linkumrah.com</strong>) is a personally operated online initiative intended to help people connect with independent third-party service providers. Umrah Link is not currently operated through a registered company. <strong>Umrah Link is not a charity, escrow service, payment processor, bank, travel agency, or guarantor of independent provider payments or service performance.</strong>
                </>
              )}
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "يعمل مقدمو الخدمات بصفة مستقلين وليسوا موظفين أو وكلاء أو ممثلين لعمرة لينك."
                : "Providers operate as independent contractors or independent businesses, not employees, agents, or representatives of Umrah Link."}
            </p>
          </section>

          <section id="accounts" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[1].title}</h2>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li>
                {isAr
                  ? "يجب أن يكون عمرك 18 عاماً على الأقل وأن تتمتع بالأهلية القانونية لإبرام اتفاقيات ملزمة لإنشاء حساب."
                  : "You must be at least 18 years old and legally capable of entering into binding agreements to register an account."}
              </li>
              <li>
                {isAr
                  ? "يمتلك كل مستخدم حساباً موحداً واحداً لوضعي العميل ومقدم الخدمة، ويتحمل مسؤولية دقة بياناته وأمان بيانات دخوله."
                  : "Each user holds one unified account across Customer and Provider modes and is responsible for maintaining accurate account details and credential security."}
              </li>
              <li>
                {isAr
                  ? "يتطلب التقديم لتقديم الخدمات في أي قسم مراجعة وموافقة يدوية منفصلة من فريق عمرة لينك؛ كما يجب على المعلمين وفريق الإدارة تفعيل التحقق بخطوتين (2FA)."
                  : "Applying to provide services in any division requires separate manual verification and approval by Umrah Link staff; teachers and staff administrators must maintain active two-factor authentication (2FA)."}
              </li>
            </ul>
          </section>

          <section id="divisions" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[2].title}</h2>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li>
                {isAr ? (
                  <><strong>خدمات العمرة:</strong> تشمل عمرة البدل (تُؤدى نيابةً عن شخص مستوفٍ للشروط يتعذر عليه السفر لمرض أو كبر سن أو وفاة)، وخدمات مرشد الزيارات، ومساعد العمرة في مكة المكرمة والمدينة المنورة.</>
                ) : (
                  <><strong>Umrah Services:</strong> Includes Umrah Badal (performed on behalf of an eligible person unable to travel due to illness, age, or passing), Ziyarah Guide services, and Umrah Assistant support in Makkah and Madinah.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>لينك للتعلّم:</strong> يشمل دروساً فردية مخصصة عبر الإنترنت، ودروساً تجريبية، وباقات متعددة الدروس مع معلمين معتمدين عبر Google Meet أو روابط الفصول المعتمدة.</>
                ) : (
                  <><strong>Link Learn:</strong> Covers personalised online 1-to-1 lessons, trial lessons, and multi-lesson packages with verified teachers, delivered via Google Meet or approved classroom links.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>لينك للطلبات:</strong> يشمل باقات الخدمات المهنية بأسعار ثابتة وعروض الأسعار المخصصة مع متابعة المراحل والتسليمات والمراجعات المشمولة.</>
                ) : (
                  <><strong>Link Requests:</strong> Covers fixed-price professional service packages and custom project quotations with milestone tracking, deliverables, and included revisions.</>
                )}
              </li>
            </ul>
          </section>

          <section id="pricing-payments" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[3].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "الانضمام إلى عمرة لينك وتصفحها مجاني، ولا تفرض عمرة لينك عمولة منصة على حجوزات الخدمات الجديدة عبر الأقسام الثلاثة. يحدد مقدمو الخدمات أسعارهم بأنفسهم، ويرتب العملاء ومقدمو الخدمات سداد قيمة الخدمة مباشرة فيما بينهم خارج عمرة لينك. ولا تقوم عمرة لينك بتحصيل مدفوعات الخدمات الجديدة أو الاحتفاظ بها أو ضمانها أو توزيعها."
                : "Joining and browsing Umrah Link is free, and Umrah Link does not charge platform commission on new service bookings across all three divisions. Providers independently set their own service prices. For all new bookings, lessons, packages, and project orders, customers and providers arrange and settle service payments directly between themselves outside Umrah Link. Umrah Link does not collect, hold, escrow, or distribute new service payments and cannot guarantee or enforce direct payments between users."}
            </p>
          </section>

          <section id="bookings-delivery" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[4].title}</h2>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li>
                {isAr ? (
                  <><strong>القبول والتأكيد:</strong> تسري الحجوزات والطلبات بمجرد قبولها من مقدم الخدمة داخل مسار المنصة.</>
                ) : (
                  <><strong>Acceptance &amp; Confirmation:</strong> Bookings and orders take effect once accepted by the provider within the platform workflow.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>الإلغاء وإعادة الجدولة:</strong> يلتزم الطرفان بشروط الحجز المتفق عليها وبقواعد الإلغاء وإعادة الجدولة المعلنة قبل التأكيد.</>
                ) : (
                  <><strong>Cancellation &amp; Rescheduling:</strong> Both parties must honour agreed booking terms and applicable division cancellation/rescheduling rules communicated prior to confirmation.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>الإتمام وإثبات عمرة البدل:</strong> في حجوزات عمرة البدل، يجب على مقدم الخدمة رفع مقاطع الفيديو الأربعة المطلوبة (الميقات، الطواف، السعي، التحلل) قبل تأكيد الاكتمال، وعلى العميل تنزيل المقاطع وتأكيد استلامها لإزالة الملفات المؤقتة من التخزين.</>
                ) : (
                  <><strong>Completion &amp; Umrah Badal Proof:</strong> For Umrah Badal bookings, providers must upload all four required stage proof videos (Miqat, Tawaf, Sa&apos;i, and Hair-cutting) before completion can be confirmed. Customers must download and confirm receipt of the four proof videos so temporary proof files can be removed from storage.</>
                )}
              </li>
            </ul>
          </section>

          <section id="disputes-reviews" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[5].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "في حال نشوء مشكلة، يحق لأي طرف فتح نزاع على الحجز المعني. وفي حجوزات الدفع المباشر تقدم عمرة لينك وساطة غير مالية استناداً إلى سجلات المنصة والأدلة المرفوعة دون احتجاز أموال أو تحويلها. ويجب أن تكون التقييمات صادقة وعادلة ومبنية على خدمات مكتملة، ويُحظر الاحتيال أو التحرش أو التضليل أو تجاوز ضوابط التحقق حظراً تاماً."
                : "If an issue arises, either party may open a dispute on the relevant booking. For direct-payment bookings, Umrah Link provides non-escrow mediation based on platform records and uploaded evidence, without holding or transferring funds. Reviews must be honest, fair, and based on completed services. Fraud, harassment, misrepresentation, spam, unlawful activity, and bypassing verification controls are strictly prohibited."}
            </p>
          </section>

          <section id="safeguarding-ip" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[6].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr ? (
                <><strong>حماية الأطفال:</strong> حجوزات القاصرين غير متاحة حالياً، ولا يتيح اعتماد المعلم العام تدريس القاصرين؛ وتخضع أي ميزات مستقبلية لتعليم الأطفال لمراجعة حماية مخصصة وإشراف ولي الأمر.</>
              ) : (
                <><strong>Child Safeguarding:</strong> Child-learner bookings are currently disabled. General teacher approval does not permit teaching minors; any future child-learning features require dedicated safeguarding verification and parental supervision.</>
              )}
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr ? (
                <><strong>الملكية الفكرية:</strong> يعود اسم عمرة لينك وشعارها وبرمجياتها وموادها للمنصة، بينما يحتفظ مقدمو الخدمات والعملاء بحقوقهم في محتواهم وتسليماتهم المشروعة مع منح المنصة ترخيصاً محدوداً لاستضافتها وعرضها بالقدر اللازم لتشغيل الخدمة.</>
              ) : (
                <><strong>Intellectual Property:</strong> The Umrah Link name, logo, software, and platform materials belong to Umrah Link. Providers and customers retain rights to their own lawful content and deliverables while granting Umrah Link a limited licence to host and display content as needed to operate the marketplace.</>
              )}
            </p>
          </section>

          <section id="contributions" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[7].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr ? (
                <>
                  يمكن للمستخدمين والزوار تقديم مساهمة مالية طوعية واختيارية بالكامل لمرة واحدة عبر Stripe في صفحة{" "}
                  <Link href="/support-us" style={{ color: "#06452f", fontWeight: 600 }}>/support-us</Link>{" "}
                  للمساعدة في استدامة البنية التحتية للمنصة وإبقائها متاحة للجميع. وتُعد هذه المساهمات دعماً اختيارياً لمشغل المنصة—وليست تبرعات خيرية أو زكاة أو هبات معفاة ضريبياً—ولا تمنح أي أولوية في الترتيب أو تجاوزاً للتوثيق أو مزايا إضافية.
                </>
              ) : (
                <>
                  Users and visitors may choose to make an entirely optional, voluntary one-time financial contribution via Stripe on{" "}
                  <Link href="/support-us" style={{ color: "#06452f", fontWeight: 600 }}>/support-us</Link>{" "}
                  to help sustain platform infrastructure and keep the platform accessible to everyone. Voluntary contributions are optional support payments to the platform operator—not charitable donations, Zakat, or tax-deductible gifts—and confer no preferential ranking, verification bypass, or service advantages.
                </>
              )}
            </p>
          </section>

          <section id="liability-law" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[8].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "يجوز لنا تعليق أو إنهاء الحسابات التي تخالف هذه الشروط أو معايير التحقق والحماية أو تشكل خطراً على المستخدمين. ولا تستبعد هذه الشروط أو تقيد أي مسؤولية لا يجوز استبعادها قانوناً ولا تمس حقوقك القانونية الإلزامية كمستهلك."
                : "We may suspend or terminate accounts that breach these Terms, fail safeguarding or verification standards, or pose risk to users. Nothing in these Terms excludes or limits liability that cannot lawfully be excluded or affects your mandatory statutory consumer rights."}
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr ? (
                <>
                  تخضع هذه الشروط لقوانين إنجلترا وويلز. للاستفسارات القانونية أو المتعلقة بالمنصة، يُرجى التواصل على{" "}
                  <a href="mailto:noreply@linkumrah.com" style={{ color: "#06452f", fontWeight: 600 }}>noreply@linkumrah.com</a>. طالع أيضاً{" "}
                  <Link href="/privacy" style={{ color: "#06452f", fontWeight: 600 }}>سياسة الخصوصية</Link>.
                </>
              ) : (
                <>
                  These Terms are governed by the laws of England and Wales. For legal or platform enquiries, contact{" "}
                  <a href="mailto:noreply@linkumrah.com" style={{ color: "#06452f", fontWeight: 600 }}>noreply@linkumrah.com</a>. See also our{" "}
                  <Link href="/privacy" style={{ color: "#06452f", fontWeight: 600 }}>Privacy Policy</Link>.
                </>
              )}
            </p>
          </section>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
