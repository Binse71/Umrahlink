"use client";

import Link from "next/link";
import { Building2, CheckCircle2, Coins, Globe2, Lock, Smartphone } from "lucide-react";
import React, { FormEvent, useCallback, useEffect, useState } from "react";

import ws from "@/components/workspace/workspace.module.css";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale, type Locale } from "@/lib/i18n";
import { CountrySelector } from "./CountrySelector";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api";

interface EligibilityMethod {
  method: string;
  processing?: "STRIPE_MANAGED" | "MANUAL_ADMIN";
  label_en: string;
  label_ar: string;
  operator: string;
  currency: string;
  available: boolean;
  status: "AVAILABLE" | "PROPOSED" | "UNAVAILABLE";
  calling_code?: string;
  required_fields: string[];
  note_en: string;
  note_ar: string;
}

interface SavedPayoutProfile {
  id: number;
  payout_country: string;
  method: string;
  bank_account_name?: string;
  bank_name?: string;
  saudi_iban?: string;
  saudi_iban_masked?: string;
  bank_account_number?: string;
  bank_account_number_masked?: string;
  iban?: string;
  iban_masked?: string;
  swift_bic?: string;
  routing_number_masked?: string;
  sort_code?: string;
  ifsc_code?: string;
  branch_code?: string;
  bank_account_type?: string;
  mpesa_full_name?: string;
  mpesa_phone?: string;
  mpesa_phone_masked?: string;
  usdt_network?: string;
  usdt_wallet_address?: string;
  usdt_wallet_masked?: string;
  stripe_connect_status?: string;
}

