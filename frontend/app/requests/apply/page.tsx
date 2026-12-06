"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { DocumentUploadField } from "@/components/DocumentUploadField";
import { CountrySelector } from "@/components/intl/CountrySelector";
import { LanguageMultiSelector } from "@/components/intl/LanguageMultiSelector";
import { SkillsSelector } from "@/components/intl/SkillsSelector";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { useLanguage } from "@/components/LanguageProvider";
import { MembershipStatusBadge, WorkspaceHeader } from "@/components/workspace/WorkspacePrimitives";
import ws from "@/components/workspace/workspace.module.css";
import { fetchUnifiedProviderApplyStatus, submitUnifiedProviderApply, uploadPrivateDocument } from "@/lib/api";
import { getAuthToken, getStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { REQUESTS_SKILLS_SUGGESTIONS } from "@/lib/intl-data";
import { resolveReturnPath, useUnsavedChangesWarning } from "@/lib/navigation";

function RequestsApplyInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);
  const exitHref = resolveReturnPath(searchParams, "/dashboard/provider", "/requests", "/requests/apply");

  const [step, setStep] = useState(1);
  const [token, setToken] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [status, setStatus] = useState("NOT_APPLIED");
  const [notes, setNotes] = useState("");
  const [docs, setDocs] = useState<Array<{ id: string; original_filename: string; category: string }>>([]);

  const [providerType, setProviderType] = useState<"INDIVIDUAL" | "BUSINESS">("INDIVIDUAL");
  const [displayName, setDisplayName] = useState("");
  const [country, setCountry] = useState("SA");
  const [languages, setLanguages] = useState<string[]>(["Arabic", "English"]);
  const [skills, setSkills] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [portfolioNotes, setPortfolioNotes] = useState("");
  const [docId, setDocId] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const tk = getAuthToken();
    const u = getStoredUser();
    setToken(tk);
    if (u) {
      setUserEmail(u.email || "");
      const fullName = `${u.first_name || ""} ${u.last_name || ""}`.trim();
      if (fullName) setDisplayName(fullName);
    }
    if (!tk) {
      setLoading(false);
      return;
    }
    fetchUnifiedProviderApplyStatus(tk)
      .then((res) => {
        const reqDiv = res.divisions?.REQUESTS;
        if (reqDiv) {
          setStatus(reqDiv.status || "NOT_APPLIED");
          setNotes(reqDiv.notes || "");
        }
        setDocs(res.reusable_documents || []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : t("Unable to load application status", "تعذر تحميل حالة الطلب")))
      .finally(() => setLoading(false));
  }, [t]);

  function validateStep(stepNum: number): string | null {
    if (stepNum === 1) {
      if (!displayName.trim()) {
        return t("Professional or business display name is required.", "الاسم المهني أو اسم النشاط مطلوب.");
      }
      if (!country) {
        return t("Country is required.", "الدولة مطلوبة.");
      }
    }
    if (stepNum === 2) {
      if (skills.length === 0) {
        return t("Select or add at least one professional skill.", "اختر أو أضف مهارة احترافية واحدة على الأقل.");
      }
      if (languages.length === 0) {
        return t("Select at least one spoken language.", "اختر لغة محكية واحدة على الأقل.");
      }
    }
    if (stepNum === 3 && !bio.trim()) {
      return t("Professional introduction is required.", "النبذة المهنية مطلوبة.");
    }
    return null;
  }

  function goToStep(target: number) {
    if (target <= step) {
      setError(null);
      setStep(target);
      return;
    }
    for (let s = 1; s < target; s += 1) {
      const err = validateStep(s);
      if (err) {
        setError(err);
        setStep(s);
        return;
      }
    }
    setError(null);
    setStep(target);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      router.push("/signup?division=REQUESTS&next=/requests/apply");
      return;
    }
    for (let s = 1; s <= 5; s += 1) {
      const err = validateStep(s);
      if (err) {
        setError(err);
        setStep(s);
        return;
      }
    }
    if (!acceptTerms) {
      setError(t("Please confirm the free-marketplace provider terms.", "يرجى الموافقة على شروط مقدم الخدمة."));
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await submitUnifiedProviderApply(token, {
        divisions: ["REQUESTS"],
        provider_type: providerType,
        display_name: displayName.trim(),
        country: country.trim(),
        bio: bio.trim(),
        document_id: docId || undefined,
        notes: [
          skills.length ? `Skills: ${skills.join(", ")}` : "",
          languages.length ? `Languages: ${languages.join(", ")}` : "",
          portfolioNotes.trim(),
        ]
          .filter(Boolean)
          .join(" | "),
      });
      setStatus("PENDING");
      setSuccess(t("Your Link Requests application has been submitted for review", "تم إرسال طلب الانضمام إلى لينك للطلبات للمراجعة"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Submission failed", "فشل إرسال الطلب"));
    } finally {
      setSubmitting(false);
    }
  }

  const hasUnsavedDraft =
    status !== "APPROVED" &&
    status !== "PENDING_REVIEW" &&
    Boolean(displayName.trim() || portfolioNotes.trim() || bio.trim() || skills.length > 0);
  useUnsavedChangesWarning(hasUnsavedDraft && !submitting);

  return (
    <div className={ws.wsShell}>
      <AppTopNav />
      <main className={ws.wsNarrow}>
        <WorkspaceHeader
          backHref={exitHref}
          backLabel={t("Exit application", "الخروج من الطلب")}
          title={t("Become a Link Requests provider", "انضم كمزود في لينك للطلبات")}
          subtitle={t("Apply using your existing Umrah Link account", "قدّم باستخدام حسابك الحالي في عمرة لينك")}
          badge={<MembershipStatusBadge status={status} locale={locale} />}
        />

        {!token ? (
          <div className={ws.wsCard}>
            <h2 className={ws.wsSectionTitle}>{t("Sign in or create one Umrah Link account", "سجّل الدخول أو أنشئ حساباً واحداً في عمرة لينك")}</h2>
            <p style={{ fontSize: 14, color: "#6b7280", margin: "0 0 18px" }}>
              {t(
                "One account gives you customer access and lets you apply to Link Requests independently",
                "حساب واحد يمنحك صلاحية العميل ويتيح لك التقديم في لينك للطلبات بشكل مستقل"
              )}
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link href="/signin?next=/requests/apply" className={ws.wsBtnSecondary}>
                {t("Sign in", "تسجيل الدخول")}
              </Link>
              <Link href="/signup?division=REQUESTS&next=/requests/apply" className={ws.wsBtnPrimary}>
                {t("Create account", "إنشاء حساب")}
              </Link>
            </div>
          </div>
        ) : loading ? (
          <div className={ws.wsCard}>{t("Loading...", "جاري التحميل...")}</div>
        ) : (
          <div className={ws.wsStack}>
            <div className={ws.wsCardCompact} style={{ background: "#f9fafb" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{t("Your existing account", "حسابك الحالي")}</div>
                  <div style={{ fontSize: 13, color: "#6b7280" }}>
                    {t("Your identity and account details are already connected", "هويتك وبيانات حسابك مرتبطة بالفعل")}
                    {userEmail ? ` (${userEmail})` : ""}
                  </div>
                </div>
                <CheckCircle2 size={20} style={{ color: "#06452f", flexShrink: 0 }} />
              </div>
            </div>

            {error ? <div className={ws.wsAlertError}>{error}</div> : null}
            {success ? <div className={ws.wsAlertSuccess}>{success}</div> : null}
            {notes ? <div className={ws.wsAlertWarn}>{notes}</div> : null}

            {status === "APPROVED" ? (
              <div className={ws.wsCard}>
                <h2 className={ws.wsSectionTitle}>{t("Your Link Requests membership is approved", "عضويتك في لينك للطلبات معتمدة")}</h2>
                <Link href="/dashboard/requests/provider" className={ws.wsBtnPrimary}>
                  {t("Open Requests workspace →", "فتح مساحة لينك للطلبات ←")}
                </Link>
              </div>
            ) : (
              <>
                <div className={ws.wsTabs}>
                  {[
                    { id: 1, en: "1. Provider info", ar: "1. البيانات الأساسية" },
                    { id: 2, en: "2. Skills & languages", ar: "2. المهارات واللغات" },
                    { id: 3, en: "3. Profile", ar: "3. النبذة المهنية" },
                    { id: 4, en: "4. Portfolio", ar: "4. الأعمال والخبرة" },
                    { id: 5, en: "5. Verification", ar: "5. التوثيق" },
                    { id: 6, en: "6. Review", ar: "6. المراجعة" },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => goToStep(s.id)}
                      className={`${ws.wsTab} ${step === s.id ? ws.wsTabActive : ""}`}
                    >
                      {withLocale(locale, s.en, s.ar)}
                    </button>
                  ))}
                </div>

                {step === 1 ? (
                  <div className={ws.wsCard}>
                    <h2 className={ws.wsSectionTitle}>{t("Provider type & basic information", "نوع المزود والبيانات الأساسية")}</h2>
                    <div className={ws.wsStack}>
                      <div className={ws.wsFormGrid2}>
                        <div className={ws.wsField}>
                          <label className={ws.wsLabel}>{t("Provider type", "نوع المزود")}</label>
                          <SelectDropdown
                            value={providerType}
                            onChange={(v) => setProviderType(v as "INDIVIDUAL" | "BUSINESS")}
                            options={[
                              { value: "INDIVIDUAL", label: t("Individual specialist", "مستقل / فرد") },
                              { value: "BUSINESS", label: t("Registered business", "شركة / مؤسسة") },
                            ]}
                          />
                        </div>
                        <div className={ws.wsField}>
                          <label className={ws.wsLabel}>{t("Country", "الدولة")}</label>
                          <CountrySelector value={country} onChange={setCountry} locale={locale} allowClear={false} valueMode="code" />
                        </div>
                      </div>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>
                          {providerType === "BUSINESS" ? t("Registered business / studio name", "اسم الشركة أو الاستوديو") : t("Professional display name", "الاسم المهني الظاهر")}
                        </label>
                        <input
                          type="text"
                          className={ws.wsInput}
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder={t("Enter your professional or studio name", "أدخل اسمك المهني أو اسم الاستوديو")}
                        />
                      </div>
                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button type="button" className={ws.wsBtnPrimary} onClick={() => goToStep(2)}>
                          {t("Continue →", "متابعة ←")}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {step === 2 ? (
                  <div className={ws.wsCard}>
                    <h2 className={ws.wsSectionTitle}>{t("Expertise, skills & languages", "التخصص والمهارات واللغات")}</h2>
                    <div className={ws.wsStack}>
                      <SkillsSelector
                        values={skills}
                        onChange={setSkills}
                        suggestions={REQUESTS_SKILLS_SUGGESTIONS}
                        locale={locale}
                        title={t("Professional skills", "المهارات الاحترافية")}
                        subtitle={t("Add skills across Technology, Design, Writing, or Digital Marketing", "أضف مهاراتك في التقنية أو التصميم أو الكتابة أو التسويق")}
                        placeholder={t("Search or add a skill", "ابحث أو أضف مهارة")}
                      />
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Spoken languages", "اللغات المحكية")}</label>
                        <LanguageMultiSelector values={languages} onChange={setLanguages} locale={locale} />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <button type="button" className={ws.wsBtnSecondary} onClick={() => goToStep(1)}>{t("Back", "رجوع")}</button>
                        <button type="button" className={ws.wsBtnPrimary} onClick={() => goToStep(3)}>{t("Continue →", "متابعة ←")}</button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {step === 3 ? (
                  <div className={ws.wsCard}>
                    <h2 className={ws.wsSectionTitle}>{t("Professional profile", "الملف المهني")}</h2>
                    <div className={ws.wsStack}>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Professional introduction", "نبذة مهنية")}</label>
                        <textarea
                          rows={5}
                          className={ws.wsTextarea}
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                          placeholder={t("Describe your services, workflow, and typical deliverables", "اشرح خدماتك ومنهجية عملك ومخرجاتك المعتادة")}
                        />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <button type="button" className={ws.wsBtnSecondary} onClick={() => goToStep(2)}>{t("Back", "رجوع")}</button>
                        <button type="button" className={ws.wsBtnPrimary} onClick={() => goToStep(4)}>{t("Continue →", "متابعة ←")}</button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {step === 4 ? (
                  <div className={ws.wsCard}>
                    <h2 className={ws.wsSectionTitle}>{t("Experience & portfolio context", "الخبرة ومعرض الأعمال")}</h2>
                    <div className={ws.wsStack}>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Portfolio highlights or case-study notes (optional)", "ملخص أعمالك السابقة أو روابط مشاريعك (اختياري)")}</label>
                        <textarea
                          rows={4}
                          className={ws.wsTextarea}
                          value={portfolioNotes}
                          onChange={(e) => setPortfolioNotes(e.target.value)}
                          placeholder={t("Share relevant experience, tools, or sample deliverables", "أضف نبذة عن مشاريعك السابقة والأدوات المستخدمة")}
                        />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <button type="button" className={ws.wsBtnSecondary} onClick={() => goToStep(3)}>{t("Back", "رجوع")}</button>
                        <button type="button" className={ws.wsBtnPrimary} onClick={() => goToStep(5)}>{t("Continue →", "متابعة ←")}</button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {step === 5 ? (
                  <div className={ws.wsCard}>
                    <h2 className={ws.wsSectionTitle}>{t("Identity & business verification", "توثيق الهوية أو النشاط التجاري")}</h2>
                    <div className={ws.wsStack}>
                      <DocumentUploadField
                        locale={locale}
                        label={
                          providerType === "BUSINESS"
                            ? t("Upload business registration or authorised ID", "رفع السجل التجاري أو هوية المفوض")
                            : t("Upload identity verification document", "رفع مستند إثبات الهوية")
                        }
                        uploadedFileName={docs.find((d) => String(d.id) === docId)?.original_filename || ""}
                        onUpload={async (file) => {
                          if (!token) return;
                          const res = await uploadPrivateDocument(token, {
                            division: "REQUESTS",
                            category: providerType === "BUSINESS" ? "BUSINESS" : "IDENTITY",
                            file,
                          });
                          const newId = String(res.id);
                          setDocs((prev) => [{ id: newId, original_filename: file.name, category: "IDENTITY" }, ...prev]);
                          setDocId(newId);
                        }}
                        onClear={() => setDocId("")}
                      />
                      {docs.length > 0 ? (
                        <div className={ws.wsField}>
                          <label className={ws.wsLabel}>{t("Or reuse an uploaded verification document", "أو إعادة استخدام وثيقة مرفوعة")}</label>
                          <SelectDropdown
                            value={docId}
                            onChange={setDocId}
                            options={[
                              { value: "", label: t("None selected", "بدون اختيار") },
                              ...docs.map((d) => ({ value: String(d.id), label: d.original_filename })),
                            ]}
                          />
                        </div>
                      ) : null}
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <button type="button" className={ws.wsBtnSecondary} onClick={() => goToStep(4)}>{t("Back", "رجوع")}</button>
                        <button type="button" className={ws.wsBtnPrimary} onClick={() => goToStep(6)}>{t("Continue →", "متابعة ←")}</button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {step === 6 ? (
                  <form onSubmit={handleSubmit} className={ws.wsCard}>
                    <h2 className={ws.wsSectionTitle}>{t("Review & submit", "المراجعة والإرسال")}</h2>
                    <div className={ws.wsStack} style={{ gap: 14 }}>
                      <div className={ws.wsCardCompact} style={{ background: "#f9fafb", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                        <div style={{ display: "grid", gap: 4, fontSize: 14 }}>
                          <div><strong>{t("Provider type:", "نوع المزود:")}</strong> {providerType === "BUSINESS" ? t("Registered business", "شركة / مؤسسة") : t("Individual specialist", "مستقل / فرد")}</div>
                          <div><strong>{t("Display name:", "الاسم الظاهر:")}</strong> {displayName}</div>
                          <div><strong>{t("Country:", "الدولة:")}</strong> {country}</div>
                        </div>
                        <button type="button" className={ws.wsBtnSecondary} style={{ minHeight: 38, padding: "6px 12px" }} onClick={() => goToStep(1)}>{t("Edit", "تعديل")}</button>
                      </div>

                      <div className={ws.wsCardCompact} style={{ background: "#f9fafb", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                        <div style={{ display: "grid", gap: 4, fontSize: 14 }}>
                          <div><strong>{t("Skills:", "المهارات:")}</strong> {skills.join(", ")}</div>
                          <div><strong>{t("Languages:", "اللغات:")}</strong> {languages.join(", ")}</div>
                        </div>
                        <button type="button" className={ws.wsBtnSecondary} style={{ minHeight: 38, padding: "6px 12px" }} onClick={() => goToStep(2)}>{t("Edit", "تعديل")}</button>
                      </div>

                      <div className={ws.wsCardCompact} style={{ background: "#f9fafb", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                        <div style={{ display: "grid", gap: 4, fontSize: 14 }}>
                          <div><strong>{t("Introduction:", "النبذة:")}</strong> {bio}</div>
                          <div><strong>{t("Document:", "المستند:")}</strong> {docs.find((d) => String(d.id) === docId)?.original_filename || t("None attached", "لم يتم إرفاق مستند")}</div>
                        </div>
                        <button type="button" className={ws.wsBtnSecondary} style={{ minHeight: 38, padding: "6px 12px" }} onClick={() => goToStep(5)}>{t("Edit", "تعديل")}</button>
                      </div>

                      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 14, cursor: "pointer" }}>
                        <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} style={{ marginTop: 3 }} />
                        <span>
                          {t(
                            "I confirm my details are accurate and agree to the free-marketplace Link Requests terms (0% platform commission, direct customer-to-provider payment arrangements).",
                            "أقر بصحة بياناتي وأوافق على شروط مقدمي الخدمة في لينك للطلبات (عمولة منصة 0% وترتيب الدفع مباشرة مع العميل)."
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

                      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                        <button type="button" className={ws.wsBtnSecondary} onClick={() => goToStep(5)}>{t("Previous", "السابق")}</button>
                        <button type="submit" disabled={submitting} className={ws.wsBtnPrimary}>
                          {submitting ? t("Submitting...", "جاري الإرسال...") : t("Submit application", "إرسال الطلب")}
                        </button>
                      </div>
                    </div>
                  </form>
                ) : null}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function RequestsApplyPage() {
  return (
    <Suspense fallback={<div className={ws.wsShell} />}>
      <RequestsApplyInner />
    </Suspense>
  );
}
