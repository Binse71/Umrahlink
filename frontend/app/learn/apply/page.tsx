"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { FormEvent, Suspense, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { DocumentUploadField } from "@/components/DocumentUploadField";
import { TwoFactorSetupCard } from "@/components/TwoFactorSetupCard";
import { CountrySelector } from "@/components/intl/CountrySelector";
import { GenderSelector } from "@/components/intl/GenderSelector";
import { LanguageMultiSelector } from "@/components/intl/LanguageMultiSelector";
import { PhoneInput } from "@/components/intl/PhoneInput";
import { SkillsSelector } from "@/components/intl/SkillsSelector";
import { TimezoneSelector } from "@/components/intl/TimezoneSelector";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken, getStoredUser, saveAuth } from "@/lib/auth-client";
import { ENABLE_LINK_LEARN } from "@/lib/feature-flags";
import { withLocale } from "@/lib/i18n";
import { detectBrowserTimezone, LEARN_SPECIALISATION_SUGGESTIONS } from "@/lib/intl-data";
import { resolveReturnPath, useUnsavedChangesWarning } from "@/lib/navigation";
import {
  LearnCategory,
  LearnQualification,
  addTeacherQualification,
  deleteTeacherQualification,
  fetchLearnCategories,
  fetchTeacherOnboarding,
  registerTeacherApplicant,
  saveTeacherOnboardingDraft,
  setupTwoFactor,
  submitTeacherOnboarding,
  uploadPrivateLearnDocument,
  verifyTwoFactor,
} from "@/lib/learn-api";
import styles from "../learn.module.css";

const STEPS = [
  { id: 1, en: "Personal info", ar: "المعلومات الشخصية" },
  { id: 2, en: "Teaching profile", ar: "الملف التعليمي" },
  { id: 3, en: "Qualifications", ar: "المؤهلات" },
  { id: 4, en: "Verification & 2FA", ar: "التوثيق والأمان" },
  { id: 5, en: "Review & submit", ar: "المراجعة والإرسال" },
];

