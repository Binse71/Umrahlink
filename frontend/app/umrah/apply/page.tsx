"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Compass, HeartHandshake, ShieldCheck } from "lucide-react";
import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { DocumentUploadField } from "@/components/DocumentUploadField";
import { CountrySelector } from "@/components/intl/CountrySelector";
import { GenderSelector } from "@/components/intl/GenderSelector";
import { LanguageMultiSelector } from "@/components/intl/LanguageMultiSelector";
import { PhoneInput } from "@/components/intl/PhoneInput";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import { useLanguage } from "@/components/LanguageProvider";
import { MembershipStatusBadge, WorkspaceHeader } from "@/components/workspace/WorkspacePrimitives";
import ws from "@/components/workspace/workspace.module.css";
import { uploadPrivateDocument } from "@/lib/api";
import { getAuthToken, getStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath, useUnsavedChangesWarning } from "@/lib/navigation";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api";

type UmrahServiceKey = "UMRAH_BADAL" | "ZIYARAH_GUIDE" | "UMRAH_ASSISTANT";

const UMRAH_SERVICE_CARDS: Array<{
  key: UmrahServiceKey;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  locEn: string;
  locAr: string;
}> = [
  {
    key: "UMRAH_BADAL",
    titleEn: "Umrah Badal",
    titleAr: "عمرة البدل",
    descEn: "Perform Umrah on behalf of another person in Makkah with 4-stage video evidence",
    descAr: "أداء العمرة عن الغير في مكة المكرمة مع توثيق الفيديو من 4 مراحل",
    locEn: "Fulfilment in Makkah",
    locAr: "التنفيذ في مكة المكرمة",
  },
  {
    key: "ZIYARAH_GUIDE",
    titleEn: "Ziyarah",
    titleAr: "الزيارة والإرشاد",
    descEn: "Provide guided visits to Islamic historical and religious sites",
    descAr: "تقديم جولات إرشادية للمعالم التاريخية والإسلامية",
    locEn: "Makkah & Madinah",
    locAr: "مكة المكرمة والمدينة المنورة",
  },
  {
    key: "UMRAH_ASSISTANT",
    titleEn: "Umrah Assistant",
    titleAr: "مساعد العمرة",
    descEn: "Provide personal logistical and guidance assistance to pilgrims",
    descAr: "تقديم المساعدة الشخصية والإرشادية للمعتمرين خلال رحلتهم",
    locEn: "Makkah & Madinah",
    locAr: "مكة المكرمة والمدينة المنورة",
  },
];

