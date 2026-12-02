"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, Eye, EyeOff, Upload } from "lucide-react";

import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/components/LanguageProvider";
import {
  getErrorMessage,
  login,
  registerCustomer,
  registerProvider,
} from "@/lib/api";
import { saveAuth } from "@/lib/auth-client";
import { COUNTRY_OPTIONS } from "@/lib/countries";
import { withLocale } from "@/lib/i18n";
import { INTERNATIONAL_LANGUAGES } from "@/lib/languages";
import styles from "./auth-portal.module.css";

type AuthMode = "login" | "register";
type AuthContext = "auth" | "signin" | "signup-customer" | "signup-provider";
type ProviderBioOption = "GUIDED_SUPPORT" | "FAMILY_SUPPORT" | "RELIABLE_SERVICE" | "PLATFORM_UPDATES";
type ProviderCredentialOption =
  | "UMRAH_BADAL_SUPPORT"
  | "ZIYARAH_GUIDE_SUPPORT"
  | "ELDERLY_FAMILY_SUPPORT"
  | "MULTILINGUAL_ASSISTANCE"
  | "ON_TIME_UPDATES";

const PROVIDER_LOCATION_OPTIONS = ["Makkah", "Madinah"] as const;
type ProviderLocation = (typeof PROVIDER_LOCATION_OPTIONS)[number];
const MAX_PROVIDER_PHOTO_BYTES = 3_500_000;

const PROVIDER_BIO_CHOICES: ReadonlyArray<{ key: ProviderBioOption; text: string; en: string; ar: string }> = [
  {
    key: "GUIDED_SUPPORT",
    text: "Guided step-by-step Umrah support.",
    en: "Guided step-by-step Umrah support",
    ar: "دعم العمرة خطوة بخطوة",
  },
  {
    key: "FAMILY_SUPPORT",
    text: "Comfortable assisting families and elderly pilgrims.",
    en: "Comfortable assisting families and elderly pilgrims",
    ar: "القدرة على مساعدة العائلات وكبار السن",
  },
  {
    key: "RELIABLE_SERVICE",
    text: "Committed to respectful and reliable service.",
    en: "Committed to respectful and reliable service",
    ar: "ملتزم بخدمة موثوقة ومحترمة",
  },
  {
    key: "PLATFORM_UPDATES",
    text: "Provides clear updates through Umrah Link.",
    en: "Provides clear updates through Umrah Link",
    ar: "يقدم تحديثات واضحة عبر عمرة لينك",
  },
];

const PROVIDER_CREDENTIAL_CHOICES: ReadonlyArray<{ key: ProviderCredentialOption; en: string; ar: string }> = [
  { key: "UMRAH_BADAL_SUPPORT", en: "Umrah Badal support", ar: "دعم عمرة البدل" },
  { key: "ZIYARAH_GUIDE_SUPPORT", en: "Ziyarah guide support", ar: "دعم الإرشاد في الزيارة" },
  { key: "ELDERLY_FAMILY_SUPPORT", en: "Elderly and family support", ar: "دعم كبار السن والعائلات" },
  { key: "MULTILINGUAL_ASSISTANCE", en: "Multilingual assistance", ar: "مساندة بعدة لغات" },
  { key: "ON_TIME_UPDATES", en: "On-time status updates", ar: "تحديثات منتظمة في الوقت المناسب" },
];

function toggleItem<T extends string>(list: T[], setList: (next: T[]) => void, value: T) {
  if (list.includes(value)) {
    setList(list.filter((item) => item !== value));
  } else {
    setList([...list, value]);
  }
}

function buildProviderBio(selectedOptions: ProviderBioOption[]) {
  return PROVIDER_BIO_CHOICES
    .filter((option) => selectedOptions.includes(option.key))
    .map((option) => option.text)
    .join("\n");
}

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Failed to load image."));
    image.src = dataUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to compress image."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}

