"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronRight, Circle } from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { LanguageMultiSelector } from "@/components/intl/LanguageMultiSelector";
import { useLanguage } from "@/components/LanguageProvider";
import {
  EmptyStateBox,
  MembershipStatusBadge,
  WorkspaceHeader,
  WorkspaceTabs,
} from "@/components/workspace/WorkspacePrimitives";
import ws from "@/components/workspace/workspace.module.css";
import {
  AdminProviderProfile,
  Booking,
  CityScope,
  ProviderAvailability,
  Service,
  ServiceType,
  createAvailability,
  createService,
  deleteAvailability,
  deleteService,
  fetchProviderOverview,
  getErrorMessage,
  getMe,
  getMyProviderProfile,
  listAvailability,
  listMyBookings,
  listServices,
  updateAvailability,
  updateMyProviderProfile,
  updateService,
} from "@/lib/api";
import { getAuthToken, setStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { INTERNATIONAL_LANGUAGES } from "@/lib/languages";
import { ZIYARAH_PLACES_BY_CITY } from "@/lib/ziyarah-places";

type UmrahTab = "overview" | "services" | "availability" | "bookings" | "profile";

const SERVICE_TYPE_OPTIONS: ServiceType[] = ["UMRAH_BADAL", "ZIYARAH_GUIDE", "UMRAH_ASSISTANT"];
const CITY_SCOPE_OPTIONS: CityScope[] = ["MAKKAH", "MADINAH"];
const PROVIDER_LOCATION_OPTIONS = ["Makkah", "Madinah"] as const;

const SERVICE_TITLES: Record<ServiceType, { en: string; ar: string }> = {
  UMRAH_BADAL: { en: "Umrah Badal", ar: "عمرة البدل" },
  ZIYARAH_GUIDE: { en: "Ziyarah Guide", ar: "إرشاد الزيارة" },
  UMRAH_ASSISTANT: { en: "Umrah Assistant", ar: "مساعد العمرة" },
};

export default function UmrahProviderWorkspacePage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);

  const [tab, setTab] = useState<UmrahTab>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [membershipStatus, setMembershipStatus] = useState<string>("NOT_APPLIED");
  const [earningsUsd, setEarningsUsd] = useState("0.00");
  const [profile, setProfile] = useState<AdminProviderProfile | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [slots, setSlots] = useState<ProviderAvailability[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  // Profile form state
  const [professionalName, setProfessionalName] = useState("");
  const [bio, setBio] = useState("");
  const [selectedLocations, setSelectedLocations] = useState<string[]>(["Makkah"]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(["Arabic", "English"]);
  const [langSearch, setLangSearch] = useState("");
  const [isAcceptingBookings, setIsAcceptingBookings] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  // Service creation state
  const [serviceType, setServiceType] = useState<ServiceType>("UMRAH_BADAL");
  const [cityScope, setCityScope] = useState<CityScope>("MAKKAH");
  const [priceAmount, setPriceAmount] = useState("150");
  const [durationHours, setDurationHours] = useState("4");
  const [ziyarahPlaces, setZiyarahPlaces] = useState<string[]>([]);
  const [creatingService, setCreatingService] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
  const [editingPriceVal, setEditingPriceVal] = useState("");

  // Availability creation state
  const [slotType, setSlotType] = useState<ServiceType>("UMRAH_BADAL");
  const [slotStart, setSlotStart] = useState("");
  const [slotEnd, setSlotEnd] = useState("");
  const [creatingSlot, setCreatingSlot] = useState(false);

  const loadData = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      router.replace("/signin?next=/dashboard/provider/manage");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const me = await getMe(token);
      setStoredUser(me);
      if (me.is_staff || me.role === "ADMIN") {
        router.replace("/staff-portal");
        return;
      }
      const overview = await fetchProviderOverview(token);
      setMembershipStatus(overview.memberships?.UMRAH || "NOT_APPLIED");
      const umrahBal = overview.balances?.UMRAH;
      if (umrahBal) {
        const total =
          Number(umrahBal.available || 0) +
          Number(umrahBal.pending || 0) +
          Number(umrahBal.reserved || 0) +
          Number(umrahBal.paid || 0);
        setEarningsUsd(total.toFixed(2));
      }

      try {
        const [prof, svcRes, slotRes, bRes] = await Promise.all([
          getMyProviderProfile(token),
          listServices({ mine: 1 }, token),
          listAvailability({ mine: 1 }, token),
          listMyBookings(token),
        ]);
        setProfile(prof);
        setProfessionalName(prof.professional_name || "");
        setBio(prof.bio || "");
        setSelectedLocations(
          Array.isArray(prof.base_locations) && prof.base_locations.length > 0
            ? prof.base_locations
            : [prof.city || "Makkah"]
        );
        setSelectedLanguages(
          Array.isArray(prof.supported_languages) && prof.supported_languages.length > 0 ? prof.supported_languages : ["Arabic", "English"]
        );
        setIsAcceptingBookings(Boolean(prof.is_accepting_bookings));
        setServices(svcRes.results || []);
        setSlots(slotRes.results || []);
        setBookings((bRes.results || []).filter((b) => b.provider === prof.id));
      } catch {
        setProfile(null);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredLanguages = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return INTERNATIONAL_LANGUAGES.slice(0, 18);
    return INTERNATIONAL_LANGUAGES.filter(
      (l) => l.en.toLowerCase().includes(q) || l.ar.toLowerCase().includes(q) || l.value.toLowerCase().includes(q)
    ).slice(0, 18);
  }, [langSearch]);

  const publishedCount = services.filter((s) => s.is_active).length;
  const upcomingBookingsCount = bookings.filter((b) => ["REQUESTED", "ACCEPTED", "IN_PROGRESS"].includes(b.status)).length;
  const completedBookingsCount = bookings.filter((b) => b.status === "COMPLETED").length;

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) return;
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateMyProviderProfile(token, {
        professional_name: professionalName.trim(),
        bio: bio.trim(),
        base_locations: selectedLocations,
        city: selectedLocations[0] || "Makkah",
        supported_languages: selectedLanguages,
        is_accepting_bookings: isAcceptingBookings,
      });
      setProfile(updated);
      setNotice(t("Profile saved", "تم حفظ الملف الشخصي"));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCreateService(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) return;
    setCreatingService(true);
    setError(null);
    setNotice(null);
    try {
      await createService(token, {
        service_type: serviceType,
        city_scope: cityScope,
        title: SERVICE_TITLES[serviceType].en,
        description: `${SERVICE_TITLES[serviceType].en} in ${cityScope === "MAKKAH" ? "Makkah" : "Madinah"}`,
        ziyarah_places: serviceType === "ZIYARAH_GUIDE" ? ziyarahPlaces : [],
        languages: selectedLanguages,
        price_amount: Number(priceAmount),
        currency: "USD",
        duration_hours: Number(durationHours),
        is_active: true,
      });
      setNotice(t("Service created", "تم إنشاء الخدمة"));
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCreatingService(false);
    }
  }

  async function handleToggleService(svc: Service) {
    const token = getAuthToken();
    if (!token) return;
    try {
      await updateService(token, svc.id, { is_active: !svc.is_active });
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function handleSaveServicePrice(svcId: number) {
    const token = getAuthToken();
    if (!token) return;
    try {
      await updateService(token, svcId, { price_amount: Number(editingPriceVal), currency: "USD" });
      setEditingPriceId(null);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function handleDeleteService(svcId: number) {
    const token = getAuthToken();
    if (!token) return;
    try {
      await deleteService(token, svcId);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function handleCreateSlot(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token || !slotStart || !slotEnd) return;
    setCreatingSlot(true);
    setError(null);
    setNotice(null);
    try {
      await createAvailability(token, {
        service_type: slotType,
        city_scope: cityScope,
        languages: selectedLanguages,
        start_at: new Date(slotStart).toISOString(),
        end_at: new Date(slotEnd).toISOString(),
        is_available: true,
      });
      setSlotStart("");
      setSlotEnd("");
      setNotice(t("Availability slot added", "تمت إضافة موعد التوفر"));
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCreatingSlot(false);
    }
  }

  async function handleToggleSlot(slot: ProviderAvailability) {
    const token = getAuthToken();
    if (!token) return;
    try {
      await updateAvailability(token, slot.id, { is_available: !slot.is_available });
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function handleDeleteSlot(slotId: number) {
    const token = getAuthToken();
    if (!token) return;
    try {
      await deleteAvailability(token, slotId);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  const toggleChip = (list: string[], setList: (next: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  return (
    <div className="app-shell">
      <AppTopNav />
      <main className={ws.wsNarrow}>
        <WorkspaceHeader
          backHref="/dashboard/provider"
          backLabel={t("Provider workspace", "مساحة عمل المزود")}
          title={t("Umrah Services", "خدمات العمرة")}
          subtitle={t("Manage your pilgrimage business", "أدر أعمالك في خدمات العمرة")}
          badge={<MembershipStatusBadge status={membershipStatus} locale={locale} />}
        />

        {error ? <div className={ws.wsAlertError}>{error}</div> : null}
        {notice ? <div className={ws.wsAlertSuccess}>{notice}</div> : null}

        {loading ? (
          <div className={ws.wsCard}>{t("Loading...", "جاري التحميل...")}</div>
        ) : !profile ? (
          <EmptyStateBox
            title={t("Umrah Services application required", "مطلوب التقديم على خدمات العمرة")}
            description={t(
              "Apply to Umrah Services from your Provider workspace to manage services and availability",
              "قدّم طلب الانضمام إلى خدمات العمرة من مساحة عمل المزود لإدارة خدماتك ومواعيدك"
            )}
            action={
              <Link href="/become-provider?division=UMRAH" className={ws.wsBtnPrimary}>
                {t("Apply to Umrah Services →", "التقديم على خدمات العمرة ←")}
              </Link>
            }
          />
        ) : (
          <>
            <WorkspaceTabs<UmrahTab>
              active={tab}
              onChange={setTab}
              tabs={[
                { id: "overview", label: t("Overview", "نظرة عامة") },
                { id: "services", label: t("Services", "الخدمات") },
                { id: "availability", label: t("Availability", "التوفر") },
                { id: "bookings", label: t("Bookings", "الحجوزات") },
                { id: "profile", label: t("Profile", "الملف المهني") },
              ]}
            />

            {tab === "overview" ? (
              <>
                <div className={ws.wsKpiGrid4}>
                  {Number(earningsUsd) > 0 && (
                    <div className={ws.wsKpiCard}>
                      <div className={ws.wsKpiLabel}>{t("Historical earnings", "الأرباح السابقة")}</div>
                      <div className={ws.wsKpiValue}>${earningsUsd}</div>
                    </div>
                  )}
                  <div className={ws.wsKpiCard}>
                    <div className={ws.wsKpiLabel}>{t("Upcoming bookings", "الحجوزات القادمة")}</div>
                    <div className={ws.wsKpiValue}>{upcomingBookingsCount}</div>
                  </div>
                  <div className={ws.wsKpiCard}>
                    <div className={ws.wsKpiLabel}>{t("Published services", "الخدمات المنشورة")}</div>
                    <div className={ws.wsKpiValue}>{publishedCount}</div>
                  </div>
                  <div className={ws.wsKpiCard}>
                    <div className={ws.wsKpiLabel}>{t("Completed bookings", "الحجوزات المكتملة")}</div>
                    <div className={ws.wsKpiValue}>{completedBookingsCount}</div>
                  </div>
                </div>

                <div className={ws.wsCard}>
                  <h2 className={ws.wsSectionTitle}>{t("Get your business ready", "جهّز عملك للبدء")}</h2>
                  <div className={ws.wsStack}>
                    <button type="button" onClick={() => setTab("profile")} className={ws.wsChecklistRow}>
                      <span style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 500 }}>
                        {profile.professional_name && profile.bio ? (
                          <CheckCircle2 size={18} style={{ color: "#06452f" }} />
                        ) : (
                          <Circle size={18} style={{ color: "#9ca3af" }} />
                        )}
                        <span>{t("Complete your professional profile", "أكمل ملفك المهني")}</span>
                      </span>
                      <ChevronRight size={18} style={{ color: "#9ca3af" }} />
                    </button>

                    <button type="button" onClick={() => setTab("services")} className={ws.wsChecklistRow}>
                      <span style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 500 }}>
                        {services.length > 0 ? (
                          <CheckCircle2 size={18} style={{ color: "#06452f" }} />
                        ) : (
                          <Circle size={18} style={{ color: "#9ca3af" }} />
                        )}
                        <span>{t("Create your first service", "أنشئ خدمتك الأولى")}</span>
                      </span>
                      <ChevronRight size={18} style={{ color: "#9ca3af" }} />
                    </button>

                    <button type="button" onClick={() => setTab("availability")} className={ws.wsChecklistRow}>
                      <span style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 500 }}>
                        {slots.length > 0 ? (
                          <CheckCircle2 size={18} style={{ color: "#06452f" }} />
                        ) : (
                          <Circle size={18} style={{ color: "#9ca3af" }} />
                        )}
                        <span>{t("Set your availability", "حدد أوقات توفرك")}</span>
                      </span>
                      <ChevronRight size={18} style={{ color: "#9ca3af" }} />
                    </button>
                  </div>
                </div>
              </>
            ) : null}

            {tab === "services" ? (
              <div className={ws.wsStack}>
                <form onSubmit={handleCreateService} className={ws.wsCard}>
                  <h2 className={ws.wsSectionTitle}>{t("Create service listing", "إضافة خدمة جديدة")}</h2>
                  <div className={ws.wsFormGrid2}>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Service type", "نوع الخدمة")}</label>
                      <select
                        className={ws.wsSelect}
                        value={serviceType}
                        onChange={(e) => setServiceType(e.target.value as ServiceType)}
                      >
                        {SERVICE_TYPE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {withLocale(locale, SERVICE_TITLES[opt].en, SERVICE_TITLES[opt].ar)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("City", "المدينة")}</label>
                      <select
                        className={ws.wsSelect}
                        value={cityScope}
                        onChange={(e) => setCityScope(e.target.value as CityScope)}
                      >
                        {CITY_SCOPE_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c === "MAKKAH" ? t("Makkah", "مكة المكرمة") : t("Madinah", "المدينة المنورة")}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Price (USD)", "السعر (دولار)")}</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        className={ws.wsInput}
                        value={priceAmount}
                        onChange={(e) => setPriceAmount(e.target.value)}
                        required
                      />
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Duration (hours)", "المدة (ساعات)")}</label>
                      <input
                        type="number"
                        min="1"
                        max="72"
                        className={ws.wsInput}
                        value={durationHours}
                        onChange={(e) => setDurationHours(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {serviceType === "ZIYARAH_GUIDE" ? (
                    <div className={ws.wsField} style={{ marginTop: 14 }}>
                      <label className={ws.wsLabel}>{t("Ziyarah locations", "مواقع الزيارة")}</label>
                      <div className={ws.wsChipGrid}>
                        {(ZIYARAH_PLACES_BY_CITY[cityScope] || []).map((place) => {
                          const selected = ziyarahPlaces.includes(place);
                          return (
                            <button
                              key={place}
                              type="button"
                              onClick={() => toggleChip(ziyarahPlaces, setZiyarahPlaces, place)}
                              className={`${ws.wsChip} ${selected ? ws.wsChipSelected : ""}`}
                            >
                              {place}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="submit"
                      disabled={creatingService || membershipStatus !== "APPROVED"}
                      className={ws.wsBtnPrimary}
                    >
                      {creatingService ? t("Creating...", "جاري الإنشاء...") : t("Publish service", "نشر الخدمة")}
                    </button>
                  </div>
                </form>

                <div className={ws.wsCard}>
                  <h2 className={ws.wsSectionTitle}>{t("Your services", "خدماتك")}</h2>
                  {services.length === 0 ? (
                    <EmptyStateBox
                      title={t("No services published yet", "لا توجد خدمات منشورة بعد")}
                      description={t("Create your first Umrah service above", "أضف خدمتك الأولى أعلاه")}
                    />
                  ) : (
                    <div className={ws.wsStack}>
                      {services.map((svc) => (
                        <div key={svc.id} className={ws.wsCardCompact}>
                          <div className={ws.wsCardRow}>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 15 }}>{svc.title}</div>
                              <div style={{ fontSize: 13, color: "#6b7280" }}>
                                {svc.city_scope} · ${svc.price_amount} {svc.currency} · {svc.duration_hours}h ·{" "}
                                {svc.is_active ? t("Active", "نشطة") : t("Paused", "متوقفة")}
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                              {editingPriceId === svc.id ? (
                                <>
                                  <input
                                    type="number"
                                    className={ws.wsInput}
                                    style={{ width: 95, padding: "6px 10px" }}
                                    value={editingPriceVal}
                                    onChange={(e) => setEditingPriceVal(e.target.value)}
                                  />
                                  <button type="button" className={ws.wsBtnPrimary} onClick={() => handleSaveServicePrice(svc.id)}>
                                    {t("Save", "حفظ")}
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className={ws.wsBtnSecondary}
                                  onClick={() => {
                                    setEditingPriceId(svc.id);
                                    setEditingPriceVal(String(svc.price_amount));
                                  }}
                                >
                                  {t("Edit price", "تعديل السعر")}
                                </button>
                              )}
                              <button type="button" className={ws.wsBtnSecondary} onClick={() => handleToggleService(svc)}>
                                {svc.is_active ? t("Pause", "إيقاف") : t("Activate", "تفعيل")}
                              </button>
                              <button
                                type="button"
                                className={ws.wsBtnSecondary}
                                style={{ color: "#991b1b" }}
                                onClick={() => handleDeleteService(svc.id)}
                              >
                                {t("Delete", "حذف")}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {tab === "availability" ? (
              <div className={ws.wsStack}>
                <form onSubmit={handleCreateSlot} className={ws.wsCard}>
                  <h2 className={ws.wsSectionTitle}>{t("Add availability slot", "إضافة موعد توفر")}</h2>
                  <div className={ws.wsFormGrid2}>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Service type", "نوع الخدمة")}</label>
                      <select
                        className={ws.wsSelect}
                        value={slotType}
                        onChange={(e) => setSlotType(e.target.value as ServiceType)}
                      >
                        {SERVICE_TYPE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {withLocale(locale, SERVICE_TITLES[opt].en, SERVICE_TITLES[opt].ar)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div />
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Start date & time", "تاريخ ووقت البداية")}</label>
                      <input
                        type="datetime-local"
                        className={ws.wsInput}
                        value={slotStart}
                        onChange={(e) => setSlotStart(e.target.value)}
                        required
                      />
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("End date & time", "تاريخ ووقت النهاية")}</label>
                      <input
                        type="datetime-local"
                        className={ws.wsInput}
                        value={slotEnd}
                        onChange={(e) => setSlotEnd(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" disabled={creatingSlot} className={ws.wsBtnPrimary}>
                      {creatingSlot ? t("Adding...", "جاري الإضافة...") : t("Add slot", "إضافة الموعد")}
                    </button>
                  </div>
                </form>

                <div className={ws.wsCard}>
                  <h2 className={ws.wsSectionTitle}>{t("Your availability", "مواعيد توفرك")}</h2>
                  {slots.length === 0 ? (
                    <EmptyStateBox title={t("No availability slots yet", "لا توجد مواعيد توفر بعد")} />
                  ) : (
                    <div className={ws.wsStack}>
                      {slots.map((slot) => (
                        <div key={slot.id} className={ws.wsCardCompact}>
                          <div className={ws.wsCardRow}>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 14 }}>
                                {slot.service_type} · {new Date(slot.start_at).toLocaleString()}
                              </div>
                              <div style={{ fontSize: 12, color: "#6b7280" }}>
                                {slot.is_available ? t("Available", "متاح") : t("Unavailable", "غير متاح")}
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button type="button" className={ws.wsBtnSecondary} onClick={() => handleToggleSlot(slot)}>
                                {slot.is_available ? t("Block", "حجب") : t("Unblock", "إتاحة")}
                              </button>
                              <button
                                type="button"
                                className={ws.wsBtnSecondary}
                                style={{ color: "#991b1b" }}
                                onClick={() => handleDeleteSlot(slot.id)}
                              >
                                {t("Delete", "حذف")}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {tab === "bookings" ? (
              <div className={ws.wsCard}>
                <h2 className={ws.wsSectionTitle}>{t("Umrah bookings", "حجوزات العمرة")}</h2>
                {bookings.length === 0 ? (
                  <EmptyStateBox
                    title={t("No Umrah bookings yet", "لا توجد حجوزات عمرة حتى الآن")}
                    description={t("Incoming customer bookings will appear here", "ستظهر هنا حجوزات العملاء الواردة")}
                  />
                ) : (
                  <div className={ws.wsStack}>
                    {bookings.map((b) => (
                      <Link
                        key={b.id}
                        href={`/bookings/${b.id}`}
                        className={ws.wsChecklistRow}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>
                            {b.reference} · {b.service_title}
                          </div>
                          <div style={{ fontSize: 12, color: "#6b7280" }}>
                            {b.status} · ${b.total_amount} {b.service_currency}
                          </div>
                        </div>
                        <ChevronRight size={18} style={{ color: "#9ca3af" }} />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            {tab === "profile" ? (
              <form onSubmit={handleSaveProfile} className={ws.wsCard}>
                <h2 className={ws.wsSectionTitle}>{t("Professional profile", "الملف المهني")}</h2>
                <div className={ws.wsStack}>
                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Professional display name", "الاسم المهني الظاهر")}</label>
                    <input
                      className={ws.wsInput}
                      value={professionalName}
                      onChange={(e) => setProfessionalName(e.target.value)}
                      required
                    />
                  </div>

                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Base locations", "مناطق الخدمة")}</label>
                    <div className={ws.wsChipGrid}>
                      {PROVIDER_LOCATION_OPTIONS.map((loc) => {
                        const selected = selectedLocations.includes(loc);
                        return (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => toggleChip(selectedLocations, setSelectedLocations, loc)}
                            className={`${ws.wsChip} ${selected ? ws.wsChipSelected : ""}`}
                          >
                            {loc}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Spoken languages", "اللغات المتحدث بها")}</label>
                    <LanguageMultiSelector
                      values={selectedLanguages}
                      onChange={setSelectedLanguages}
                      locale={locale}
                    />
                  </div>

                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Professional introduction", "النبذة المهنية")}</label>
                    <textarea
                      rows={4}
                      className={ws.wsTextarea}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                    />
                  </div>

                  <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={isAcceptingBookings}
                      onChange={(e) => setIsAcceptingBookings(e.target.checked)}
                    />
                    <span>{t("Currently accepting new bookings", "استقبال حجوزات جديدة حالياً")}</span>
                  </label>

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" disabled={savingProfile} className={ws.wsBtnPrimary}>
                      {savingProfile ? t("Saving...", "جاري الحفظ...") : t("Save profile", "حفظ الملف")}
                    </button>
                  </div>
                </div>
              </form>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
