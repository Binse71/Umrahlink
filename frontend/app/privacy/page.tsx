"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import AppTopNav from "@/components/AppTopNav";
import SiteFooter from "@/components/SiteFooter";
import ws from "@/components/workspace/workspace.module.css";

const EFFECTIVE_DATE_EN = "7 December 2026";
const EFFECTIVE_DATE_AR = "7 ديسمبر 2026";

const codeWrapStyle = {
  overflowWrap: "anywhere" as const,
  wordBreak: "break-word" as const,
  maxWidth: "100%",
};

export default function PrivacyPolicyPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const sections = [
    { id: "identity", title: isAr ? "1. هوية المنصة وبيانات التواصل" : "1. Operator Identity & Contact Information" },
    { id: "collection", title: isAr ? "2. البيانات التي نجمعها" : "2. Personal Information We Collect" },
    { id: "divisions", title: isAr ? "3. أقسام المنصة والتوثيق" : "3. Marketplace Divisions & Provider Verification" },
    { id: "google-oauth", title: isAr ? "4. تكامل تقويم Google و Google Meet" : "4. Google Calendar & Google Meet Integration" },
    { id: "r2-storage", title: isAr ? "5. تخزين الملفات ومقاطع إثبات العمرة" : "5. Cloudflare R2 Storage & Umrah Proof Videos" },
    { id: "email-stripe", title: isAr ? "6. رسائل Brevo والمساهمات الطوعية عبر Stripe" : "6. Transactional Emails (Brevo) & Voluntary Contributions (Stripe)" },
    { id: "cookies-security", title: isAr ? "7. ملفات الارتباط والأمان" : "7. Cookies & Security Safeguards" },
    { id: "children", title: isAr ? "8. خصوصية الأطفال وحمايتهم" : "8. Children's Privacy & Parental Safeguards" },
    { id: "retention-rights", title: isAr ? "9. الاحتفاظ بالبيانات وحقوقك القانونية" : "9. Retention, Deletion & Your UK GDPR Rights" },
    { id: "transfers-enquiries", title: isAr ? "10. التحويلات الدولية والشكاوى" : "10. International Transfers & Privacy Enquiries" },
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
              {isAr ? "سياسة الخصوصية" : "Privacy Policy"}
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: "#6b7280" }}>
              {isAr
                ? `تاريخ السريان: ${EFFECTIVE_DATE_AR} · آخر تحديث: ${EFFECTIVE_DATE_AR}`
                : `Effective Date: ${EFFECTIVE_DATE_EN} · Last Updated: ${EFFECTIVE_DATE_EN}`}
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              {isAr
                ? "تشرح هذه السياسة كيفية جمع واستخدام وحماية بياناتك الشخصية عبر منصة عمرة لينك (linkumrah.com) بأقسامها الثلاثة: خدمات العمرة، ولينك للتعلّم، ولينك للطلبات."
                : "This Privacy Policy explains how Umrah Link (linkumrah.com) collects, uses, stores, and protects personal data across our unified marketplace platform: Umrah Services, Link Learn, and Link Requests."}
            </p>
          </header>

          <nav aria-label={isAr ? "محتويات السياسة" : "Table of contents"} style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 12, padding: "18px 20px" }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#111827", marginBottom: 10 }}>
              {isAr ? "محتويات السياسة" : "Table of Contents"}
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

          <section id="identity" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[0].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr ? (
                <>
                  عمرة لينك (<strong dir="ltr">https://linkumrah.com</strong>) مبادرة إلكترونية تُدار شخصياً لمساعدة الناس على التواصل مع مقدمي الخدمات المستقلين عبر ثلاثة أقسام: خدمات العمرة، ولينك للتعلّم، ولينك للطلبات. لا تُدار المنصة حالياً عبر شركة مسجلة أو جمعية خيرية مسجلة.
                </>
              ) : (
                <>
                  Umrah Link (<strong>https://linkumrah.com</strong>) is a personally operated online initiative intended to help people connect with independent service providers across three divisions: Umrah Services, Link Learn, and Link Requests. Umrah Link is not currently operated through a registered company or registered charity.
                </>
              )}
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr ? (
                <>
                  للاستفسارات المتعلقة بالخصوصية أو طلبات الوصول إلى البيانات أو الشكاوى، يُرجى التواصل معنا عبر{" "}
                  <a href="mailto:noreply@linkumrah.com" style={{ color: "#06452f", fontWeight: 600 }}>noreply@linkumrah.com</a>{" "}
                  (أو عبر قنوات الدعم المخصصة داخل حسابك).
                </>
              ) : (
                <>
                  For privacy enquiries, data access requests, or complaints, please contact us via{" "}
                  <a href="mailto:noreply@linkumrah.com" style={{ color: "#06452f", fontWeight: 600 }}>noreply@linkumrah.com</a>{" "}
                  (or our designated support channels inside your account).
                </>
              )}
            </p>
          </section>

          <section id="collection" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[1].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "يعمل كل مستخدم بحساب موحد عبر مساحتي العميل ومقدم الخدمة. وبحسب طريقة استخدامك لعمرة لينك، نجمع ونعالج البيانات التالية:"
                : "Every user operates under a single unified account across customer and provider workspaces. Depending on how you use Umrah Link, we collect and process:"}
            </p>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li>
                {isAr ? (
                  <><strong>بيانات الحساب والهوية:</strong> الاسم الكامل، البريد الإلكتروني، كلمة المرور المشفرة، رقم الهاتف، الدولة، المنطقة الزمنية، اللغة المفضلة، ووضع مساحة العمل المفضل.</>
                ) : (
                  <><strong>Account &amp; Identity Data:</strong> Full name, email address, hashed password, phone number, country, timezone, preferred language, and workspace mode preference.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>بيانات العملاء والحجوزات:</strong> طلبات الخدمات، ملاحظات الحجز، سياق المستفيد في عمرة البدل، جداول الدروس، أهداف التعلّم، الواجبات، ومراحل المشاريع وتسليماتها.</>
                ) : (
                  <><strong>Customer &amp; Booking Data:</strong> Service requests, booking notes, Umrah Badal beneficiary context (reason/relationship), lesson schedules, learning goals, homework submissions, and project milestones/deliverables.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>بيانات ملف مقدم الخدمة والتوثيق:</strong> الاسم الظاهر، النبذة التعريفية، اللغات، مواقع الخدمة، المؤهلات، ومستندات الهوية أو العمل أو التأهيل المقدمة للمراجعة اليدوية.</>
                ) : (
                  <><strong>Provider Profile &amp; Verification Data:</strong> Display name, biography, spoken languages, service locations, qualifications, and private identity/business/qualification documents submitted for manual staff review.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>المراسلات والنزاعات:</strong> الرسائل داخل المنصة، تحديثات حالة الحجز، التقييمات، أسباب النزاعات، وأدلة النزاعات المرفوعة.</>
                ) : (
                  <><strong>Communications &amp; Disputes:</strong> In-platform messages, booking status events, reviews, dispute reasons, and uploaded dispute evidence.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>بيانات الأمان والتدقيق:</strong> حالة التحقق بخطوتين (TOTP)، وسجلات الوصول إلى المستندات (الرفع، إنشاء الروابط الموقعة، أوقات التنزيل)، وسجلات تدقيق الإدارة.</>
                ) : (
                  <><strong>Security &amp; Audit Metadata:</strong> Two-factor authentication (TOTP) status, document access logs (upload, signed URL generation, download timestamps), and staff moderation audit trails.</>
                )}
              </li>
            </ul>
          </section>

          <section id="divisions" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[2].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "الانضمام إلى عمرة لينك وتصفحها مجاني عبر خدمات العمرة، ولينك للتعلّم، ولينك للطلبات. يحدد مقدمو الخدمات أسعارهم بأنفسهم، ويرتب العملاء الدفع مباشرة مع مقدمي الخدمات دون عمولة منصة على الحجوزات الجديدة."
                : "Joining and browsing Umrah Link is free across Umrah Services, Link Learn, and Link Requests. Service prices are set independently by providers, and customers arrange service payments directly with providers with no platform commission on new bookings."}
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "تُراجع طلبات مقدمي الخدمات يدوياً من قِبل فريق الإدارة في البوابة الخاصة المحمية بالتحقق بخطوتين الإلزامي. ولا تُنشر مستندات التحقق على الملفات العامة مطلقاً."
                : "Provider applications are reviewed manually by authorised staff in our private staff portal (protected by mandatory 2FA). Verification documents are never published on public profiles and are accessible only to the submitting user and authorised staff administrators."}
            </p>
          </section>

          <section id="google-oauth" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[3].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "يمكن لمعلمي لينك للتعلّم المعتمدين (عند إتاحة الميزة) ربط حساب Google اختيارياً لإنشاء روابط Google Meet وأحداث تقويم Google للدروس المؤكدة تلقائياً."
                : "Approved Link Learn teachers may optionally connect their Google account (where enabled) to automate Google Meet links and Google Calendar events for confirmed lessons."}
            </p>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li>
                {isAr ? (
                  <>
                    <strong>بيانات Google التي نصل إليها:</strong> نطلب نطاقي OAuth فقط:{" "}
                    <code dir="ltr" style={codeWrapStyle}>https://www.googleapis.com/auth/calendar.events</code>{" "}
                    (لإنشاء وتحديث وإلغاء أحداث التقويم مع روابط Google Meet لدروس عمرة لينك المؤكدة) و{" "}
                    <code dir="ltr" style={codeWrapStyle}>https://www.googleapis.com/auth/userinfo.email</code>{" "}
                    (لعرض حساب Google المرتبط في إعدادات المعلم).
                  </>
                ) : (
                  <>
                    <strong>Google User Data Accessed:</strong> We request only two OAuth scopes:{" "}
                    <code style={codeWrapStyle}>https://www.googleapis.com/auth/calendar.events</code>{" "}
                    (to create, update/reschedule, and cancel calendar events with Google Meet conference links for confirmed Umrah Link lessons) and{" "}
                    <code style={codeWrapStyle}>https://www.googleapis.com/auth/userinfo.email</code>{" "}
                    (to display which Google account is connected in your teacher settings).
                  </>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>كيفية استخدام البيانات:</strong> يُستخدم الوصول إلى تقويم Google حصرياً لإدارة أحداث Google Meet المرتبطة بحجوزات الدروس المؤكدة في عمرة لينك. لا نقرأ أحداث التقويم الشخصية الأخرى أو جهات الاتصال أو رسائل Gmail.</>
                ) : (
                  <><strong>How Data Is Used:</strong> Google Calendar access is used strictly to provision, reschedule, and cancel Google Meet lesson events initiated by confirmed bookings on Umrah Link. We do not read unrelated personal calendar events, contacts, or Gmail messages.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>التخزين والحماية:</strong> تُشفَّر رموز التحديث (Refresh Tokens) على الخادم باستخدام مفاتيح تشفير خاصة ولا تُكشف للمتصفح أو لأي طرف ثالث.</>
                ) : (
                  <><strong>Storage &amp; Protection:</strong> OAuth refresh tokens are encrypted at rest on our backend using server-side encryption keys and are never exposed to the frontend browser or third parties.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>سياسة بيانات مستخدمي Google API (الاستخدام المحدود):</strong> يلتزم استخدام عمرة لينك للمعلومات الواردة من واجهات Google API بسياسة بيانات مستخدمي Google API، بما في ذلك متطلبات الاستخدام المحدود (Limited Use). لا نبيع بيانات مستخدمي Google مطلقاً ولا نستخدمها للإعلانات أو تدريب نماذج الذكاء الاصطناعي.</>
                ) : (
                  <><strong>Google API Services User Data Policy (Limited Use):</strong> Umrah Link&apos;s use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements. We never sell Google user data or use it for advertising, profiling, or AI model training.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>إلغاء الربط:</strong> يمكن للمعلمين فصل حساب Google في أي وقت من إعدادات مساحة عمل المعلم؛ ويُرسَل طلب إلغاء صلاحية الرمز إلى Google ويُحذف الرمز المشفر من قاعدة بياناتنا. كما يمكن للمعلمين إضافة روابط <code dir="ltr" style={codeWrapStyle}>https://meet.google.com/...</code> يدوياً دون ربط تقويم Google.</>
                ) : (
                  <><strong>Disconnection &amp; Revocation:</strong> Teachers can disconnect their Google account at any time from the Teacher Workspace Settings tab. Disconnecting sends a token revocation request to Google and permanently clears the stored encrypted refresh token from our database. Teachers may also attach manual <code style={codeWrapStyle}>https://meet.google.com/...</code> links instead of connecting Google Calendar.</>
                )}
              </li>
            </ul>
          </section>

          <section id="r2-storage" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[4].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "تُخزَّن ملفات الإنتاج في Cloudflare R2 عبر ثلاث حاويات خاصة (مع تعطيل الوصول العام) ولا يُسمح بالوصول إليها إلا عبر روابط موقعة قصيرة المدة ومصرح بها للمشاركين المعنيين:"
                : "Production files are stored in Cloudflare R2 across three private buckets (with public bucket access disabled) and accessed exclusively via short-lived, participant-authorized signed URLs:"}
            </p>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li>
                {isAr ? (
                  <><strong>حاوية الوسائط (<code dir="ltr" style={codeWrapStyle}>umrahlink-media</code>):</strong> صور الملف الشخصي والعرض، وتُفحص من حيث النوع وتُزال بيانات EXIF الوصفية وتُضغط بصيغة WebP، وتُحذف الصور القديمة عند استبدالها أو إزالتها.</>
                ) : (
                  <><strong>Media Bucket (<code style={codeWrapStyle}>umrahlink-media</code>):</strong> Profile and display images, validated for file type and magic-byte signatures, stripped of EXIF metadata, and compressed to WebP. Superseded profile photos are deleted when replaced or removed.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>حاوية المستندات الخاصة (<code dir="ltr" style={codeWrapStyle}>umrahlink-private</code>):</strong> مستندات الهوية والتأهيل والعمل، وموارد التعلّم، والواجبات، وتسليمات المشاريع، وأدلة النزاعات؛ ويقتصر الوصول إليها على أصحابها والمشاركين المصرح لهم وفريق الإدارة.</>
                ) : (
                  <><strong>Private Documents Bucket (<code style={codeWrapStyle}>umrahlink-private</code>):</strong> Identity/qualification/business verification documents, learning resources, homework attachments, project deliverables, and dispute evidence. Access is restricted to document owners, authorized participants, and 2FA-verified staff.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>حاوية مقاطع إثبات العمرة (<code dir="ltr" style={codeWrapStyle}>umrahlink-proof</code>):</strong> مقاطع الفيديو الأربع لمراحل عمرة البدل (الميقات، الطواف، السعي، التحلل). يمكن للعميل تنزيل كل مقطع عبر رابط موقع قصير المدة وتأكيد تنزيل المقاطع الأربعة.</>
                ) : (
                  <><strong>Proof Videos Bucket (<code style={codeWrapStyle}>umrahlink-proof</code>):</strong> Four-stage Umrah Badal proof videos (Miqat, Tawaf, Sa&apos;i, Hair-cutting). Customers can download each video via short-lived signed URLs and explicitly confirm all four videos have been downloaded.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>إجراء حذف مقاطع الإثبات:</strong> عند تأكيد العميل تنزيل المقاطع الأربعة واكتمال الحجز دون وجود نزاعات مفتوحة أو قيد المراجعة، تُحذف ملفات الفيديو المؤقتة نهائياً من Cloudflare R2 مع الاحتفاظ بسجلات الحجز وتأكيد الاكتمال. (ملاحظة: الحذف التلقائي الزمني للمقاطع غير المؤكد تنزيلها لم يُفعَّل بعد ويخضع لموافقة مالك المنصة.)</>
                ) : (
                  <><strong>Proof Video Deletion Procedure:</strong> Once the customer explicitly confirms download of all four proof videos, the booking is marked <strong>Completed</strong>, and there are zero open or under-review disputes on that booking, the temporary proof video files are permanently deleted from Cloudflare R2 while booking records, completion confirmations, and provider metadata remain preserved. Note: an automated time-based deletion fallback for unconfirmed downloads has not yet been enabled and remains subject to owner policy approval.</>
                )}
              </li>
            </ul>
          </section>

          <section id="email-stripe" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[5].title}</h2>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li>
                {isAr ? (
                  <><strong>رسائل Brevo التشغيلية:</strong> تُرسل رسائل توثيق الحساب وإعادة تعيين كلمة المرور وإشعارات الحجوزات والدروس والطلبات وتحديثات اعتماد المزودين وإيصالات المساهمات عبر خادم Brevo SMTP من <code dir="ltr" style={codeWrapStyle}>noreply@linkumrah.com</code> باستخدام TLS.</>
                ) : (
                  <><strong>Brevo Transactional Emails:</strong> Account verification, password resets, booking/lesson/order notifications, provider approval updates, and contribution confirmations are delivered via Brevo SMTP from <code style={codeWrapStyle}>noreply@linkumrah.com</code> over TLS.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>المساهمات الطوعية عبر Stripe:</strong> يمكن للمستخدمين والزوار دعم عمرة لينك اختيارياً في صفحة <Link href="/support-us" style={{ color: "#06452f", fontWeight: 600 }}>/support-us</Link> عبر صفحة الدفع المستضافة لدى Stripe. لا تحتفظ عمرة لينك بأرقام البطاقات الكاملة. تذهب المساهمات الطوعية إلى حساب Stripe الخاص بمشغل المنصة للمساعدة في تغطية تكاليف البنية التحتية والتشغيل، وليست تبرعات خيرية أو معفاة ضريبياً، ولا تمنح أي أولوية أو امتيازات في المنصة.</>
                ) : (
                  <><strong>Stripe Voluntary Contributions:</strong> Registered users and guests may optionally support Umrah Link on <Link href="/support-us" style={{ color: "#06452f", fontWeight: 600 }}>/support-us</Link> via Stripe-hosted Checkout. Umrah Link does not store full card numbers; Stripe processes payment card data under PCI-DSS standards. Voluntary contributions go directly to the operator&apos;s Stripe account to help cover platform infrastructure and operating costs, are not charitable or tax-deductible donations, and provide no preferential marketplace access.</>
                )}
              </li>
              <li>
                {isAr ? (
                  <><strong>السجلات التاريخية:</strong> تظل أي سجلات مدفوعات أو سحوبات سابقة أُنشئت في إصدارات سابقة من المنصة محفوظة لأغراض المحاسبة والامتثال القانوني.</>
                ) : (
                  <><strong>Historical Records:</strong> Any historical platform payment or payout records created under earlier platform versions remain preserved for accounting and legal compliance.</>
                )}
              </li>
            </ul>
          </section>

          <section id="cookies-security" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[6].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "نستخدم بيانات الجلسة الأساسية والمصادقة والحماية من CSRF وتفضيل اللغة اللازمة لتشغيل المنصة بأمان، ولا نستخدم متتبعات إعلانية خارجية. وتشمل ضوابط الأمان التشفير عبر TLS أثناء النقل، وتجزئة كلمات المرور، وتقييد معدل الطلبات، وفحص الملفات المرفوعة، والتحقق بخطوتين الإلزامي للمعلمين وفريق الإدارة."
                : "We use essential session, authentication, CSRF protection, and language-preference storage required to operate the platform securely. We do not use third-party advertising trackers. Security controls include TLS encryption in transit, Argon2/PBKDF2 password hashing, API rate throttling, magic-byte upload validation, and mandatory TOTP 2FA for teachers and staff administrators."}
            </p>
          </section>

          <section id="children" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[7].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "حسابات عمرة لينك مخصصة للبالغين بعمر 18 عاماً فأكثر. حجوزات القاصرين في لينك للتعلّم غير متاحة حالياً لحين تفعيل ضوابط حماية الطفل، ولا يُجيز اعتماد المعلم العام تدريس القاصرين دون مراجعة حماية إضافية وموافقة ولي الأمر الموثقة."
                : "Umrah Link accounts are intended for adults aged 18 and over. Child-learner bookings in Link Learn are currently disabled pending safeguarding activation, and general teacher approval does not authorize teaching children without separate child-safeguarding clearance and verified parental consent."}
            </p>
          </section>

          <section id="retention-rights" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[8].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr ? (
                <>
                  تشمل الأسس القانونية لمعالجة البيانات <strong>تنفيذ العقد</strong> (توفير الحساب والحجوزات والمراسلات)، و<strong>المصلحة المشروعة</strong> (سلامة المنصة ومنع الاحتيال وحل النزاعات)، و<strong>الالتزام القانوني</strong> (الامتثال المحاسبي والحماية)، و<strong>الموافقة</strong> (ربط تقويم Google الاختياري والمساهمات الطوعية).
                </>
              ) : (
                <>
                  Under UK GDPR, our lawful bases for processing include <strong>performance of a contract</strong> (providing your account, bookings, messaging, and workspace features), <strong>legitimate interests</strong> (platform safety, fraud prevention, dispute mediation), <strong>legal obligation</strong> (tax, accounting, and safeguarding compliance), and <strong>consent</strong> (optional Google Calendar connection and voluntary contributions).
                </>
              )}
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr ? (
                <>
                  لك الحق في الوصول إلى بياناتك الشخصية أو تصحيحها أو حذفها أو تقييد معالجتها أو نقلها أو الاعتراض عليها. ونظراً لعدم توفر زر حذف ذاتي آلي في إعدادات الحساب حالياً، يمكنك طلب حذف الحساب أو تصدير البيانات عبر التواصل معنا على{" "}
                  <a href="mailto:noreply@linkumrah.com" style={{ color: "#06452f", fontWeight: 600 }}>noreply@linkumrah.com</a>. نحتفظ بسجلات الحجوزات والنزاعات والتدقيق والسجلات المالية التاريخية عند وجود التزام قانوني بذلك.
                </>
              ) : (
                <>
                  You have the right to access, rectify, erase, restrict, or port your personal data, and to object to processing. Note that a self-service automated account deletion button is not yet implemented in Account Settings; you may request account deletion or data export by contacting{" "}
                  <a href="mailto:noreply@linkumrah.com" style={{ color: "#06452f", fontWeight: 600 }}>noreply@linkumrah.com</a>. We retain booking, dispute, audit, and historical financial records where required for legal or dispute-resolution obligations.
                </>
              )}
            </p>
          </section>

          <section id="transfers-enquiries" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[9].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr
                ? "قد تُعالج بياناتك لدى مزودي البنية التحتية الأساسيين لدينا (Vercel لاستضافة الواجهة، وHeroku EU لاستضافة الخادم وقاعدة بيانات PostgreSQL، وCloudflare R2 لتخزين الملفات، وBrevo للبريد التشغيلي، وStripe للمساهمات الطوعية، وGoogle لتكامل التقويم وMeet الاختياري) وفق ضمانات حماية البيانات المناسبة."
                : "Your data may be processed by our core infrastructure providers (Vercel for frontend hosting, Heroku EU for backend & PostgreSQL hosting, Cloudflare R2 for object storage, Brevo for transactional email, Stripe for voluntary contributions, and Google for optional Calendar/Meet integration) under appropriate data-processing safeguards."}
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              {isAr ? (
                <>
                  إذا كانت لديك أي مخاوف بشأن كيفية التعامل مع بياناتك، يُرجى التواصل معنا أولاً لمعالجتها. كما يحق لك تقديم شكوى إلى مكتب مفوض المعلومات البريطاني (ICO). طالع أيضاً{" "}
                  <Link href="/terms" style={{ color: "#06452f", fontWeight: 600 }}>شروط الخدمة</Link>.
                </>
              ) : (
                <>
                  If you have concerns about how your data is handled, contact us first so we can resolve it. You also have the right to lodge a complaint with the UK Information Commissioner&apos;s Office (ICO). See also our{" "}
                  <Link href="/terms" style={{ color: "#06452f", fontWeight: 600 }}>Terms of Service</Link>.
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
