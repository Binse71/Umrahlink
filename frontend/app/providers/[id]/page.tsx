"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { BadgeCheck, Calendar, Globe, MapPin, Star } from "lucide-react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import {
  ProviderAvailability,
  ProviderProfile,
  Review,
  Service,
  getProvider,
  listAvailability,
  listReviews,
  listServices,
} from "@/lib/api";
import { getStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath, withReturnTo } from "@/lib/navigation";
import styles from "./provider.module.css";

function serviceTypeLabel(serviceType: string, t: (enText: string, arText: string) => string) {
  if (serviceType === "UMRAH_BADAL") return t("Umrah Badal", "عمرة بدل");
  if (serviceType === "ZIYARAH_GUIDE") return t("Ziyarah Guide", "مرشد زيارة");
  return t("Umrah Assistant", "مساعد عمرة");
}

function ProviderDetailsInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = (enText: string, arText: string) => withLocale(locale, enText, arText);
  const providerId = useMemo(() => Number.parseInt(params.id ?? "", 10), [params.id]);
  const currentProviderPath = `/providers/${Number.isNaN(providerId) ? "" : providerId}`;
  const backHref = resolveReturnPath(searchParams, "/marketplace", "/umrah", currentProviderPath);
  const viewer = useMemo(() => getStoredUser(), []);

  const [provider, setProvider] = useState<ProviderProfile | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [availabilitySlots, setAvailabilitySlots] = useState<ProviderAvailability[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [photoFailed, setPhotoFailed] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function loadProvider() {
      if (Number.isNaN(providerId)) {
        setError(true);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(false);
      try {
        const [providerPayload, servicesPayload, availabilityPayload, reviewsPayload] = await Promise.all([
          getProvider(providerId),
          listServices({ provider: providerId }),
          listAvailability({ provider: providerId, available: 1 }),
          listReviews({ provider: providerId }),
        ]);
        if (!mounted) return;
        setProvider(providerPayload);
        setServices(servicesPayload.results || []);
        setAvailabilitySlots(availabilityPayload.results || []);
        setReviews(reviewsPayload.results || []);
      } catch {
        if (mounted) setError(true);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadProvider();
    return () => {
      mounted = false;
    };
  }, [providerId]);

  const initials = (provider?.professional_name || "UL").slice(0, 2).toUpperCase();

  return (
    <div className={styles.page}>
      <AppTopNav />

      <main className={`ul-container ${styles.main}`}>
        <div className={styles.breadcrumb}>
          <Link href={backHref}>{t("Umrah Services Marketplace", "سوق خدمات العمرة")}</Link>
          <span style={{ marginInline: "0.5rem" }}>/</span>
          <span>{provider ? provider.professional_name : t("Provider Profile", "ملف المزود")}</span>
        </div>

        {loading ? (
          <div className="ul-state-box">
            <p>{t("Loading provider profile", "جاري تحميل ملف المزود")}</p>
          </div>
        ) : error || !provider ? (
          <div className="ul-state-box">
            <h2>{t("Provider unavailable", "المزود غير متاح")}</h2>
            <p>{t("We could not load this provider profile right now", "تعذر تحميل ملف المزود في الوقت الحالي")}</p>
            <div style={{ marginTop: "1rem" }}>
              <Link href={backHref} className="ul-btn ul-btn-outline ul-btn-sm">
                {t("Back to Marketplace", "العودة إلى السوق")}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <header className={styles.profileHeader}>
              <div className={styles.avatar}>
                {provider.profile_photo_url && !photoFailed ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={provider.profile_photo_url}
                    alt={provider.professional_name}
                    className={styles.avatarImg}
                    onError={() => setPhotoFailed(true)}
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </div>

              <div>
                <div className={styles.nameRow}>
                  <h1 className={styles.name}>{provider.professional_name}</h1>
                  {provider.verification_status === "APPROVED" && (
                    <span className={styles.verifiedLabel}>
                      <BadgeCheck size={17} aria-hidden="true" />
                      {t("Verified", "معتمد")}
                    </span>
                  )}
                </div>

                <div className={styles.metaRow}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                    <MapPin size={15} aria-hidden="true" />
                    {provider.city || t("Saudi Arabia", "المملكة العربية السعودية")}
                  </span>
                  <span>{provider.years_experience} {t("years experience", "سنوات خبرة")}</span>
                  {provider.languages.length > 0 && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                      <Globe size={15} aria-hidden="true" />
                      {provider.languages.join(", ")}
                    </span>
                  )}
                  {provider.total_reviews > 0 && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", color: "var(--ul-graphite)", fontWeight: 500 }}>
                      <Star size={14} fill="currentColor" style={{ color: "var(--ul-gold)" }} aria-hidden="true" />
                      {Number.parseFloat(provider.rating_average).toFixed(1)} ({provider.total_reviews})
                    </span>
                  )}
                </div>
              </div>
            </header>

            <div className={styles.contentGrid}>
              <div>
                <section className={styles.sectionBlock}>
                  <h2 className={styles.sectionHeading}>{t("About", "نبذة")}</h2>
                  <p className={styles.bodyText}>{provider.bio || t("No biography provided yet", "لم يتم إضافة نبذة بعد")}</p>
                </section>

                <section className={styles.sectionBlock}>
                  <h2 className={styles.sectionHeading}>{t("Available services", "الخدمات المتاحة")}</h2>
                  {services.length === 0 ? (
                    <p style={{ color: "var(--ul-muted)", fontSize: "0.9rem" }}>
                      {t("No active services listed yet", "لا توجد خدمات نشطة حالياً")}
                    </p>
                  ) : (
                    <div>
                      {services.map((svc) => (
                        <div key={svc.id} className={styles.serviceRow}>
                          <div>
                            <p className={styles.serviceType}>{serviceTypeLabel(svc.service_type, t)}</p>
                            <h3 className={styles.serviceTitle}>
                              <Link href={withReturnTo(`/services/${svc.id}`, currentProviderPath)}>{svc.title}</Link>
                            </h3>
                            <p className={styles.serviceMeta}>
                              {svc.city_scope === "MAKKAH" ? t("Makkah", "مكة") : t("Madinah", "المدينة")} · {svc.duration_hours}h
                            </p>
                          </div>
                          <div className={styles.serviceRight}>
                            <span className={styles.price}>${svc.price_amount} {svc.currency}</span>
                            <Link
                              href={viewer ? `/bookings/new?service=${svc.id}` : "/signin"}
                              className="ul-btn ul-btn-primary ul-btn-sm"
                            >
                              {t("Book", "احجز")}
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <aside>
                <section className={styles.sectionBlock}>
                  <h2 className={styles.sectionHeading} style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                    <Calendar size={17} aria-hidden="true" />
                    {t("Availability", "التوفر")}
                  </h2>
                  {availabilitySlots.length === 0 ? (
                    <p style={{ color: "var(--ul-muted)", fontSize: "0.9rem" }}>
                      {t("Open booking requests accepted directly from service pages", "يتم استقبال طلبات الحجز مباشرة من صفحات الخدمات")}
                    </p>
                  ) : (
                    <ul style={{ listStyle: "none", display: "grid", gap: "0.6rem", fontSize: "0.875rem", color: "var(--ul-muted)" }}>
                      {availabilitySlots.slice(0, 6).map((slot) => (
                        <li key={slot.id} style={{ borderBottom: "1px solid var(--ul-border)", paddingBottom: "0.5rem" }}>
                          <strong style={{ color: "var(--ul-graphite)", display: "block" }}>
                            {serviceTypeLabel(slot.service_type, t)} · {slot.city_scope}
                          </strong>
                          <span>
                            {new Date(slot.start_at).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className={styles.sectionBlock}>
                  <h2 className={styles.sectionHeading}>{t("Verified reviews", "التقييمات المعتمدة")}</h2>
                  {reviews.length === 0 ? (
                    <p style={{ color: "var(--ul-muted)", fontSize: "0.9rem" }}>
                      {t("No verified reviews yet", "لا توجد تقييمات معتمدة بعد")}
                    </p>
                  ) : (
                    <div style={{ display: "grid", gap: "1rem" }}>
                      {reviews.map((rev) => (
                        <div key={rev.id} style={{ borderBottom: "1px solid var(--ul-border)", paddingBottom: "0.85rem" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontWeight: 600, fontSize: "0.875rem", marginBottom: "0.25rem" }}>
                            <Star size={13} fill="currentColor" style={{ color: "var(--ul-gold)" }} aria-hidden="true" />
                            <span>{rev.rating}.0</span>
                            <span style={{ color: "var(--ul-muted)", fontWeight: 400 }}>· {rev.customer_name}</span>
                          </div>
                          {rev.comment && <p style={{ fontSize: "0.875rem", lineHeight: 1.5 }}>{rev.comment}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </aside>
            </div>
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}

export default function ProviderDetailsPage() {
  return (
    <Suspense fallback={<div className={styles.page} />}>
      <ProviderDetailsInner />
    </Suspense>
  );
}