export function PayoutSettingsPanel({
  locale,
  payoutConfigured,
  onSaved,
}: {
  locale: Locale;
  payoutConfigured: boolean;
  onSaved?: () => void;
}) {
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);

  const [savedProfile, setSavedProfile] = useState<SavedPayoutProfile | null>(null);
  const [editing, setEditing] = useState(!payoutConfigured);

  const [payoutCountry, setPayoutCountry] = useState("");
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [methods, setMethods] = useState<EligibilityMethod[]>([]);
  const [hasAvailable, setHasAvailable] = useState(true);
  const [selectedMethod, setSelectedMethod] = useState("");

  // Dynamic method fields
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankName, setBankName] = useState("");
  const [saudiIban, setSaudiIban] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [iban, setIban] = useState("");
  const [swiftBic, setSwiftBic] = useState("");
  const [routingNumber, setRoutingNumber] = useState("");
  const [sortCode, setSortCode] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [branchCode, setBranchCode] = useState("");
  const [bankAccountType, setBankAccountType] = useState<"checking" | "savings">("checking");
  const [mpesaName, setMpesaName] = useState("");
  const [mpesaPhone, setMpesaPhone] = useState("+254");
  const [usdtNetwork, setUsdtNetwork] = useState<"TRC20" | "ERC20">("TRC20");
  const [usdtWallet, setUsdtWallet] = useState("");
  const [usdtWalletConfirm, setUsdtWalletConfirm] = useState("");

  const [saving, setSaving] = useState(false);
  const [connectBusy, setConnectBusy] = useState(false);
  const [connectInfo, setConnectInfo] = useState<{
    connect_enabled: boolean;
    live_transfers_enabled?: boolean;
    status: string;
    account_id: string;
    detail?: string;
    currently_due?: string[];
    disabled_reason?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadConnectStatus = useCallback(async () => {
    const token = getAuthToken();
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/payouts/connect/status/`, {
        headers: { Authorization: `Token ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setConnectInfo(data);
      }
    } catch {
      // Keep current state
    }
  }, []);

  useEffect(() => {
    void loadConnectStatus();
  }, [loadConnectStatus]);

  async function handleConnectOnboard() {
    const token = getAuthToken();
    if (!token) return;
    setConnectBusy(true);
    setError(null);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const res = await fetch(`${API_BASE}/payouts/connect/onboard/`, {
        method: "POST",
        headers: {
          Authorization: `Token ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          country: payoutCountry || "GB",
          return_url: origin ? `${origin}/settings?tab=payout&connect=return` : undefined,
          refresh_url: origin ? `${origin}/settings?tab=payout&connect=refresh` : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || t("Unable to start Stripe Connect onboarding", "تعذر بدء ربط Stripe Connect"));
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      await loadConnectStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to start Stripe Connect onboarding", "تعذر بدء ربط Stripe Connect"));
    } finally {
      setConnectBusy(false);
    }
  }

  async function handleConnectLoginLink() {
    const token = getAuthToken();
    if (!token) return;
    setConnectBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/payouts/connect/login-link/`, {
        method: "POST",
        headers: { Authorization: `Token ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || t("Unable to open Stripe Express dashboard", "تعذر فتح لوحة Stripe Express"));
      }
      if (data.url) {
        window.open(data.url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to open Stripe Express dashboard", "تعذر فتح لوحة Stripe Express"));
    } finally {
      setConnectBusy(false);
    }
  }

  const loadEligibility = useCallback(async (countryCode: string) => {
    const token = getAuthToken();
    if (!token || !countryCode) return;
    setEligibilityLoading(true);
    try {
      const res = await fetch(`${API_BASE}/payouts/eligibility/?country=${encodeURIComponent(countryCode)}`, {
        headers: { Authorization: `Token ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const list: EligibilityMethod[] = data.methods || [];
        setMethods(list);
        setHasAvailable(Boolean(data.has_available_methods));
        const firstAvailable = list.find((m) => m.available);
        setSelectedMethod((prev) => {
          if (list.some((m) => m.method === prev && m.available)) return prev;
          return firstAvailable ? firstAvailable.method : "";
        });
      }
    } catch {
      // Keep current state
    } finally {
      setEligibilityLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !payoutConfigured) {
      void loadEligibility(payoutCountry);
      return;
    }
    fetch(`${API_BASE}/payouts/profile/`, {
      headers: { Authorization: `Token ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) return;
        const pp: SavedPayoutProfile = await res.json();
        setSavedProfile(pp);
        const inferredCountry =
          pp.payout_country || (pp.method === "MPESA" ? "KE" : pp.method === "SAUDI_BANK" ? "SA" : "");
        setPayoutCountry(inferredCountry);
        setSelectedMethod(
          pp.method === "SAUDI_BANK" || pp.method === "INTL_BANK" ? "BANK_TRANSFER" : pp.method
        );
        setBankAccountName(pp.bank_account_name || "");
        setBankName(pp.bank_name || "");
        setSaudiIban(pp.saudi_iban || "");
        setBankAccountNumber(pp.bank_account_number || "");
        setIban(pp.iban || "");
        setSwiftBic(pp.swift_bic || "");
        setSortCode(pp.sort_code || "");
        setIfscCode(pp.ifsc_code || "");
        setBranchCode(pp.branch_code || "");
        if (pp.bank_account_type === "savings") setBankAccountType("savings");
        setMpesaName(pp.mpesa_full_name || "");
        setMpesaPhone(pp.mpesa_phone || "+254");
        if (pp.usdt_network === "TRC20" || pp.usdt_network === "ERC20") setUsdtNetwork(pp.usdt_network);
        setUsdtWallet(pp.usdt_wallet_address || "");
        setUsdtWalletConfirm(pp.usdt_wallet_address || "");
        setEditing(false);
        if (inferredCountry) {
          await loadEligibility(inferredCountry);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payoutConfigured, loadEligibility]);

  function handleCountryChange(code: string) {
    setPayoutCountry(code);
    setSelectedMethod("");
    setError(null);
    setSuccess(null);
    if (code) {
      void loadEligibility(code);
    } else {
      setMethods([]);
      setHasAvailable(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token || !selectedMethod) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`${API_BASE}/payouts/profile/`, {
        method: "PATCH",
        headers: {
          Authorization: `Token ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          payout_country: payoutCountry,
          method: selectedMethod,
          bank_account_name: bankAccountName.trim(),
          bank_name: bankName.trim(),
          saudi_iban: saudiIban.trim(),
          bank_account_number: bankAccountNumber.trim(),
          iban: iban.trim(),
          swift_bic: swiftBic.trim(),
          routing_number: routingNumber.trim(),
          sort_code: sortCode.trim(),
          ifsc_code: ifscCode.trim().toUpperCase(),
          branch_code: branchCode.trim(),
          bank_account_type: bankAccountType,
          mpesa_full_name: mpesaName.trim(),
          mpesa_phone: mpesaPhone.trim(),
          usdt_network: usdtNetwork,
          usdt_wallet_address: usdtWallet.trim(),
          usdt_wallet_confirm: usdtWalletConfirm.trim(),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          payload.detail ||
          payload.saudi_iban?.[0] ||
          payload.iban?.[0] ||
          payload.swift_bic?.[0] ||
          payload.sort_code?.[0] ||
          payload.routing_number?.[0] ||
          payload.mpesa_phone?.[0] ||
          payload.usdt_wallet_confirm?.[0] ||
          payload.usdt_wallet_address?.[0] ||
          payload.method?.[0] ||
          payload.payout_country?.[0] ||
          t("Unable to save payout settings", "تعذر حفظ إعدادات السحب");
        throw new Error(msg);
      }
      setSavedProfile(payload);
      setEditing(false);
      setSuccess(t("Payout details saved securely", "تم حفظ بيانات السحب بأمان"));
      if (onSaved) onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to save payout settings", "تعذر حفظ إعدادات السحب"));
    } finally {
      setSaving(false);
    }
  }

  function renderMethodIcon(method: string) {
    if (method.includes("MPESA")) return <Smartphone size={18} />;
    if (method === "USDT") return <Coins size={18} />;
    return <Building2 size={18} />;
  }

  function formatSavedSummary(pp: SavedPayoutProfile): string {
    if (pp.method === "BANK_TRANSFER" || pp.method === "SAUDI_BANK" || pp.method === "INTL_BANK") {
      return `${pp.bank_name || ""} · ${pp.saudi_iban_masked || pp.iban_masked || pp.bank_account_number_masked || ""}`;
    }
    if (pp.method === "STRIPE_CONNECT") return pp.stripe_connect_status || t("Stripe Connect", "Stripe Connect");
    if (pp.method === "MPESA") return `${pp.mpesa_full_name || ""} · ${pp.mpesa_phone_masked || ""}`;
    return pp.usdt_wallet_masked || "";
  }

  return (
    <div className={ws.wsStack}>
      {error ? <div className={ws.wsAlertError}>{error}</div> : null}
      {success ? <div className={ws.wsAlertSuccess}>{success}</div> : null}

      {savedProfile && !editing ? (
        <div className={ws.wsCardCompact} style={{ background: "#f9fafb" }}>
          <div className={ws.wsCardRow}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 15 }}>
                <CheckCircle2 size={17} style={{ color: "#06452f" }} />
                <span>
                  {savedProfile.method === "BANK_TRANSFER" ||
                  savedProfile.method === "SAUDI_BANK" ||
                  savedProfile.method === "INTL_BANK"
                    ? t("Bank transfer", "تحويل بنكي")
                    : savedProfile.method === "STRIPE_CONNECT"
                    ? t("Stripe Connect", "Stripe Connect")
                    : savedProfile.method === "MPESA"
                    ? t("M-Pesa", "M-Pesa")
                    : `USDT (${savedProfile.usdt_network || "TRC20"})`}
                </span>
              </div>
              <div style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>
                {formatSavedSummary(savedProfile)}
              </div>
            </div>
            <button type="button" className={ws.wsBtnSecondary} onClick={() => setEditing(true)}>
              {t("Edit", "تعديل")}
            </button>
          </div>
        </div>
      ) : null}

      {editing ? (
        <form onSubmit={handleSubmit} className={ws.wsStack}>
          <div className={ws.wsField}>
            <label className={ws.wsLabel}>{t("Step 1 · Payout country", "الخطوة 1 · دولة السحب")}</label>
            <CountrySelector
              value={payoutCountry}
              onChange={(code) => handleCountryChange(code)}
              locale={locale}
              allowClear={false}
              valueMode="code"
            />
          </div>

          <div className={ws.wsField}>
            <label className={ws.wsLabel}>{t("Step 2 · Payout method", "الخطوة 2 · وسيلة السحب")}</label>
            {!payoutCountry ? (
              <div className={ws.wsCardCompact} style={{ background: "#f9fafb", color: "#4b5563", fontSize: 13 }}>
                {t("Select your payout country above to see available payout methods", "اختر دولة السحب أعلاه لعرض وسائل السحب المتاحة")}
              </div>
            ) : eligibilityLoading ? (
              <div style={{ fontSize: 13, color: "#6b7280" }}>{t("Checking country eligibility...", "جاري التحقق من الوسائل المتاحة...")}</div>
            ) : !hasAvailable && methods.length === 0 ? (
              <div className={ws.wsEmpty}>
                <Globe2 size={24} style={{ color: "#6b7280", marginBottom: 8 }} />
                <h4 className={ws.wsEmptyTitle}>
                  {t("No payout methods are currently available for this country", "لا تتوفر وسائل سحب حالياً لهذه الدولة")}
                </h4>
                <p className={ws.wsEmptyText}>
                  {t(
                    "Your customer account remains fully usable. Contact support if you need regional payout updates",
                    "يظل حساب العميل الخاص بك متاحاً بالكامل. تواصل مع الدعم للاستفسار عن توفر السحب في منطقتك"
                  )}
                </p>
                <Link href="/guide" className={ws.wsBtnSecondary}>
                  {t("Contact support", "تواصل مع الدعم")}
                </Link>
              </div>
            ) : (
              <div className={ws.wsStack} style={{ gap: 10 }}>
                {!hasAvailable ? (
                  <div className={ws.wsAlertWarn} style={{ marginBottom: 4 }}>
                    {t("No payout methods are currently available for this country", "لا تتوفر وسائل سحب حالياً لهذه الدولة")}
                  </div>
                ) : null}

                {methods.map((m) => {
                  const active = selectedMethod === m.method;
                  return (
                    <button
                      key={m.method}
                      type="button"
                      disabled={!m.available}
                      onClick={() => m.available && setSelectedMethod(m.method)}
                      className={ws.wsCardCompact}
                      style={{
                        textAlign: "start",
                        cursor: m.available ? "pointer" : "not-allowed",
                        opacity: m.available ? 1 : 0.65,
                        borderColor: active ? "#06452f" : "#e5e7eb",
                        background: active ? "#eef5f1" : "#ffffff",
                      }}
                    >
                      <div className={ws.wsCardRow}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <span className={ws.wsIconBox}>{renderMethodIcon(m.method)}</span>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 14 }}>
                              {locale === "ar" ? m.label_ar : m.label_en}
                            </div>
                            <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>
                              {locale === "ar" ? m.note_ar : m.note_en}
                            </div>
                          </div>
                        </div>
                        <span className={`${ws.wsBadge} ${m.available ? ws.wsBadgeApproved : ws.wsBadgeDraft}`}>
                          {m.available
                            ? t("Available", "متاح")
                            : m.status === "PROPOSED"
                            ? t("Planned", "مخطط")
                            : t("Unavailable", "غير متاح")}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {(() => {
            const activeMethodObj = methods.find((m) => m.method === selectedMethod);
            const reqFields = activeMethodObj?.required_fields || [];
            if (selectedMethod === "BANK_TRANSFER" || selectedMethod === "SAUDI_BANK" || selectedMethod === "INTL_BANK") {
              const usesSaudiIban = reqFields.includes("saudi_iban") || payoutCountry === "SA";
              const usesSortCode = reqFields.includes("sort_code") || payoutCountry === "GB";
              const usesRouting = reqFields.includes("routing_number") || payoutCountry === "US";
              const usesIfsc = reqFields.includes("ifsc_code") || payoutCountry === "IN";
              const usesBranch = reqFields.includes("branch_code") || payoutCountry === "KE";
              return (
                <div className={ws.wsFormGrid2}>
                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Account holder name", "اسم صاحب الحساب")}</label>
                    <input className={ws.wsInput} value={bankAccountName} onChange={(e) => setBankAccountName(e.target.value)} required />
                  </div>
                  <div className={ws.wsField}>
                    <label className={ws.wsLabel}>{t("Bank name", "اسم البنك")}</label>
                    <input className={ws.wsInput} value={bankName} onChange={(e) => setBankName(e.target.value)} required />
                  </div>
                  {usesSaudiIban ? (
                    <div className={ws.wsField} style={{ gridColumn: "1 / -1" }}>
                      <label className={ws.wsLabel}>{t("Saudi IBAN", "رقم الآيبان السعودي")}</label>
                      <input
                        className={ws.wsInput}
                        value={saudiIban}
                        onChange={(e) => setSaudiIban(e.target.value)}
                        placeholder="SA0380000000608010167519"
                        dir="ltr"
                        required
                      />
                    </div>
                  ) : usesSortCode ? (
                    <>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Account number", "رقم الحساب")}</label>
                        <input className={ws.wsInput} value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} dir="ltr" required />
                      </div>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Sort code (6 digits)", "رمز الفرز (6 أرقام)")}</label>
                        <input className={ws.wsInput} value={sortCode} onChange={(e) => setSortCode(e.target.value)} placeholder="123456" dir="ltr" required />
                      </div>
                    </>
                  ) : usesRouting ? (
                    <>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Account number", "رقم الحساب")}</label>
                        <input className={ws.wsInput} value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} dir="ltr" required />
                      </div>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Routing number (9 digits)", "رقم التوجيه (9 أرقام)")}</label>
                        <input className={ws.wsInput} value={routingNumber} onChange={(e) => setRoutingNumber(e.target.value)} placeholder="021000021" dir="ltr" required />
                      </div>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Account type", "نوع الحساب")}</label>
                        <select className={ws.wsSelect} value={bankAccountType} onChange={(e) => setBankAccountType(e.target.value as "checking" | "savings")}>
                          <option value="checking">{t("Checking", "جاري (Checking)")}</option>
                          <option value="savings">{t("Savings", "توفير (Savings)")}</option>
                        </select>
                      </div>
                    </>
                  ) : usesIfsc ? (
                    <>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Account number", "رقم الحساب")}</label>
                        <input className={ws.wsInput} value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} dir="ltr" required />
                      </div>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("IFSC code", "رمز IFSC")}</label>
                        <input className={ws.wsInput} value={ifscCode} onChange={(e) => setIfscCode(e.target.value)} placeholder="HDFC0001234" dir="ltr" required />
                      </div>
                    </>
                  ) : usesBranch ? (
                    <>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Account number", "رقم الحساب")}</label>
                        <input className={ws.wsInput} value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} dir="ltr" required />
                      </div>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("Branch code", "رمز الفرع")}</label>
                        <input className={ws.wsInput} value={branchCode} onChange={(e) => setBranchCode(e.target.value)} dir="ltr" required />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("IBAN", "رقم الآيبان")}</label>
                        <input className={ws.wsInput} value={iban} onChange={(e) => setIban(e.target.value)} dir="ltr" required />
                      </div>
                      <div className={ws.wsField}>
                        <label className={ws.wsLabel}>{t("SWIFT / BIC", "رمز SWIFT / BIC")}</label>
                        <input className={ws.wsInput} value={swiftBic} onChange={(e) => setSwiftBic(e.target.value)} dir="ltr" required />
                      </div>
                    </>
                  )}
                </div>
              );
            }
            if (selectedMethod === "STRIPE_CONNECT") {
              const st = connectInfo?.status || savedProfile?.stripe_connect_status || "NOT_CONNECTED";
              const statusLabels: Record<string, { en: string; ar: string }> = {
                NOT_CONNECTED: { en: "Not connected", ar: "غير مربوط" },
                ONBOARDING_INCOMPLETE: { en: "Onboarding incomplete", ar: "الإعداد غير مكتمل" },
                VERIFICATION_PENDING: { en: "Verification pending", ar: "التحقق قيد المراجعة" },
                INFO_REQUIRED: { en: "Additional information required", ar: "مطلوب معلومات إضافية" },
                PAYOUTS_RESTRICTED: { en: "Restricted", ar: "مقيد" },
                CONNECTED: { en: "Connected and eligible", ar: "مربوط ومؤهل" },
              };
              const label = statusLabels[st] || statusLabels.NOT_CONNECTED;
              const actionLabel =
                st === "CONNECTED"
                  ? t("Manage Stripe account", "إدارة حساب Stripe")
                  : st === "INFO_REQUIRED" || st === "PAYOUTS_RESTRICTED"
                  ? t("Update account information", "تحديث بيانات الحساب")
                  : st === "ONBOARDING_INCOMPLETE"
                  ? t("Continue setup", "متابعة الإعداد")
                  : t("Connect with Stripe", "الربط عبر Stripe");

              return (
                <div className={ws.wsCardCompact} style={{ background: "#eef5f1", borderColor: "#b7e1cd", display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: "#06452f" }}>
                      {t("Stripe Connect automated payouts", "سحب تلقائي عبر Stripe Connect")}
                    </div>
                    <span className={`${ws.wsBadge} ${st === "CONNECTED" ? ws.wsBadgeApproved : ws.wsBadgeDraft}`}>
                      {withLocale(locale, label.en, label.ar)}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: "#374151" }}>
                    {connectInfo?.connect_enabled
                      ? t(
                          "Complete verification and bank details directly through Stripe Express. Capabilities are verified by Stripe before payouts become eligible.",
                          "أكمل التحقق وبيانات الحساب البنكي مباشرة عبر Stripe Express. يتم التحقق من الأهلية عبر Stripe قبل تفعيل السحب."
                        )
                      : t(
                          "Stripe Connect onboarding is awaiting platform activation. Use an eligible manual payout method in the meantime.",
                          "تفعيل ربط Stripe Connect بانتظار تفعيل المنصة. يمكنك استخدام وسائل السحب اليدوية المتاحة حالياً."
                        )}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={connectBusy || !connectInfo?.connect_enabled}
                      className={ws.wsBtnPrimary}
                      onClick={() => (st === "CONNECTED" ? void handleConnectLoginLink() : void handleConnectOnboard())}
                    >
                      {connectBusy ? t("Connecting...", "جاري الاتصال...") : actionLabel}
                    </button>
                    <button
                      type="button"
                      disabled={connectBusy}
                      className={ws.wsBtnSecondary}
                      onClick={() => void loadConnectStatus()}
                    >
                      {t("Refresh status", "تحديث الحالة")}
                    </button>
                  </div>
                </div>
              );
            }
            return null;
          })()}

          {selectedMethod === "MPESA" ? (
            <div className={ws.wsFormGrid2}>
              <div className={ws.wsField}>
                <label className={ws.wsLabel}>{t("Registered account holder", "الاسم المسجل في M-Pesa")}</label>
                <input className={ws.wsInput} value={mpesaName} onChange={(e) => setMpesaName(e.target.value)} required />
              </div>
              <div className={ws.wsField}>
                <label className={ws.wsLabel}>
                  {t(
                    `Mobile money number (${methods.find((m) => m.method === "MPESA")?.calling_code || "+254"})`,
                    `رقم محفظة الجوال (${methods.find((m) => m.method === "MPESA")?.calling_code || "+254"})`
                  )}
                </label>
                <input
                  className={ws.wsInput}
                  value={mpesaPhone}
                  onChange={(e) => setMpesaPhone(e.target.value)}
                  placeholder={`${methods.find((m) => m.method === "MPESA")?.calling_code || "+254"}712345678`}
                  dir="ltr"
                  required
                />
              </div>
            </div>
          ) : null}

          {selectedMethod === "USDT" ? (
            <div className={ws.wsStack}>
              <div className={ws.wsAlertWarn} style={{ marginBottom: 0 }}>
                {t(
                  "Cryptocurrency transfers are irreversible. Double-check your network (TRC20 or ERC20) and wallet address",
                  "تحويلات العملات الرقمية غير قابلة للاسترداد. تأكد من اختيار الشبكة الصحيحة وعنوان المحفظة"
                )}
              </div>
              <div className={ws.wsFormGrid2}>
                <div className={ws.wsField}>
                  <label className={ws.wsLabel}>{t("Network", "الشبكة")}</label>
                  <select className={ws.wsSelect} value={usdtNetwork} onChange={(e) => setUsdtNetwork(e.target.value as "TRC20" | "ERC20")}>
                    <option value="TRC20">TRC20 (Tron)</option>
                    <option value="ERC20">ERC20 (Ethereum)</option>
                  </select>
                </div>
                <div />
                <div className={ws.wsField}>
                  <label className={ws.wsLabel}>{t("Wallet address", "عنوان المحفظة")}</label>
                  <input className={ws.wsInput} value={usdtWallet} onChange={(e) => setUsdtWallet(e.target.value)} dir="ltr" required />
                </div>
                <div className={ws.wsField}>
                  <label className={ws.wsLabel}>{t("Confirm wallet address", "تأكيد عنوان المحفظة")}</label>
                  <input className={ws.wsInput} value={usdtWalletConfirm} onChange={(e) => setUsdtWalletConfirm(e.target.value)} dir="ltr" required />
                </div>
              </div>
            </div>
          ) : null}

          {selectedMethod ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "#6b7280" }}>
                <Lock size={14} />
                <span>{t("Saved payout details are masked after saving", "يتم إخفاء جزء من بيانات السحب بعد الحفظ")}</span>
              </span>
              <div style={{ display: "flex", gap: 10 }}>
                {savedProfile ? (
                  <button type="button" className={ws.wsBtnSecondary} onClick={() => setEditing(false)}>
                    {t("Cancel", "إلغاء")}
                  </button>
                ) : null}
                <button type="submit" disabled={saving} className={ws.wsBtnPrimary}>
                  {saving ? t("Saving...", "جاري الحفظ...") : t("Save payout method", "حفظ وسيلة السحب")}
                </button>
              </div>
            </div>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
