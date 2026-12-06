"use client";

import { ShieldAlert, Wallet } from "lucide-react";
import { withLocale, type Locale } from "@/lib/i18n";

export function DirectPaymentNotice({
  locale,
  compact = false,
}: {
  locale: Locale;
  compact?: boolean;
}) {
  const t = (en: string, ar: string) => withLocale(locale, en, ar);

  return (
    <div
      style={{
        background: "#f8faf9",
        border: "1px solid #d1dfd8",
        borderRadius: 12,
        padding: compact ? "10px 12px" : "14px 16px",
        display: "grid",
        gap: 6,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "#1d1d1f", lineHeight: 1.5 }}>
        <Wallet size={16} style={{ color: "#06452f", flexShrink: 0, marginTop: 2 }} />
        <span>
          {t(
            "Payments for this service are arranged directly between you and the provider. Umrah Link does not collect, hold or guarantee these payments.",
            "يتم ترتيب المدفوعات لهذه الخدمة مباشرة بينك وبين مقدم الخدمة. لا تقوم عمرة لينك بتحصيل هذه المدفوعات أو الاحتفاظ بها أو ضمانها."
          )}
        </span>
      </div>
      {!compact ? (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12, color: "#52525b", lineHeight: 1.45 }}>
          <ShieldAlert size={14} style={{ color: "#92400e", flexShrink: 0, marginTop: 2 }} />
          <span>
            {t(
              "Safety notice: Never share card PINs, passwords, or sensitive banking credentials. Confirm agreements inside Umrah Link messaging and beware of suspicious links or impersonation.",
              "تنبيه أمني: لا تشارك أرقام البطاقات السرية أو كلمات المرور أو البيانات البنكية الحساسة. وثّق الاتفاقات داخل رسائل عمرة لينك واحذر من الروابط المشبوهة أو انتحال الهوية."
            )}
          </span>
        </div>
      ) : null}
    </div>
  );
}
