"use client";

import Image from "next/image";
import Link from "next/link";

import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/components/LanguageProvider";
import { ENABLE_LINK_LEARN } from "@/lib/feature-flags";
import { withLocale } from "@/lib/i18n";

export default function SiteFooter() {
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  return (
    <footer className="ul-footer">
      <div className="ul-container">
        <div className="ul-footer-grid">
          <div className="ul-footer-brand">
            <Link href="/" className="ul-footer-logo-link" aria-label="Umrah Link Home">
              <Image
                src="/umrah-link-logo-transparent.png"
                alt="Umrah Link logo"
                width={618}
                height={573}
                className="ul-footer-logo"
              />
            </Link>
            <p className="ul-footer-tagline">
              {t(
                "Pilgrimage support, personal learning and professional expertise — all in one trusted place",
                "دعم العمرة والتعلّم الشخصي والخبرة المهنية — في منصة واحدة موثوقة"
              )}
            </p>
            <div className="ul-footer-lang">
              <LanguageSwitcher />
            </div>
          </div>

          <div className="ul-footer-col">
            <h3 className="ul-footer-heading">{t("Divisions", "الأقسام")}</h3>
            <ul className="ul-footer-list">
              <li>
                <Link href="/umrah">{t("Umrah Services", "خدمات العمرة")}</Link>
              </li>
              <li>
                <Link href={ENABLE_LINK_LEARN ? "/learn" : "/#link-learn"}>
                  {t("Link Learn", "لينك للتعلّم")}
                  {!ENABLE_LINK_LEARN && (
                    <span className="ul-footer-note"> ({t("Coming soon", "قريباً")})</span>
                  )}
                </Link>
              </li>
              <li>
                <Link href="/requests">
                  {t("Link Requests", "لينك للطلبات")}
                </Link>
              </li>
            </ul>
          </div>

          <div className="ul-footer-col">
            <h3 className="ul-footer-heading">{t("Customers", "العملاء")}</h3>
            <ul className="ul-footer-list">
              <li>
                <Link href="/marketplace">{t("Browse Services", "تصفح الخدمات")}</Link>
              </li>
              <li>
                <Link href="/signup">{t("Create account", "إنشاء حساب")}</Link>
              </li>
              <li>
                <Link href="/signin">{t("Sign In", "تسجيل الدخول")}</Link>
              </li>
              <li>
                <Link href="/bookings">{t("My Bookings", "حجوزاتي")}</Link>
              </li>
            </ul>
          </div>

          <div className="ul-footer-col">
            <h3 className="ul-footer-heading">{t("Providers", "مزودو الخدمات")}</h3>
            <ul className="ul-footer-list">
              <li>
                <Link href="/become-provider">{t("Become a Provider", "انضم كمزود خدمة")}</Link>
              </li>
              <li>
                <Link href="/dashboard/provider">{t("Provider Dashboard", "لوحة المزود")}</Link>
              </li>
              <li>
                <Link href="/#about">{t("Verification Standards", "معايير التحقق")}</Link>
              </li>
            </ul>
          </div>

          <div className="ul-footer-col">
            <h3 className="ul-footer-heading">{t("Support & Legal", "الدعم والقانوني")}</h3>
            <ul className="ul-footer-list">
              <li>
                <Link href="/guide">{t("Help & Platform Guide", "المساعدة ودليل المنصة")}</Link>
              </li>
              <li>
                <Link href="/support-us">{t("Support Umrah Link", "ادعم عمرة لينك")}</Link>
              </li>
              <li>
                <Link href="/disputes">{t("Dispute Resolution", "حل النزاعات")}</Link>
              </li>
              <li>
                <Link href="/privacy">{t("Privacy Policy", "سياسة الخصوصية")}</Link>
              </li>
              <li>
                <Link href="/terms">{t("Terms of Service", "شروط الخدمة")}</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="ul-footer-bottom">
          <p>
            © {new Date().getFullYear()} {t("Umrah Link. All rights reserved", "عمرة لينك. جميع الحقوق محفوظة")}
          </p>
          <p className="ul-footer-legal-note">
            {t(
              "Umrah Link operates as an online marketplace intermediary connecting customers with independent verified providers.",
              "تعمل عمرة لينك كوسيط سوق إلكتروني يربط العملاء بمزودي خدمات مستقلين ومعتمدين."
            )}
          </p>
        </div>
      </div>
    </footer>
  );
}
