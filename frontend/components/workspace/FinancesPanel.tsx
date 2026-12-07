"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { fetchUnifiedFinances, requestUnifiedWithdrawal } from "@/lib/api";
import { getAuthToken } from "@/lib/auth-client";
import { withLocale, type Locale } from "@/lib/i18n";
import { DivisionIcon, EmptyStateBox, type DivisionKey } from "./WorkspacePrimitives";
import styles from "./workspace.module.css";

type DivisionFilter = "ALL" | DivisionKey;

export function FinancesPanel({
  locale,
  initialDivision = "ALL",
}: {
  locale: Locale;
  initialDivision?: DivisionFilter;
}) {
  const [division, setDivision] = useState<DivisionFilter>(initialDivision);
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchUnifiedFinances>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawDiv, setWithdrawDiv] = useState<DivisionKey>("UMRAH");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async (div: DivisionFilter) => {
    const token = getAuthToken();
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchUnifiedFinances(token, div);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : withLocale(locale, "Unable to load finances", "تعذر تحميل البيانات المالية"));
    } finally {
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    load(division);
  }, [division, load]);

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    const token = getAuthToken();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await requestUnifiedWithdrawal(token, {
        division: withdrawDiv,
        amount: withdrawAmount.trim(),
      });
      setShowWithdrawModal(false);
      setWithdrawAmount("");
      setNotice(withLocale(locale, "Withdrawal request submitted for review", "تم إرسال طلب السحب للمراجعة"));
      await load(division);
    } catch (err) {
      setError(err instanceof Error ? err.message : withLocale(locale, "Withdrawal request failed", "فشل طلب السحب"));
    } finally {
      setSubmitting(false);
    }
  }

  const summary = data?.summary ?? {
    available: "0.00",
    pending: "0.00",
    reserved: "0.00",
    frozen: "0.00",
    total_withdrawn: "0.00",
    platform_fees: "0.00",
    lifetime_earnings: "0.00",
  };

  const divisionLabels: Record<DivisionKey, { en: string; ar: string }> = {
    UMRAH: { en: "Umrah Services", ar: "خدمات العمرة" },
    LEARN: { en: "Link Learn", ar: "لينك للتعلّم" },
    REQUESTS: { en: "Link Requests", ar: "لينك للطلبات" },
  };

  return (
    <div className={styles.wsStack} style={{ gap: 20 }}>
      {error ? <div className={styles.wsAlertError}>{error}</div> : null}
      {notice ? <div className={styles.wsAlertSuccess}>{notice}</div> : null}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <h2 className={styles.wsSectionTitle} style={{ margin: 0 }}>
          {withLocale(locale, "Finances", "المالية")}
        </h2>
        <select
          aria-label={withLocale(locale, "Filter finances by division", "تصفية المالية حسب القسم")}
          className={styles.wsSelect}
          style={{ width: "auto", minWidth: 190 }}
          value={division}
          onChange={(e) => setDivision(e.target.value as DivisionFilter)}
        >
          <option value="ALL">{withLocale(locale, "All divisions", "جميع الأقسام")}</option>
          <option value="UMRAH">{withLocale(locale, "Umrah Services", "خدمات العمرة")}</option>
          <option value="LEARN">{withLocale(locale, "Link Learn", "لينك للتعلّم")}</option>
          <option value="REQUESTS">{withLocale(locale, "Link Requests", "لينك للطلبات")}</option>
        </select>
      </div>

      {/* Hero Available Balance Card */}
      <div className={styles.wsHeroCta} style={{ marginTop: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.8)", marginBottom: 6 }}>
              {withLocale(locale, "Available for withdrawal", "متاح للسحب")}
            </div>
            <div style={{ fontSize: "clamp(28px, 3.5vw, 38px)", fontWeight: 600, letterSpacing: "-0.02em" }}>
              ${loading ? "0.00" : summary.available} <span style={{ fontSize: 16, fontWeight: 500, opacity: 0.85 }}>USD</span>
            </div>
          </div>
          <button
            type="button"
            className={styles.wsHeroCtaBtn}
            style={{ width: "auto", padding: "11px 22px" }}
            onClick={() => {
              if (division !== "ALL") setWithdrawDiv(division);
              setShowWithdrawModal(true);
            }}
          >
            {withLocale(locale, "Request withdrawal", "طلب سحب")}
          </button>
        </div>
      </div>

      {/* 4 Summary Stats */}
      <div className={styles.wsKpiGrid4} style={{ marginBottom: 4 }}>
        <div className={styles.wsKpiCard}>
          <div className={styles.wsKpiLabel}>{withLocale(locale, "Pending settlement", "قيد التسوية")}</div>
          <div className={styles.wsKpiValue}>${summary.pending}</div>
        </div>
        <div className={styles.wsKpiCard}>
          <div className={styles.wsKpiLabel}>{withLocale(locale, "Lifetime earnings", "إجمالي الأرباح")}</div>
          <div className={styles.wsKpiValue}>${summary.lifetime_earnings}</div>
        </div>
        <div className={styles.wsKpiCard}>
          <div className={styles.wsKpiLabel}>{withLocale(locale, "Total withdrawn", "إجمالي المسحوب")}</div>
          <div className={styles.wsKpiValue}>${summary.total_withdrawn}</div>
        </div>
        <div className={styles.wsKpiCard}>
          <div className={styles.wsKpiLabel}>{withLocale(locale, "Legacy platform fees", "رسوم المنصة السابقة")}</div>
          <div className={styles.wsKpiValue}>${summary.platform_fees}</div>
        </div>
      </div>

      {/* Earnings by division */}
      <div className={styles.wsCard}>
        <h3 className={styles.wsSectionTitle}>{withLocale(locale, "Earnings by division", "الأرباح حسب القسم")}</h3>
        <div className={styles.wsStack}>
          {(["UMRAH", "LEARN", "REQUESTS"] as DivisionKey[]).map((divKey) => {
            const b = data?.earnings_by_division?.[divKey];
            return (
              <div key={divKey} className={styles.wsCardCompact}>
                <div className={styles.wsCardRow}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span className={styles.wsIconBox}>
                      <DivisionIcon division={divKey} size={18} />
                    </span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>
                        {withLocale(locale, divisionLabels[divKey].en, divisionLabels[divKey].ar)}
                      </div>
                      <div style={{ fontSize: 13, color: "#6b7280" }}>
                        {withLocale(locale, "Available", "متاح")}: ${b?.available ?? "0.00"} · {withLocale(locale, "Pending", "معلق")}: ${b?.pending ?? "0.00"}
                      </div>
                    </div>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 16 }}>
                    ${b?.lifetime_earnings ?? "0.00"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent transactions */}
      <div className={styles.wsCard}>
        <h3 className={styles.wsSectionTitle}>{withLocale(locale, "Recent transactions", "أحدث المعاملات")}</h3>
        {!data || data.transactions.length === 0 ? (
          <EmptyStateBox
            title={withLocale(locale, "No financial transactions yet", "لا توجد معاملات مالية حتى الآن")}
            description={withLocale(
              locale,
              "Completed bookings, lessons, and approved projects will appear here",
              "ستظهر هنا الحجوزات والدروس والمشاريع المكتملة"
            )}
          />
        ) : (
          <div className={styles.wsTableWrap}>
            <table className={styles.wsTable}>
              <thead>
                <tr>
                  <th>{withLocale(locale, "Division", "القسم")}</th>
                  <th>{withLocale(locale, "Type", "النوع")}</th>
                  <th>{withLocale(locale, "Bucket", "الحالة")}</th>
                  <th>{withLocale(locale, "Amount", "المبلغ")}</th>
                  <th>{withLocale(locale, "Reference", "المرجع")}</th>
                </tr>
              </thead>
              <tbody>
                {data.transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td>{withLocale(locale, divisionLabels[tx.division as DivisionKey]?.en ?? tx.division, divisionLabels[tx.division as DivisionKey]?.ar ?? tx.division)}</td>
                    <td>{tx.entry_type}</td>
                    <td>{tx.bucket}</td>
                    <td style={{ fontWeight: 600 }}>${tx.amount} {tx.currency}</td>
                    <td style={{ color: "#6b7280" }}>{tx.reference_id || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payout settings */}
      <div className={styles.wsCard}>
        <div className={styles.wsCardRow}>
          <div>
            <h3 className={styles.wsSectionTitle} style={{ marginBottom: 4 }}>
              {withLocale(locale, "Payout settings", "إعدادات السحب")}
            </h3>
            <p style={{ margin: 0, fontSize: 14, color: "#6b7280" }}>
              {data?.payout_configured
                ? withLocale(locale, "Your payout method is configured", "تم إعداد وسيلة السحب الخاصة بك")
                : withLocale(locale, "Configure your bank or payout method for withdrawals", "قم بإعداد حسابك البنكي أو وسيلة السحب")}
            </p>
          </div>
          <Link href="/settings#payout-methods" className={styles.wsBtnSecondary}>
            {withLocale(locale, "Manage payout methods", "إدارة وسائل السحب")}
          </Link>
        </div>
      </div>

      {showWithdrawModal ? (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 60,
          }}
        >
          <div className={styles.wsCard} style={{ width: "100%", maxWidth: 440 }}>
            <h3 className={styles.wsSectionTitle}>{withLocale(locale, "Request withdrawal", "طلب سحب")}</h3>
            <form onSubmit={handleWithdraw} className={styles.wsStack}>
              <div className={styles.wsField}>
                <label className={styles.wsLabel}>{withLocale(locale, "Division", "القسم")}</label>
                <select
                  className={styles.wsSelect}
                  value={withdrawDiv}
                  onChange={(e) => setWithdrawDiv(e.target.value as DivisionKey)}
                >
                  <option value="UMRAH">{withLocale(locale, "Umrah Services", "خدمات العمرة")}</option>
                  <option value="LEARN">{withLocale(locale, "Link Learn", "لينك للتعلّم")}</option>
                  <option value="REQUESTS">{withLocale(locale, "Link Requests", "لينك للطلبات")}</option>
                </select>
              </div>
              <div className={styles.wsField}>
                <label className={styles.wsLabel}>{withLocale(locale, "Amount (USD)", "المبلغ (دولار)")}</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  className={styles.wsInput}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="25.00"
                />
              </div>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
                <button type="button" className={styles.wsBtnSecondary} onClick={() => setShowWithdrawModal(false)}>
                  {withLocale(locale, "Cancel", "إلغاء")}
                </button>
                <button type="submit" className={styles.wsBtnPrimary} disabled={submitting}>
                  {submitting ? withLocale(locale, "Submitting...", "جاري الإرسال...") : withLocale(locale, "Submit request", "إرسال الطلب")}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
