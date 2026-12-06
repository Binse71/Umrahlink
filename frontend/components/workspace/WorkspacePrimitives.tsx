"use client";

import Link from "next/link";
import React from "react";
import { withLocale, type Locale } from "@/lib/i18n";
import styles from "./workspace.module.css";

export type DivisionKey = "UMRAH" | "LEARN" | "REQUESTS";

export function DivisionIcon({ division, size = 20 }: { division: DivisionKey; size?: number }) {
  if (division === "UMRAH") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" />
        <circle cx="12" cy="10" r="2.5" />
      </svg>
    );
  }
  if (division === "LEARN") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
    </svg>
  );
}

export function MembershipStatusBadge({ status, locale }: { status: string; locale: Locale }) {
  const normalized = (status || "NOT_APPLIED").toUpperCase();
  let cls = styles.wsBadgeNeutral;
  let en = "Not applied";
  let ar = "لم يتم التقديم";

  if (normalized === "APPROVED") {
    cls = styles.wsBadgeApproved;
    en = "Approved";
    ar = "معتمد";
  } else if (normalized === "PENDING") {
    cls = styles.wsBadgePending;
    en = "Pending review";
    ar = "قيد المراجعة";
  } else if (normalized === "UNDER_REVIEW") {
    cls = styles.wsBadgePending;
    en = "Under review";
    ar = "تحت المراجعة";
  } else if (normalized === "INFO_REQUIRED") {
    cls = styles.wsBadgePending;
    en = "Additional information required";
    ar = "مطلوب معلومات إضافية";
  } else if (normalized === "DRAFT") {
    cls = styles.wsBadgeDraft;
    en = "Draft application";
    ar = "مسودة طلب";
  } else if (normalized === "REJECTED") {
    cls = styles.wsBadgeDanger;
    en = "Rejected";
    ar = "مرفوض";
  } else if (normalized === "SUSPENDED") {
    cls = styles.wsBadgeDanger;
    en = "Suspended";
    ar = "موقوف";
  }

  return <span className={`${styles.wsBadge} ${cls}`}>{withLocale(locale, en, ar)}</span>;
}

export function WorkspaceHeader({
  backHref,
  backLabel,
  title,
  subtitle,
  badge,
  actions,
}: {
  backHref?: string;
  backLabel?: string;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div style={{ marginBottom: 20 }}>
      {backHref && backLabel ? (
        <Link href={backHref} className={styles.wsBackLink}>
          <span aria-hidden="true">‹</span>
          <span>{backLabel}</span>
        </Link>
      ) : null}
      <div className={styles.wsHeader}>
        <div>
          <div className={styles.wsTitleRow}>
            <h1 className={styles.wsTitle}>{title}</h1>
            {badge}
          </div>
          {subtitle ? <p className={styles.wsSubtitle}>{subtitle}</p> : null}
        </div>
        {actions ? <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{actions}</div> : null}
      </div>
    </div>
  );
}

export function WorkspaceTabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: T; label: string }>;
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className={styles.wsTabs} role="tablist">
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`${styles.wsTab} ${isActive ? styles.wsTabActive : ""}`}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyStateBox({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className={styles.wsEmpty}>
      <h3 className={styles.wsEmptyTitle}>{title}</h3>
      {description ? <p className={styles.wsEmptyText}>{description}</p> : null}
      {action}
    </div>
  );
}