function TeacherOnboardingWizardInner() {
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const isArabic = locale === "ar";
  const exitHref = resolveReturnPath(searchParams, "/dashboard/provider", "/learn", "/learn/apply");

  const [token, setToken] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState<LearnCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Step 1
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [legalName, setLegalName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [country, setCountry] = useState("");
  const [timezone, setTimezone] = useState(() => detectBrowserTimezone());
  const [phoneContact, setPhoneContact] = useState("");

  // Step 2
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [teachingApproach, setTeachingApproach] = useState("");
  const [yearsExperience, setYearsExperience] = useState("1");
  const [gender, setGender] = useState("");
  const [spokenLanguages, setSpokenLanguages] = useState<string[]>(["Arabic", "English"]);
  const [specialisations, setSpecialisations] = useState<string[]>([]);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [intendedAgeGroups, setIntendedAgeGroups] = useState<string[]>(["ADULTS"]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");

  // Step 3
  const [qualifications, setQualifications] = useState<LearnQualification[]>([]);
  const [qualTitle, setQualTitle] = useState("");
  const [qualInstitution, setQualInstitution] = useState("");
  const [qualYear, setQualYear] = useState("");

  // Step 4
  const [docUploadedCount, setDocUploadedCount] = useState(0);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [totpSecret, setTotpSecret] = useState("");
  const [totpCode, setTotpCode] = useState("");

  // Step 5
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [applicationStatus, setApplicationStatus] = useState("DRAFT");
  const [applicationReference, setApplicationReference] = useState<string | null>(null);

  useEffect(() => {
    fetchLearnCategories().then(setCategories).catch(() => {});
    const storedToken = getAuthToken();
    const storedUser = getStoredUser();
    setToken(storedToken);
    setUserRole(storedUser?.role || null);

    if (storedToken && storedUser && !storedUser.is_staff && storedUser.role !== "ADMIN") {
      fetchTeacherOnboarding(storedToken)
        .then((d) => {
          setEmail(d.email || storedUser.email || "");
          setLegalName(d.legal_name || "");
          setDisplayName(d.display_name || "");
          setCountry(d.country || "");
          setTimezone(d.timezone && d.timezone !== "UTC" ? d.timezone : detectBrowserTimezone());
          setPhoneContact(d.phone_contact || "");
          setHeadline(d.headline || "");
          setBio(d.bio || "");
          setTeachingApproach(d.teaching_approach || "");
          setYearsExperience(String(d.years_experience ?? 0));
          setGender(d.gender || "");
          setSpokenLanguages(Array.isArray(d.spoken_languages) && d.spoken_languages.length > 0 ? d.spoken_languages : ["Arabic", "English"]);
          setSpecialisations(Array.isArray(d.specialisations) ? d.specialisations : []);
          setSelectedSlugs((d.subjects || []).map((s: LearnCategory) => s.slug));
          setIntendedAgeGroups(d.intended_age_groups?.length ? d.intended_age_groups : ["ADULTS"]);
          setPhotoUrl(d.photo_url || "");
          setQualifications(d.qualifications || []);
          setTwoFactorEnabled(Boolean(d.two_factor_enabled));
          setApplicationStatus(d.application_status || "DRAFT");
          setApplicationReference(d.application_reference || null);
        })
        .catch((err) => setErrorMsg(err instanceof Error ? err.message : "Failed to load draft"))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const hasUnsavedDraft =
    ENABLE_LINK_LEARN &&
    applicationStatus !== "APPROVED" &&
    applicationStatus !== "SUBMITTED" &&
    applicationStatus !== "UNDER_REVIEW" &&
    Boolean(displayName.trim() || headline.trim() || bio.trim());
  useUnsavedChangesWarning(hasUnsavedDraft && !saving);

  if (!ENABLE_LINK_LEARN) {
    return (
      <div className={styles.page}>
        <AppTopNav />
        <main className={styles.section}>
          <div className="ul-container">
            <div className={styles.emptyEditorial}>
              <h1 className={styles.sectionTitle}>{t("Link Learn is opening soon", "قسم لينك للتعلّم سيُفتَح قريباً")}</h1>
            </div>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (false && userRole === "CUSTOMER") {
    return null;
  }

  async function handleStep1Submit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setSaving(true);
    try {
      if (!token) {
        const res = await registerTeacherApplicant({
          email,
          password,
          legal_name: legalName,
          display_name: displayName || legalName,
          country,
          timezone,
          phone_contact: phoneContact,
        });
        saveAuth({ token: res.token, user: res.user }, true);
        setToken(res.token);
        setUserRole(res.user.role);
        setSuccessMsg(t("Account created and draft saved", "تم إنشاء الحساب وحفظ المسودة"));
      } else {
        await saveTeacherOnboardingDraft(token, {
          legal_name: legalName,
          display_name: displayName,
          country,
          timezone,
          phone_contact: phoneContact,
        });
        setSuccessMsg(t("Personal information saved.", "تم حفظ المعلومات الشخصية."));
      }
      setStep(2);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save personal details");
    } finally {
      setSaving(false);
    }
  }

  async function handleStep2Save(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setErrorMsg("");
    setSuccessMsg("");
    setSaving(true);
    try {
      if (!gender) {
        setErrorMsg(t("Please select Male or Female before continuing", "يرجى اختيار الجنس قبل المتابعة"));
        setSaving(false);
        return;
      }
      const langs = spokenLanguages;
      const specs = specialisations;

      if (photoFile) {
        const form = new FormData();
        form.append("profile_photo", photoFile);
        await saveTeacherOnboardingDraft(token, form);
      }

      const updated = await saveTeacherOnboardingDraft(token, {
        headline,
        bio,
        teaching_approach: teachingApproach,
        years_experience: Number(yearsExperience) || 0,
        gender,
        spoken_languages: langs,
        specialisations: specs,
        subject_slugs: selectedSlugs,
        intended_age_groups: intendedAgeGroups,
      });
      setPhotoUrl(updated.photo_url || photoUrl);
      setSuccessMsg(t("Teaching profile saved.", "تم حفظ الملف التعليمي."));
      setStep(3);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save teaching profile");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddQualification(e: FormEvent) {
    e.preventDefault();
    if (!token || !qualTitle.trim()) return;
    setErrorMsg("");
    setSaving(true);
    try {
      const q = await addTeacherQualification(token, {
        title: qualTitle.trim(),
        institution: qualInstitution.trim(),
        year: qualYear ? Number(qualYear) : null,
      });
      setQualifications((prev) => [...prev, q]);
      setQualTitle("");
      setQualInstitution("");
      setQualYear("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add qualification");
    } finally {
      setSaving(false);
    }
  }

  function validateStepForAdvance(currentStep: number): string | null {
    if (currentStep === 1) {
      if (!token) return t("Please complete registration or sign in first.", "يرجى إكمال التسجيل أو تسجيل الدخول أولاً.");
      if (!displayName.trim()) return t("Please enter your public display name.", "يرجى إدخال الاسم الظاهر.");
      if (!country.trim()) return t("Please select your country.", "يرجى اختيار الدولة.");
      if (!phoneContact.trim()) return t("Please enter your contact phone number.", "يرجى إدخال رقم الهاتف للتواصل.");
    }
    if (currentStep === 2) {
      if (!headline.trim()) return t("Please enter a short teaching headline.", "يرجى كتابة عنوان تعريفي قصير.");
      if (!bio.trim()) return t("Please enter your teaching bio.", "يرجى كتابة نبذة تعريفية.");
      if (!gender) return t("Please select your gender.", "يرجى تحديد الجنس.");
      if (spokenLanguages.length === 0) return t("Please select at least one spoken language.", "يرجى اختيار لغة واحدة على الأقل.");
      if (selectedSlugs.length === 0) return t("Please select at least one subject you teach.", "يرجى اختيار مادة تعليمية واحدة على الأقل.");
    }
    if (currentStep === 4) {
      if (!twoFactorEnabled) {
        return t("Two-factor authentication (2FA) must be enabled before submitting.", "يجب تفعيل المصادقة الثنائية (2FA) قبل المراجعة والإرسال.");
      }
    }
    return null;
  }

  function goToStep(targetStep: number) {
    setErrorMsg("");
    setSuccessMsg("");
    if (targetStep <= step) {
      setStep(targetStep);
      return;
    }
    for (let s = step; s < targetStep; s += 1) {
      const err = validateStepForAdvance(s);
      if (err) {
        setErrorMsg(err);
        setStep(s);
        return;
      }
    }
    setStep(targetStep);
  }

  async function handleUploadDoc(file: File | null) {
    if (!token || !file) return;
    setDocFile(file);
    setErrorMsg("");
    setSaving(true);
    try {
      await uploadPrivateLearnDocument(token, file, "VERIFICATION");
      setDocUploadedCount((c) => c + 1);
      setSuccessMsg(t("Verification document uploaded securely.", "تم رفع مستند التوثيق بأمان."));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Document upload failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleEnable2FA() {
    if (!token) return;
    setErrorMsg("");
    setSaving(true);
    try {
      const res = await setupTwoFactor(token);
      setTotpSecret(res.secret);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "2FA setup failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify2FA(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setErrorMsg("");
    setSaving(true);
    try {
      await verifyTwoFactor(token, totpCode);
      setTwoFactorEnabled(true);
      setSuccessMsg(t("Two-factor authentication verified.", "تم تفعيل المصادقة الثنائية بنجاح."));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Invalid verification code");
    } finally {
      setSaving(false);
    }
  }

  async function handleFinalSubmit() {
    if (!token) return;
    setErrorMsg("");
    setSaving(true);
    try {
      const res = await submitTeacherOnboarding(token, acceptTerms);
      setApplicationStatus(res.application_status);
      setApplicationReference(res.application_reference);
      setSuccessMsg(t("Application submitted for manual review.", "تم إرسال الطلب للمراجعة اليدوية."));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.page}>
      <AppTopNav />
      <main className={styles.sectionCompact}>
        <div className="ul-container" style={{ maxWidth: 880 }}>
          <div style={{ marginBottom: 12 }}>
            <Link href={exitHref} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "#6b7280", textDecoration: "none", fontWeight: 500 }}>
              <span aria-hidden="true">{isArabic ? "›" : "‹"}</span>
              <span>{t("Exit application", "الخروج من الطلب")}</span>
            </Link>
          </div>
          <div className={styles.marketplaceHeader}>
            <div>
              <span className={styles.eyebrow}>{t("LINK LEARN TEACHER ONBOARDING", "التقديم للتدريس في لينك للتعلّم")}</span>
              <h1 className={styles.marketplaceTitle}>{t("Teacher application", "طلب الانضمام كمعلم")}</h1>
              <p className={styles.marketplaceSub}>
                {t("Save your progress at any step. Manual verification is required before publishing.", "يمكنك حفظ المسودة في أي وقت. يلزم التحقق اليدوي قبل النشر.")}
              </p>
            </div>
            {applicationReference && (
              <span className={styles.inlineNotice}>
                {`${applicationReference} · ${applicationStatus}`}
              </span>
            )}
          </div>

          {/* Stepper */}
          <div className={styles.subjectPillsRow} role="tablist" aria-label={t("Application steps", "خطوات التقديم")}>
            {STEPS.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={!token && s.id > 1}
                className={`${styles.subjectPill} ${step === s.id ? styles.subjectPillActive : ""}`}
                onClick={() => goToStep(s.id)}
              >
                {`${s.id}. ${isArabic ? s.ar : s.en}`}
              </button>
            ))}
          </div>

          {errorMsg && <div className={styles.noticeBanner}>{errorMsg}</div>}
          {successMsg && (
            <div className={styles.noticeBanner} style={{ borderInlineStartColor: "#06452F" }}>
              {successMsg}
            </div>
          )}

          {loading ? (
            <div className={styles.skeletonCard} />
          ) : applicationStatus === "SUBMITTED" || applicationStatus === "UNDER_REVIEW" || applicationStatus === "APPROVED" ? (
            <div className={styles.emptyEditorial}>
              <div className={styles.emptyIconWrap}>
                <CheckCircle2 size={24} />
              </div>
              <h2 className={styles.categoryTitle}>
                {t(`Application status: ${applicationStatus}`, `حالة الطلب: ${applicationStatus}`)}
              </h2>
              <p className={styles.sectionLead}>
                {t("Reference", "رقم المرجع")}: <strong>{applicationReference || "Pending"}</strong>
              </p>
              <div className={styles.emptyActions}>
                <Link href="/dashboard/learn/teacher" className={styles.btnPrimary}>
                  {t("Open teacher dashboard", "الانتقال إلى لوحة المعلم")}
                </Link>
              </div>
            </div>
          ) : (
            <div className={styles.horizontalCard} style={{ gridTemplateColumns: "1fr", gap: 18 }}>
              {step === 1 && (
                <form onSubmit={handleStep1Submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <h2 className={styles.categoryTitle}>{t("Step 1 — Personal information", "الخطوة 1 — المعلومات الشخصية")}</h2>
                  {!token && (
                    <div className={styles.priceRow}>
                      <div className={styles.filterGroup}>
                        <label className={styles.filterLabel}>{t("Email address", "البريد الإلكتروني")}</label>
                        <input type="email" required className={styles.input} value={email} onChange={(e) => setEmail(e.target.value)} />
                      </div>
                      <div className={styles.filterGroup}>
                        <label className={styles.filterLabel}>{t("Password", "كلمة المرور")}</label>
                        <input type="password" required minLength={8} className={styles.input} value={password} onChange={(e) => setPassword(e.target.value)} />
                      </div>
                    </div>
                  )}
                  <div className={styles.priceRow}>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("Legal full name (private)", "الاسم القانوني الكامل (خاص)")}</label>
                      <input type="text" required className={styles.input} value={legalName} onChange={(e) => setLegalName(e.target.value)} />
                    </div>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("Public display name", "الاسم الظاهر للطلاب")}</label>
                      <input type="text" required className={styles.input} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                    </div>
                  </div>
                  <div className={styles.priceRow}>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("Country of residence", "بلد الإقامة")}</label>
                      <CountrySelector
                        value={country}
                        onChange={(code, rec) => {
                          setCountry(code);
                          if (rec?.timezones?.length && (!timezone || timezone === "UTC" || timezone === detectBrowserTimezone())) {
                            setTimezone(rec.timezones[0]);
                          }
                        }}
                        locale={locale}
                        allowClear={false}
                        valueMode="code"
                      />
                    </div>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("Time zone", "المنطقة الزمنية")}</label>
                      <TimezoneSelector
                        value={timezone}
                        onChange={setTimezone}
                        countryValue={country}
                        locale={locale}
                      />
                    </div>
                  </div>
                  <div className={styles.filterGroup}>
                    <label className={styles.filterLabel}>{t("Contact phone (private)", "رقم الهاتف (خاص)")}</label>
                    <PhoneInput
                      value={phoneContact}
                      onChange={setPhoneContact}
                      countryValue={country}
                      locale={locale}
                    />
                  </div>
                  <div>
                    <button type="submit" className={styles.btnPrimary} disabled={saving}>
                      {saving ? t("Saving...", "جاري الحفظ...") : t("Save & continue", "حفظ ومتابعة")}
                    </button>
                  </div>
                </form>
              )}

              {step === 2 && (
                <form onSubmit={handleStep2Save} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <h2 className={styles.categoryTitle}>{t("Step 2 — Teaching profile", "الخطوة 2 — الملف التعليمي")}</h2>
                  <div className={styles.noticeBanner}>
                    {t(
                      "Profile photo policy: women and girls must wear a modest hijab covering hair, neck and shoulders; men must dress modestly. Photos are manually moderated.",
                      "سياسة الصورة الشخصية: يجب أن ترتدي النساء الحجاب المحتشم والملابس الفضفاضة، ويلتزم الرجال باللباس المحتشم. تخضع الصور للمراجعة اليدوية."
                    )}
                  </div>
                  <div className={styles.filterGroup}>
                    <label className={styles.filterLabel}>{t("Profile photograph", "الصورة الشخصية")}</label>
                    <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} />
                  </div>
                  <div className={styles.filterGroup}>
                    <label className={styles.filterLabel}>{t("Headline", "العنوان المختصر")}</label>
                    <input type="text" className={styles.input} value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder={t("e.g. Certified Tajweed & Arabic Instructor", "مثال: معلم تجويد ولغة عربية")} />
                  </div>
                  <div className={styles.filterGroup}>
                    <label className={styles.filterLabel}>{t("Biography", "نبذة تعريفية")}</label>
                    <textarea className={styles.input} rows={4} required value={bio} onChange={(e) => setBio(e.target.value)} style={{ minHeight: 100 }} />
                  </div>
                  <div className={styles.filterGroup}>
                    <label className={styles.filterLabel}>{t("Teaching approach", "منهجية التدريس")}</label>
                    <textarea className={styles.input} rows={3} value={teachingApproach} onChange={(e) => setTeachingApproach(e.target.value)} style={{ minHeight: 84 }} />
                  </div>
                  <div className={styles.filterGroup}>
                    <span className={styles.filterLabel}>{t("Subjects (select one or more)", "المواد الدراسية")}</span>
                    <div className={styles.chipsRow}>
                      {categories.map((cat) => {
                        const active = selectedSlugs.includes(cat.slug);
                        return (
                          <button
                            key={cat.slug}
                            type="button"
                            className={`${styles.subjectPill} ${active ? styles.subjectPillActive : ""}`}
                            onClick={() =>
                              setSelectedSlugs((prev) =>
                                active ? prev.filter((s) => s !== cat.slug) : [...prev, cat.slug]
                              )
                            }
                          >
                            {isArabic ? cat.name_ar : cat.name_en}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className={styles.priceRow} style={{ alignItems: "end" }}>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("Years of experience", "سنوات الخبرة")}</label>
                      <input
                        type="number"
                        min={0}
                        className={styles.input}
                        style={{ minHeight: 44, height: 44, boxSizing: "border-box" }}
                        value={yearsExperience}
                        onChange={(e) => setYearsExperience(e.target.value)}
                      />
                    </div>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("Gender", "الجنس")}</label>
                      <GenderSelector value={gender} onChange={setGender} locale={locale} required />
                    </div>
                  </div>
                  <div className={styles.filterGroup}>
                    <label className={styles.filterLabel}>{t("Spoken languages", "اللغات المحكية")}</label>
                    <LanguageMultiSelector
                      values={spokenLanguages}
                      onChange={setSpokenLanguages}
                      locale={locale}
                    />
                  </div>
                  <div className={styles.filterGroup}>
                    <SkillsSelector
                      values={specialisations}
                      onChange={setSpecialisations}
                      suggestions={Array.from(
                        new Set(
                          (selectedSlugs.length > 0 ? selectedSlugs : ["quran", "arabic", "islamic-studies", "english"]).flatMap(
                            (slug) => LEARN_SPECIALISATION_SUGGESTIONS[slug] || []
                          )
                        )
                      )}
                      locale={locale}
                      title={t("Specialisations", "التخصصات الدقيقة")}
                      subtitle={t("Add your areas of expertise to help students discover your profile", "أضف مجالات خبرتك لمساعدة الطلاب في العثور على ملفك")}
                      placeholder={t("Search or add a specialisation", "ابحث أو أضف تخصصاً")}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 10, justifyContent: "space-between", flexWrap: "wrap" }}>
                    <button type="button" className={styles.btnSecondary} onClick={() => setStep(1)}>
                      {t("Back", "رجوع")}
                    </button>
                    <button type="submit" className={styles.btnPrimary} disabled={saving}>
                      {saving ? t("Saving...", "جاري الحفظ...") : t("Save & continue", "حفظ ومتابعة")}
                    </button>
                  </div>
                </form>
              )}

              {step === 3 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <h2 className={styles.categoryTitle}>{t("Step 3 — Qualifications", "الخطوة 3 — المؤهلات والشهادات")}</h2>
                  <p className={styles.metaText}>
                    {t(
                      "Add relevant academic, teaching, Islamic studies, or Qur'an/Ijazah credentials. Credentials remain unverified until staff review.",
                      "أضف الشهادات الأكاديمية أو الإجازات أو الخبرة المهنية. تبقى غير موثقة حتى مراجعة الفريق."
                    )}
                  </p>
                  <form onSubmit={handleAddQualification} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 110px auto", gap: 8 }}>
                    <input type="text" className={styles.input} placeholder={t("Qualification title", "عنوان الشهادة")} value={qualTitle} onChange={(e) => setQualTitle(e.target.value)} required />
                    <input type="text" className={styles.input} placeholder={t("Institution", "الجهة المانحة")} value={qualInstitution} onChange={(e) => setQualInstitution(e.target.value)} />
                    <input type="number" className={styles.input} placeholder={t("Year", "السنة")} value={qualYear} onChange={(e) => setQualYear(e.target.value)} />
                    <button type="submit" className={styles.btnSecondary} disabled={saving}>{t("Add", "إضافة")}</button>
                  </form>
                  {qualifications.map((q) => (
                    <div key={q.id} className={styles.offerRow}>
                      <span>{`${q.title}${q.institution ? ` — ${q.institution}` : ""}${q.year ? ` (${q.year})` : ""}`}</span>
                      <button
                        type="button"
                        className={styles.clearAllBtn}
                        onClick={async () => {
                          if (!token) return;
                          await deleteTeacherQualification(token, q.id);
                          setQualifications((prev) => prev.filter((item) => item.id !== q.id));
                        }}
                      >
                        {t("Remove", "حذف")}
                      </button>
                    </div>
                  ))}
                  <div>
                    <button type="button" className={styles.btnPrimary} onClick={() => { setSuccessMsg(""); setErrorMsg(""); setStep(4); }}>
                      {t("Continue to verification & 2FA", "المتابعة إلى التوثيق والأمان")}
                    </button>
                  </div>
                </div>
              )}

              {step === 4 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <h2 className={styles.categoryTitle}>{t("Step 4 — Private documents & mandatory 2FA", "الخطوة 4 — المستندات الخاصة والمصادقة الثنائية")}</h2>

                  <DocumentUploadField
                    locale={locale}
                    label={t("Identity or qualification document", "مستند الهوية أو الشهادة")}
                    uploading={saving}
                    uploadedFileName={docFile?.name || null}
                    onUpload={async (file) => {
                      await handleUploadDoc(file);
                    }}
                    onClear={() => setDocFile(null)}
                  />
                  {docUploadedCount > 0 && (
                    <span className={styles.priceSub}>
                      {t(`Uploaded in this session: ${docUploadedCount}`, `عدد الملفات المرفوعة: ${docUploadedCount}`)}
                    </span>
                  )}

                  <TwoFactorSetupCard locale={locale} onVerified={() => setTwoFactorEnabled(true)} />

                  <div>
                    <button type="button" className={styles.btnPrimary} onClick={() => goToStep(5)}>
                      {t("Review application", "مراجعة الطلب")}
                    </button>
                  </div>
                </div>
              )}

              {step === 5 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <h2 className={styles.categoryTitle}>{t("Step 5 — Review & submit", "الخطوة 5 — المراجعة والإرسال")}</h2>
                  <div className={styles.offerRow} style={{ flexWrap: "wrap", gap: 10 }}>
                    <div>
                      <strong>{t("Personal details", "المعلومات الشخصية")}</strong>
                      <div className={styles.priceSub}>{`${displayName} · ${country} · ${timezone} · ${phoneContact}`}</div>
                    </div>
                    <button type="button" className={styles.btnSecondary} onClick={() => setStep(1)}>
                      {t("Edit", "تعديل")}
                    </button>
                  </div>
                  <div className={styles.offerRow} style={{ flexWrap: "wrap", gap: 10 }}>
                    <div>
                      <strong>{t("Teaching profile", "الملف التعليمي")}</strong>
                      <div className={styles.priceSub}>{`${t("Subjects", "المواد")}: ${selectedSlugs.join(", ") || "None"} · ${t("Languages", "اللغات")}: ${spokenLanguages.join(", ")}`}</div>
                    </div>
                    <button type="button" className={styles.btnSecondary} onClick={() => setStep(2)}>
                      {t("Edit", "تعديل")}
                    </button>
                  </div>
                  <div className={styles.offerRow} style={{ flexWrap: "wrap", gap: 10 }}>
                    <div>
                      <strong>{t("Qualifications & security", "المؤهلات والأمان")}</strong>
                      <div className={styles.priceSub}>{`${t("Credentials", "الشهادات")}: ${qualifications.length} · ${t("2FA", "المصادقة الثنائية")}: ${twoFactorEnabled ? t("Enabled", "مفعّلة") : t("Required", "مطلوبة")}`}</div>
                    </div>
                    <button type="button" className={styles.btnSecondary} onClick={() => setStep(4)}>
                      {t("Edit", "تعديل")}
                    </button>
                  </div>
                  <label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14 }}>
                    <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
                    <span>
                      {t(
                        "I confirm that my information is accurate, agree to the free-marketplace Link Learn provider terms (0% platform commission, direct student-teacher payments), and understand that general teacher approval does not authorize teaching children.",
                        "أقر بصحة بياناتي وأوافق على شروط مزودي لينك للتعلّم في السوق المجاني (عمولة 0% ومدفوعات مباشرة بين الطالب والمعلم)، وأتفهم أن الاعتماد العام لا يتيح تدريس الأطفال دون موافقة إضافية."
                      )}{" "}
                      <Link href="/terms" style={{ color: "#06452f", fontWeight: 600 }}>
                        {t("Terms of Service", "شروط الخدمة")}
                      </Link>
                      {" · "}
                      <Link href="/privacy" style={{ color: "#06452f", fontWeight: 600 }}>
                        {t("Privacy Policy", "سياسة الخصوصية")}
                      </Link>
                    </span>
                  </label>
                  <div style={{ display: "flex", gap: 10 }}>
                    <button type="button" className={styles.btnSecondary} onClick={() => setStep(1)}>
                      {t("Edit details", "تعديل البيانات")}
                    </button>
                    <button type="button" className={styles.btnPrimary} onClick={handleFinalSubmit} disabled={saving || !acceptTerms}>
                      <ShieldCheck size={16} aria-hidden="true" />
                      {saving ? t("Submitting...", "جاري الإرسال...") : t("Submit application", "إرسال الطلب")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function TeacherOnboardingWizardPage() {
  return (
    <Suspense fallback={<div className={styles.page} />}>
      <TeacherOnboardingWizardInner />
    </Suspense>
  );
}
