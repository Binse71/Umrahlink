"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { FormEvent, Suspense, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { useLanguage } from "@/components/LanguageProvider";
import SiteFooter from "@/components/SiteFooter";
import ws from "@/components/workspace/workspace.module.css";
import { getAuthToken, getStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath } from "@/lib/navigation";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");
const PRESET_AMOUNTS = [5, 10, 20, 50, 100];

function SupportUsInner() {
  const searchParams = useSearchParams();
  const { locale } = useLanguage();
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  const returnStatus = searchParams?.get("status") || "";
  const storedUser = getStoredUser();
  const defaultBack = storedUser
    ? storedUser.active_workspace_mode === "PROVIDER"
      ? "/dashboard/provider"
      : "/dashboard/customer"
    : "/";
  const backHref = resolveReturnPath(searchParams, defaultBack, "/", "/support-us");
  const [liveEnabled, setLiveEnabled] = useState(false);
  const [recurringSupported, setRecurringSupported] = useState(false);
  const [contributionType, setContributionType] = useState<"ONE_TIME" | "MONTHLY">("ONE_TIME");
  const [selectedAmount, setSelectedAmount] = useState<number | "OTHER">(10);
  const [customAmount, setCustomAmount] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const user = getStoredUser();
    if (user?.email) setEmail(user.email);
    fetch(`${API_BASE}/v2/contributions/config/`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setLiveEnabled(Boolean(data.live_enabled));
          setRecurringSupported(Boolean(data.recurring_supported));
        }
      })
      .catch(() => {});
  }, []);

  const effectiveAmount = selectedAmount === "OTHER" ? Number(customAmount) : selectedAmount;

  async function handleContribute(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!Number.isFinite(effectiveAmount) || effectiveAmount < 1) {
      setError(t("Please select or enter a valid contribution amount ($1 minimum).", "يرجى اختيار أو إدخال مبلغ مساهمة صالح (الحد الأدنى 1$)."));
      return;
    }
    setSubmitting(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE}/v2/contributions/checkout/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Token ${token}` } : {}),
        },
        body: JSON.stringify({
          amount_usd: effectiveAmount.toFixed(2),
          currency: "USD",
          contribution_type: contributionType,
          email: email.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || t("Unable to start contribution checkout.", "تعذر بدء عملية المساهمة."));
      }
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
        return;
      }
      setInfoMsg(t("Thank you for supporting Umrah Link.", "شكراً لدعمك عمرة لينك."));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to start contribution checkout.", "تعذر بدء عملية المساهمة."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={ws.wsShell} dir={locale === "ar" ? "rtl" : "ltr"}>
      <AppTopNav />
      <main className={ws.wsNarrow} style={{ width: "100%", maxWidth: 700, paddingTop: 32 }}>
        <div style={{ marginBottom: 14 }}>
          <Link
            href={backHref}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 13,
              fontWeight: 500,
              color: "#6b7280",
              textDecoration: "none",
            }}
          >
            <span aria-hidden="true">{locale === "ar" ? "›" : "‹"}</span>
            <span>{t("Back", "رجوع")}</span>
          </Link>
        </div>
        <div className={ws.wsStack} style={{ gap: 28 }}>
          <header style={{ textAlign: "center", padding: "8px 12px" }}>
            <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
              <Image
                src="/umrah-link-logo-transparent.png"
                alt="Umrah Link"
                width={64}
                height={60}
                priority
                style={{ objectFit: "contain" }}
              />
            </div>
            <h1 style={{ margin: "0 0 12px", fontSize: "clamp(30px, 4vw, 38px)", fontWeight: 700, color: "#1d1d1f", letterSpacing: "-0.02em" }}>
              {t("Help us keep connecting people", "ساعدنا في مواصلة ربط الناس")}
            </h1>
            <p style={{ margin: "0 auto", maxWidth: 540, fontSize: 16, color: "#52525b", lineHeight: 1.6 }}>
              {t(
                "Your voluntary contribution helps us maintain and improve Umrah Link, keeping the platform accessible to everyone.",
                "تساعد مساهمتك الطوعية في صيانة عمرة لينك وتطويرها لإبقاء المنصة متاحة للجميع."
              )}
            </p>
          </header>

          {returnStatus === "success" ? (
            <div className={ws.wsAlertSuccess}>
              {t(
                "Thank you for your voluntary support. Your contribution is confirmed once payment verification completes.",
                "شكراً لمساهمتك الطوعية. يتم تأكيد المساهمة فور اكتمال التحقق من الدفع."
              )}
            </div>
          ) : returnStatus === "cancelled" ? (
            <div className={ws.wsAlertWarn}>
              {t("Your contribution was cancelled. No charge was made.", "تم إلغاء المساهمة ولم يتم خصم أي مبلغ.")}
            </div>
          ) : null}

          <section className={ws.wsCard} style={{ padding: 28 }}>
            <form onSubmit={handleContribute} className={ws.wsStack} style={{ gap: 20 }}>
              {recurringSupported ? (
                <div className={ws.wsField}>
                  <label className={ws.wsLabel}>{t("Contribution frequency", "نوع المساهمة")}</label>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => setContributionType("ONE_TIME")}
                      className={contributionType === "ONE_TIME" ? ws.wsBtnPrimary : ws.wsBtnSecondary}
                    >
                      {t("One-time", "مرة واحدة")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setContributionType("MONTHLY")}
                      className={contributionType === "MONTHLY" ? ws.wsBtnPrimary : ws.wsBtnSecondary}
                    >
                      {t("Monthly", "شهرياً")}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className={ws.wsField}>
                <label className={ws.wsLabel}>{t("Select contribution amount (USD)", "اختر مبلغ المساهمة (USD)")}</label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
                  {PRESET_AMOUNTS.map((amt) => {
                    const active = selectedAmount === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setSelectedAmount(amt);
                          setCustomAmount("");
                        }}
                        className={active ? ws.wsBtnPrimary : ws.wsBtnSecondary}
                      >
                        ${amt}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSelectedAmount("OTHER")}
                    className={selectedAmount === "OTHER" ? ws.wsBtnPrimary : ws.wsBtnSecondary}
                  >
                    {t("Other", "أخرى")}
                  </button>
                </div>
              </div>

              {selectedAmount === "OTHER" ? (
                <div className={ws.wsField}>
                  <label className={ws.wsLabel}>{t("Custom amount (USD)", "مبلغ مخصص (USD)")}</label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    step="0.01"
                    required
                    className={ws.wsInput}
                    placeholder="25.00"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                  />
                </div>
              ) : null}

              <div className={ws.wsField}>
                <label className={ws.wsLabel}>{t("Email for receipt (optional)", "البريد الإلكتروني للإيصال (اختياري)")}</label>
                <input
                  type="email"
                  className={ws.wsInput}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              {error ? <div className={ws.wsAlertError}>{error}</div> : null}
              {infoMsg ? <div className={ws.wsAlertSuccess}>{infoMsg}</div> : null}

              {!liveEnabled ? (
                <div className={ws.wsAlertWarn} style={{ marginBottom: 0 }}>
                  {t(
                    "Voluntary contributions are not yet open for payment. Joining and browsing Umrah Link remains free, while providers set their own service prices.",
                    "المساهمات الطوعية غير متاحة للدفع بعد. يظل الانضمام والتصفح مجاناً في عمرة لينك، بينما يحدد مقدمو الخدمات أسعارهم بأنفسهم."
                  )}
                </div>
              ) : null}

              <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center" }}>
                <button type="submit" disabled={submitting || !liveEnabled} className={ws.wsBtnPrimary}>
                  {submitting
                    ? t("Connecting...", "جاري الاتصال...")
                    : t(
                        `Contribute $${Number.isFinite(effectiveAmount) && effectiveAmount > 0 ? effectiveAmount : 0}`,
                        `ساهم بمبلغ $${Number.isFinite(effectiveAmount) && effectiveAmount > 0 ? effectiveAmount : 0}`
                      )}
                </button>
              </div>
            </form>
          </section>

          <section className={ws.wsCardCompact} style={{ background: "#ffffff", fontSize: 13, color: "#52525b", lineHeight: 1.6, padding: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, color: "#1d1d1f", marginBottom: 8 }}>
              <ShieldCheck size={16} style={{ color: "#06452f" }} />
              <span>{t("How your support helps & disclosure", "كيف يساعد دعمك وإفصاح مهم")}</span>
            </div>
            <p style={{ margin: "0 0 8px" }}>
              {t(
                "Contributions help fund platform infrastructure, ongoing development, trust and safety tools, and global accessibility.",
                "تساعد المساهمات في تمويل البنية التحتية للمنصة والتطوير المستمر وأدوات الأمان وإتاحة الخدمة عالمياً."
              )}
            </p>
            <p style={{ margin: "0 0 8px" }}>
              {t(
                "Umrah Link is a personally operated initiative, not a registered company or registered charity. Contributions are voluntary, not tax-deductible, and do not grant verification, search ranking, or account privileges.",
                "عمرة لينك مبادرة شخصية تهدف لمساعدة الناس، وليست شركة مسجلة أو جمعية خيرية مسجلة. المساهمات اختيارية بالكامل وغير معفاة ضريبياً ولا تمنح أي أولوية في التوثيق أو الترتيب أو صلاحيات الحساب."
              )}
            </p>
            <p style={{ margin: 0 }}>
              <Link href="/terms" style={{ color: "#06452f", fontWeight: 600 }}>
                {t("Terms of Service", "شروط الخدمة")}
              </Link>
              {" · "}
              <Link href="/privacy" style={{ color: "#06452f", fontWeight: 600 }}>
                {t("Privacy Policy", "سياسة الخصوصية")}
              </Link>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function SupportUsPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh", background: "#f5f5f7" }} />}>
      <SupportUsInner />
    </Suspense>
  );
}
