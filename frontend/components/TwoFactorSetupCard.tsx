"use client";

import { CheckCircle2, Copy, KeyRound, ShieldCheck } from "lucide-react";
import QRCode from "qrcode";
import { FormEvent, useEffect, useState } from "react";

import ws from "@/components/workspace/workspace.module.css";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale, type Locale } from "@/lib/i18n";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");

export function TwoFactorSetupCard({
  locale,
  onVerified,
  autoStartSetup = false,
}: {
  locale: Locale;
  onVerified?: () => void;
  autoStartSetup?: boolean;
}) {
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  const [isEnabled, setIsEnabled] = useState(false);
  const [isMandatory, setIsMandatory] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [setupBusy, setSetupBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);

  const [secret, setSecret] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [code, setCode] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setLoadingStatus(false);
      return;
    }
    fetch(`${API_BASE}/v2/auth/2fa/status/`, {
      headers: { Authorization: `Token ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setIsEnabled(Boolean(d.is_enabled));
          setIsMandatory(Boolean(d.is_mandatory));
        }
      })
      .catch(() => {})
      .finally(() => setLoadingStatus(false));
  }, []);

  useEffect(() => {
    if (autoStartSetup && !loadingStatus && !isEnabled && !secret && !setupBusy) {
      void handleStartSetup();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartSetup, loadingStatus, isEnabled, secret]);

  async function handleStartSetup() {
    const token = getAuthToken();
    if (!token) return;
    setSetupBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`${API_BASE}/v2/auth/2fa/setup/`, {
        method: "POST",
        headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || t("Unable to initialize 2FA.", "تعذر تهيئة التحقق بخطوتين."));
      setSecret(String(data.secret || ""));
      if (data.otpauth_uri) {
        const url = await QRCode.toDataURL(String(data.otpauth_uri), { width: 180, margin: 1 });
        setQrDataUrl(url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to initialize 2FA.", "تعذر تهيئة التحقق بخطوتين."));
    } finally {
      setSetupBusy(false);
    }
  }

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    const cleaned = code.replace(/\D/g, "").slice(0, 6);
    if (cleaned.length !== 6) {
      setError(t("Enter the exact 6-digit code from your authenticator app.", "أدخل الرمز المكون من 6 أرقام بالضبط من تطبيق المصادقة."));
      return;
    }
    const token = getAuthToken();
    if (!token) return;
    setVerifyBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/v2/auth/2fa/verify/`, {
        method: "POST",
        headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleaned }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.code?.[0] || data.detail || t("Invalid or expired 6-digit verification code.", "رمز التحقق غير صالح أو منتهي الصلاحية.")
        );
      }
      setIsEnabled(true);
      setSecret("");
      setQrDataUrl("");
      setCode("");
      if (Array.isArray(data.recovery_codes)) {
        setRecoveryCodes(data.recovery_codes);
      }
      setSuccess(t("Two-factor authentication is now enabled.", "تم تفعيل التحقق بخطوتين بنجاح."));
      if (onVerified) onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Verification failed.", "فشل التحقق."));
    } finally {
      setVerifyBusy(false);
    }
  }

  if (loadingStatus) {
    return <div className={ws.wsCardCompact}>{t("Checking security status...", "جاري فحص حالة الأمان...")}</div>;
  }

  return (
    <div className={ws.wsCardCompact} style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 15 }}>
          <ShieldCheck size={18} style={{ color: "#06452f" }} />
          <span>{t("Two-Factor Authentication (Authenticator App)", "التحقق بخطوتين (تطبيق المصادقة)")}</span>
        </div>
        <span className={`${ws.wsBadge} ${isEnabled ? ws.wsBadgeApproved : ws.wsBadgeDraft}`}>
          {isEnabled ? t("Enabled", "مفعّل") : isMandatory ? t("Required", "إلزامي") : t("Not enabled", "غير مفعّل")}
        </span>
      </div>

      <p style={{ margin: 0, fontSize: 13, color: "#52525b", lineHeight: 1.55 }}>
        {t(
          "Use an authenticator app (such as Google Authenticator, 1Password, or Authy) to generate time-based 6-digit verification codes.",
          "استخدم تطبيق مصادقة (مثل Google Authenticator أو 1Password أو Authy) لإنشاء رموز تحقق مؤقتة من 6 أرقام."
        )}
      </p>

      {error ? <div className={ws.wsAlertError}>{error}</div> : null}
      {success ? <div className={ws.wsAlertSuccess}>{success}</div> : null}

      {recoveryCodes.length > 0 ? (
        <div style={{ background: "#fffbeb", border: "1px solid #f59e0b", borderRadius: 10, padding: 14, display: "grid", gap: 8 }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: "#92400e" }}>
            {t("Save your one-time recovery codes now (shown once):", "احفظ رموز الاسترداد لمرة واحدة الآن (تظهر مرة واحدة فقط):")}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 6, fontFamily: "monospace", fontSize: 13 }}>
            {recoveryCodes.map((rc) => (
              <span key={rc} style={{ background: "#ffffff", padding: "4px 8px", borderRadius: 6, border: "1px solid #fde68a", textAlign: "center" }}>
                {rc}
              </span>
            ))}
          </div>
          <button
            type="button"
            className={ws.wsBtnSecondary}
            onClick={() => {
              void navigator.clipboard?.writeText(recoveryCodes.join("\n"));
              setCopiedRecovery(true);
            }}
          >
            <Copy size={14} /> {copiedRecovery ? t("Copied!", "تم النسخ!") : t("Copy recovery codes", "نسخ رموز الاسترداد")}
          </button>
        </div>
      ) : null}

      {isEnabled ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#06452f", fontWeight: 600 }}>
          <CheckCircle2 size={16} />
          <span>{t("Your account is protected with verified 2FA.", "حسابك محمي بالتحقق بخطوتين الموثق.")}</span>
        </div>
      ) : !secret ? (
        <div>
          <button type="button" onClick={() => void handleStartSetup()} disabled={setupBusy} className={ws.wsBtnPrimary}>
            <KeyRound size={15} />
            {setupBusy ? t("Generating setup key...", "جاري إنشاء المفتاح...") : t("Set up authenticator app", "إعداد تطبيق المصادقة")}
          </button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 14, background: "#f9fafb", padding: 14, borderRadius: 12, border: "1px solid #e5e7eb" }}>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={t("2FA QR Code", "رمز الاستجابة السريعة للتحقق")}
                width={156}
                height={156}
                style={{ borderRadius: 8, border: "1px solid #e5e7eb", background: "#ffffff" }}
              />
            ) : null}
            <div style={{ display: "grid", gap: 8, flex: 1, minWidth: 220 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                {t("1. Scan the QR code or copy the setup key:", "1. امسح رمز QR أو انسخ مفتاح الإعداد يدوياً:")}
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <code dir="ltr" style={{ background: "#ffffff", padding: "6px 10px", borderRadius: 8, border: "1px solid #d1d5db", fontSize: 13 }}>
                  {secret}
                </code>
                <button
                  type="button"
                  className={ws.wsBtnSecondary}
                  onClick={() => {
                    void navigator.clipboard?.writeText(secret);
                    setCopiedKey(true);
                  }}
                >
                  <Copy size={14} /> {copiedKey ? t("Copied", "تم النسخ") : t("Copy key", "نسخ المفتاح")}
                </button>
              </div>
            </div>
          </div>

          <form onSubmit={handleVerify} style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div className={ws.wsField} style={{ minWidth: 190 }}>
              <label className={ws.wsLabel}>{t("2. Enter 6-digit code", "2. أدخل الرمز من 6 أرقام")}</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                pattern="\d{6}"
                required
                dir="ltr"
                className={ws.wsInput}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </div>
            <button type="submit" disabled={verifyBusy} className={ws.wsBtnPrimary} style={{ height: 44 }}>
              {verifyBusy ? t("Verifying...", "جاري التحقق...") : t("Verify & Enable 2FA", "تحقق وفعّل الحماية")}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
