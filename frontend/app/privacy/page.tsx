"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import AppTopNav from "@/components/AppTopNav";
import SiteFooter from "@/components/SiteFooter";
import ws from "@/components/workspace/workspace.module.css";

const EFFECTIVE_DATE = "7 December 2026";
const LAST_UPDATED = "7 December 2026";

export default function PrivacyPolicyPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const sections = [
    { id: "identity", title: isAr ? "1. هوية المنصة وبيانات التواصل" : "1. Company Identity & Contact Information" },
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
        <article className={ws.wsCard} style={{ padding: "36px 32px", display: "grid", gap: 28 }}>
          <header style={{ borderBottom: "1px solid #e5e7eb", paddingBottom: 24, display: "grid", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Image
                src="/umrah-link-logo-transparent.png"
                alt="Umrah Link"
                width={44}
                height={41}
                style={{ objectFit: "contain" }}
              />
              <span style={{ fontSize: 12, fontWeight: 700, color: "#06452f", letterSpacing: "0.06em" }}>
                UMRAH LINK · LINKUMRAH.COM
              </span>
            </div>
            <h1 style={{ margin: 0, fontSize: "clamp(28px, 4vw, 36px)", fontWeight: 700, color: "#1d1d1f", letterSpacing: "-0.02em" }}>
              {isAr ? "سياسة الخصوصية" : "Privacy Policy"}
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: "#6b7280" }}>
              {isAr
                ? `تاريخ السريان: ${EFFECTIVE_DATE} · آخر تحديث: ${LAST_UPDATED}`
                : `Effective Date: ${EFFECTIVE_DATE} · Last Updated: ${LAST_UPDATED}`}
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              {isAr
                ? "تشرح هذه السياسة كيفية جمع واستخدام وحماية بياناتك الشخصية عبر منصة عمرة لينك (linkumrah.com) بأقسامها الثلاثة: خدمات العمرة، ولينك للتعلّم، ولينك للطلبات."
                : "This Privacy Policy explains how Umrah Link (linkumrah.com) collects, uses, stores, and protects personal data across our unified marketplace platform: Umrah Services, Link Learn, and Link Requests."}
            </p>
          </header>

          <nav aria-label="Table of contents" style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 12, padding: "18px 20px" }}>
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
              Umrah Link (<strong>https://linkumrah.com</strong>) is a personally operated online initiative intended to help people connect with independent service providers across three divisions: Umrah Services, Link Learn, and Link Requests. Umrah Link is not currently operated through a registered company or registered charity.
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              For privacy enquiries, data access requests, or complaints, please contact us via{" "}
              <a href="mailto:noreply@linkumrah.com" style={{ color: "#06452f", fontWeight: 600 }}>noreply@linkumrah.com</a>{" "}
              (or our designated support channels inside your account).
            </p>
          </section>

          <section id="collection" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[1].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              Every user operates under a single unified account across customer and provider workspaces. Depending on how you use Umrah Link, we collect and process:
            </p>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li><strong>Account &amp; Identity Data:</strong> Full name, email address, hashed password, phone number, country, timezone, preferred language, and workspace mode preference.</li>
              <li><strong>Customer &amp; Booking Data:</strong> Service requests, booking notes, Umrah Badal beneficiary context (reason/relationship), lesson schedules, learning goals, homework submissions, and project milestones/deliverables.</li>
              <li><strong>Provider Profile &amp; Verification Data:</strong> Display name, biography, spoken languages, service locations, qualifications, and private identity/business/qualification documents submitted for manual staff review.</li>
              <li><strong>Communications &amp; Disputes:</strong> In-platform messages, booking status events, reviews, dispute reasons, and uploaded dispute evidence.</li>
              <li><strong>Security &amp; Audit Metadata:</strong> Two-factor authentication (TOTP) status, document access logs (upload, signed URL generation, download timestamps), and staff moderation audit trails.</li>
            </ul>
          </section>

          <section id="divisions" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[2].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              Umrah Link operates as a free, 0% commission marketplace across Umrah Services, Link Learn, and Link Requests. Service prices are set independently by providers, and customers arrange service payments directly with providers.
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              Provider applications are reviewed manually by authorised staff in our private staff portal (protected by mandatory 2FA). Verification documents are never published on public profiles and are accessible only to the submitting user and authorised staff administrators.
            </p>
          </section>

          <section id="google-oauth" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[3].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              Approved Link Learn teachers may optionally connect their Google account to automate Google Meet links and Google Calendar events for confirmed lessons.
            </p>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li><strong>Google User Data Accessed:</strong> We request only two OAuth scopes: <code>https://www.googleapis.com/auth/calendar.events</code> (to create, update/reschedule, and cancel calendar events with Google Meet conference links for confirmed Umrah Link lessons) and <code>https://www.googleapis.com/auth/userinfo.email</code> (to display which Google account is connected in your teacher settings).</li>
              <li><strong>How Data Is Used:</strong> Google Calendar access is used strictly to provision, reschedule, and cancel Google Meet lesson events initiated by confirmed bookings on Umrah Link. We do not read unrelated personal calendar events, contacts, or Gmail messages.</li>
              <li><strong>Storage &amp; Protection:</strong> OAuth refresh tokens are encrypted at rest on our backend using server-side encryption keys and are never exposed to the frontend browser or third parties.</li>
              <li><strong>Google API Services User Data Policy (Limited Use):</strong> Umrah Link&apos;s use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements. We never sell Google user data or use it for advertising, profiling, or AI model training.</li>
              <li><strong>Disconnection &amp; Revocation:</strong> Teachers can disconnect their Google account at any time from the Teacher Workspace Settings tab. Disconnecting sends a token revocation request to Google and permanently clears the stored encrypted refresh token from our database. Teachers may also attach manual <code>https://meet.google.com/...</code> links instead of connecting Google Calendar.</li>
            </ul>
          </section>

          <section id="r2-storage" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[4].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              Production files are stored in Cloudflare R2 across three private buckets (with public bucket access disabled) and accessed exclusively via short-lived, participant-authorized signed URLs:
            </p>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li><strong>Media Bucket (<code>umrahlink-media</code>):</strong> Profile and display images, validated for file type and magic-byte signatures, stripped of EXIF metadata, and compressed to WebP. Superseded profile photos are deleted when replaced or removed.</li>
              <li><strong>Private Documents Bucket (<code>umrahlink-private</code>):</strong> Identity/qualification/business verification documents, learning resources, homework attachments, project deliverables, and dispute evidence. Access is restricted to document owners, authorized participants, and 2FA-verified staff.</li>
              <li><strong>Proof Videos Bucket (<code>umrahlink-proof</code>):</strong> Four-stage Umrah Badal proof videos (Miqat, Tawaf, Sa&apos;i, Hair-cutting). Customers can download each video via short-lived signed URLs and explicitly confirm all four videos have been downloaded.</li>
              <li><strong>Proof Video Deletion Procedure:</strong> Once the customer explicitly confirms download of all four proof videos, the booking is marked <strong>Completed</strong>, and there are zero open or under-review disputes on that booking, the temporary proof video files are permanently deleted from Cloudflare R2 while booking records, completion confirmations, and provider metadata remain preserved. Note: an automated time-based deletion fallback for unconfirmed downloads has not yet been enabled and remains subject to owner policy approval.</li>
            </ul>
          </section>

          <section id="email-stripe" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[5].title}</h2>
            <ul style={{ margin: 0, paddingInlineStart: 20, display: "grid", gap: 6, fontSize: 15, color: "#374151", lineHeight: 1.65 }}>
              <li><strong>Brevo Transactional Emails:</strong> Account verification, password resets, booking/lesson/order notifications, provider approval updates, and contribution confirmations are delivered via Brevo SMTP from <code>noreply@linkumrah.com</code> over TLS.</li>
              <li><strong>Stripe Voluntary Contributions:</strong> Registered users and guests may optionally support Umrah Link on <Link href="/support-us" style={{ color: "#06452f", fontWeight: 600 }}>/support-us</Link> via Stripe-hosted Checkout. Umrah Link does not store full card numbers; Stripe processes payment card data under PCI-DSS standards. Voluntary contributions go directly to the operator&apos;s Stripe account to help cover platform infrastructure and operating costs, are not charitable or tax-deductible donations, and provide no preferential marketplace access.</li>
              <li><strong>Historical Records:</strong> Any historical platform payment or payout records created under earlier platform versions remain preserved for accounting and legal compliance.</li>
            </ul>
          </section>

          <section id="cookies-security" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[6].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              We use essential session, authentication, CSRF protection, and language-preference storage required to operate the platform securely. We do not use third-party advertising trackers. Security controls include TLS encryption in transit, Argon2/PBKDF2 password hashing, API rate throttling, magic-byte upload validation, and mandatory TOTP 2FA for teachers and staff administrators.
            </p>
          </section>

          <section id="children" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[7].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              Umrah Link accounts are intended for adults aged 18 and over. Child-learner bookings in Link Learn are currently disabled pending safeguarding activation, and general teacher approval does not authorize teaching children without separate child-safeguarding clearance and verified parental consent.
            </p>
          </section>

          <section id="retention-rights" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[8].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              Under UK GDPR, our lawful bases for processing include <strong>performance of a contract</strong> (providing your account, bookings, messaging, and workspace features), <strong>legitimate interests</strong> (platform safety, fraud prevention, dispute mediation), <strong>legal obligation</strong> (tax, accounting, and safeguarding compliance), and <strong>consent</strong> (optional Google Calendar connection and voluntary contributions).
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              You have the right to access, rectify, erase, restrict, or port your personal data, and to object to processing. Note that a self-service automated account deletion button is not yet implemented in Account Settings; you may request account deletion or data export by contacting{" "}
              <a href="mailto:noreply@linkumrah.com" style={{ color: "#06452f", fontWeight: 600 }}>noreply@linkumrah.com</a>. We retain booking, dispute, audit, and historical financial records where required for legal or dispute-resolution obligations.
            </p>
          </section>

          <section id="transfers-enquiries" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#111827" }}>{sections[9].title}</h2>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              Your data may be processed by our core infrastructure providers (Vercel for frontend hosting, Heroku EU for backend &amp; PostgreSQL hosting, Cloudflare R2 for object storage, Brevo for transactional email, Stripe for voluntary contributions, and Google for optional Calendar/Meet integration) under appropriate data-processing safeguards.
            </p>
            <p style={{ margin: 0, fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
              If you have concerns about how your data is handled, contact us first so we can resolve it. You also have the right to lodge a complaint with the UK Information Commissioner&apos;s Office (ICO). See also our{" "}
              <Link href="/terms" style={{ color: "#06452f", fontWeight: 600 }}>Terms of Service</Link>.
            </p>
          </section>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
