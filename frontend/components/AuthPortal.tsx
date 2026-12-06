"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";

import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/components/LanguageProvider";
import { DivisionIcon } from "@/components/workspace/WorkspacePrimitives";
import { getErrorMessage, login, registerUnified } from "@/lib/api";
import { getAuthToken, getStoredUser, isSafeInternalPath, saveAuth } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import styles from "./auth-portal.module.css";

type AuthMode = "login" | "register";
type AuthContext = "auth" | "signin" | "signup" | "signup-customer" | "signup-provider";

function buildSafeNext(rawNext: string | null): string | null {
  return isSafeInternalPath(rawNext) ? rawNext : null;
}

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function deriveUsername(email: string, fullName: string): string {
  const local = (email.split("@")[0] || fullName || "user")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");
  const base = (local || "user").slice(0, 18);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}_${suffix}`;
}

export default function AuthPortal({ context }: { context: AuthContext }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = <T,>(en: T, ar: T) => withLocale(locale, en, ar);

  const initialMode: AuthMode =
    context === "signup" || context === "signup-customer" || context === "signup-provider"
      ? "register"
      : "login";

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sign-in state
  const [loginCredential, setLoginCredential] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Unified Sign-up state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsConsent, setTermsConsent] = useState(false);

  const nextUrl = useMemo(() => buildSafeNext(searchParams?.get("next") ?? null), [searchParams]);
  const sessionExpired = searchParams?.get("session_expired") === "1";
  const divisionIntent = useMemo(() => {
    const raw = (searchParams?.get("division") ?? "").trim().toUpperCase();
    return raw === "UMRAH" || raw === "LEARN" || raw === "REQUESTS" ? raw : null;
  }, [searchParams]);

  const isProviderIntent = context === "signup-provider" || Boolean(divisionIntent);

  function resolveIntentDestination(): string | null {
    if (!isProviderIntent) return null;
    if (divisionIntent === "UMRAH") return "/umrah/apply";
    if (divisionIntent === "LEARN") return "/learn/apply";
    if (divisionIntent === "REQUESTS") return "/requests/apply";
    return "/become-provider";
  }

  useEffect(() => {
    const tk = getAuthToken();
    const u = getStoredUser();
    if (!tk || !u) return;
    if (u.is_staff || u.role === "ADMIN") {
      router.replace("/staff-portal");
      return;
    }
    if (nextUrl) {
      router.replace(nextUrl);
      return;
    }
    const intentDest = resolveIntentDestination();
    if (intentDest) {
      router.replace(intentDest);
      return;
    }
    router.replace(u.active_workspace_mode === "PROVIDER" ? "/dashboard/provider" : "/dashboard/customer");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, nextUrl, isProviderIntent, divisionIntent]);

  function resolvePostAuthDestination(authUser: { is_staff?: boolean; role?: string; active_workspace_mode?: string }): string {
    if (authUser.is_staff || authUser.role === "ADMIN") {
      return "/staff-portal";
    }
    if (nextUrl) {
      return nextUrl;
    }
    const intentDest = resolveIntentDestination();
    if (intentDest) {
      return intentDest;
    }
    return authUser.active_workspace_mode === "PROVIDER" ? "/dashboard/provider" : "/dashboard/customer";
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const auth = await login({
        username_or_email: loginCredential.trim(),
        password: loginPassword,
      });
      saveAuth(auth, rememberMe);
      router.push(resolvePostAuthDestination(auth.user));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError(t("Please enter your full name", "يرجى إدخال الاسم الكامل"));
      return;
    }
    if (!email.trim()) {
      setError(t("Please enter your email address", "يرجى إدخال البريد الإلكتروني"));
      return;
    }
    if (password.length < 8 || /^\d+$/.test(password)) {
      setError(t("Password must be at least 8 characters and not entirely numeric", "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وألا تكون أرقاماً فقط"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("Passwords do not match", "كلمتا المرور غير متطابقتين"));
      return;
    }
    if (!termsConsent) {
      setError(t("Please agree to the Terms of Service and Privacy Policy", "يرجى الموافقة على شروط الخدمة وسياسة الخصوصية"));
      return;
    }

    const { firstName, lastName } = splitFullName(fullName);
    setLoading(true);
    try {
      const auth = await registerUnified({
        username: deriveUsername(email.trim(), fullName),
        email: email.trim(),
        password,
        password_confirm: confirmPassword,
        first_name: firstName,
        last_name: lastName,
        workspace_mode: isProviderIntent ? "PROVIDER" : "CUSTOMER",
      });
      saveAuth(auth, true);
      router.push(resolvePostAuthDestination(auth.user));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <Link href="/" className={styles.backHome}>
          <span aria-hidden="true">←</span>
          <span>{t("Back to Umrah Link", "العودة إلى عمرة لينك")}</span>
        </Link>
        <LanguageSwitcher />
      </div>

      <main className={styles.main}>
        <section className={`${styles.card} ${mode === "register" ? styles.cardWide : ""}`}>
          <div className={styles.logoWrap}>
            <Link href="/" aria-label="Umrah Link">
              <Image
                src="/umrah-link-logo-transparent.png"
                alt="Umrah Link"
                width={170}
                height={58}
                className={styles.logoImg}
                priority
              />
            </Link>
          </div>

          {mode === "login" ? (
            <>
              <div className={styles.header}>
                <h1 className={styles.title}>{t("Welcome back", "مرحباً بعودتك")}</h1>
                <p className={styles.subtitle}>
                  {t("Sign in to your Umrah Link account", "سجّل الدخول إلى حسابك في عمرة لينك")}
                </p>
              </div>

              {sessionExpired ? (
                <div
                  role="status"
                  style={{
                    background: "#fef3c7",
                    border: "1px solid #f59e0b",
                    color: "#92400e",
                    borderRadius: 10,
                    padding: "10px 14px",
                    fontSize: 13,
                    marginBottom: 14,
                  }}
                >
                  {t(
                    "Your session expired. Sign in again to continue where you left off.",
                    "انتهت صلاحية جلستك. سجّل الدخول مجدداً للمتابعة من حيث توقفت."
                  )}
                </div>
              ) : null}

              {error ? <div className={styles.errorBox}>{error}</div> : null}

              <form onSubmit={handleLogin} className={styles.form}>
                <div className={styles.field}>
                  <label htmlFor="auth-email" className={styles.label}>
                    {t("Email address", "البريد الإلكتروني")}
                  </label>
                  <input
                    id="auth-email"
                    type="text"
                    required
                    autoComplete="username"
                    className={styles.input}
                    value={loginCredential}
                    onChange={(e) => setLoginCredential(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="auth-password" className={styles.label}>
                    {t("Password", "كلمة المرور")}
                  </label>
                  <div className={styles.passwordWrap}>
                    <input
                      id="auth-password"
                      type={showLoginPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      className={`${styles.input} ${styles.passwordInput}`}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={t("Enter your password", "أدخل كلمة المرور")}
                    />
                    <button
                      type="button"
                      className={styles.eyeBtn}
                      aria-label={showLoginPassword ? t("Hide password", "إخفاء كلمة المرور") : t("Show password", "إظهار كلمة المرور")}
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                    >
                      {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className={styles.rowBetween}>
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>{t("Remember me", "تذكرني")}</span>
                  </label>
                  <Link href="/password/reset" className={styles.forgotLink}>
                    {t("Forgot password", "نسيت كلمة المرور")}
                  </Link>
                </div>

                <button type="submit" className={styles.submitBtn} disabled={loading}>
                  {loading ? t("Signing in...", "جاري تسجيل الدخول...") : t("Sign in", "تسجيل الدخول")}
                </button>
              </form>

              <p className={styles.switchPrompt}>
                {t("New to Umrah Link?", "جديد في عمرة لينك؟")}{" "}
                <button
                  type="button"
                  className={styles.switchLink}
                  onClick={() => {
                    setError(null);
                    setMode("register");
                  }}
                >
                  {t("Create an account", "أنشئ حساباً")}
                </button>
              </p>

              <div className={styles.footerDivisions}>
                {t("Umrah Services · Link Learn · Link Requests", "خدمات العمرة · لينك للتعلّم · لينك للطلبات")}
              </div>
            </>
          ) : (
            <>
              <div className={styles.header}>
                <h1 className={styles.title}>{t("One account. More possibilities", "حساب واحد. إمكانيات أكثر")}</h1>
                <p className={styles.subtitle}>
                  {t(
                    "Join a connected marketplace for pilgrimage, learning and professional services",
                    "انضم إلى منصة متكاملة لخدمات العمرة والتعلّم والخدمات الاحترافية"
                  )}
                </p>
              </div>

              {isProviderIntent ? (
                <div className={styles.infoBanner}>
                  {t(
                    "Create your Umrah Link account first, then continue directly to your provider application",
                    "أنشئ حسابك في عمرة لينك أولاً، ثم تابع مباشرة إلى طلب الانضمام كمزود خدمة"
                  )}
                </div>
              ) : null}

              <div className={styles.divisionsRow}>
                <div className={styles.divisionChip}>
                  <span className={styles.divisionIconBox}>
                    <DivisionIcon division="UMRAH" size={18} />
                  </span>
                  <span className={styles.divisionLabel}>{t("Umrah Services", "خدمات العمرة")}</span>
                </div>
                <div className={styles.divisionChip}>
                  <span className={styles.divisionIconBox}>
                    <DivisionIcon division="LEARN" size={18} />
                  </span>
                  <span className={styles.divisionLabel}>{t("Link Learn", "لينك للتعلّم")}</span>
                </div>
                <div className={styles.divisionChip}>
                  <span className={styles.divisionIconBox}>
                    <DivisionIcon division="REQUESTS" size={18} />
                  </span>
                  <span className={styles.divisionLabel}>{t("Link Requests", "لينك للطلبات")}</span>
                </div>
              </div>

              {sessionExpired ? (
                <div
                  role="status"
                  style={{
                    background: "#fef3c7",
                    border: "1px solid #f59e0b",
                    color: "#92400e",
                    borderRadius: 10,
                    padding: "10px 14px",
                    fontSize: 13,
                    marginBottom: 14,
                  }}
                >
                  {t(
                    "Your session expired. Sign in again to continue where you left off.",
                    "انتهت صلاحية جلستك. سجّل الدخول مجدداً للمتابعة من حيث توقفت."
                  )}
                </div>
              ) : null}

              {error ? <div className={styles.errorBox}>{error}</div> : null}

              <form onSubmit={handleRegister} className={styles.form}>
                <div className={styles.field}>
                  <label htmlFor="reg-fullname" className={styles.label}>
                    {t("Full name", "الاسم الكامل")}
                  </label>
                  <input
                    id="reg-fullname"
                    type="text"
                    required
                    autoComplete="name"
                    className={styles.input}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t("Enter your full name", "أدخل اسمك الكامل")}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="reg-email" className={styles.label}>
                    {t("Email address", "البريد الإلكتروني")}
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    autoComplete="email"
                    className={styles.input}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="reg-password" className={styles.label}>
                    {t("Password", "كلمة المرور")}
                  </label>
                  <div className={styles.passwordWrap}>
                    <input
                      id="reg-password"
                      type={showRegPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      className={`${styles.input} ${styles.passwordInput}`}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("Create your password", "أنشئ كلمة المرور")}
                    />
                    <button
                      type="button"
                      className={styles.eyeBtn}
                      aria-label={showRegPassword ? t("Hide password", "إخفاء كلمة المرور") : t("Show password", "إظهار كلمة المرور")}
                      onClick={() => setShowRegPassword((prev) => !prev)}
                    >
                      {showRegPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor="reg-confirm-password" className={styles.label}>
                    {t("Confirm password", "تأكيد كلمة المرور")}
                  </label>
                  <div className={styles.passwordWrap}>
                    <input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      className={`${styles.input} ${styles.passwordInput}`}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t("Confirm your password", "أعد إدخال كلمة المرور")}
                    />
                    <button
                      type="button"
                      className={styles.eyeBtn}
                      aria-label={showConfirmPassword ? t("Hide password", "إخفاء كلمة المرور") : t("Show password", "إظهار كلمة المرور")}
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={termsConsent}
                    onChange={(e) => setTermsConsent(e.target.checked)}
                  />
                  <span>
                    {t("I agree to the ", "أوافق على ")}
                    <Link href="/guide#terms" style={{ color: "#06452f", fontWeight: 500 }}>
                      {t("Terms of Service", "شروط الخدمة")}
                    </Link>
                    {t(" and ", " و")}
                    <Link href="/guide#privacy" style={{ color: "#06452f", fontWeight: 500 }}>
                      {t("Privacy Policy", "سياسة الخصوصية")}
                    </Link>
                  </span>
                </label>

                <button type="submit" className={styles.submitBtn} disabled={loading}>
                  {loading ? t("Creating account...", "جاري إنشاء الحساب...") : t("Create account", "إنشاء حساب")}
                </button>
              </form>

              <p className={styles.switchPrompt}>
                {t("Already have an account?", "لديك حساب بالفعل؟")}{" "}
                <button
                  type="button"
                  className={styles.switchLink}
                  onClick={() => {
                    setError(null);
                    setMode("login");
                  }}
                >
                  {t("Sign in", "تسجيل الدخول")}
                </button>
              </p>

              <div className={styles.growNote}>
                <ShieldCheck size={18} style={{ color: "#06452f", flexShrink: 0, marginTop: 2 }} />
                <div>
                  <span className={styles.growNoteTitle}>
                    {t("Your account grows with you", "حسابك ينمو معك")}
                  </span>
                  {t(
                    "Book services today. Become a teacher, pilgrimage provider or professional whenever you're ready.",
                    "احجز الخدمات اليوم، وانضم كمعلم أو مزود خدمات عمرة أو مقدم خدمات احترافية متى ما كنت مستعداً."
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