async function compressProviderPhoto(file: File, targetMaxBytes: number) {
  if (file.size <= targetMaxBytes) {
    return file;
  }
  const dataUrl = await fileToDataUrl(file);
  const image = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not process image.");
  }

  let width = image.naturalWidth;
  let height = image.naturalHeight;
  const maxDimension = 1600;
  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  let quality = 0.82;
  let blob: Blob | null = null;
  for (let attempts = 0; attempts < 10; attempts += 1) {
    canvas.width = width;
    canvas.height = height;
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    blob = await canvasToBlob(canvas, quality);
    if (blob.size <= targetMaxBytes) {
      break;
    }
    quality = Math.max(0.45, quality - 0.08);
    if (quality <= 0.5) {
      width = Math.max(900, Math.round(width * 0.88));
      height = Math.max(900, Math.round(height * 0.88));
    }
  }
  if (!blob) {
    throw new Error("Failed to process image.");
  }
  const compressedName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], compressedName, { type: "image/jpeg", lastModified: Date.now() });
}

function contextDefaults(context: AuthContext) {
  if (context === "signin") {
    return { initialMode: "login" as AuthMode, fixedRegisterRole: undefined as "CUSTOMER" | "PROVIDER" | undefined };
  }
  if (context === "signup-customer") {
    return { initialMode: "register" as AuthMode, fixedRegisterRole: "CUSTOMER" as const };
  }
  if (context === "signup-provider") {
    return { initialMode: "register" as AuthMode, fixedRegisterRole: "PROVIDER" as const };
  }
  return { initialMode: "login" as AuthMode, fixedRegisterRole: undefined as "CUSTOMER" | "PROVIDER" | undefined };
}

