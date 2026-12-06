"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { DirectPaymentNotice } from "@/components/DirectPaymentNotice";
import { useLanguage } from "@/components/LanguageProvider";
import { ProviderAvailability, Service, createBooking, getErrorMessage, getMe, getService, listAvailability } from "@/lib/api";
import { buildSignInUrl, getAuthToken, setStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath } from "@/lib/navigation";

const UMRAH_BADAL_REASON_OPTIONS = [
  { value: "SICK", en: "Sick", ar: "مريض" },
  { value: "ELDERLY", en: "Elderly", ar: "كبير سن" },
  { value: "DECEASED", en: "Deceased", ar: "متوفى" },
] as const;

const UMRAH_BADAL_RELATION_OPTIONS = [
  { value: "MOTHER", en: "Mother", ar: "الأم" },
  { value: "FATHER", en: "Father", ar: "الأب" },
  { value: "HUSBAND", en: "Husband", ar: "الزوج" },
  { value: "WIFE", en: "Wife", ar: "الزوجة" },
  { value: "SON", en: "Son", ar: "الابن" },
  { value: "DAUGHTER", en: "Daughter", ar: "الابنة" },
  { value: "BROTHER", en: "Brother", ar: "الأخ" },
  { value: "SISTER", en: "Sister", ar: "الأخت" },
  { value: "GRANDFATHER", en: "Grandfather", ar: "الجد" },
  { value: "GRANDMOTHER", en: "Grandmother", ar: "الجدة" },
  { value: "UNCLE", en: "Uncle", ar: "العم/الخال" },
  { value: "AUNT", en: "Aunt", ar: "العمة/الخالة" },
  { value: "OTHER", en: "Other", ar: "أخرى" },
] as const;

