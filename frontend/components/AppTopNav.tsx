"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import { ReactNode, useEffect, useState } from "react";

import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/components/LanguageProvider";
import { ApiUser, logout } from "@/lib/api";
import { clearAuth, getAuthToken, getStoredUser } from "@/lib/auth-client";
import { ENABLE_LINK_LEARN } from "@/lib/feature-flags";
import { withLocale } from "@/lib/i18n";

type NavLink = {
  href: string;
  label: string;
};

export default function AppTopNav({
  links: _links,
  actions: _actions
}: {
  links?: NavLink[];
  actions?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<ApiUser | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    const stored = getStoredUser();
    if (token && stored) {
      setUser(stored);
    }
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    const mediaQuery = window.matchMedia("(min-width: 1081px)");
    const handleResizeToDesktop = (event: MediaQueryListEvent | MediaQueryList) => {
      if (event.matches) {
        setMobileOpen(false);
      }
    };

    document.addEventListener("keydown", handleKey);
    mediaQuery.addEventListener("change", handleResizeToDesktop);
    return () => {
      document.removeEventListener("keydown", handleKey);
      mediaQuery.removeEventListener("change", handleResizeToDesktop);
    };
  }, []);

  async function handleSignOut() {
    try {
      const token = getAuthToken();
      if (token) {
        await logout(token);
      }
    } catch {
      // Clear local session regardless of network outcome.
    } finally {
      clearAuth();
      setUser(null);
      setMobileOpen(false);
      router.push("/");
    }
  }

  return (
    <header className="ul-header">
      <div className="ul-header-inner">
        <Link href="/" className="ul-brand-link" aria-label="Umrah Link Home">
          <Image
            src="/umrah-link-logo-transparent.png"
            alt="Umrah Link logo"
            width={618}
            height={573}
            priority
            className="ul-brand-logo"
          />
        </Link>

        <nav className="ul-desktop-nav" aria-label={t("Primary navigation", "التنقل الرئيسي")}>
          <Link href="/umrah" className="ul-nav-item">
            {t("Umrah Services", "خدمات العمرة")}
          </Link>
          <Link
            href={ENABLE_LINK_LEARN ? "/learn" : "/#link-learn"}
            className={`ul-nav-item${pathname?.startsWith("/learn") ? " ul-nav-item-active" : ""}`}
            aria-current={pathname?.startsWith("/learn") ? "page" : undefined}
          >
            {t("Link Learn", "لينك للتعلّم")}
          </Link>
          <Link href="/#link-requests" className="ul-nav-item">
            {t("Link Requests", "لينك للطلبات")}
          </Link>
          <Link href="/#about" className="ul-nav-item">
            {t("About", "عن المنصة")}
          </Link>
          <Link href="/guide" className="ul-nav-item">
            {t("Help", "المساعدة")}
          </Link>
          {user && (
            <>
              <Link href={user.role === "PROVIDER" ? "/dashboard/provider" : "/dashboard/customer"} className="ul-nav-item">
                {t("Dashboard", "لوحة التحكم")}
              </Link>
              <Link href="/bookings" className="ul-nav-item">
                {t("Bookings", "الحجوزات")}
              </Link>
              <Link href="/messages" className="ul-nav-item">
                {t("Messages", "الرسائل")}
              </Link>
            </>
          )}
        </nav>

        <div className="ul-header-actions">
          <LanguageSwitcher />
          {user ? (
            <>
              <Link href="/notifications" className="ul-btn ul-btn-ghost ul-btn-sm">
                {t("Notifications", "الإشعارات")}
              </Link>
              <button type="button" onClick={handleSignOut} className="ul-btn ul-btn-primary ul-btn-sm">
                {t("Sign Out", "تسجيل الخروج")}
              </button>
            </>
          ) : (
            <>
              <Link href="/signin" className="ul-btn ul-btn-ghost ul-btn-sm">
                {t("Sign In", "تسجيل الدخول")}
              </Link>
              <Link href="/signup/provider" className="ul-btn ul-btn-primary ul-btn-sm">
                {t("Become a Provider", "انضم كمزود خدمة")}
              </Link>
            </>
          )}

          <button
            type="button"
            className="ul-mobile-toggle"
            aria-label={mobileOpen ? t("Close menu", "إغلاق القائمة") : t("Open menu", "فتح القائمة")}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="ul-mobile-drawer" role="dialog" aria-label={t("Mobile navigation", "قائمة الجوال")}>
          <nav className="ul-mobile-nav">
            <Link href="/umrah" className="ul-mobile-link" onClick={() => setMobileOpen(false)}>
              {t("Umrah Services", "خدمات العمرة")}
            </Link>
            <Link
              href={ENABLE_LINK_LEARN ? "/learn" : "/#link-learn"}
              className="ul-mobile-link"
              onClick={() => setMobileOpen(false)}
            >
              {t("Link Learn", "لينك للتعلّم")}
              {!ENABLE_LINK_LEARN && <span className="ul-mobile-tag">{t("Coming soon", "قريباً")}</span>}
            </Link>
            <Link href="/#link-requests" className="ul-mobile-link" onClick={() => setMobileOpen(false)}>
              {t("Link Requests", "لينك للطلبات")}
              <span className="ul-mobile-tag">{t("Coming soon", "قريباً")}</span>
            </Link>
            <Link href="/#about" className="ul-mobile-link" onClick={() => setMobileOpen(false)}>
              {t("About", "عن المنصة")}
            </Link>
            <Link href="/guide" className="ul-mobile-link" onClick={() => setMobileOpen(false)}>
              {t("Help", "المساعدة")}
            </Link>
            {user && (
              <>
                <Link href="/bookings" className="ul-mobile-link" onClick={() => setMobileOpen(false)}>
                  {t("Bookings", "الحجوزات")}
                </Link>
                <Link href="/messages" className="ul-mobile-link" onClick={() => setMobileOpen(false)}>
                  {t("Messages", "الرسائل")}
                </Link>
                <Link href="/notifications" className="ul-mobile-link" onClick={() => setMobileOpen(false)}>
                  {t("Notifications", "الإشعارات")}
                </Link>
              </>
            )}
          </nav>

          <div className="ul-mobile-actions">
            {user ? (
              <>
                <Link href="/dashboard" className="ul-btn ul-btn-outline ul-btn-block" onClick={() => setMobileOpen(false)}>
                  {t("Dashboard", "لوحة التحكم")}
                </Link>
                <button type="button" onClick={handleSignOut} className="ul-btn ul-btn-primary ul-btn-block">
                  {t("Sign Out", "تسجيل الخروج")}
                </button>
              </>
            ) : (
              <>
                <Link href="/signin" className="ul-btn ul-btn-outline ul-btn-block" onClick={() => setMobileOpen(false)}>
                  {t("Sign In", "تسجيل الدخول")}
                </Link>
                <Link href="/signup/provider" className="ul-btn ul-btn-primary ul-btn-block" onClick={() => setMobileOpen(false)}>
                  {t("Become a Provider", "انضم كمزود خدمة")}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
