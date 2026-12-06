"use client";

import { Check, ChevronDown, X } from "lucide-react";
import React, { useEffect, useId, useRef, useState } from "react";
import { withLocale, type Locale } from "@/lib/i18n";
import styles from "./intl.module.css";

export type GenderValue = "MALE" | "FEMALE" | "male" | "female" | "";

interface GenderOption {
  code: "MALE" | "FEMALE";
  labelEn: string;
  labelAr: string;
}

const GENDER_OPTIONS: GenderOption[] = [
  { code: "MALE", labelEn: "Male", labelAr: "ذكر" },
  { code: "FEMALE", labelEn: "Female", labelAr: "أنثى" },
];

export function GenderSelector({
  value,
  onChange,
  locale,
  id,
  placeholder,
  allOptionLabel,
  required = true,
  disabled = false,
  valueMode = "upper",
}: {
  value: string;
  onChange: (nextValue: string) => void;
  locale: Locale;
  id?: string;
  placeholder?: string;
  allOptionLabel?: string;
  required?: boolean;
  disabled?: boolean;
  valueMode?: "upper" | "lower";
}) {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const normalized = (value || "").trim().toUpperCase();
  const selected = GENDER_OPTIONS.find((opt) => opt.code === normalized) ?? null;

  useEffect(() => {
    if (open) {
      const idx = selected ? GENDER_OPTIONS.findIndex((o) => o.code === selected.code) : 0;
      setHighlightIdx(idx >= 0 ? idx : 0);
    }
  }, [open, selected]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function selectGender(opt: GenderOption | null) {
    if (!opt) {
      onChange("");
    } else {
      onChange(valueMode === "lower" ? opt.code.toLowerCase() : opt.code);
    }
    setOpen(false);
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
      setHighlightIdx((prev) => Math.min(prev + 1, GENDER_OPTIONS.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const picked = GENDER_OPTIONS[highlightIdx];
      if (picked) selectGender(picked);
    }
  }

  const displayLabel = selected ? withLocale(locale, selected.labelEn, selected.labelAr) : "";
  const clearAllowed = !required;

  return (
    <div className={styles.intlRoot} ref={rootRef} onKeyDown={handleKeyDown}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        aria-required={required}
        className={`${styles.intlTrigger} ${disabled ? styles.intlTriggerDisabled : ""}`}
        onClick={() => !disabled && setOpen((prev) => !prev)}
      >
        <span className={displayLabel ? undefined : styles.intlPlaceholder}>
          {displayLabel ||
            placeholder ||
            (!required && allOptionLabel) ||
            withLocale(locale, "Select gender", "اختر الجنس")}
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          {clearAllowed && displayLabel && !disabled ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label={withLocale(locale, "Clear selection", "مسح الاختيار")}
              className={styles.intlClearBtn}
              onClick={(e) => {
                e.stopPropagation();
                selectGender(null);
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
          <div id={listboxId} className={styles.intlList} role="listbox">
            {!required ? (
              <button
                type="button"
                role="option"
                aria-selected={!selected}
                className={`${styles.intlOption} ${!selected ? styles.intlOptionSelected : ""}`}
                onClick={() => selectGender(null)}
              >
                <span>{allOptionLabel || withLocale(locale, "All genders", "جميع الأجناس")}</span>
                {!selected ? <Check size={15} /> : null}
              </button>
            ) : null}
            {GENDER_OPTIONS.map((opt, idx) => {
              const isSelected = selected?.code === opt.code;
              const isHighlighted = idx === highlightIdx;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`${styles.intlOption} ${isSelected ? styles.intlOptionSelected : ""}`}
                  style={isHighlighted && !isSelected ? { background: "#f9fafb" } : undefined}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onClick={() => selectGender(opt)}
                >
                  <span>{withLocale(locale, opt.labelEn, opt.labelAr)}</span>
                  {isSelected ? <Check size={15} /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