function NewBookingPageContent() {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = (enText: string, arText: string) => withLocale(locale, enText, arText);
  const searchParams = useSearchParams();
  const serviceId = useMemo(() => Number.parseInt(searchParams.get("service") ?? "", 10), [searchParams]);

  const [service, setService] = useState<Service | null>(null);
  const [availabilitySlots, setAvailabilitySlots] = useState<ProviderAvailability[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [requestedLanguage, setRequestedLanguage] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [ziyarahPlace, setZiyarahPlace] = useState("");
  const [umrahBadalReason, setUmrahBadalReason] = useState("");
  const [umrahBadalForName, setUmrahBadalForName] = useState("");
  const [umrahBadalPaidByName, setUmrahBadalPaidByName] = useState("");
  const [umrahBadalRelationship, setUmrahBadalRelationship] = useState("");
  const [serviceConsentChecked, setServiceConsentChecked] = useState(false);
  const [termsConsentChecked, setTermsConsentChecked] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pricingPreview = useMemo(() => {
    if (!service) {
      return null;
    }
    const parsedSubtotal = Number.parseFloat(service.price_amount || "0");
    const subtotal = Number.isFinite(parsedSubtotal) ? parsedSubtotal : 0;
    const processingFee = 0;
    const total = Number((subtotal + processingFee).toFixed(2));
    return {
      subtotal: subtotal.toFixed(2),
      processingFee: processingFee.toFixed(2),
      total: total.toFixed(2),
    };
  }, [service]);

  useEffect(() => {
    let mounted = true;

    async function loadData() {
      setLoading(true);
      setError(null);

      try {
        if (Number.isNaN(serviceId)) {
          throw new Error(withLocale(locale, "Missing service selection. Choose a service from marketplace.", "لا يوجد اختيار للخدمة. اختر خدمة من السوق."));
        }

        const token = getAuthToken();
        if (!token) {
          router.replace(buildSignInUrl());
          return;
        }

        const [me, selectedService] = await Promise.all([getMe(token), getService(serviceId)]);
        if (!mounted) {
          return;
        }

        setStoredUser(me);
        if (me.is_staff || me.role === "ADMIN") {
          throw new Error(withLocale(locale, "Staff accounts cannot create customer bookings.", "لا يمكن لحسابات الإدارة إنشاء حجوزات العملاء."));
        }

        const today = new Date();
        const dateFrom = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
        const availabilityResponse = await listAvailability({
          provider: selectedService.provider,
          service_type: selectedService.service_type,
          available: 1,
          date_from: dateFrom
        });
        if (!mounted) {
          return;
        }

        setService(selectedService);
        setAvailabilitySlots(availabilityResponse.results);
      } catch (err) {
        if (!mounted) {
          return;
        }
        setError(getErrorMessage(err));
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void loadData();
    return () => {
      mounted = false;
    };
  }, [locale, router, serviceId]);

  useEffect(() => {
    if (!selectedSlotId) {
      return;
    }
    const slot = availabilitySlots.find((item) => item.id === Number.parseInt(selectedSlotId, 10));
    if (!slot) {
      return;
    }
    setTravelDate(slot.start_at.slice(0, 10));
  }, [availabilitySlots, selectedSlotId]);

  useEffect(() => {
    setServiceConsentChecked(false);
    setTermsConsentChecked(false);
  }, [service?.service_type]);

  async function handleCreateBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!service) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const token = getAuthToken();
      if (!token) {
        throw new Error(t("Please sign in first.", "يرجى تسجيل الدخول أولاً."));
      }

      if (service.service_type === "UMRAH_BADAL") {
        if (!umrahBadalReason) {
          throw new Error(t("Select reason: sick, elderly, or deceased.", "اختر السبب: مريض أو كبير سن أو متوفى."));
        }
        if (!umrahBadalForName.trim()) {
          throw new Error(t("Enter the name of the person Umrah Badal is for.", "أدخل اسم الشخص الذي تؤدى عنه عمرة البدل."));
        }
        if (!umrahBadalPaidByName.trim()) {
          throw new Error(t("Enter the payer full name.", "أدخل الاسم الكامل للشخص الدافع."));
        }
        if (!umrahBadalRelationship) {
          throw new Error(t("Select your relationship to the beneficiary.", "اختر صلة القرابة مع الشخص."));
        }
      } else if (service.service_type === "ZIYARAH_GUIDE" && !ziyarahPlace.trim()) {
        throw new Error(t("Select the Ziyarah place.", "اختر مكان الزيارة."));
      }

      if (!serviceConsentChecked) {
        throw new Error(t("Please confirm the service consent.", "يرجى تأكيد موافقة الخدمة."));
      }
      if (!termsConsentChecked) {
        throw new Error(t("Please agree to the Terms of Service.", "يرجى الموافقة على شروط الخدمة."));
      }

      const booking = await createBooking(token, {
        service: service.id,
        availability_slot: selectedSlotId ? Number.parseInt(selectedSlotId, 10) : undefined,
        requested_language: requestedLanguage || undefined,
        travel_date: travelDate || undefined,
        ziyarah_place: ziyarahPlace.trim() || undefined,
        umrah_badal_reason: umrahBadalReason ? (umrahBadalReason as "SICK" | "ELDERLY" | "DECEASED") : undefined,
        umrah_badal_for_name: umrahBadalForName.trim() || undefined,
        umrah_badal_paid_by_name: umrahBadalPaidByName.trim() || undefined,
        umrah_badal_relationship: umrahBadalRelationship
          ? (umrahBadalRelationship as
              | "MOTHER"
              | "FATHER"
              | "HUSBAND"
              | "WIFE"
              | "SON"
              | "DAUGHTER"
              | "BROTHER"
              | "SISTER"
              | "GRANDFATHER"
              | "GRANDMOTHER"
              | "UNCLE"
              | "AUNT"
              | "OTHER")
          : undefined,
      });

      router.replace(`/bookings/${booking.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="app-shell">
      <AppTopNav links={[{ href: "/", label: "Home" }, { href: "/marketplace", label: "Marketplace" }, { href: "/bookings", label: "Bookings" }, { href: "/notifications", label: "Notifications" }]} />

      <main className="container page-container narrow">
        <section className="panel">
          <h1 className="page-title">{t("Confirm Booking", "تأكيد الحجز")}</h1>
          <p className="page-sub">{t("Review service details and submit your booking request.", "راجع تفاصيل الخدمة ثم أرسل طلب الحجز.")}</p>
        </section>
        <section className="panel tip-panel">
          <h2 className="section-title">{t("Booking Tips", "إرشادات الحجز")}</h2>
          <ul className="checklist">
            <li>{t("Choose an availability slot when possible for faster provider response.", "اختر موعد توفر إن أمكن للحصول على استجابة أسرع من المزود.")}</li>
            <li>{t("Review subtotal, platform fee, and total before confirming.", "راجع المبلغ الأساسي ورسوم المنصة والإجمالي قبل التأكيد.")}</li>
            <li>{t("After payment confirmation, use Messages for secure communication.", "بعد تأكيد الدفع استخدم الرسائل للتواصل الآمن.")}</li>
          </ul>
          <p className="notice warn">
            {t(
              "Warning: Never pay outside Umrah Link. Off-platform payments are not protected.",
              "تحذير: لا تدفع خارج عمرة لينك. المدفوعات خارج المنصة غير محمية."
            )}
          </p>
        </section>

        {loading ? <section className="panel">{t("Loading service...", "جاري تحميل الخدمة...")}</section> : null}
        {error ? <p className="notice error">{error}</p> : null}

        {!loading && !error && service ? (
          <section className="panel">
            <div className="summary-card">
              <div className="provider-inline-head">
                {service.provider_photo_url ? (
                  <img
                    src={service.provider_photo_url}
                    alt={service.provider_name}
                    className="provider-photo-sm"
                  />
                ) : (
                  <div className="provider-photo-fallback provider-photo-sm">
                    {(service.provider_name || "P").slice(0, 1).toUpperCase()}
                  </div>
                )}
                <p className="page-sub mini">{service.provider_name}</p>
              </div>

              <h2 className="section-title">{service.title}</h2>
              <p className="page-sub mini">
                {service.city_scope.replaceAll("_", " ")}
              </p>
              {service.service_type === "ZIYARAH_GUIDE" && service.ziyarah_places.length > 0 ? (
                <p className="page-sub mini">
                  {t("Available places", "الأماكن المتاحة")}: {service.ziyarah_places.join(", ")}
                </p>
              ) : null}
              <p className="page-sub mini">{service.description}</p>
              <p className="summary-price">
                {pricingPreview?.total || service.price_amount} {service.currency}
              </p>
              <div className="price-breakdown">
                <p className="page-sub mini">
                  {t("Service Price", "سعر الخدمة")}: {pricingPreview?.subtotal || service.price_amount} {service.currency}
                </p>
                <p className="page-sub mini">
                  {t("Processing Fee", "رسوم المعالجة")}: {pricingPreview?.processingFee || "0.00"} {service.currency}
                </p>
                <p className="page-sub mini">
                  {t("Total Payable", "المبلغ الإجمالي")}: {pricingPreview?.total || service.price_amount} {service.currency}
                </p>
              </div>
            </div>

            <form className="form-grid" onSubmit={handleCreateBooking}>
              <label className="field">
                {t("Availability Slot (recommended)", "موعد التوفر (مستحسن)")}
                {availabilitySlots.length === 0 ? (
                  <p className="page-sub mini">{t("No published slots for this service yet. You can still submit a booking request.", "لا توجد مواعيد متاحة منشورة لهذه الخدمة حالياً. ما زال بإمكانك إرسال طلب الحجز.")}</p>
                ) : (
                  <select className="select" value={selectedSlotId} onChange={(event) => setSelectedSlotId(event.target.value)}>
                    <option value="">{t("No slot selected", "بدون اختيار موعد")}</option>
                    {availabilitySlots.map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {new Date(slot.start_at).toLocaleString()} - {new Date(slot.end_at).toLocaleTimeString()}
                      </option>
                    ))}
                  </select>
                )}
              </label>

              <div className="field-grid">
                <label className="field">
                  {t("Requested Language (optional)", "اللغة المطلوبة (اختياري)")}
                  <input
                    className="input"
                    value={requestedLanguage}
                    onChange={(event) => setRequestedLanguage(event.target.value)}
                    list="service-languages"
                    placeholder={t("No preference", "لا يوجد تفضيل")}
                  />
                  <datalist id="service-languages">
                    {service.languages.map((languageOption) => (
                      <option key={languageOption} value={languageOption} />
                    ))}
                  </datalist>
                </label>

                <label className="field">
                  {selectedSlotId ? t("Travel Date (auto from selected slot)", "تاريخ السفر (تلقائي من الموعد المختار)") : t("Travel Date", "تاريخ السفر")}
                  <input className="input" type="date" value={travelDate} onChange={(event) => setTravelDate(event.target.value)} disabled={Boolean(selectedSlotId)} />
                </label>
              </div>

              {service.service_type === "ZIYARAH_GUIDE" ? (
                <label className="field">
                  {t("Ziyarah Place", "مكان الزيارة")}
                  <select className="select" value={ziyarahPlace} onChange={(event) => setZiyarahPlace(event.target.value)} required>
                    <option value="">{t("Select a place", "اختر المكان")}</option>
                    {service.ziyarah_places.map((place) => (
                      <option key={place} value={place}>
                        {place}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {service.service_type === "UMRAH_BADAL" ? (
                <section className="panel">
                  <h3 className="section-title">{t("Umrah Badal Details", "تفاصيل عمرة البدل")}</h3>
                  <p className="page-sub mini">
                    {t("These fields are required for Umrah Badal bookings.", "هذه الحقول مطلوبة في حجوزات عمرة البدل.")}
                  </p>

                  <div className="field-grid">
                    <label className="field">
                      {t("Reason", "السبب")}
                      <select className="select" value={umrahBadalReason} onChange={(event) => setUmrahBadalReason(event.target.value)}>
                        <option value="">{t("Select reason", "اختر السبب")}</option>
                        {UMRAH_BADAL_REASON_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {t(option.en, option.ar)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="field">
                      {t("Relationship", "صلة القرابة")}
                      <select className="select" value={umrahBadalRelationship} onChange={(event) => setUmrahBadalRelationship(event.target.value)}>
                        <option value="">{t("Select relationship", "اختر صلة القرابة")}</option>
                        {UMRAH_BADAL_RELATION_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {t(option.en, option.ar)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="field-grid">
                    <label className="field">
                      {t("Person Name (Umrah performed for)", "اسم الشخص الذي تؤدى عنه العمرة")}
                      <input
                        className="input"
                        value={umrahBadalForName}
                        onChange={(event) => setUmrahBadalForName(event.target.value)}
                        placeholder={t("Enter full name", "أدخل الاسم الكامل")}
                      />
                    </label>

                    <label className="field">
                      {t("Payer Name", "اسم الدافع")}
                      <input
                        className="input"
                        value={umrahBadalPaidByName}
                        onChange={(event) => setUmrahBadalPaidByName(event.target.value)}
                        placeholder={t("Enter full name", "أدخل الاسم الكامل")}
                      />
                    </label>
                  </div>
                </section>
              ) : null}

              <section className="panel">
                <h3 className="section-title">{t("Required Consent", "موافقة مطلوبة")}</h3>
                <label className="check-item">
                  <input
                    type="checkbox"
                    checked={serviceConsentChecked}
                    onChange={(event) => setServiceConsentChecked(event.target.checked)}
                  />
                  <span>
                    {service.service_type === "UMRAH_BADAL"
                      ? t(
                          "I understand Umrah Badal will be performed for the person named above with sincere intention.",
                          "أفهم أن عمرة البدل ستؤدى عن الشخص المذكور أعلاه بنية صادقة."
                        )
                      : service.service_type === "ZIYARAH_GUIDE"
                        ? t(
                            "I understand this is a guidance and support service, not an official religious authority.",
                            "أفهم أن هذه خدمة إرشاد ودعم وليست جهة دينية رسمية."
                          )
                        : t(
                            "I understand this is a logistical Umrah assistance service.",
                            "أفهم أن هذه خدمة مساعدة لوجستية للعمرة."
                          )}
                  </span>
                </label>

                <label className="check-item">
                  <input
                    type="checkbox"
                    checked={termsConsentChecked}
                    onChange={(event) => setTermsConsentChecked(event.target.checked)}
                  />
                  <span>
                    {t("I agree to the", "أوافق على")}{" "}
                    <Link href="/terms" className="inline-link">
                      {t("Terms of Service", "شروط الخدمة")}
                    </Link>{" "}
                    {t("and", "و")}{" "}
                    <Link href="/privacy" className="inline-link">
                      {t("Privacy Policy", "سياسة الخصوصية")}
                    </Link>
                    .
                  </span>
                </label>
              </section>

              <div className="quick-links">
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? t("Creating booking...", "جاري إنشاء الحجز...") : t("Create Booking", "إنشاء الحجز")}
                </button>
                <Link
                  href={resolveReturnPath(
                    searchParams,
                    service ? `/services/${service.id}` : "/marketplace",
                    "/marketplace",
                    "/bookings/new"
                  )}
                  className="btn btn-ghost"
                >
                  {service ? t("Back to Service", "العودة إلى الخدمة") : t("Back to Marketplace", "العودة إلى السوق")}
                </Link>
              </div>
              <DirectPaymentNotice locale={locale} />
            </form>
          </section>
        ) : null}
      </main>
    </div>
  );
}

export default function NewBookingPage() {
  return (
    <Suspense fallback={<section className="panel">Loading...</section>}>
      <NewBookingPageContent />
    </Suspense>
  );
}
