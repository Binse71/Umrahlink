"use client";

import Link from "next/link";
import { CheckCircle2, Lock, ShieldCheck, Upload } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getAuthToken, getStoredUser, saveAuth } from "@/lib/auth-client";
import { ENABLE_LINK_LEARN } from "@/lib/feature-flags";
import { withLocale } from "@/lib/i18n";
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

export default function TeacherOnboardingWizardPage() {
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const isArabic = locale === "ar";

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
  const [timezone, setTimezone] = useState("UTC");
  const [phoneContact, setPhoneContact] = useState("");

  // Step 2
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [teachingApproach, setTeachingApproach] = useState("");
  const [yearsExperience, setYearsExperience] = useState("1");
  const [gender, setGender] = useState("");
  const [spokenLanguagesText, setSpokenLanguagesText] = useState("Arabic, English");
  const [specialisationsText, setSpecialisationsText] = useState("");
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

    if (storedToken && storedUser?.role === "PROVIDER") {
      fetchTeacherOnboarding(storedToken)
        .then((d) => {
          setEmail(d.email || storedUser.email || "");
          setLegalName(d.legal_name || "");
          setDisplayName(d.display_name || "");
          setCountry(d.country || "");
          setTimezone(d.timezone || "UTC");
          setPhoneContact(d.phone_contact || "");
          setHeadline(d.headline || "");
          setBio(d.bio || "");
          setTeachingApproach(d.teaching_approach || "");
          setYearsExperience(String(d.years_experience ?? 0));
          setGender(d.gender || "");
          setSpokenLanguagesText((d.spoken_languages || []).join(", "));
          setSpecialisationsText((d.specialisations || []).join(", "));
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

  if (userRole === "CUSTOMER") {
    return (
      <div className={styles.page}>
        <AppTopNav />
        <main className={styles.section}>
          <div className="ul-container">
            <div className={styles.emptyEditorial}>
              <h1 className={styles.sectionTitle}>
                {t("Teacher applications require a Provider account", "يتطلب التقديم كمعلم حساب مزود خدمة")}
              </h1>
              <p className={styles.sectionLead}>
                {t(
                  "You are currently signed in with a Customer account. Sign out to register as a teacher.",
                  "أنت مسجل الدخول حالياً بحساب عميل. سجّل الخروج للتسجيل كمعلم."
                )}
              </p>
            </div>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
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
        setSuccessMsg(t("Provider account created and draft saved.", "تم إنشاء حساب المزود وحفظ المسودة."));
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
      const langs = spokenLanguagesText.split(",").map((s) => s.trim()).filter(Boolean);
      const specs = specialisationsText.split(",").map((s) => s.trim()).filter(Boolean);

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

  async function handleUploadDoc(file: File | null) {
    if (!token || !file) return;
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
                onClick={() => setStep(s.id)}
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
                      <input type="text" required className={styles.input} value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Egypt, United Kingdom..." />
                    </div>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("IANA Timezone", "المنطقة الزمنية")}</label>
                      <input type="text" required className={styles.input} value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Africa/Cairo, Europe/London, UTC" />
                    </div>
                  </div>
                  <div className={styles.filterGroup}>
                    <label className={styles.filterLabel}>{t("Contact phone (private)", "رقم الهاتف (خاص)")}</label>
                    <input type="text" className={styles.input} value={phoneContact} onChange={(e) => setPhoneContact(e.target.value)} />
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
                  <div className={styles.priceRow}>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("Years of experience", "سنوات الخبرة")}</label>
                      <input type="number" min={0} className={styles.input} value={yearsExperience} onChange={(e) => setYearsExperience(e.target.value)} />
                    </div>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("Gender (voluntary)", "الجنس (اختياري)")}</label>
                      <select className={styles.select} value={gender} onChange={(e) => setGender(e.target.value)}>
                        <option value="">{t("Prefer not to say", "أفضل عدم التحديد")}</option>
                        <option value="MALE">{t("Male", "معلم")}</option>
                        <option value="FEMALE">{t("Female", "معلمة")}</option>
                      </select>
                    </div>
                  </div>
                  <div className={styles.priceRow}>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("Spoken languages (comma-separated)", "اللغات المحكية")}</label>
                      <input type="text" className={styles.input} value={spokenLanguagesText} onChange={(e) => setSpokenLanguagesText(e.target.value)} />
                    </div>
                    <div className={styles.filterGroup}>
                      <label className={styles.filterLabel}>{t("Specialisations (comma-separated)", "التخصصات الدقيقة")}</label>
                      <input type="text" className={styles.input} value={specialisationsText} onChange={(e) => setSpecialisationsText(e.target.value)} placeholder="Tajweed, Hifdh, Conversation" />
                    </div>
                  </div>
                  <div>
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

                  <div className={styles.offerRow} style={{ flexDirection: "column", alignItems: "flex-start" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Upload size={18} color="#06452F" />
                      <strong>{t("Upload identity or qualification document (PDF, JPG, PNG — max 10 MB)", "رفع مستند الهوية أو الشهادة (PDF, JPG, PNG — حد أقصى 10 ميجابايت)")}</strong>
                    </div>
                    <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => handleUploadDoc(e.target.files?.[0] || null)} />
                    <span className={styles.priceSub}>
                      {t(`Uploaded in this session: ${docUploadedCount}`, `عدد الملفات المرفوعة: ${docUploadedCount}`)}
                    </span>
                  </div>

                  <div className={styles.offerRow} style={{ flexDirection: "column", alignItems: "flex-start" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Lock size={18} color="#06452F" />
                      <strong>{t("Mandatory two-factor authentication (TOTP)", "المصادقة الثنائية الإلزامية")}</strong>
                    </div>
                    {twoFactorEnabled ? (
                      <span className={styles.verifiedTag}>{t("2FA Verified & Enabled", "المصادقة الثنائية مفعّلة")}</span>
                    ) : (
                      <>
                        {!totpSecret ? (
                          <button type="button" className={styles.btnSecondary} onClick={handleEnable2FA} disabled={saving}>
                            {t("Generate authenticator secret", "إنشاء رمز المصادقة")}
                          </button>
                        ) : (
                          <form onSubmit={handleVerify2FA} style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                            <code style={{ background: "#e8e8ed", padding: "6px 10px", borderRadius: 8, wordBreak: "break-all", maxWidth: "100%" }}>{totpSecret}</code>
                            <input
                              type="text"
                              className={styles.input}
                              style={{ width: 140 }}
                              placeholder="6-digit code"
                              value={totpCode}
                              onChange={(e) => setTotpCode(e.target.value)}
                              required
                            />
                            <button type="submit" className={styles.btnPrimary} disabled={saving}>
                              {t("Verify 2FA", "تفعيل")}
                            </button>
                          </form>
                        )}
                      </>
                    )}
                  </div>

                  <div>
                    <button type="button" className={styles.btnPrimary} onClick={() => setStep(5)}>
                      {t("Review application", "مراجعة الطلب")}
                    </button>
                  </div>
                </div>
              )}

              {step === 5 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <h2 className={styles.categoryTitle}>{t("Step 5 — Review & submit", "الخطوة 5 — المراجعة والإرسال")}</h2>
                  <p className={styles.metaText}>{`${t("Display name", "الاسم الظاهر")}: ${displayName} · ${country} · ${timezone}`}</p>
                  <p className={styles.metaText}>{`${t("Subjects", "المواد")}: ${selectedSlugs.join(", ") || "None"}`}</p>
                  <p className={styles.metaText}>{`${t("2FA status", "المصادقة الثنائية")}: ${twoFactorEnabled ? "Enabled" : "Required"}`}</p>
                  <label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14 }}>
                    <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
                    <span>
                      {t(
                        "I confirm that my information is accurate, agree to the Link Learn provider terms and 8% platform commission, and understand that general teacher approval does not authorize teaching children.",
                        "أقر بصحة بياناتي وأوافق على شروط مزودي لينك للتعلّم وعمولة 8%، وأتفهم أن الاعتماد العام لا يتيح تدريس الأطفال دون موافقة إضافية."
                      )}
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