export default function AuthPortal({ context = "auth" }: { context?: AuthContext }) {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = (enText: string, arText: string) => withLocale(locale, enText, arText);
  const defaults = useMemo(() => contextDefaults(context), [context]);

  const [mode] = useState<AuthMode>(defaults.initialMode);
  const registerRole: "CUSTOMER" | "PROVIDER" = defaults.fixedRegisterRole ?? "CUSTOMER";
  const isProviderWizard = mode === "register" && registerRole === "PROVIDER";

  // Sign-In State
  const [loginCredential, setLoginCredential] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Shared Registration State
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  // Customer Specific State
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [customerTermsConsent, setCustomerTermsConsent] = useState(false);

  // Provider 5-Step Wizard State
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [selectedDivision, setSelectedDivision] = useState<"UMRAH">("UMRAH");
  const [professionalName, setProfessionalName] = useState("");
  const [providerLocation, setProviderLocation] = useState<ProviderLocation>("Makkah");
  const [providerLanguages, setProviderLanguages] = useState<string[]>([]);
  const [langSearch, setLangSearch] = useState("");
  const [yearsExperience, setYearsExperience] = useState(""); // Intentionally empty — no preselected value
  const [bioOptions, setBioOptions] = useState<ProviderBioOption[]>([]);
  const [credentialOptions, setCredentialOptions] = useState<ProviderCredentialOption[]>([]);
  const [providerPhoto, setProviderPhoto] = useState<File | null>(null);
  const [providerPhotoPreview, setProviderPhotoPreview] = useState<string | null>(null);
  const [providerIntegrityConsent, setProviderIntegrityConsent] = useState(false);
  const [providerTermsConsent, setProviderTermsConsent] = useState(false);
  const [providerSubmitted, setProviderSubmitted] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!providerPhoto) {
      setProviderPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(providerPhoto);
    setProviderPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [providerPhoto]);

  const filteredLanguages = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return INTERNATIONAL_LANGUAGES;
    return INTERNATIONAL_LANGUAGES.filter(
      (lang) => lang.en.toLowerCase().includes(q) || lang.ar.toLowerCase().includes(q) || lang.value.toLowerCase().includes(q)
    );
  }, [langSearch]);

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
      if (auth.user.role === "PROVIDER") {
        router.push("/dashboard/provider");
      } else if (auth.user.role === "CUSTOMER") {
        router.push("/dashboard/customer");
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleCustomerRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password.length < 8 || /^\d+$/.test(password)) {
      setError(t("Password must be at least 8 characters and not entirely numeric", "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وألا تكون أرقاماً فقط"));
      return;
    }
    if (!customerTermsConsent) {
      setError(t("Please agree to the Terms of Service and Privacy Policy", "يرجى الموافقة على شروط الخدمة وسياسة الخصوصية"));
      return;
    }

    setLoading(true);
    try {
      const auth = await registerCustomer({
        username: username.trim(),
        email: email.trim(),
        password,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phone.trim(),
        city: city.trim(),
        country: country.trim(),
      });
      saveAuth(auth, true);
      router.push("/dashboard/customer");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function validateWizardStep(step: 1 | 2 | 3 | 4): string | null {
    if (step === 1) {
      if (selectedDivision !== "UMRAH") {
        return t("Select an operational division to continue", "اختر قسماً متاحاً للمتابعة");
      }
      return null;
    }
    if (step === 2) {
      if (!firstName.trim() || !lastName.trim() || !username.trim() || !email.trim() || !phone.trim()) {
        return t("Please complete all personal information fields", "يرجى إكمال جميع حقول المعلومات الشخصية");
      }
      if (password.length < 8 || /^\d+$/.test(password)) {
        return t("Password must be at least 8 characters and not entirely numeric", "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وألا تكون أرقاماً فقط");
      }
      return null;
    }
    if (step === 3) {
      if (!professionalName.trim()) {
        return t("Professional name is required", "الاسم المهني مطلوب");
      }
      if (providerLanguages.length === 0) {
        return t("Select at least one language you speak", "اختر لغة واحدة على الأقل تتحدثها");
      }
      const parsedYears = Number.parseInt(yearsExperience, 10);
      if (yearsExperience.trim() === "" || Number.isNaN(parsedYears) || parsedYears < 0) {
        return t("Enter your years of experience", "أدخل سنوات الخبرة");
      }
      if (bioOptions.length === 0) {
        return t("Select at least one service focus option", "اختر خياراً واحداً على الأقل للتخصص");
      }
      return null;
    }
    if (step === 4) {
      if (!providerPhoto) {
        return t("Profile photo is required for verification", "صورة الملف الشخصي مطلوبة للتحقق");
      }
      if (credentialOptions.length === 0) {
        return t("Select at least one verification credential", "اختر مؤهلاً واحداً على الأقل للتحقق");
      }
      return null;
    }
    return null;
  }

  function handleWizardNext() {
    const validationError = validateWizardStep(wizardStep as 1 | 2 | 3 | 4);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setWizardStep((prev) => Math.min(5, prev + 1) as 1 | 2 | 3 | 4 | 5);
  }

  function handleWizardBack() {
    setError(null);
    setWizardStep((prev) => Math.max(1, prev - 1) as 1 | 2 | 3 | 4 | 5);
  }

  async function handleProviderSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!providerIntegrityConsent || !providerTermsConsent) {
      setError(t("Please confirm the accuracy statement and Terms of Service", "يرجى تأكيد إقرار صحة البيانات والموافقة على شروط الخدمة"));
      return;
    }
    if (!providerPhoto) {
      setError(t("Profile photo is required", "صورة الملف الشخصي مطلوبة"));
      return;
    }

    setLoading(true);
    try {
      const parsedYears = Number.parseInt(yearsExperience, 10);
      const compressedPhoto = await compressProviderPhoto(providerPhoto, MAX_PROVIDER_PHOTO_BYTES);
      const auth = await registerProvider({
        username: username.trim(),
        email: email.trim(),
        password,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone_number: phone.trim(),
        city: providerLocation,
        professional_name: professionalName.trim(),
        bio: buildProviderBio(bioOptions),
        base_locations: [providerLocation],
        supported_languages: providerLanguages,
        years_experience: Number.isNaN(parsedYears) ? 0 : parsedYears,
        credentials_summary: credentialOptions.join(","),
        profile_photo: compressedPhoto,
      });
      saveAuth(auth, true);
      setProviderSubmitted(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const wizardSteps = [
    { num: 1, label: t("Division", "القسم") },
    { num: 2, label: t("Personal", "الشخصية") },
    { num: 3, label: t("Profile", "الملف") },
    { num: 4, label: t("Verification", "التحقق") },
    { num: 5, label: t("Review", "المراجعة") },
  ];

  return (
    <div className={styles.page}>
      <main className={`${styles.main} ${isProviderWizard ? styles.mainWide : ""}`}>
        <div className={styles.logoHeader}>
          <Link href="/" className={styles.logoLink} aria-label="Umrah Link Home">
            <Image
              src="/umrah-link-logo-transparent.png"
              alt="Umrah Link logo"
              width={618}
              height={573}
              priority
              className={styles.logoImg}
            />
          </Link>
        </div>

        {/* ================================================================
            1. SIGN-IN VIEW
           ================================================================ */}
        {mode === "login" && (
          <>
            <div className={styles.authHeader}>
              <h1 className={styles.authTitle}>{t("Welcome back.", "مرحباً بعودتك.")}</h1>
              <p className={styles.authSub}>
                {t("Sign in to your Umrah Link account.", "سجّل الدخول إلى حسابك في عمرة لينك.")}
              </p>
            </div>

            <form className={styles.formFlow} onSubmit={handleLogin}>
              <label className="field">
                {t("Email or username", "البريد الإلكتروني أو اسم المستخدم")}
                <input
                  className="input"
                  value={loginCredential}
                  onChange={(e) => setLoginCredential(e.target.value)}
                  autoComplete="username"
                  required
                />
              </label>

              <div className="field">
                <label htmlFor="signin-password">{t("Password", "كلمة المرور")}</label>
                <div className={styles.passwordWrap}>
                  <input
                    id="signin-password"
                    className={`input ${styles.passwordInput}`}
                    type={showLoginPassword ? "text" : "password"}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className={styles.passwordToggle}
                    aria-label={showLoginPassword ? t("Hide password", "إخفاء كلمة المرور") : t("Show password", "إظهار كلمة المرور")}
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                  >
                    {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className={styles.utilityRow}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>{t("Remember me", "تذكرني")}</span>
                </label>
                <Link href="/password/forgot" className={styles.inlineActionLink}>
                  {t("Forgot password?", "نسيت كلمة المرور؟")}
                </Link>
              </div>

              {error && <p className="notice error" role="alert">{error}</p>}

              <button className="ul-btn ul-btn-primary ul-btn-block" type="submit" disabled={loading}>
                {loading ? t("Signing in", "جارٍ تسجيل الدخول") : t("Sign In", "تسجيل الدخول")}
              </button>
            </form>

            <div className={styles.authLinksBlock}>
              <div>
                {t("New to Umrah Link?", "جديد في عمرة لينك؟")}{" "}
                <Link href="/signup/customer" className={styles.inlineActionLink}>
                  {t("Create an account", "إنشاء حساب")}
                </Link>
              </div>
              <div>
                {t("Want to offer services?", "هل ترغب في تقديم الخدمات؟")}{" "}
                <Link href="/signup/provider" className={styles.inlineActionLink}>
                  {t("Become a Provider", "انضم كمزود خدمة")}
                </Link>
              </div>
            </div>
          </>
        )}

        {/* ================================================================
            2. CUSTOMER REGISTRATION VIEW
           ================================================================ */}
        {mode === "register" && registerRole === "CUSTOMER" && (
          <>
            <div className={styles.authHeader}>
              <h1 className={styles.authTitle}>{t("Create an account", "إنشاء حساب")}</h1>
              <p className={styles.authSub}>
                {t("Book verified Umrah Services providers with transparent pricing", "احجز مع مزودي خدمات عمرة معتمدين بأسعار شفافة")}
              </p>
            </div>

            <form className={styles.formFlow} onSubmit={handleCustomerRegister}>
              <div className={styles.rowTwo}>
                <label className="field">
                  {t("First name", "الاسم الأول")}
                  <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                </label>
                <label className="field">
                  {t("Last name", "اسم العائلة")}
                  <input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                </label>
              </div>

              <label className="field">
                {t("Username", "اسم المستخدم")}
                <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} required />
              </label>

              <label className="field">
                {t("Email", "البريد الإلكتروني")}
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </label>

              <label className="field">
                {t("Phone number", "رقم الهاتف")}
                <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </label>

              <div className={styles.rowTwo}>
                <label className="field">
                  {t("City", "المدينة")}
                  <input className="input" value={city} onChange={(e) => setCity(e.target.value)} required />
                </label>
                <label className="field">
                  {t("Country", "الدولة")}
                  <select className="select" value={country} onChange={(e) => setCountry(e.target.value)} required>
                    <option value="">{t("Select country", "اختر الدولة")}</option>
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="field">
                <label htmlFor="cust-password">{t("Password", "كلمة المرور")}</label>
                <div className={styles.passwordWrap}>
                  <input
                    id="cust-password"
                    className={`input ${styles.passwordInput}`}
                    type={showRegisterPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className={styles.passwordToggle}
                    aria-label={showRegisterPassword ? t("Hide password", "إخفاء كلمة المرور") : t("Show password", "إظهار كلمة المرور")}
                    onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                  >
                    {showRegisterPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <p className={styles.passwordHint}>
                  {t("Minimum 8 characters, not entirely numeric", "8 أحرف على الأقل، وألا تكون أرقاماً فقط")}
                </p>
              </div>

              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={customerTermsConsent}
                  onChange={(e) => setCustomerTermsConsent(e.target.checked)}
                />
                <span>
                  {t("I agree to the", "أوافق على")}{" "}
                  <Link href="/guide#legal" className={styles.inlineActionLink}>{t("Terms of Service", "شروط الخدمة")}</Link>{" "}
                  {t("and", "و")}{" "}
                  <Link href="/guide#legal" className={styles.inlineActionLink}>{t("Privacy Policy", "سياسة الخصوصية")}</Link>
                </span>
              </label>

              {error && <p className="notice error" role="alert">{error}</p>}

              <button className="ul-btn ul-btn-primary ul-btn-block" type="submit" disabled={loading}>
                {loading ? t("Creating account", "جارٍ إنشاء الحساب") : t("Create Account", "إنشاء حساب")}
              </button>
            </form>

            <div className={styles.authLinksBlock}>
              <div>
                {t("Already have an account?", "لديك حساب بالفعل؟")}{" "}
                <Link href="/signin" className={styles.inlineActionLink}>{t("Sign in", "تسجيل الدخول")}</Link>
              </div>
            </div>
          </>
        )}

        {/* ================================================================
            3. BECOME A PROVIDER — 5-STEP ONBOARDING WIZARD
           ================================================================ */}
        {isProviderWizard && (
          <>
            {providerSubmitted ? (
              <div className={styles.confirmationBox}>
                <CheckCircle2 size={40} style={{ color: "var(--ul-green)", marginInline: "auto", marginBottom: "1rem" }} aria-hidden="true" />
                <h2>{t("Application submitted for verification", "تم إرسال طلبك للمراجعة والاعتماد")}</h2>
                <p>
                  {t(
                    "Your Umrah Services provider profile is now pending manual review. You will be notified once your account is approved to publish services.",
                    "ملفك كمزود لخدمات العمرة قيد المراجعة اليدوية حالياً. سيتم إشعارك فور اعتماد حسابك لنشر الخدمات."
                  )}
                </p>
                <div style={{ marginTop: "1.5rem" }}>
                  <Link href="/dashboard/provider" className="ul-btn ul-btn-primary">
                    {t("Go to Provider Dashboard", "الانتقال إلى لوحة المزود")}
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className={styles.authHeader}>
                  <h1 className={styles.authTitle}>{t("Become a Provider", "انضم كمزود خدمة")}</h1>
                  <p className={styles.authSub}>
                    {t("Complete your application in five clear steps", "أكمل طلب الانضمام عبر خمس خطوات واضحة")}
                  </p>
                </div>

                <div className={styles.stepper} aria-label={t("Application progress", "تقدم الطلب")}>
                  {wizardSteps.map((s) => (
                    <div
                      key={s.num}
                      className={`${styles.stepItem} ${wizardStep === s.num ? styles.stepItemActive : ""} ${wizardStep > s.num ? styles.stepItemDone : ""}`}
                    >
                      <span className={styles.stepNum}>{t(`Step ${s.num}`, `الخطوة ${s.num}`)}</span>
                      <span className={styles.stepName}>{s.label}</span>
                    </div>
                  ))}
                </div>

                <form className={styles.formFlow} onSubmit={handleProviderSubmit}>
                  {/* STEP 1: Choose Division */}
                  {wizardStep === 1 && (
                    <div>
                      <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.85rem" }}>
                        {t("Choose your division", "اختر القسم")}
                      </h2>
                      <div className={styles.divisionGrid}>
                        <button
                          type="button"
                          onClick={() => setSelectedDivision("UMRAH")}
                          className={`${styles.divisionOption} ${selectedDivision === "UMRAH" ? styles.divisionOptionSelected : ""}`}
                        >
                          <Image src="/images/division-umrah.jpg" alt="Umrah Services" width={480} height={300} className={styles.divisionThumb} />
                          <div className={styles.divisionInfo}>
                            <h3>{t("Umrah Services", "خدمات العمرة")}</h3>
                            <p>{t("Umrah Badal, Ziyarah Guide and Umrah Assistant", "عمرة البدل ومرشد الزيارة ومساعد العمرة")}</p>
                          </div>
                        </button>

                        <button type="button" disabled className={`${styles.divisionOption} ${styles.divisionOptionDisabled}`}>
                          <Image src="/images/division-learn.jpg" alt="Link Learn" width={480} height={300} className={styles.divisionThumb} />
                          <div className={styles.divisionInfo}>
                            <h3>{t("Link Learn", "لينك للتعلّم")}</h3>
                            <p>{t("Private tutoring across 6 subjects", "دروس خصوصية في 6 مسارات")}</p>
                            <span className={styles.comingSoonLabel}>{t("Coming soon", "قريباً")}</span>
                          </div>
                        </button>

                        <button type="button" disabled className={`${styles.divisionOption} ${styles.divisionOptionDisabled}`}>
                          <Image src="/images/requests-collab.jpg" alt="Link Requests" width={480} height={300} className={styles.divisionThumb} />
                          <div className={styles.divisionInfo}>
                            <h3>{t("Link Requests", "لينك للطلبات")}</h3>
                            <p>{t("Fixed-price professional services", "خدمات احترافية بأسعار ثابتة")}</p>
                            <span className={styles.comingSoonLabel}>{t("Coming soon", "قريباً")}</span>
                          </div>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: Personal Information */}
                  {wizardStep === 2 && (
                    <>
                      <div className={styles.rowTwo}>
                        <label className="field">
                          {t("First name", "الاسم الأول")}
                          <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                        </label>
                        <label className="field">
                          {t("Last name", "اسم العائلة")}
                          <input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                        </label>
                      </div>
                      <label className="field">
                        {t("Username", "اسم المستخدم")}
                        <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} required />
                      </label>
                      <label className="field">
                        {t("Email", "البريد الإلكتروني")}
                        <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                      </label>
                      <label className="field">
                        {t("Phone number", "رقم الهاتف")}
                        <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
                      </label>
                      <div className="field">
                        <label htmlFor="prov-password">{t("Password", "كلمة المرور")}</label>
                        <div className={styles.passwordWrap}>
                          <input
                            id="prov-password"
                            className={`input ${styles.passwordInput}`}
                            type={showRegisterPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            minLength={8}
                            required
                          />
                          <button
                            type="button"
                            className={styles.passwordToggle}
                            aria-label={showRegisterPassword ? t("Hide password", "إخفاء كلمة المرور") : t("Show password", "إظهار كلمة المرور")}
                            onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                          >
                            {showRegisterPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        </div>
                        <p className={styles.passwordHint}>
                          {t("Minimum 8 characters, not entirely numeric", "8 أحرف على الأقل، وألا تكون أرقاماً فقط")}
                        </p>
                      </div>
                    </>
                  )}

                  {/* STEP 3: Professional Profile */}
                  {wizardStep === 3 && (
                    <>
                      <label className="field">
                        {t("Professional name", "الاسم المهني")}
                        <input
                          className="input"
                          value={professionalName}
                          onChange={(e) => setProfessionalName(e.target.value)}
                          placeholder={t("Name shown to customers", "الاسم الذي يظهر للعملاء")}
                          required
                        />
                      </label>

                      <div className="field">
                        <label>{t("Service location", "مدينة تقديم الخدمة")}</label>
                        <div className={styles.chipGroup}>
                          {PROVIDER_LOCATION_OPTIONS.map((loc) => (
                            <button
                              key={loc}
                              type="button"
                              onClick={() => setProviderLocation(loc)}
                              className={`${styles.chipBtn} ${providerLocation === loc ? styles.chipBtnActive : ""}`}
                            >
                              {loc === "Makkah" ? t("Makkah", "مكة المكرمة") : t("Madinah", "المدينة المنورة")}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="field">
                        <label htmlFor="lang-search">{t("Languages spoken", "اللغات التي تتحدثها")}</label>
                        {providerLanguages.length > 0 && (
                          <div className={styles.chipGroup} style={{ marginBottom: "0.5rem" }}>
                            {providerLanguages.map((langVal) => (
                              <button
                                key={langVal}
                                type="button"
                                onClick={() => toggleItem(providerLanguages, setProviderLanguages, langVal)}
                                className={`${styles.chipBtn} ${styles.chipBtnActive}`}
                              >
                                <span>{langVal}</span>
                                <span aria-hidden="true">×</span>
                              </button>
                            ))}
                          </div>
                        )}
                        <input
                          id="lang-search"
                          type="search"
                          className="input"
                          value={langSearch}
                          onChange={(e) => setLangSearch(e.target.value)}
                          placeholder={t("Search languages to add", "ابحث لإضافة اللغات")}
                        />
                        <div className={styles.langDropdown}>
                          {filteredLanguages.slice(0, 8).map((lang) => {
                            const selected = providerLanguages.includes(lang.value);
                            return (
                              <button
                                key={lang.value}
                                type="button"
                                className={styles.langOptionRow}
                                onClick={() => toggleItem(providerLanguages, setProviderLanguages, lang.value)}
                              >
                                <span>{locale === "ar" ? lang.ar : lang.en}</span>
                                {selected && <Check size={15} style={{ color: "var(--ul-green)" }} />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <label className="field">
                        {t("Years of experience", "سنوات الخبرة")}
                        <input
                          className="input"
                          type="number"
                          min="0"
                          max="60"
                          value={yearsExperience}
                          onChange={(e) => setYearsExperience(e.target.value)}
                          placeholder={t("Enter years of experience", "أدخل عدد سنوات الخبرة")}
                          required
                        />
                      </label>

                      <div className="field">
                        <label>{t("Service specialisation & biography", "التخصص والنبذة المهنية")}</label>
                        <div className={styles.chipGroup}>
                          {PROVIDER_BIO_CHOICES.map((opt) => {
                            const active = bioOptions.includes(opt.key);
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => toggleItem(bioOptions, setBioOptions, opt.key)}
                                className={`${styles.chipBtn} ${active ? styles.chipBtnActive : ""}`}
                              >
                                {active && <Check size={14} />}
                                <span>{locale === "ar" ? opt.ar : opt.en}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}

                  {/* STEP 4: Verification */}
                  {wizardStep === 4 && (
                    <>
                      <div className="field">
                        <label>{t("Profile photo", "صورة الملف الشخصي")}</label>
                        <div className={styles.photoUploadBox}>
                          {providerPhotoPreview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={providerPhotoPreview} alt="Preview" className={styles.photoPreview} />
                          ) : (
                            <div className={styles.photoPlaceholder}>
                              <Upload size={22} />
                            </div>
                          )}
                          <div style={{ flex: 1, minWidth: "200px" }}>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={(e) => setProviderPhoto(e.target.files?.[0] ?? null)}
                            />
                            <p className={styles.passwordHint}>
                              {t(
                                "Clear portrait photo (JPEG or PNG). Automatically resized if larger than 3.5 MB",
                                "صورة شخصية واضحة (JPEG أو PNG). يتم ضغطها تلقائياً إذا تجاوزت 3.5 ميجابايت"
                              )}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="field">
                        <label>{t("Verification credentials", "مؤهلات التحقق")}</label>
                        <div className={styles.chipGroup}>
                          {PROVIDER_CREDENTIAL_CHOICES.map((opt) => {
                            const active = credentialOptions.includes(opt.key);
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => toggleItem(credentialOptions, setCredentialOptions, opt.key)}
                                className={`${styles.chipBtn} ${active ? styles.chipBtnActive : ""}`}
                              >
                                {active && <Check size={14} />}
                                <span>{locale === "ar" ? opt.ar : opt.en}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <p style={{ color: "var(--ul-muted)", fontSize: "0.875rem", lineHeight: 1.55 }}>
                        {t(
                          "All applications are reviewed manually by Umrah Link staff before your profile and services become visible to customers.",
                          "تخضع جميع الطلبات للمراجعة اليدوية من فريق عمرة لينك قبل ظهور ملفك وخدماتك للعملاء."
                        )}
                      </p>
                    </>
                  )}

                  {/* STEP 5: Review and Submit */}
                  {wizardStep === 5 && (
                    <div>
                      <div className={styles.reviewSection}>
                        <div className={styles.reviewHeader}>
                          <h3>{t("1. Division", "1. القسم")}</h3>
                          <button type="button" className={styles.editLinkBtn} onClick={() => setWizardStep(1)}>
                            {t("Edit", "تعديل")}
                          </button>
                        </div>
                        <p className={styles.reviewMeta}>{t("Umrah Services", "خدمات العمرة")}</p>
                      </div>

                      <div className={styles.reviewSection}>
                        <div className={styles.reviewHeader}>
                          <h3>{t("2. Personal Information", "2. المعلومات الشخصية")}</h3>
                          <button type="button" className={styles.editLinkBtn} onClick={() => setWizardStep(2)}>
                            {t("Edit", "تعديل")}
                          </button>
                        </div>
                        <p className={styles.reviewMeta}>
                          {firstName} {lastName} · @{username} · {email} · {phone}
                        </p>
                      </div>

                      <div className={styles.reviewSection}>
                        <div className={styles.reviewHeader}>
                          <h3>{t("3. Professional Profile", "3. الملف المهني")}</h3>
                          <button type="button" className={styles.editLinkBtn} onClick={() => setWizardStep(3)}>
                            {t("Edit", "تعديل")}
                          </button>
                        </div>
                        <p className={styles.reviewMeta}>
                          {professionalName} · {providerLocation} · {yearsExperience} {t("years", "سنوات")} · {providerLanguages.join(", ")}
                        </p>
                      </div>

                      <div className={styles.reviewSection}>
                        <div className={styles.reviewHeader}>
                          <h3>{t("4. Verification", "4. التحقق")}</h3>
                          <button type="button" className={styles.editLinkBtn} onClick={() => setWizardStep(4)}>
                            {t("Edit", "تعديل")}
                          </button>
                        </div>
                        <p className={styles.reviewMeta}>
                          {providerPhoto ? providerPhoto.name : t("No photo", "بدون صورة")} · {credentialOptions.length} {t("credentials selected", "مؤهلات محددة")}
                        </p>
                      </div>

                      <div style={{ display: "grid", gap: "0.75rem", marginTop: "1.25rem" }}>
                        <label className={styles.checkboxLabel}>
                          <input
                            type="checkbox"
                            checked={providerIntegrityConsent}
                            onChange={(e) => setProviderIntegrityConsent(e.target.checked)}
                          />
                          <span>
                            {t(
                              "I confirm that my details are accurate and I will keep customer communication on-platform",
                              "أؤكد دقة بياناتي وأتعهد بإبقاء التواصل مع العملاء داخل المنصة"
                            )}
                          </span>
                        </label>
                        <label className={styles.checkboxLabel}>
                          <input
                            type="checkbox"
                            checked={providerTermsConsent}
                            onChange={(e) => setProviderTermsConsent(e.target.checked)}
                          />
                          <span>
                            {t("I agree to the", "أوافق على")}{" "}
                            <Link href="/guide#legal" className={styles.inlineActionLink}>{t("Terms of Service", "شروط الخدمة")}</Link>
                          </span>
                        </label>
                      </div>
                    </div>
                  )}

                  {error && <p className="notice error" role="alert">{error}</p>}

                  <div className={styles.wizardActions}>
                    {wizardStep > 1 ? (
                      <button type="button" onClick={handleWizardBack} className="ul-btn ul-btn-outline">
                        {t("Back", "رجوع")}
                      </button>
                    ) : (
                      <Link href="/signin" className={styles.inlineActionLink}>
                        {t("Already have an account?", "لديك حساب بالفعل؟")}
                      </Link>
                    )}

                    {wizardStep < 5 ? (
                      <button type="button" onClick={handleWizardNext} className="ul-btn ul-btn-primary">
                        {t("Continue", "متابعة")}
                      </button>
                    ) : (
                      <button type="submit" disabled={loading} className="ul-btn ul-btn-primary">
                        {loading ? t("Submitting application", "جارٍ إرسال الطلب") : t("Submit Application", "إرسال الطلب")}
                      </button>
                    )}
                  </div>
                </form>
              </>
            )}
          </>
        )}
      </main>

      <footer className={styles.authFooter}>
        <div className={styles.authFooterInner}>
          <div className={styles.authFooterLinks}>
            <Link href="/guide#legal">{t("Terms", "الشروط")}</Link>
            <Link href="/guide#legal">{t("Privacy", "الخصوصية")}</Link>
          </div>
          <LanguageSwitcher />
        </div>
      </footer>
    </div>
  );
}
