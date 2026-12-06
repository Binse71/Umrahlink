"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { BadgeCheck, Calendar, Clock, Globe, MapPin, Star } from "lucide-react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import {
  ProviderAvailability,
  ProviderProfile,
  Review,
  Service,
  ServiceType,
  getProvider,
  getService,
  listAvailability,
  listReviews,
} from "@/lib/api";
import { buildSignInUrl, getStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath, withReturnTo } from "@/lib/navigation";

function serviceTypeLabel(type: ServiceType, t: (en: string, ar: string) => string) {
  if (type === "UMRAH_BADAL") return t("Umrah Badal", "عمرة بدل");
  if (type === "ZIYARAH_GUIDE") return t("Ziyarah Guide", "مرشد زيارة");
  return t("Umrah Assistant", "مساعد عمرة");
}

function serviceTypeImage(type: ServiceType) {
  if (type === "UMRAH_BADAL") return "/images/division-umrah.jpg";
  if (type === "ZIYARAH_GUIDE") return "/images/division-madinah.jpg";
  return "/images/service-assistant.jpg";
}

function ServiceDetailsInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const serviceId = useMemo(() => Number.parseInt(params.id ?? "", 10), [params.id]);
  const currentServicePath = `/services/${Number.isNaN(serviceId) ? "" : serviceId}`;
  const backHref = resolveReturnPath(searchParams, "/marketplace", "/umrah", currentServicePath);
  const storedUser = getStoredUser();

  const [service, setService] = useState<Service | null>(null);
  const [provider, setProvider] = useState<ProviderProfile | null>(null);
  const [slots, setSlots] = useState<ProviderAvailability[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (Number.isNaN(serviceId)) {
        setError(true);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(false);
      try {
        const svc = await getService(serviceId);
        if (!active) return;
        setService(svc);

        const [prov, availRes, revRes] = await Promise.all([
          getProvider(svc.provider),
          listAvailability({ provider: svc.provider, service_type: svc.service_type, available: 1 }),
          listReviews({ provider: svc.provider }),
        ]);
        if (!active) return;
        setProvider(prov);
        setSlots(availRes.results || []);
        setReviews((revRes.results || []).filter((r) => r.service === svc.id));
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [serviceId]);

  return (
    <div className="page-shell">
      <AppTopNav />

      <main className="ul-container" style={{ paddingBlock: "2.5rem 5rem" }}>
        <nav aria-label="Breadcrumb" style={{ marginBottom: "1.5rem", fontSize: "0.875rem", color: "var(--ul-muted)" }}>
          <Link href={backHref} style={{ color: "var(--ul-green)", fontWeight: 500 }}>
            {t("Umrah Services Marketplace", "سوق خدمات العمرة")}
          </Link>
          <span style={{ marginInline: "0.5rem" }}>/</span>
          <span>{service ? service.title : t("Service Details", "تفاصيل الخدمة")}</span>
        </nav>

        {loading ? (
          <div className="ul-state-box">
            <p>{t("Loading service details", "جاري تحميل تفاصيل الخدمة")}</p>
          </div>
        ) : error || !service ? (
          <div className="ul-state-box">
            <h2>{t("Service unavailable", "الخدمة غير متاحة")}</h2>
            <p>{t("We could not load this service right now", "تعذر تحميل هذه الخدمة في الوقت الحالي")}</p>
            <div style={{ marginTop: "1rem" }}>
              <Link href={backHref} className="ul-btn ul-btn-outline ul-btn-sm">
                {t("Back to Marketplace", "العودة إلى السوق")}
              </Link>
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "3rem", gridTemplateColumns: "minmax(0, 1.5fr) minmax(300px, 1fr)", alignItems: "start" }}>
            {/* Left Editorial Content */}
            <div>
              <div style={{ borderRadius: "12px", overflow: "hidden", aspectRatio: "16 / 10", marginBottom: "1.75rem" }}>
                <Image
                  src={serviceTypeImage(service.service_type)}
                  alt={service.title}
                  width={1200}
                  height={750}
                  priority
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>

              <p style={{ color: "var(--ul-green)", fontSize: "0.8125rem", fontWeight: 600, marginBottom: "0.4rem" }}>
                {serviceTypeLabel(service.service_type, t)}
              </p>
              <h1 style={{ fontSize: "clamp(1.75rem, 3vw, 2.35rem)", fontWeight: 600, letterSpacing: "-0.022em", lineHeight: 1.12, marginBottom: "1rem" }}>
                {service.title}
              </h1>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem 1.5rem", color: "var(--ul-muted)", fontSize: "0.9rem", paddingBottom: "1.5rem", borderBottom: "1px solid var(--ul-border)" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                  <MapPin size={16} aria-hidden="true" />
                  {service.city_scope === "MAKKAH" ? t("Makkah", "مكة المكرمة") : t("Madinah", "المدينة المنورة")}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                  <Clock size={16} aria-hidden="true" />
                  {service.duration_hours} {t("hours", "ساعات")}
                </span>
                {service.languages.length > 0 && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <Globe size={16} aria-hidden="true" />
                    {service.languages.join(", ")}
                  </span>
                )}
              </div>

              <section style={{ paddingBlock: "1.75rem", borderBottom: "1px solid var(--ul-border)" }}>
                <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.65rem" }}>
                  {t("About this service", "عن هذه الخدمة")}
                </h2>
                <p style={{ color: "var(--ul-graphite)", fontSize: "0.975rem", lineHeight: 1.65 }}>
                  {service.description}
                </p>
              </section>

              {provider && (
                <section style={{ paddingBlock: "1.75rem", borderBottom: "1px solid var(--ul-border)" }}>
                  <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.85rem" }}>
                    {t("Provided by", "يقدمها")}
                  </h2>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                      {provider.profile_photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={provider.profile_photo_url}
                          alt={provider.professional_name}
                          style={{ width: "52px", height: "52px", borderRadius: "999px", objectFit: "cover" }}
                        />
                      ) : (
                        <div style={{ width: "52px", height: "52px", borderRadius: "999px", background: "var(--ul-soft-grey)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 600, color: "var(--ul-green)" }}>
                          {provider.professional_name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontWeight: 600 }}>
                          <span>{provider.professional_name}</span>
                          {provider.verification_status === "APPROVED" && (
                            <BadgeCheck size={16} style={{ color: "var(--ul-green)" }} aria-label={t("Verified", "معتمد")} />
                          )}
                        </div>
                        <p style={{ color: "var(--ul-muted)", fontSize: "0.85rem" }}>
                          {provider.years_experience} {t("years experience", "سنوات خبرة")}
                          {provider.total_reviews > 0 ? ` • ★ ${Number.parseFloat(provider.rating_average).toFixed(1)} (${provider.total_reviews})` : ""}
                        </p>
                      </div>
                    </div>
                    <Link href={withReturnTo(`/providers/${provider.id}`, currentServicePath)} className="ul-btn ul-btn-outline ul-btn-sm">
                      {t("View Provider Profile", "عرض ملف المزود")}
                    </Link>
                  </div>
                </section>
              )}

              <section style={{ paddingBlock: "1.75rem", borderBottom: "1px solid var(--ul-border)" }}>
                <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.65rem" }}>
                  {t("Booking and cancellation policy", "سياسة الحجز والإلغاء")}
                </h2>
                <p style={{ color: "var(--ul-muted)", fontSize: "0.9rem", lineHeight: 1.6 }}>
                  {t(
                    "Providers have 24 hours to accept your request. If a paid booking is not accepted within 24 hours, it is cancelled and refunded automatically.",
                    "يمتلك المزود 24 ساعة لقبول طلبك. وإذا لم يتم قبول الحجز المدفوع خلال 24 ساعة، يُلغى تلقائياً ويُعاد المبلغ."
                  )}
                </p>
              </section>

              <section style={{ paddingBlock: "1.75rem" }}>
                <h2 style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.85rem" }}>
                  {t("Customer reviews", "تقييمات العملاء")}
                </h2>
                {reviews.length === 0 ? (
                  <p style={{ color: "var(--ul-muted)", fontSize: "0.9rem" }}>
                    {t("No verified reviews for this service yet", "لا توجد تقييمات معتمدة لهذه الخدمة حتى الآن")}
                  </p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                    {reviews.map((rev) => (
                      <div key={rev.id} style={{ borderBottom: "1px solid var(--ul-border)", paddingBottom: "1rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontWeight: 600, fontSize: "0.9rem", marginBottom: "0.3rem" }}>
                          <Star size={14} fill="currentColor" style={{ color: "var(--ul-gold)" }} aria-hidden="true" />
                          <span>{rev.rating}.0</span>
                          <span style={{ color: "var(--ul-muted)", fontWeight: 400 }}>• {rev.customer_name}</span>
                        </div>
                        {rev.comment && <p style={{ color: "var(--ul-graphite)", fontSize: "0.9rem", lineHeight: 1.55 }}>{rev.comment}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Right Clean Booking Summary Panel */}
            <aside style={{ backgroundColor: "var(--ul-soft-grey)", borderRadius: "12px", padding: "1.75rem", position: "sticky", top: "96px" }}>
              <div style={{ marginBottom: "1.25rem" }}>
                <span style={{ fontSize: "1.75rem", fontWeight: 600, color: "var(--ul-graphite)" }}>${service.price_amount}</span>
                <span style={{ fontSize: "0.9rem", color: "var(--ul-muted)", marginInlineStart: "0.35rem" }}>{service.currency}</span>
              </div>

              <div style={{ borderTop: "1px solid var(--ul-border-strong)", borderBottom: "1px solid var(--ul-border-strong)", paddingBlock: "1rem", marginBottom: "1.25rem", fontSize: "0.875rem", color: "var(--ul-muted)", display: "grid", gap: "0.5rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{t("Service price", "سعر الخدمة")}</span>
                  <strong style={{ color: "var(--ul-graphite)" }}>${service.price_amount} {service.currency}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{t("Open slots", "المواعيد المتاحة")}</span>
                  <strong style={{ color: "var(--ul-graphite)" }}>{slots.length}</strong>
                </div>
              </div>

              {slots.length > 0 && (
                <div style={{ marginBottom: "1.25rem" }}>
                  <p style={{ fontSize: "0.8125rem", fontWeight: 600, marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                    <Calendar size={14} aria-hidden="true" />
                    {t("Next available slots", "أقرب المواعيد المتاحة")}
                  </p>
                  <ul style={{ listStyle: "none", display: "grid", gap: "0.35rem", fontSize: "0.8125rem", color: "var(--ul-muted)" }}>
                    {slots.slice(0, 3).map((slot) => (
                      <li key={slot.id}>
                        {new Date(slot.start_at).toLocaleDateString()} · {new Date(slot.start_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Link
                href={
                  storedUser
                    ? withReturnTo(`/bookings/new?service=${service.id}`, currentServicePath)
                    : buildSignInUrl(`/bookings/new?service=${service.id}`)
                }
                className="ul-btn ul-btn-primary ul-btn-block"
              >
                {storedUser ? t("Continue to Booking", "المتابعة إلى الحجز") : t("Sign In to Book", "سجّل الدخول للحجز")}
              </Link>

              <p style={{ color: "var(--ul-muted)", fontSize: "0.78rem", lineHeight: 1.5, marginTop: "0.85rem" }}>
                {t(
                  "You pay the provider's service price (plus any applicable processing fee disclosed at checkout)",
                  "تدفع سعر الخدمة المحدد من المزود (مضافاً إليه أي رسوم معالجة مطبقة ومفصح عنها عند الدفع)"
                )}
              </p>
            </aside>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}

export default function ServiceDetailsPage() {
  return (
    <Suspense fallback={<div className="page-shell" />}>
      <ServiceDetailsInner />
    </Suspense>
  );
}
