"use client";

import { Plus, X } from "lucide-react";
import React, { useMemo, useState } from "react";
import { validateCustomSkill } from "@/lib/intl-data";
import { withLocale, type Locale } from "@/lib/i18n";
import styles from "./intl.module.css";

export function SkillsSelector({
  values,
  onChange,
  suggestions,
  locale,
  title,
  subtitle,
  placeholder,
  maxItems = 25,
}: {
  values: string[];
  onChange: (next: string[]) => void;
  suggestions: string[];
  locale: Locale;
  title?: string;
  subtitle?: string;
  placeholder?: string;
  maxItems?: number;
}) {
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selectedLower = useMemo(() => new Set(values.map((v) => v.toLowerCase())), [values]);

  const availableSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return suggestions.filter((s) => {
      if (selectedLower.has(s.toLowerCase())) return false;
      if (!q) return true;
      return s.toLowerCase().includes(q);
    });
  }, [suggestions, selectedLower, query]);

  function addItem(raw: string) {
    setError(null);
    const check = validateCustomSkill(raw);
    if (!check.valid) {
      setError(check.error || withLocale(locale, "Invalid entry", "إدخال غير صالح"));
      return;
    }
    if (selectedLower.has(check.value.toLowerCase())) {
      setError(withLocale(locale, "Already added", "تمت إضافتها مسبقاً"));
      return;
    }
    if (values.length >= maxItems) {
      setError(withLocale(locale, `Maximum ${maxItems} items allowed`, `الحد الأقصى ${maxItems} عنصراً`));
      return;
    }
    onChange([...values, check.value]);
    setQuery("");
  }

  function removeItem(val: string) {
    onChange(values.filter((v) => v.toLowerCase() !== val.toLowerCase()));
  }

  const trimmedQuery = query.trim();
  const canAddCustom =
    trimmedQuery.length >= 2 &&
    !selectedLower.has(trimmedQuery.toLowerCase()) &&
    !suggestions.some((s) => s.toLowerCase() === trimmedQuery.toLowerCase());

  return (
    <div>
      {title ? <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{title}</div> : null}
      {subtitle ? <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 10 }}>{subtitle}</div> : null}

      <div style={{ display: "flex", gap: 8 }}>
        <input
          type="text"
          className={styles.intlInput}
          style={{ minHeight: 44 }}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (trimmedQuery) addItem(trimmedQuery);
            }
          }}
          placeholder={placeholder || withLocale(locale, "Search or add a specialisation", "ابحث أو أضف تخصصاً")}
        />
        {canAddCustom ? (
          <button
            type="button"
            onClick={() => addItem(trimmedQuery)}
            style={{
              minHeight: 44,
              padding: "0 16px",
              borderRadius: 10,
              border: "1px solid #06452f",
              background: "#06452f",
              color: "#ffffff",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              whiteSpace: "nowrap",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Plus size={15} />
            <span>{withLocale(locale, "Add", "إضافة")}</span>
          </button>
        ) : null}
      </div>

      {error ? <div className={styles.fieldError}>{error}</div> : null}

      {values.length > 0 ? (
        <div className={styles.chipsWrap}>
          {values.map((val) => (
            <span key={val} className={styles.chip}>
              <span>{val}</span>
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={withLocale(locale, `Remove ${val}`, `إزالة ${val}`)}
                onClick={() => removeItem(val)}
              >
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      {availableSuggestions.length > 0 ? (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: "#6b7280", marginBottom: 4 }}>
            {withLocale(locale, "Suggested", "مقترحات")}
          </div>
          <div className={styles.suggestWrap}>
            {availableSuggestions.slice(0, 12).map((s) => (
              <button key={s} type="button" className={styles.suggestBtn} onClick={() => addItem(s)}>
                <Plus size={13} />
                <span>{s}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
