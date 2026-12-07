"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, LayoutDashboard, LogOut, Menu, Settings, X } from "lucide-react";
import { ReactNode, useEffect, useRef, useState } from "react";

import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/components/LanguageProvider";
import { ApiUser, WorkspaceMode, listNotifications, logout, updateWorkspaceMode } from "@/lib/api";
import { buildSignInUrl, clearAuth, getAuthToken, getStoredUser, setStoredUser } from "@/lib/auth-client";
import { withReturnTo } from "@/lib/navigation";
import { ENABLE_LINK_LEARN } from "@/lib/feature-flags";
import { withLocale } from "@/lib/i18n";

type NavLink = {
  href: string;
  label: string;
};

export default function AppTopNav({
  links: _links,
  actions: _actions,
}: {
  links?: NavLink[];
  actions?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<ApiUser | null>(null);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    const stored = getStoredUser();
    if (token && stored) {
      setUser(stored);
      listNotifications(token, { unread: 1 })
        .then((res) => setUnreadCount(res.count ?? res.results?.length ?? 0))
        .catch(() => {});
    }
  }, []);

  const isStaff = Boolean(user && (user.is_staff || user.role === "ADMIN"));
  const activeMode: WorkspaceMode =
    user?.active_workspace_mode || (user?.role === "PROVIDER" ? "PROVIDER" : "CUSTOMER");

  async function handleSwitchMode(nextMode: WorkspaceMode) {
    const token = getAuthToken();
    if (!token || !user || isStaff || switchingMode) return;
    if (activeMode === nextMode) {
      setMenuOpen(false);
      setMobileOpen(false);
      router.push(nextMode === "PROVIDER" ? "/dashboard/provider" : "/dashboard/customer");
      return;
    }
    setSwitchingMode(true);
    try {
      const updated = await updateWorkspaceMode(token, nextMode);
      setStoredUser(updated);
      setUser(updated);
      setMenuOpen(false);
      setMobileOpen(false);
      router.push(nextMode === "PROVIDER" ? "/dashboard/provider" : "/dashboard/customer");
    } catch {
      // Preserve existing state on network error
    } finally {
      setSwitchingMode(false);
    }
  }

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        setMenuOpen(false);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const mediaQuery = window.matchMedia("(min-width: 1081px)");
    const handleResizeToDesktop = (event: MediaQueryListEvent | MediaQueryList) => {
      if (event.matches) {
        setMobileOpen(false);
      }
    };

    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleClickOutside);
    mediaQuery.addEventListener("change", handleResizeToDesktop);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleClickOutside);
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
      // Clear local session regardless of network outcome
    } finally {
      clearAuth();
      setUser(null);
      setMenuOpen(false);
      setMobileOpen(false);
      router.push("/");
    }
  }

  const dashboardHref = isStaff
    ? "/staff-portal"
    : activeMode === "PROVIDER"
    ? "/dashboard/provider"
    : "/dashboard/customer";

  const displayName = user
    ? `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.username
    : "";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "UL";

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
          <Link
            href="/umrah"
            className={`ul-nav-item${pathname?.startsWith("/umrah") ? " ul-nav-item-active" : ""}`}
            aria-current={pathname?.startsWith("/umrah") ? "page" : undefined}
          >
            {t("Umrah Services", "خدمات العمرة")}
          </Link>
          <Link
            href={ENABLE_LINK_LEARN ? "/learn" : "/#link-learn"}
            className={`ul-nav-item${pathname?.startsWith("/learn") ? " ul-nav-item-active" : ""}`}
            aria-current={pathname?.startsWith("/learn") ? "page" : undefined}
          >
            {t("Link Learn", "لينك للتعلّم")}
          </Link>
          <Link
            href="/requests"
            className={`ul-nav-item${pathname?.startsWith("/requests") ? " ul-nav-item-active" : ""}`}
            aria-current={pathname?.startsWith("/requests") ? "page" : undefined}
          >
            {t("Link Requests", "لينك للطلبات")}
          </Link>
          <Link
            href={withReturnTo("/support-us", pathname)}
            className={`ul-nav-item${pathname?.startsWith("/support-us") ? " ul-nav-item-active" : ""}`}
            aria-current={pathname?.startsWith("/support-us") ? "page" : undefined}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Image
              src="/umrah-link-logo-transparent.png"
              alt=""
              aria-hidden="true"
              width={18}
              height={17}
              style={{ objectFit: "contain", flexShrink: 0 }}
            />
            <span>{t("Support Us", "ادعمنا")}</span>
          </Link>
          {!user && (
            <Link href="/guide" className={`ul-nav-item${pathname?.startsWith("/guide") ? " ul-nav-item-active" : ""}`}>
              {t("Help", "المساعدة")}
            </Link>
          )}
          {user && (
            <>
              <Link
                href={dashboardHref}
                className={`ul-nav-item${pathname?.startsWith("/dashboard") ? " ul-nav-item-active" : ""}`}
                aria-current={pathname?.startsWith("/dashboard") ? "page" : undefined}
              >
                {t("Dashboard", "لوحة التحكم")}
              </Link>
              {!isStaff && (
                <Link
                  href="/messages"
                  className={`ul-nav-item${pathname?.startsWith("/messages") ? " ul-nav-item-active" : ""}`}
                  aria-current={pathname?.startsWith("/messages") ? "page" : undefined}
                >
                  {t("Messages", "الرسائل")}
                </Link>
              )}
            </>
          )}
        </nav>

        <div className="ul-header-actions">
          <LanguageSwitcher />
          {user ? (
            <>
              {!isStaff && (
                <span
                  className={`ul-mode-pill ${activeMode === "PROVIDER" ? "is-provider" : ""}`}
                  style={{ display: "inline-flex" }}
                >
                  {activeMode === "PROVIDER"
                    ? t("Provider mode", "وضع المزود")
                    : t("Customer mode", "وضع العميل")}
                </span>
              )}

              <Link
                href="/notifications"
                className="ul-notif-btn"
                aria-label={t("Notifications", "الإشعارات")}
              >
                <Bell size={17} />
                {unreadCount > 0 ? (
                  <span className="ul-notif-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
                ) : null}
              </Link>

              <div className="ul-account-menu" ref={menuRef}>
                <button
                  type="button"
                  className="ul-account-trigger"
                  aria-expanded={menuOpen}
                  aria-label={t("Account menu", "قائمة الحساب")}
                  onClick={() => setMenuOpen((prev) => !prev)}
                >
                  <span className="ul-account-avatar">{initials}</span>
                  <ChevronDown size={15} />
                </button>

                {menuOpen ? (
                  <div className="ul-account-dropdown" role="menu">
                    <div className="ul-account-section">
                      <div style={{ fontWeight: 600, fontSize: 14, color: "#1d1d1f" }}>{displayName}</div>
                      <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>{user.email}</div>
                    </div>

                    {!isStaff ? (
                      <div className="ul-account-section">
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12, color: "#6b7280" }}>
                          <span>{t("Current workspace", "مساحة العمل الحالية")}</span>
                          <span style={{ fontWeight: 600, color: "#06452f" }}>
                            {activeMode === "PROVIDER" ? t("Provider mode", "وضع المزود") : t("Customer mode", "وضع العميل")}
                          </span>
                        </div>
                        <div className="ul-mode-segment" role="group" aria-label={t("Workspace mode", "وضع الحساب")}>
                          <button
                            type="button"
                            disabled={switchingMode}
                            onClick={() => handleSwitchMode("CUSTOMER")}
                            className={`ul-mode-seg-btn ${activeMode === "CUSTOMER" ? "is-active" : ""}`}
                          >
                            {t("Customer", "عميل")}
                          </button>
                          <button
                            type="button"
                            disabled={switchingMode}
                            onClick={() => handleSwitchMode("PROVIDER")}
                            className={`ul-mode-seg-btn ${activeMode === "PROVIDER" ? "is-active" : ""}`}
                          >
                            {t("Provider", "مزود")}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <Link href={dashboardHref} className="ul-dropdown-item" onClick={() => setMenuOpen(false)}>
                      <LayoutDashboard size={16} />
                      <span>{t("Dashboard", "لوحة التحكم")}</span>
                    </Link>
                    {!isStaff ? (
                      <Link href={withReturnTo("/settings", pathname)} className="ul-dropdown-item" onClick={() => setMenuOpen(false)}>
                        <Settings size={16} />
                        <span>{t("Account settings", "إعدادات الحساب")}</span>
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="ul-dropdown-item"
                      style={{ color: "#991b1b" }}
                    >
                      <LogOut size={16} />
                      <span>{t("Sign out", "تسجيل الخروج")}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <Link href={buildSignInUrl(pathname)} className="ul-btn ul-btn-ghost ul-btn-sm">
                {t("Sign in", "تسجيل الدخول")}
              </Link>
              <Link href="/signup" className="ul-btn ul-btn-primary ul-btn-sm">
                {t("Create account", "إنشاء حساب")}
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
          {user && !isStaff ? (
            <div style={{ padding: "0 0 14px", marginBottom: 10, borderBottom: "1px solid #e5e7eb" }}>
              <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 6 }}>
                {t("Current workspace", "مساحة العمل الحالية")}
              </div>
              <div className="ul-mode-segment">
                <button
                  type="button"
                  disabled={switchingMode}
                  onClick={() => handleSwitchMode("CUSTOMER")}
                  className={`ul-mode-seg-btn ${activeMode === "CUSTOMER" ? "is-active" : ""}`}
                >
                  {t("Customer", "عميل")}
                </button>
                <button
                  type="button"
                  disabled={switchingMode}
                  onClick={() => handleSwitchMode("PROVIDER")}
                  className={`ul-mode-seg-btn ${activeMode === "PROVIDER" ? "is-active" : ""}`}
                >
                  {t("Provider", "مزود")}
                </button>
              </div>
            </div>
          ) : null}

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
            </Link>
            <Link href="/requests" className="ul-mobile-link" onClick={() => setMobileOpen(false)}>
              {t("Link Requests", "لينك للطلبات")}
            </Link>
            <Link
              href={withReturnTo("/support-us", pathname)}
              className="ul-mobile-link"
              onClick={() => setMobileOpen(false)}
              style={{ display: "flex", alignItems: "center", justifyContent: "flex-start", gap: 8 }}
            >
              <Image
                src="/umrah-link-logo-transparent.png"
                alt=""
                aria-hidden="true"
                width={18}
                height={17}
                style={{ objectFit: "contain", flexShrink: 0 }}
              />
              <span>{t("Support Us", "ادعمنا")}</span>
            </Link>
            <Link href="/guide" className="ul-mobile-link" onClick={() => setMobileOpen(false)}>
              {t("Help", "المساعدة")}
            </Link>
            {user && !isStaff && (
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
                <Link href={withReturnTo("/settings", pathname)} className="ul-mobile-link" onClick={() => setMobileOpen(false)}>
                  {t("Account settings", "إعدادات الحساب")}
                </Link>
              </>
            )}
          </nav>

          <div className="ul-mobile-actions">
            {user ? (
              <>
                <Link href={dashboardHref} className="ul-btn ul-btn-outline ul-btn-block" onClick={() => setMobileOpen(false)}>
                  {t("Dashboard", "لوحة التحكم")}
                </Link>
                <button type="button" onClick={handleSignOut} className="ul-btn ul-btn-primary ul-btn-block">
                  {t("Sign out", "تسجيل الخروج")}
                </button>
              </>
            ) : (
              <>
                <Link href={buildSignInUrl(pathname)} className="ul-btn ul-btn-outline ul-btn-block" onClick={() => setMobileOpen(false)}>
                  {t("Sign in", "تسجيل الدخول")}
                </Link>
                <Link href="/signup" className="ul-btn ul-btn-primary ul-btn-block" onClick={() => setMobileOpen(false)}>
                  {t("Create account", "إنشاء حساب")}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
