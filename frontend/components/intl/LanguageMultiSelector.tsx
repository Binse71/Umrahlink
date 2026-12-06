"use client";

import { Check, ChevronDown, X } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { withLocale, type Locale } from "@/lib/i18n";
import { INTERNATIONAL_LANGUAGES, type LanguageOption } from "@/lib/languages";
import styles from "./intl.module.css";

export function LanguageMultiSelector({
  values,
  onChange,
  locale,
  id,
  placeholder,
  maxItems = 20,
}: {
  values: string[];
  onChange: (next: string[]) => void;
  locale: Locale;
  id?: string;
  placeholder?: string;
  maxItems?: number;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const selectedSet = useMemo(() => new Set(values.map((v) => v.toLowerCase())), [values]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INTERNATIONAL_LANGUAGES;
    return INTERNATIONAL_LANGUAGES.filter(
      (l) =>
        l.en.toLowerCase().includes(q) ||
        l.ar.toLowerCase().includes(q) ||
        l.native.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 0);
  }, [open]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  function toggleLang(lang: LanguageOption) {
    const exists = selectedSet.has(lang.value.toLowerCase());
    if (exists) {
      onChange(values.filter((v) => v.toLowerCase() !== lang.value.toLowerCase()));
    } else if (values.length < maxItems) {
      onChange([...values, lang.value]);
    }
  }

  function removeLang(val: string) {
    onChange(values.filter((v) => v.toLowerCase() !== val.toLowerCase()));
  }

  function displayLangLabel(rawVal: string): string {
    const found = INTERNATIONAL_LANGUAGES.find(
      (l) => l.value.toLowerCase() === rawVal.toLowerCase() || l.code.toLowerCase() === rawVal.toLowerCase()
    );
    if (!found) return rawVal;
    return locale === "ar" ? found.ar : found.en;
  }

  return (
    <div className={styles.intlRoot} ref={rootRef}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls="language-listbox"
        aria-haspopup="listbox"
        className={styles.intlTrigger}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={values.length > 0 ? undefined : styles.intlPlaceholder}>
          {values.length > 0
            ? withLocale(locale, `${values.length} languages selected`, `تم اختيار ${values.length} لغات`)
            : placeholder || withLocale(locale, "Select spoken languages", "اختر اللغات المحكية")}
        </span>
        <ChevronDown size={16} style={{ color: "#6b7280", flexShrink: 0 }} />
      </button>

      {open ? (
        <div className={styles.intlDropdown}>
          <div className={styles.intlSearchWrap}>
            <input
              ref={searchRef}
              type="search"
              className={styles.intlInput}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={withLocale(locale, "Search languages (e.g. Arabic, Somali, Swahili)", "ابحث عن لغة (مثل العربية، الصومالية، السواحلية)")}
              aria-label={withLocale(locale, "Search languages", "ابحث عن لغة")}
            />
          </div>
          <div id="language-listbox" className={styles.intlList} role="listbox" aria-multiselectable="true">
            {filtered.length === 0 ? (
              <div className={styles.intlEmpty}>
                {withLocale(locale, "No matching language found", "لم يتم العثور على لغة مطابقة")}
              </div>
            ) : (
              filtered.map((lang) => {
                const isSelected = selectedSet.has(lang.value.toLowerCase());
                return (
                  <button
                    key={lang.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`${styles.intlOption} ${isSelected ? styles.intlOptionSelected : ""}`}
                    onClick={() => toggleLang(lang)}
                  >
                    <span>
                      {locale === "ar" ? lang.ar : lang.en}
                      {lang.native !== (locale === "ar" ? lang.ar : lang.en) ? (
                        <span style={{ color: "#6b7280", fontSize: 12, marginInlineStart: 8 }}>({lang.native})</span>
                      ) : null}
                    </span>
                    {isSelected ? <Check size={15} /> : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}

      {values.length > 0 ? (
        <div className={styles.chipsWrap}>
          {values.map((val) => (
            <span key={val} className={styles.chip}>
              <span>{displayLangLabel(val)}</span>
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={withLocale(locale, `Remove ${val}`, `إزالة ${val}`)}
                onClick={() => removeLang(val)}
              >
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
