"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import { getStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";

export default function UmrahLandingPage() {
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);
  const [umrahApproved, setUmrahApproved] = useState(false);

  useEffect(() => {
    const user = getStoredUser();
    setUmrahApproved(Boolean(user?.capabilities?.approved_divisions?.includes("UMRAH")));
  }, []);

  const services = [
    {
      type: "UMRAH_BADAL",
      title: t("Umrah Badal", "عمرة بدل"),
      desc: t(
        "Performed on behalf of a loved one who is unable to travel due to illness, age, or passing, with structured stage evidence and confirmation",
        "تُؤدى نيابةً عن من تعذر عليه السفر لمرض أو كبر سن أو وفاة، مع توثيق منظم للمراحل وتأكيد الإتمام"
      ),
      href: "/marketplace?service_type=UMRAH_BADAL",
    },
    {
      type: "ZIYARAH_GUIDE",
      title: t("Ziyarah Guide", "مرشد زيارة"),
      desc: t(
        "Guided visits to significant historical sites in Makkah and Madinah with verified local guides",
        "جولات إرشادية إلى المواقع التاريخية المهمة في مكة المكرمة والمدينة المنورة مع مرشدين معتمدين"
      ),
      href: "/marketplace?service_type=ZIYARAH_GUIDE",
    },
    {
      type: "UMRAH_ASSISTANT",
      title: t("Umrah Assistant", "مساعد عمرة"),
      desc: t(
        "Dedicated on-ground personal assistance tailored to your needs, mobility, and preferred language",
        "مساعدة شخصية ميدانية مخصصة وفق احتياجاتك وقدرتك على الحركة ولغتك المفضلة"
      ),
      href: "/marketplace?service_type=UMRAH_ASSISTANT",
    },
  ];

  return (
    <div className="page-shell">
      <AppTopNav />

      <main>
        <section style={{ backgroundColor: "var(--ul-soft-grey)", paddingBlock: "4.5rem" }}>
          <div className="ul-container" style={{ display: "grid", gap: "3rem", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", alignItems: "center" }}>
            <div>
              <h1 style={{ fontSize: "clamp(2.2rem, 4.2vw, 3.25rem)", fontWeight: 600, letterSpacing: "-0.025em", lineHeight: 1.08, marginBottom: "1rem" }}>
                {t("Umrah Services", "خدمات العمرة")}
              </h1>
              <p style={{ color: "var(--ul-muted)", fontSize: "1.0625rem", lineHeight: 1.55, marginBottom: "2rem", maxWidth: "46ch" }}>
                {t(
                  "Trusted support for your spiritual journey in Makkah and Madinah, with verified providers and provider-set pricing",
                  "دعم موثوق لرحلتك الإيمانية في مكة المكرمة والمدينة المنورة عبر مزودين معتمدين وبأسعار يحددها المزودون"
                )}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
                <Link href="/marketplace" className="ul-btn ul-btn-primary">
                  <span>{t("Browse All Services", "تصفح جميع الخدمات")}</span>
                  <ArrowRight size={16} className="icon-directional" aria-hidden="true" />
                </Link>
                <Link href={umrahApproved ? "/dashboard/provider/manage" : "/umrah/apply?returnTo=/umrah"} className="ul-btn ul-btn-outline">
                  <span>{umrahApproved ? t("Manage Umrah Services", "إدارة خدمات العمرة") : t("Become a Provider", "انضم كمزود خدمة")}</span>
                </Link>
              </div>
            </div>

            <div style={{ borderRadius: "12px", overflow: "hidden", aspectRatio: "16 / 10" }}>
              <Image
                src="/images/division-umrah.jpg"
                alt={t("Masjid al-Haram in Makkah", "المسجد الحرام في مكة المكرمة")}
                width={1200}
                height={750}
                priority
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>
          </div>
        </section>

        <section style={{ paddingBlock: "4.5rem" }}>
          <div className="ul-container" style={{ display: "grid", gap: "3.5rem", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", alignItems: "center" }}>
            <div style={{ borderRadius: "12px", overflow: "hidden", aspectRatio: "16 / 10" }}>
              <Image
                src="/images/division-madinah.jpg"
                alt={t("Masjid an-Nabawi in Madinah", "المسجد النبوي في المدينة المنورة")}
                width={1200}
                height={750}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }}>
              {services.map((svc, idx) => (
                <div
                  key={svc.type}
                  style={{
                    borderBottom: idx < services.length - 1 ? "1px solid var(--ul-border)" : "none",
                    paddingBottom: idx < services.length - 1 ? "1.5rem" : 0,
                  }}
                >
                  <h2 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "0.4rem" }}>{svc.title}</h2>
                  <p style={{ color: "var(--ul-muted)", fontSize: "0.9375rem", lineHeight: 1.55, marginBottom: "0.85rem" }}>
                    {svc.desc}
                  </p>
                  <Link href={svc.href} style={{ color: "var(--ul-green)", fontWeight: 600, fontSize: "0.9rem", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <span>{t("Explore providers", "استكشف المزودين")}</span>
                    <ArrowRight size={15} className="icon-directional" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
