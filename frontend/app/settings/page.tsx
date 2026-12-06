"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  ChevronRight,
  CreditCard,
  Globe,
  HelpCircle,
  KeyRound,
  LogOut,
  Shield,
  ShieldCheck,
  User as UserIcon,
  Users,
  Wallet,
} from "lucide-react";
import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";

import AppTopNav from "@/components/AppTopNav";
import { CountrySelector } from "@/components/intl/CountrySelector";
import { PayoutSettingsPanel } from "@/components/intl/PayoutSettingsPanel";
import { PhoneInput } from "@/components/intl/PhoneInput";
import { useLanguage } from "@/components/LanguageProvider";
import { MembershipStatusBadge, WorkspaceHeader } from "@/components/workspace/WorkspacePrimitives";
import ws from "@/components/workspace/workspace.module.css";
import {
  UnifiedAccountSettings,
  fetchAccountSettings,
  getErrorMessage,
  getMyPayoutProfile,
  logout,
  setupTwoFactor,
  updateAccountSettings,
  upsertMyPayoutProfile,
  verifyTwoFactor,
} from "@/lib/api";
import { clearAuth, getAuthToken, getStoredUser, setStoredUser } from "@/lib/auth-client";
import { withLocale } from "@/lib/i18n";
import { resolveReturnPath } from "@/lib/navigation";

type SettingsSection = "none" | "personal" | "security" | "memberships" | "payouts" | "language";

function AccountSettingsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, setLocale } = useLanguage();
  const t = useCallback((en: string, ar: string) => withLocale(locale, en, ar), [locale]);

  const initialSectionParam = searchParams?.get("section") as SettingsSection | null;
  const validSections: SettingsSection[] = ["personal", "security", "memberships", "payouts", "language"];
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<UnifiedAccountSettings | null>(null);
  const [activeSection, setActiveSection] = useState<SettingsSection>(
    initialSectionParam && validSections.includes(initialSectionParam) ? initialSectionParam : "none"
  );
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Personal form
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [savingPersonal, setSavingPersonal] = useState(false);

  // 2FA setup
  const [totpSecret, setTotpSecret] = useState("");
  const [totpUri, setTotpUri] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [saving2FA, setSaving2FA] = useState(false);

  // Payout form
  const [payoutMethod, setPayoutMethod] = useState<"SAUDI_BANK" | "MPESA" | "USDT">("SAUDI_BANK");
  const [bankAccountName, setBankAccountName] = useState("");
  const [bankName, setBankName] = useState("");
  const [saudiIban, setSaudiIban] = useState("");
  const [mpesaName, setMpesaName] = useState("");
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [usdtNetwork, setUsdtNetwork] = useState<"TRC20" | "ERC20">("TRC20");
  const [usdtWallet, setUsdtWallet] = useState("");
  const [savingPayout, setSavingPayout] = useState(false);

  const load = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      router.replace("/signin?next=/settings");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAccountSettings(token);
      setSettings(data);
      setFirstName(data.personal.first_name || "");
      setLastName(data.personal.last_name || "");
      setPhone(data.personal.phone_number || "");
      setCountry(data.customer_profile.country || "");
      setCity(data.customer_profile.city || "");

      if (data.payout_configured) {
        try {
          const pp = await getMyPayoutProfile(token);
          if (pp) {
            setPayoutMethod(pp.method);
            setBankAccountName(pp.bank_account_name || "");
            setBankName(pp.bank_name || "");
            setSaudiIban(pp.saudi_iban || "");
            setMpesaName(pp.mpesa_full_name || "");
            setMpesaPhone(pp.mpesa_phone || "");
            if (pp.usdt_network) setUsdtNetwork(pp.usdt_network);
            setUsdtWallet(pp.usdt_wallet_address || "");
          }
        } catch {
          // Ignore
        }
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSavePersonal(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) return;
    setSavingPersonal(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await updateAccountSettings(token, {
        personal: {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          phone_number: phone.trim(),
        },
        customer_profile: {
          country: country.trim(),
          city: city.trim(),
        },
      });
      setSettings(updated);
      const stored = getStoredUser();
      if (stored) {
        setStoredUser({
          ...stored,
          first_name: updated.personal.first_name,
          last_name: updated.personal.last_name,
          phone_number: updated.personal.phone_number,
        });
      }
      setSuccess(t("Personal information updated", "تم تحديث المعلومات الشخصية"));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingPersonal(false);
    }
  }

  async function handleStart2FA() {
    const token = getAuthToken();
    if (!token) return;
    setSaving2FA(true);
    setError(null);
    try {
      const res = await setupTwoFactor(token);
      setTotpSecret(res.secret);
      setTotpUri(res.otpauth_uri);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving2FA(false);
    }
  }

  async function handleVerify2FA(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) return;
    setSaving2FA(true);
    setError(null);
    setSuccess(null);
    try {
      await verifyTwoFactor(token, totpCode.trim());
      setTotpSecret("");
      setTotpUri("");
      setTotpCode("");
      setSuccess(t("Two-factor authentication enabled", "تم تفعيل المصادقة الثنائية"));
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving2FA(false);
    }
  }

  async function handleSavePayout(e: FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) return;
    setSavingPayout(true);
    setError(null);
    setSuccess(null);
    try {
      await upsertMyPayoutProfile(token, {
        method: payoutMethod,
        bank_account_name: bankAccountName.trim(),
        bank_name: bankName.trim(),
        saudi_iban: saudiIban.trim(),
        mpesa_full_name: mpesaName.trim(),
        mpesa_phone: mpesaPhone.trim(),
        usdt_network: usdtNetwork,
        usdt_wallet_address: usdtWallet.trim(),
      });
      setSuccess(t("Payout method saved", "تم حفظ وسيلة السحب"));
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingPayout(false);
    }
  }

  async function handleLanguageSelect(nextLocale: "en" | "ar") {
    setLocale(nextLocale);
    const token = getAuthToken();
    if (!token) return;
    try {
      await updateAccountSettings(token, { personal: { preferred_language: nextLocale } });
      setSuccess(t("Language preference updated", "تم تحديث تفضيل اللغة"));
    } catch {
      // Local locale already updated
    }
  }

  async function handleSignOut() {
    try {
      const token = getAuthToken();
      if (token) await logout(token);
    } catch {
      // Ignore
    } finally {
      clearAuth();
      router.push("/");
    }
  }

  const toggleSection = (sec: SettingsSection) =>
    setActiveSection((prev) => (prev === sec ? "none" : sec));

  const storedUser = getStoredUser();
  const defaultDash = storedUser?.active_workspace_mode === "PROVIDER" ? "/dashboard/provider" : "/dashboard/customer";
  const backHref = resolveReturnPath(searchParams, defaultDash, "/", "/settings");

  return (
    <div className="app-shell">
      <AppTopNav />
      <main className={ws.wsNarrow}>
        <WorkspaceHeader
          backHref={backHref}
          backLabel={t("Back", "رجوع")}
          title={t("Account settings", "إعدادات الحساب")}
          subtitle={t("One identity across Umrah Link", "هوية واحدة عبر جميع أقسام عمرة لينك")}
        />

        {error ? <div className={ws.wsAlertError}>{error}</div> : null}
        {success ? <div className={ws.wsAlertSuccess}>{success}</div> : null}

        {loading ? (
          <div className={ws.wsCard}>{t("Loading...", "جاري التحميل...")}</div>
        ) : (
          <div className={ws.wsStack}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#6b7280", marginBottom: -4 }}>
              {t("Your personal account", "حسابك الشخصي")}
            </div>

            {/* 1. Personal information */}
            <div className={ws.wsCardCompact}>
              <button
                type="button"
                onClick={() => toggleSection("personal")}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  textAlign: "start",
                  color: "#1d1d1f",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <UserIcon size={18} style={{ color: "#4b5563" }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{t("Personal information", "المعلومات الشخصية")}</div>
                    <div style={{ fontSize: 13, color: "#6b7280" }}>
                      {settings?.personal.first_name || settings?.personal.email}
                    </div>
                  </div>
                </div>
                <ChevronRight size={18} style={{ color: "#9ca3af" }} />
              </button>

              {activeSection === "personal" ? (
                <form onSubmit={handleSavePersonal} style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid #f3f4f6" }}>
                  <div className={ws.wsFormGrid2}>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("First name", "الاسم الأول")}</label>
                      <input className={ws.wsInput} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Last name", "اسم العائلة")}</label>
                      <input className={ws.wsInput} value={lastName} onChange={(e) => setLastName(e.target.value)} />
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Email address", "البريد الإلكتروني")}</label>
                      <input className={ws.wsInput} value={settings?.personal.email || ""} disabled />
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Phone number", "رقم الهاتف")}</label>
                      <PhoneInput
                        value={phone}
                        onChange={setPhone}
                        countryValue={country}
                        locale={locale}
                      />
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("Country", "الدولة")}</label>
                      <CountrySelector
                        value={country}
                        onChange={(code) => setCountry(code)}
                        locale={locale}
                        valueMode="code"
                      />
                    </div>
                    <div className={ws.wsField}>
                      <label className={ws.wsLabel}>{t("City", "المدينة")}</label>
                      <input className={ws.wsInput} value={city} onChange={(e) => setCity(e.target.value)} />
                    </div>
                  </div>
                  <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className={ws.wsBtnPrimary} disabled={savingPersonal}>
                      {savingPersonal ? t("Saving...", "جاري الحفظ...") : t("Save changes", "حفظ التغييرات")}
                    </button>
                  </div>
                </form>
              ) : null}
            </div>

            {/* 2. Password and security */}
            <div className={ws.wsCardCompact}>
              <button
                type="button"
                onClick={() => toggleSection("security")}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  textAlign: "start",
                  color: "#1d1d1f",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <KeyRound size={18} style={{ color: "#4b5563" }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{t("Password and security", "كلمة المرور والأمان")}</div>
                    <div style={{ fontSize: 13, color: "#6b7280" }}>
                      {settings?.two_factor.is_enabled
                        ? t("Two-factor authentication active", "المصادقة الثنائية مفعّلة")
                        : t("Manage password and two-factor authentication", "إدارة كلمة المرور والمصادقة الثنائية")}
                    </div>
                  </div>
                </div>
                <ChevronRight size={18} style={{ color: "#9ca3af" }} />
              </button>

              {activeSection === "security" ? (
                <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid #f3f4f6" }} className={ws.wsStack}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{t("Two-factor authentication", "المصادقة الثنائية")}</div>
                      <div style={{ fontSize: 13, color: "#6b7280" }}>
                        {settings?.two_factor.is_enabled
                          ? t("Enabled on your account", "مفعّلة على حسابك")
                          : t("Recommended for all accounts and required for Link Learn teachers", "موصى بها لجميع الحسابات وإلزامية لمعلمي لينك للتعلّم")}
                      </div>
                    </div>
                    {!settings?.two_factor.is_enabled && !totpSecret ? (
                      <button type="button" onClick={handleStart2FA} disabled={saving2FA} className={ws.wsBtnPrimary}>
                        {t("Set up 2FA", "إعداد المصادقة الثنائية")}
                      </button>
                    ) : null}
                  </div>

                  {totpSecret ? (
                    <form onSubmit={handleVerify2FA} className={ws.wsStack} style={{ background: "#f9fafb", padding: 14, borderRadius: 12 }}>
                      <div style={{ fontSize: 13 }}>
                        <strong>{t("Authenticator secret:", "المفتاح السري:")}</strong> <code>{totpSecret}</code>
                      </div>
                      <div style={{ fontSize: 12, color: "#6b7280", wordBreak: "break-all" }}>{totpUri}</div>
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <input
                          className={ws.wsInput}
                          style={{ maxWidth: 200 }}
                          placeholder={t("6-digit code", "رمز من 6 أرقام")}
                          value={totpCode}
                          onChange={(e) => setTotpCode(e.target.value)}
                          required
                        />
                        <button type="submit" disabled={saving2FA} className={ws.wsBtnPrimary}>
                          {t("Verify & enable", "تحقق وتفعيل")}
                        </button>
                      </div>
                    </form>
                  ) : null}

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                    <div style={{ fontSize: 14, fontWeight: 500 }}>{t("Reset your password", "إعادة تعيين كلمة المرور")}</div>
                    <Link href="/password/reset" className={ws.wsBtnSecondary}>
                      {t("Password reset", "تغيير كلمة المرور")}
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>

            {/* 3. Provider memberships */}
            <div className={ws.wsCardCompact}>
              <button
                type="button"
                onClick={() => toggleSection("memberships")}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  textAlign: "start",
                  color: "#1d1d1f",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <ShieldCheck size={18} style={{ color: "#4b5563" }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{t("Provider memberships", "عضويات مزود الخدمة")}</div>
                    <div style={{ fontSize: 13, color: "#6b7280" }}>
                      {t("Manage your status across Umrah Services, Link Learn and Link Requests", "إدارة حالتك عبر خدمات العمرة ولينك للتعلّم ولينك للطلبات")}
                    </div>
                  </div>
                </div>
                <ChevronRight size={18} style={{ color: "#9ca3af" }} />
              </button>

              {activeSection === "memberships" ? (
                <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid #f3f4f6" }} className={ws.wsStack}>
                  {(["UMRAH", "LEARN", "REQUESTS"] as const).map((div) => (
                    <div key={div} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontWeight: 500, fontSize: 14 }}>
                        {div === "UMRAH"
                          ? t("Umrah Services", "خدمات العمرة")
                          : div === "LEARN"
                          ? t("Link Learn", "لينك للتعلّم")
                          : t("Link Requests", "لينك للطلبات")}
                      </span>
                      <MembershipStatusBadge status={settings?.memberships?.[div] || "NOT_APPLIED"} locale={locale} />
                    </div>
                  ))}
                  <div style={{ marginTop: 6 }}>
                    <Link href="/dashboard/provider" className={ws.wsBtnSecondary}>
                      {t("Open Provider workspace", "فتح مساحة عمل المزود")}
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>

            {/* 4. Payment methods */}
            <Link href="/bookings" className={ws.wsChecklistRow}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <CreditCard size={18} style={{ color: "#4b5563" }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{t("Payment methods", "وسائل الدفع")}</div>
                  <div style={{ fontSize: 13, color: "#6b7280" }}>
                    {t("Manage your customer payment preferences", "إدارة تفضيلات الدفع للعميل")}
                  </div>
                </div>
              </div>
              <ChevronRight size={18} style={{ color: "#9ca3af" }} />
            </Link>

            {/* 5. Historical payout methods (shown only if historical finances exist) */}
            {(settings as any)?.has_historical_finances || settings?.payout_configured ? (
              <div id="payout-methods" className={ws.wsCardCompact}>
                <button
                  type="button"
                  onClick={() => toggleSection("payouts")}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    background: "none",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                    textAlign: "start",
                    color: "#1d1d1f",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <Wallet size={18} style={{ color: "#4b5563" }} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>{t("Historical payout methods", "وسائل السحب السابقة")}</div>
                      <div style={{ fontSize: 13, color: "#6b7280" }}>
                        {t("Manage withdrawal details for legacy platform-paid transactions", "إدارة بيانات السحب للمعاملات السابقة عبر المنصة")}
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={18} style={{ color: "#9ca3af" }} />
                </button>

                {activeSection === "payouts" ? (
                  <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid #f3f4f6" }}>
                    <PayoutSettingsPanel
                      locale={locale}
                      payoutConfigured={Boolean(settings?.payout_configured)}
                      onSaved={() => void load()}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* 6. Family profiles */}
            <Link href="/dashboard/learn/student" className={ws.wsChecklistRow}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Users size={18} style={{ color: "#4b5563" }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{t("Family profiles", "ملفات العائلة")}</div>
                  <div style={{ fontSize: 13, color: "#6b7280" }}>
                    {t("Manage your children's learning profiles", "إدارة ملفات التعلّم الخاصة بأطفالك")}
                  </div>
                </div>
              </div>
              <ChevronRight size={18} style={{ color: "#9ca3af" }} />
            </Link>

            {/* 7. Notifications */}
            <Link href="/notifications" className={ws.wsChecklistRow}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Bell size={18} style={{ color: "#4b5563" }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{t("Notifications", "الإشعارات")}</div>
                  <div style={{ fontSize: 13, color: "#6b7280" }}>
                    {t("Email and platform preferences", "تفضيلات البريد الإلكتروني والمنصة")}
                  </div>
                </div>
              </div>
              <ChevronRight size={18} style={{ color: "#9ca3af" }} />
            </Link>

            {/* 8. Language and preferences */}
            <div className={ws.wsCardCompact}>
              <button
                type="button"
                onClick={() => toggleSection("language")}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  textAlign: "start",
                  color: "#1d1d1f",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <Globe size={18} style={{ color: "#4b5563" }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{t("Language and preferences", "اللغة والتفضيلات")}</div>
                    <div style={{ fontSize: 13, color: "#6b7280" }}>
                      {t("English and العربية", "English و العربية")}
                    </div>
                  </div>
                </div>
                <ChevronRight size={18} style={{ color: "#9ca3af" }} />
              </button>

              {activeSection === "language" ? (
                <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid #f3f4f6", display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => handleLanguageSelect("en")}
                    className={locale === "en" ? ws.wsBtnPrimary : ws.wsBtnSecondary}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLanguageSelect("ar")}
                    className={locale === "ar" ? ws.wsBtnPrimary : ws.wsBtnSecondary}
                  >
                    العربية
                  </button>
                </div>
              ) : null}
            </div>

            {/* 9. Privacy and account data */}
            <Link href="/guide#privacy" className={ws.wsChecklistRow}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Shield size={18} style={{ color: "#4b5563" }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{t("Privacy and account data", "الخصوصية وبيانات الحساب")}</div>
                  <div style={{ fontSize: 13, color: "#6b7280" }}>
                    {t("Manage your information and privacy", "إدارة معلوماتك وخصوصيتك")}
                  </div>
                </div>
              </div>
              <ChevronRight size={18} style={{ color: "#9ca3af" }} />
            </Link>

            {/* 10. Help and support */}
            <Link href="/guide" className={ws.wsChecklistRow}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <HelpCircle size={18} style={{ color: "#4b5563" }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{t("Help and support", "المساعدة والدعم")}</div>
                  <div style={{ fontSize: 13, color: "#6b7280" }}>
                    {t("Get assistance with your account", "احصل على المساعدة بشأن حسابك")}
                  </div>
                </div>
              </div>
              <ChevronRight size={18} style={{ color: "#9ca3af" }} />
            </Link>

            {/* 11. Sign out */}
            <button
              type="button"
              onClick={handleSignOut}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "none",
                border: "none",
                color: "#991b1b",
                fontWeight: 600,
                fontSize: 14,
                padding: "10px 4px",
                cursor: "pointer",
                width: "fit-content",
              }}
            >
              <LogOut size={16} />
              <span>{t("Sign out", "تسجيل الخروج")}</span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default function AccountSettingsPage() {
  return (
    <Suspense fallback={<div className="app-shell" />}>
      <AccountSettingsInner />
    </Suspense>
  );
}
