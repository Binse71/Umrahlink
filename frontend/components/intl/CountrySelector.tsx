"use client";

import { Check, ChevronDown, X } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { findCountryByValue, getAllCountries, type CountryRecord } from "@/lib/intl-data";
import { withLocale, type Locale } from "@/lib/i18n";
import styles from "./intl.module.css";

export function CountrySelector({
  value,
  onChange,
  locale,
  placeholder,
  allOptionLabel,
  id,
  disabled = false,
  allowClear = true,
  valueMode = "code",
}: {
  value: string;
  onChange: (nextValue: string, record?: CountryRecord) => void;
  locale: Locale;
  placeholder?: string;
  allOptionLabel?: string;
  id?: string;
  disabled?: boolean;
  allowClear?: boolean;
  /** "code" stores ISO 3166-1 alpha-2 (e.g. "KE"); "name" stores English name (e.g. "Kenya") */
  valueMode?: "code" | "name";
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const countries = useMemo(() => getAllCountries(), []);
  const selected = useMemo(() => findCountryByValue(value), [value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.nameEn.toLowerCase().includes(q) ||
        c.nameAr.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.aliases.some((a) => a.toLowerCase().includes(q))
    );
  }, [countries, query]);

  useEffect(() => {
    if (open) {
      setHighlightIdx(0);
      setTimeout(() => searchRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function selectCountry(c: CountryRecord | null) {
    if (!c) {
      onChange("", undefined);
    } else {
      onChange(valueMode === "code" ? c.code : c.nameEn, c);
    }
    setOpen(false);
    setQuery("");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        if (!disabled) setOpen(true);
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx((prev) => Math.min(prev + 1, Math.max(0, filtered.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const picked = filtered[highlightIdx];
      if (picked) selectCountry(picked);
    }
  }

  const displayLabel = selected
    ? `${selected.flag} ${locale === "ar" ? selected.nameAr : selected.nameEn}`
    : value
    ? value
    : "";

  return (
    <div className={styles.intlRoot} ref={rootRef} onKeyDown={handleKeyDown}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-expanded={open}
        aria-controls="country-listbox"
        aria-haspopup="listbox"
        className={`${styles.intlTrigger} ${disabled ? styles.intlTriggerDisabled : ""}`}
        onClick={() => !disabled && setOpen((prev) => !prev)}
      >
        <span className={displayLabel ? undefined : styles.intlPlaceholder}>
          {displayLabel ||
            placeholder ||
            allOptionLabel ||
            withLocale(locale, "Select country or territory", "اختر الدولة أو الإقليم")}
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          {allowClear && displayLabel && !disabled ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label={withLocale(locale, "Clear selection", "مسح الاختيار")}
              className={styles.intlClearBtn}
              onClick={(e) => {
                e.stopPropagation();
                selectCountry(null);
              }}
            >
              <X size={15} />
            </span>
          ) : null}
          <ChevronDown size={16} style={{ color: "#6b7280", flexShrink: 0 }} />
        </span>
      </button>

      {open ? (
        <div className={styles.intlDropdown}>
          <div className={styles.intlSearchWrap}>
            <input
              ref={searchRef}
              type="search"
              className={styles.intlInput}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightIdx(0);
              }}
              placeholder={withLocale(locale, "Search 249 countries and territories", "ابحث في 249 دولة وإقليم")}
              aria-label={withLocale(locale, "Search countries", "ابحث عن دولة")}
            />
          </div>
          <div id="country-listbox" className={styles.intlList} role="listbox">
            {allOptionLabel ? (
              <button
                type="button"
                role="option"
                aria-selected={!selected && !value}
                className={`${styles.intlOption} ${!selected && !value ? styles.intlOptionSelected : ""}`}
                onClick={() => selectCountry(null)}
              >
                <span>{allOptionLabel}</span>
                {!selected && !value ? <Check size={15} /> : null}
              </button>
            ) : null}

            {filtered.length === 0 ? (
              <div className={styles.intlEmpty}>
                {withLocale(locale, "No matching country or territory found", "لم يتم العثور على دولة مطابقة")}
              </div>
            ) : (
              filtered.map((c, idx) => {
                const isSelected = selected?.code === c.code;
                const isHighlighted = idx === highlightIdx;
                return (
                  <button
                    key={c.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`${styles.intlOption} ${isSelected ? styles.intlOptionSelected : ""} ${
                      isHighlighted && !isSelected ? styles.intlOptionHighlighted : ""
                    }`}
                    onClick={() => selectCountry(c)}
                  >
                    <span>
                      {c.flag} {locale === "ar" ? c.nameAr : c.nameEn}
                    </span>
                    {isSelected ? <Check size={15} /> : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