function UmrahApplyInner() {
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);
  const exitHref = resolveReturnPath(searchParams, "/dashboard/provider", "/umrah", "/umrah/apply");

  const [token, setToken] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [membershipStatus, setMembershipStatus] = useState("NOT_APPLIED");
  const [approvedServices, setApprovedServices] = useState<string[]>([]);
  const [docs, setDocs] = useState<Array<{ id: string; category: string; original_filename: string }>>([]);

  // Step 1
  const [selectedServices, setSelectedServices] = useState<UmrahServiceKey[]>(["UMRAH_BADAL"]);
  // Step 2
  const [legalFullName, setLegalFullName] = useState("");
  const [professionalName, setProfessionalName] = useState("");
  const [gender, setGender] = useState("");
  const [country, setCountry] = useState("SA");
  const [phoneContact, setPhoneContact] = useState("");
  const [languages, setLanguages] = useState<string[]>(["Arabic", "English"]);
  const [baseLocations, setBaseLocations] = useState<string[]>(["Makkah"]);
  const [bio, setBio] = useState("");
  // Step 3
  const [badalExp, setBadalExp] = useState("");
  const [badalVideoAck, setBadalVideoAck] = useState(false);
  const [ziyarahExp, setZiyarahExp] = useState("");
  const [assistantExp, setAssistantExp] = useState("");
  // Step 4
  const [docId, setDocId] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    const tk = getAuthToken();
    const u = getStoredUser();
    setToken(tk);
    if (!tk) {
      setLoading(false);
      return;
    }
    fetch(`${API_BASE}/v2/umrah/apply/`, {
      headers: { Authorization: `Token ${tk}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Unable to load Umrah application");
        return res.json();
      })
      .then((data) => {
        setMembershipStatus(data.membership_status || "NOT_APPLIED");
        setDocs(data.reusable_documents || []);
        const p = data.profile || {};
        setApprovedServices(p.approved_services || []);
        if (Array.isArray(p.applied_services) && p.applied_services.length > 0) {
          setSelectedServices(p.applied_services);
        }
        setLegalFullName(p.legal_full_name || `${u?.first_name || ""} ${u?.last_name || ""}`.trim());
        setProfessionalName(p.professional_name || "");
        setGender(p.gender || "");
        setCountry(p.country || "SA");
        setPhoneContact(p.phone_contact || "");
        if (Array.isArray(p.supported_languages) && p.supported_languages.length > 0) {
          setLanguages(p.supported_languages);
        }
        if (Array.isArray(p.base_locations) && p.base_locations.length > 0) {
          setBaseLocations(p.base_locations);
        }
        setBio(p.bio || "");
        setBadalExp(p.umrah_badal_experience || "");
        setBadalVideoAck(Boolean(p.umrah_badal_video_acknowledged));
        setZiyarahExp(p.ziyarah_experience || "");
        setAssistantExp(p.assistant_experience || "");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  function toggleService(key: UmrahServiceKey) {
    setSelectedServices((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function toggleLocation(loc: "Makkah" | "Madinah") {
    setBaseLocations((prev) => (prev.includes(loc) ? prev.filter((l) => l !== loc) : [...prev, loc]));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`${API_BASE}/v2/umrah/apply/`, {
        method: "POST",
        headers: {
          Authorization: `Token ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          services: selectedServices,
          professional_name: professionalName.trim(),
          gender,
          country,
          phone_contact: phoneContact,
          supported_languages: languages,
          base_locations: baseLocations.length > 0 ? baseLocations : ["Makkah"],
          bio: bio.trim(),
          umrah_badal_experience: badalExp.trim(),
          umrah_badal_video_acknowledged: badalVideoAck,
          ziyarah_experience: ziyarahExp.trim(),
          assistant_experience: assistantExp.trim(),
          document_id: docId || undefined,
          notes: notes.trim(),
          submit: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          data.detail ||
          data.services ||
          data.gender ||
          data.phone_contact ||
          data.umrah_badal_video_acknowledged ||
          t("Submission failed", "فشل إرسال الطلب");
        throw new Error(msg);
      }
      setMembershipStatus(data.membership_status || "PENDING");
      setSuccess(t("Your Umrah Services application has been submitted for verification", "تم إرسال طلبك في خدمات العمرة للمراجعة"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Submission failed", "فشل إرسال الطلب"));
    } finally {
      setSubmitting(false);
    }
  }

  function validateStep(stepNum: number): string | null {
    if (stepNum === 1 && selectedServices.length === 0) {
      return t("Select at least one Umrah service category.", "اختر فئة خدمة عمرة واحدة على الأقل.");
    }
    if (stepNum === 2) {
      if (!professionalName.trim()) {
        return t("Public display name is required.", "الاسم المهني الظاهر مطلوب.");
      }
      if (!gender) {
        return t("Gender selection is required.", "اختيار الجنس مطلوب.");
      }
      if (!country) {
        return t("Country of residence is required.", "بلد الإقامة مطلوب.");
      }
      if (!phoneContact.trim() || phoneContact.replace(/\D/g, "").length < 7) {
        return t("Valid private contact number is required.", "رقم التواصل الخاص الصحيح مطلوب.");
      }
      if (languages.length === 0) {
        return t("Select at least one spoken language.", "اختر لغة محكية واحدة على الأقل.");
      }
    }
    if (stepNum === 3) {
      if (selectedServices.includes("UMRAH_BADAL") && (!badalExp.trim() || !badalVideoAck)) {
        return t(
          "Provide your Umrah Badal experience and acknowledge the 4-stage video evidence workflow.",
          "أدخل خبرتك في عمرة البدل وأقر بمتطلبات توثيق الفيديو من 4 مراحل."
        );
      }
      if (selectedServices.includes("ZIYARAH_GUIDE") && !ziyarahExp.trim()) {
        return t("Provide your Ziyarah guiding experience.", "أدخل خبرتك في إرشاد الزيارات.");
      }
      if (selectedServices.includes("UMRAH_ASSISTANT") && !assistantExp.trim()) {
        return t("Provide your Umrah Assistant experience.", "أدخل خبرتك في مساعدة المعتمرين.");
      }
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

  function formatServiceTitle(key: UmrahServiceKey): string {
    const card = UMRAH_SERVICE_CARDS.find((c) => c.key === key);
    return card ? withLocale(locale, card.titleEn, card.titleAr) : key;
  }

  function renderIcon(key: UmrahServiceKey) {
    if (key === "UMRAH_BADAL") return <ShieldCheck size={20} />;
    if (key === "ZIYARAH_GUIDE") return <Compass size={20} />;
    return <HeartHandshake size={20} />;
  }

  const hasUnsavedDraft =
    membershipStatus !== "APPROVED" &&
    membershipStatus !== "PENDING_REVIEW" &&
    Boolean(legalFullName.trim() || professionalName.trim() || bio.trim() || badalExp.trim() || ziyarahExp.trim() || assistantExp.trim());
  useUnsavedChangesWarning(hasUnsavedDraft && !submitting);

  return (
    <div className="app-shell">
      <AppTopNav />
      <main className={ws.wsNarrow}>
        <WorkspaceHeader
          backHref={exitHref}
          backLabel={t("Exit application", "الخروج من الطلب")}
          title={t("Umrah Services provider application", "طلب الانضمام لمزودي خدمات العمرة")}
          subtitle={t("Apply for Umrah Badal, Ziyarah or Umrah Assistant using your existing account", "قدّم لخدمات عمرة البدل أو الزيارة أو مساعد العمرة باستخدام حسابك الحالي")}
          badge={<MembershipStatusBadge status={membershipStatus} locale={locale} />}
        />

        {membershipStatus === "APPROVED" ? (
          <div className={ws.wsCard} style={{ marginBottom: 20 }}>
            <h2 className={ws.wsSectionTitle}>{t("Your Umrah Services membership is approved", "عضويتك في خدمات العمرة معتمدة")}</h2>
            <p style={{ fontSize: 14, color: "#52525b", margin: "0 0 16px" }}>
              {t(
                "Manage your approved service listings, availability, and incoming bookings in your Umrah workspace.",
                "أدر قوائم خدماتك المعتمدة وأوقات توفرك والحجوزات الواردة من مساحة عمل العمرة."
              )}
            </p>
            <Link href="/dashboard/provider/manage" className={ws.wsBtnPrimary}>
              {t("Open Umrah workspace", "فتح مساحة عمل العمرة")}
            </Link>
          </div>
        ) : null}

        {!token ? (
          <div className={ws.wsCard}>
            <h2 className={ws.wsSectionTitle}>{t("Sign in or create one Umrah Link account", "سجّل الدخول أو أنشئ حساباً واحداً في عمرة لينك")}</h2>
            <p style={{ fontSize: 14, color: "#6b7280", margin: "0 0 18px" }}>
              {t(
                "Create one account to access customer bookings and apply as an Umrah Services provider",
                "أنشئ حساباً واحداً للحجز كعميل والتقديم كمزود لخدمات العمرة"
              )}
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link href="/signin?next=/umrah/apply" className={ws.wsBtnSecondary}>
                {t("Sign in", "تسجيل الدخول")}
              </Link>
              <Link href="/signup?division=UMRAH&next=/umrah/apply" className={ws.wsBtnPrimary}>
                {t("Create account", "إنشاء حساب")}
              </Link>
            </div>
          </div>
        ) : loading ? (
          <div className={ws.wsCard}>{t("Loading...", "جاري التحميل...")}</div>
        ) : (
          <div className={ws.wsStack}>
            {/* Step indicator */}
            <div className={ws.wsTabs}>
              {[
                { id: 1, en: "1. Select services", ar: "1. اختيار الخدمات" },
                { id: 2, en: "2. Personal info", ar: "2. المعلومات الشخصية" },
                { id: 3, en: "3. Experience", ar: "3. الخبرة والتأهيل" },
                { id: 4, en: "4. Documents", ar: "4. الوثائق" },
                { id: 5, en: "5. Review & submit", ar: "5. المراجعة والإرسال" },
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

            {error ? <div className={ws.wsAlertError}>{error}</div> : null}
            {success ? <div className={ws.wsAlertSuccess}>{success}</div> : null}

            {step === 1 ? (
              <div className={ws.wsCard}>
                <h2 className={ws.wsSectionTitle}>{t("Select Umrah service categories", "اختر فئات خدمات العمرة")}</h2>
                <p style={{ fontSize: 13, color: "#6b7280", margin: "0 0 16px" }}>
                  {t(
                    "Choose one or more services. Each service category is verified independently",
                    "اختر خدمة واحدة أو أكثر. تتم مراجعة واعتماد كل خدمة بشكل مستقل"
                  )}
                </p>
                <div className={ws.wsStack}>
                  {UMRAH_SERVICE_CARDS.map((card) => {
                    const active = selectedServices.includes(card.key);
                    const isAlreadyApproved = approvedServices.includes(card.key);
                    return (
                      <button
                        key={card.key}
                        type="button"
                        onClick={() => toggleService(card.key)}
                        className={ws.wsCardCompact}
                        style={{
                          textAlign: "start",
                          cursor: "pointer",
                          borderColor: active ? "#06452f" : "#e5e7eb",
                          background: active ? "#eef5f1" : "#ffffff",
                        }}
                      >
                        <div className={ws.wsCardRow}>
                          <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                            <span className={ws.wsIconBox}>{renderIcon(card.key)}</span>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 15 }}>
                                {withLocale(locale, card.titleEn, card.titleAr)}
                              </div>
                              <div style={{ fontSize: 13, color: "#4b5563", marginTop: 2 }}>
                                {withLocale(locale, card.descEn, card.descAr)}
                              </div>
                              <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
                                {withLocale(locale, card.locEn, card.locAr)}
                              </div>
                            </div>
                          </div>
                          {isAlreadyApproved ? (
                            <span className={`${ws.wsBadge} ${ws.wsBadgeApproved}`}>{t("Approved", "معتمد")}</span>
                          ) : active ? (
                            <CheckCircle2 size={20} style={{ color: "#06452f", flexShrink: 0 }} />
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 18 }}>
                  <button
                    type="button"
                    disabled={selectedServices.length === 0}
                    className={ws.wsBtnPrimary}
                    onClick={() => setStep(2)}
                  >
                    {t("Continue →", "متابعة ←")}
                  </button>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className={ws.wsCard}>
                <h2 className={ws.wsSectionTitle}>{t("Personal information", "المعلومات الشخصية")}</h2>
                <div className={ws.wsStack}>
                  <div className={ws.wsFormGrid2}>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Legal full name (private)", "الاسم القانوني الكامل (خاص)")}</label>
                      <input className={ws.wsInput} value={legalFullName} onChange={(e) => setLegalFullName(e.target.value)} />
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Public display name", "الاسم المهني الظاهر")}</label>
                      <input className={ws.wsInput} value={professionalName} onChange={(e) => setProfessionalName(e.target.value)} required />
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Gender", "الجنس")}</label>
                      <GenderSelector value={gender} onChange={setGender} locale={locale} required />
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Country of residence", "بلد الإقامة")}</label>
                      <CountrySelector value={country} onChange={(c) => setCountry(c)} locale={locale} allowClear={false} valueMode="code" />
                    </div>
                  </div>

                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Contact number (private)", "رقم التواصل (خاص)")}</label>
                    <PhoneInput value={phoneContact} onChange={setPhoneContact} countryValue={country} locale={locale} required />
                  </div>

                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Spoken languages", "اللغات المتحدث بها")}</label>
                    <LanguageMultiSelector values={languages} onChange={setLanguages} locale={locale} />
                  </div>

                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Service locations", "مواقع تقديم الخدمة")}</label>
                    <div className={ws.wsChipGrid}>
                      {(["Makkah", "Madinah"] as const).map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => toggleLocation(loc)}
                          className={`${ws.wsChip} ${baseLocations.includes(loc) ? ws.wsChipSelected : ""}`}
                        >
                          {loc === "Makkah" ? t("Makkah", "مكة المكرمة") : t("Madinah", "المدينة المنورة")}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                    <button type="button" className={ws.wsBtnSecondary} onClick={() => goToStep(1)}>
                      {t("Back", "رجوع")}
                    </button>
                    <button type="button" className={ws.wsBtnPrimary} onClick={() => goToStep(3)}>
                      {t("Continue →", "متابعة ←")}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className={ws.wsCard}>
                <h2 className={ws.wsSectionTitle}>{t("Experience & service qualifications", "الخبرة وتأهيل الخدمات")}</h2>
                <div className={ws.wsStack}>
                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Professional introduction", "نبذة تعريفية مهنية")}</label>
                    <textarea rows={3} className={ws.wsTextarea} value={bio} onChange={(e) => setBio(e.target.value)} />
                  </div>

                  {selectedServices.includes("UMRAH_BADAL") ? (
                    <div className={ws.wsCardCompact} style={{ background: "#f9fafb" }}>
                      <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 8 }}>
                        {t("Umrah Badal requirements (Makkah)", "متطلبات عمرة البدل (مكة المكرمة)")}
                      </div>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>
                          {t("Umrah experience & religious knowledge", "الخبرة في أداء العمرة والمعرفة الشرعية")}
                        </label>
                        <textarea rows={3} className={ws.wsTextarea} value={badalExp} onChange={(e) => setBadalExp(e.target.value)} />
                      </div>
                      <label style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 10, fontSize: 13 }}>
                        <input
                          type="checkbox"
                          checked={badalVideoAck}
                          onChange={(e) => setBadalVideoAck(e.target.checked)}
                        />
                        <span>
                          {t(
                            "I acknowledge the mandatory 4-stage Umrah Badal video evidence workflow (Miqat, Tawaf, Sa'i, Cutting hair)",
                            "أقر بالالتزام بتوثيق الفيديو الإلزامي من 4 مراحل لعمرة البدل (الميقات، الطواف، السعي، التحلل)"
                          )}
                        </span>
                      </label>
                    </div>
                  ) : null}

                  {selectedServices.includes("ZIYARAH_GUIDE") ? (
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Ziyarah guiding experience", "خبرة الإرشاد للزيارات التاريخية")}</label>
                      <textarea rows={3} className={ws.wsTextarea} value={ziyarahExp} onChange={(e) => setZiyarahExp(e.target.value)} />
                    </div>
                  ) : null}

                  {selectedServices.includes("UMRAH_ASSISTANT") ? (
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Umrah Assistant experience & support scope", "خبرة مساعدة المعتمرين ونطاق الدعم")}</label>
                      <textarea rows={3} className={ws.wsTextarea} value={assistantExp} onChange={(e) => setAssistantExp(e.target.value)} />
                    </div>
                  ) : null}

                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                    <button type="button" className={ws.wsBtnSecondary} onClick={() => goToStep(2)}>
                      {t("Back", "رجوع")}
                    </button>
                    <button type="button" className={ws.wsBtnPrimary} onClick={() => goToStep(4)}>
                      {t("Continue →", "متابعة ←")}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {step === 4 ? (
              <div className={ws.wsCard}>
                <h2 className={ws.wsSectionTitle}>{t("Identity & supporting documents", "الهوية والوثائق الداعمة")}</h2>
                <div className={ws.wsStack}>
                  <DocumentUploadField
                    locale={locale}
                    label={t("Upload verification document (National ID / Iqama / Passport)", "رفع مستند التوثيق (الهوية / الإقامة / الجواز)")}
                    uploadedFileName={docs.find((d) => String(d.id) === docId)?.original_filename || ""}
                    onUpload={async (file) => {
                      if (!token) return;
                      const res = await uploadPrivateDocument(token, {
                        division: "UMRAH",
                        category: "IDENTITY",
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
                      <label className={ws.wsLabel}>{t("Or reuse an existing document", "أو اختر مستنداً مرفوعاً مسبقاً")}</label>
                      <SelectDropdown
                        value={docId}
                        onChange={setDocId}
                        placeholder={t("Select uploaded document", "اختر مستنداً")}
                        options={[
                          { value: "", label: t("None selected", "بدون اختيار") },
                          ...docs.map((d) => ({ value: String(d.id), label: d.original_filename })),
                        ]}
                      />
                    </div>
                  ) : null}

                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Notes for verification team (optional)", "ملاحظات لفريق التحقق (اختياري)")}</label>
                    <textarea rows={3} className={ws.wsTextarea} value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                    <button type="button" className={ws.wsBtnSecondary} onClick={() => goToStep(3)}>
                      {t("Back", "رجوع")}
                    </button>
                    <button type="button" className={ws.wsBtnPrimary} onClick={() => goToStep(5)}>
                      {t("Continue →", "متابعة ←")}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {step === 5 ? (
              <form onSubmit={handleSubmit} className={ws.wsCard}>
                <h2 className={ws.wsSectionTitle}>{t("Review & submit", "المراجعة والإرسال")}</h2>
                <div className={ws.wsStack} style={{ gap: 14 }}>
                  <div className={ws.wsCardCompact} style={{ background: "#f9fafb", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>{t("Selected services", "الخدمات المختارة")}</div>
                      <div style={{ fontSize: 14, color: "#374151" }}>{selectedServices.map(formatServiceTitle).join(" · ")}</div>
                    </div>
                    <button type="button" className={ws.wsBtnSecondary} style={{ minHeight: 38, padding: "6px 12px" }} onClick={() => goToStep(1)}>
                      {t("Edit", "تعديل")}
                    </button>
                  </div>

                  <div className={ws.wsCardCompact} style={{ background: "#f9fafb", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                    <div style={{ display: "grid", gap: 4, fontSize: 14, color: "#374151" }}>
                      <div style={{ fontWeight: 600, color: "#1d1d1f", marginBottom: 2 }}>{t("Personal information", "المعلومات الشخصية")}</div>
                      <div><strong>{t("Display name:", "الاسم الظاهر:")}</strong> {professionalName}</div>
                      <div><strong>{t("Gender:", "الجنس:")}</strong> {gender === "MALE" ? t("Male", "ذكر") : gender === "FEMALE" ? t("Female", "أنثى") : "—"}</div>
                      <div><strong>{t("Country:", "الدولة:")}</strong> {country}</div>
                      <div><strong>{t("Phone:", "الهاتف:")}</strong> {phoneContact}</div>
                      <div><strong>{t("Languages:", "اللغات:")}</strong> {languages.join(", ")}</div>
                      <div><strong>{t("Locations:", "المواقع:")}</strong> {baseLocations.join(", ")}</div>
                    </div>
                    <button type="button" className={ws.wsBtnSecondary} style={{ minHeight: 38, padding: "6px 12px" }} onClick={() => goToStep(2)}>
                      {t("Edit", "تعديل")}
                    </button>
                  </div>

                  <div className={ws.wsCardCompact} style={{ background: "#f9fafb", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                    <div style={{ display: "grid", gap: 4, fontSize: 14, color: "#374151" }}>
                      <div style={{ fontWeight: 600, color: "#1d1d1f", marginBottom: 2 }}>{t("Experience & documents", "الخبرة والوثائق")}</div>
                      <div><strong>{t("Document:", "المستند:")}</strong> {docs.find((d) => String(d.id) === docId)?.original_filename || t("None attached", "لم يتم إرفاق مستند")}</div>
                    </div>
                    <button type="button" className={ws.wsBtnSecondary} style={{ minHeight: 38, padding: "6px 12px" }} onClick={() => goToStep(4)}>
                      {t("Edit", "تعديل")}
                    </button>
                  </div>
                </div>
                <p style={{ margin: "14px 0 0", fontSize: 13, color: "#4b5563" }}>
                  {t("By submitting, you agree to the ", "بإرسال الطلب فإنك توافق على ")}
                  <Link href="/terms" style={{ color: "#06452f", fontWeight: 600 }}>
                    {t("Terms of Service", "شروط الخدمة")}
                  </Link>
                  {t(" and ", " و")}
                  <Link href="/privacy" style={{ color: "#06452f", fontWeight: 600 }}>
                    {t("Privacy Policy", "سياسة الخصوصية")}
                  </Link>
                  .
                </p>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 }}>
                  <button type="button" className={ws.wsBtnSecondary} onClick={() => goToStep(4)}>
                    {t("Previous", "السابق")}
                  </button>
                  <button type="submit" disabled={submitting} className={ws.wsBtnPrimary}>
                    {submitting ? t("Submitting...", "جاري الإرسال...") : t("Submit application", "إرسال الطلب")}
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}

export default function UmrahApplyPage() {
  return (
    <Suspense fallback={<div className="app-shell" />}>
      <UmrahApplyInner />
    </Suspense>
  );
}
